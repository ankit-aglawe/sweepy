//! "Your own API key" risk scans. The key is kept in the system keychain (macOS Keychain, Windows
//! Credential Manager) and never goes back to the web page: Rust sends the request itself, with the
//! key passed to curl on stdin so it never shows up in a process list.
//! Providers are a fixed list of addresses, so the page can't send a key somewhere new; "custom" takes any
//! OpenAI-compatible address the person types, https only (or a server on this computer).
use serde_json::{json, Value};
use std::io::Write;
use std::process::Stdio;

const SERVICE: &str = "sh.sweepy.app";

/// id -> base URL. Everything but Anthropic speaks OpenAI's chat-completions format.
const PRESETS: &[(&str, &str)] = &[
    ("anthropic", "https://api.anthropic.com/v1"),
    ("openai", "https://api.openai.com/v1"),
    ("openrouter", "https://openrouter.ai/api/v1"),
    ("gemini", "https://generativelanguage.googleapis.com/v1beta/openai"),
    ("kimi", "https://api.moonshot.ai/v1"),
    ("deepseek", "https://api.deepseek.com/v1"),
    ("groq", "https://api.groq.com/openai/v1"),
    ("mistral", "https://api.mistral.ai/v1"),
    ("xai", "https://api.x.ai/v1"),
    ("ollama", "http://localhost:11434/v1"),
];

/// The address requests go to: a preset's, or the typed one for "custom".
fn base(provider: &str, custom: Option<&str>) -> Result<String, String> {
    if provider == "custom" {
        let u = custom.unwrap_or("").trim().trim_end_matches('/');
        let local = ["http://localhost", "http://127.0.0.1", "http://[::1]"].iter().any(|p| u.strip_prefix(p).is_some_and(|r| r.is_empty() || r.starts_with(':') || r.starts_with('/')));
        let ok = (u.starts_with("https://") || local) && u.len() <= 200 && u.chars().all(|c| c.is_ascii_graphic() && !"\"'\\<>`{}|^".contains(c));
        return if ok { Ok(u.to_string()) } else { Err("Use the provider's https:// address (http:// only for a server on this computer).".into()) };
    }
    PRESETS.iter().find(|(id, _)| *id == provider).map(|(_, u)| u.to_string()).ok_or_else(|| "Unknown provider".into())
}

fn entry(provider: &str) -> Result<keyring::Entry, String> {
    if provider != "custom" && !PRESETS.iter().any(|(id, _)| *id == provider) {
        return Err("Unknown provider".into());
    }
    keyring::Entry::new(SERVICE, &format!("{provider}-api-key")).map_err(|e| e.to_string())
}

/// API keys are plain tokens; anything else (spaces, quotes, newlines) is refused before it reaches curl's config.
fn valid_key(k: &str) -> bool {
    (10..=300).contains(&k.len()) && k.chars().all(|c| c.is_ascii_alphanumeric() || "-_.".contains(c))
}
/// OpenRouter names look like "anthropic/claude-sonnet-5.5", Ollama's like "qwen3:8b"
fn valid_model(m: &str) -> bool {
    (1..=120).contains(&m.len()) && m.chars().all(|c| c.is_ascii_alphanumeric() || "-_.:/@".contains(c))
}
/// Ollama and servers on this computer usually take no key
fn key_optional(provider: &str) -> bool {
    matches!(provider, "ollama" | "custom")
}

pub fn save(provider: &str, key: &str) -> Result<(), String> {
    let key = key.trim();
    if !valid_key(key) {
        return Err("That doesn't look like an API key.".into());
    }
    entry(provider)?.set_password(key).map_err(|e| e.to_string())
}

pub fn clear(provider: &str) -> Result<(), String> {
    match entry(provider)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

pub fn has(provider: &str) -> bool {
    entry(provider).and_then(|e| e.get_password().map_err(|e| e.to_string())).is_ok()
}

/// One request to the provider with the saved key; returns its JSON.
fn call(provider: &str, custom: Option<&str>, path: &str, body: Option<Value>) -> Result<Value, String> {
    let url = format!("{}{path}", base(provider, custom)?);
    let key = match entry(provider)?.get_password() {
        Ok(k) if valid_key(&k) => Some(k),
        Ok(_) => return Err("The saved API key looks wrong. Add it again.".into()),
        Err(_) if key_optional(provider) => None,
        Err(_) => return Err("No API key saved yet. Add one in Settings → AI review.".into()),
    };
    let auth = match (&key, provider) {
        (None, _) => String::new(),
        (Some(k), "anthropic") => format!("header = \"x-api-key: {k}\"\n"),
        (Some(k), _) => format!("header = \"authorization: Bearer {k}\"\n"),
    };
    let mut cmd = crate::hidden(if cfg!(windows) { "curl.exe" } else { "/usr/bin/curl" }); // Windows 10+ ships curl.exe
    cmd.args(["-sS", "--max-time", "120", "-K", "-", "-H", "content-type: application/json"]);
    if provider == "anthropic" { cmd.args(["-H", "anthropic-version: 2023-06-01"]); }
    if let Some(b) = body { cmd.arg("--data-raw").arg(b.to_string()); }
    let mut child = cmd.arg("--").arg(&url).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped()).spawn().map_err(|e| e.to_string())?;
    child.stdin.take().ok_or("no stdin")?.write_all(auth.as_bytes()).map_err(|e| e.to_string())?; // dropped here, closing stdin
    let out = child.wait_with_output().map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Err(format!("Couldn't reach the provider: {}", String::from_utf8_lossy(&out.stderr).trim()));
    }
    let j: Value = serde_json::from_slice(&out.stdout).map_err(|_| "The provider sent an answer Sweepy couldn't read.".to_string())?;
    // OpenAI-style {"error":{"message"}}, some gateways {"error":"..."}
    if let Some(msg) = j["error"]["message"].as_str().or(j["error"].as_str()) {
        return Err(msg.to_string());
    }
    Ok(j)
}

/// Ask the provider to review `prompt`; returns the model's text answer.
pub fn review(provider: &str, custom: Option<&str>, model: &str, prompt: &str) -> Result<String, String> {
    if !valid_model(model) {
        return Err("That model name looks wrong.".into());
    }
    let anthropic = provider == "anthropic";
    let body = if anthropic { json!({ "model": model, "max_tokens": 700, "messages": [{ "role": "user", "content": prompt }] }) }
        else { json!({ "model": model, "messages": [{ "role": "user", "content": prompt }] }) };
    let j = call(provider, custom, if anthropic { "/messages" } else { "/chat/completions" }, Some(body))?;
    let text = if anthropic { j["content"][0]["text"].as_str() } else { j["choices"][0]["message"]["content"].as_str() };
    text.map(str::to_string).ok_or_else(|| "The provider sent an empty answer.".into())
}

/// The provider's own model list (GET /models, the same shape on Anthropic and OpenAI-style APIs), for suggestions.
pub fn models(provider: &str, custom: Option<&str>) -> Result<Vec<String>, String> {
    let j = call(provider, custom, "/models", None)?;
    let mut ids: Vec<String> = j["data"].as_array().or(j["models"].as_array()).map(|a| a.iter().filter_map(|m| m["id"].as_str().or(m["name"].as_str()).map(str::to_string)).collect()).unwrap_or_default();
    ids.sort();
    ids.truncate(500);
    Ok(ids)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_plain_tokens_are_accepted_as_keys() {
        assert!(valid_key("sk-ant-api03-abcDEF_123-xyz"));
        assert!(!valid_key("short"));
        assert!(!valid_key("sk-ant\"\nheader = \"x: y"), "a quote or newline could add lines to curl's config");
        assert!(!valid_key("sk ant with spaces"));
        assert!(valid_model("claude-sonnet-5-5") && valid_model("gpt-5-mini") && valid_model("moonshotai/kimi-k2") && valid_model("qwen3:8b"));
        assert!(!valid_model("x; rm -rf ~"));
    }

    #[test]
    fn unknown_providers_are_refused() {
        assert!(save("evil", "sk-0123456789").is_err());
        assert!(review("evil", None, "m", "p").is_err());
    }

    // a server on this computer that speaks the OpenAI format, no key (like Ollama or LM Studio): models, then a review
    #[test]
    fn talks_to_an_openai_compatible_server() {
        use std::io::{BufRead, BufReader, Read};
        let l = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let base = format!("http://127.0.0.1:{}/v1", l.local_addr().unwrap().port());
        let server = std::thread::spawn(move || {
            let mut seen = vec![];
            for _ in 0..2 {
                let (mut c, _) = l.accept().unwrap();
                let mut r = BufReader::new(c.try_clone().unwrap());
                let (mut line, mut len, mut head) = (String::new(), 0, String::new());
                r.read_line(&mut line).unwrap();
                loop { head.clear(); r.read_line(&mut head).unwrap(); if head.trim().is_empty() { break } if let Some(v) = head.to_lowercase().strip_prefix("content-length:") { len = v.trim().parse().unwrap() } }
                let mut body = vec![0; len]; r.read_exact(&mut body).unwrap();
                let reply = if line.contains("/v1/models") { r#"{"data":[{"id":"qwen3:8b"},{"id":"llama4"}]}"# } else { r#"{"choices":[{"message":{"content":"{\"verdict\":\"safe\"}"}}]}"# };
                write!(c, "HTTP/1.1 200 OK\r\ncontent-type: application/json\r\ncontent-length: {}\r\nconnection: close\r\n\r\n{reply}", reply.len()).unwrap();
                seen.push(format!("{} {}", line.trim(), String::from_utf8_lossy(&body)));
            }
            seen
        });
        assert_eq!(models("custom", Some(&base)).unwrap(), vec!["llama4", "qwen3:8b"]);
        assert_eq!(review("custom", Some(&base), "qwen3:8b", "check this").unwrap(), r#"{"verdict":"safe"}"#);
        let seen = server.join().unwrap();
        assert!(seen[1].starts_with("POST /v1/chat/completions") && seen[1].contains(r#""model":"qwen3:8b""#), "{seen:?}");
    }

    #[test]
    fn custom_addresses_are_https_or_this_computer() {
        assert_eq!(base("custom", Some("https://api.example.com/v1/")).unwrap(), "https://api.example.com/v1");
        assert!(base("custom", Some("http://localhost:1234/v1")).is_ok());
        assert!(base("custom", Some("http://127.0.0.1:8080/v1")).is_ok());
        assert!(base("custom", Some("http://example.com/v1")).is_err(), "a key never goes out unencrypted");
        assert!(base("custom", Some("http://localhost.evil.com/v1")).is_err());
        assert!(base("custom", Some("https://x.com/v1\" -o /tmp/x")).is_err());
        assert!(base("custom", None).is_err());
        assert_eq!(base("kimi", Some("https://ignored.example")).unwrap(), "https://api.moonshot.ai/v1", "presets can't be redirected");
    }
}
