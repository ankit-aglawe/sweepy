//! "Your own API key" risk scans. The key is kept in the system keychain (macOS Keychain, Windows
//! Credential Manager) and never goes back to the web page: Rust sends the request itself, with the
//! key passed to curl on stdin so it never shows up in a process list.
use serde_json::{json, Value};
use std::io::Write;
use std::process::Stdio;

const SERVICE: &str = "sh.sweepy.app";

fn entry(provider: &str) -> Result<keyring::Entry, String> {
    if !matches!(provider, "anthropic" | "openai") {
        return Err("Unknown provider".into());
    }
    keyring::Entry::new(SERVICE, &format!("{provider}-api-key")).map_err(|e| e.to_string())
}

/// API keys are plain tokens; anything else (spaces, quotes, newlines) is refused before it reaches curl's config.
fn valid_key(k: &str) -> bool {
    (10..=300).contains(&k.len()) && k.chars().all(|c| c.is_ascii_alphanumeric() || "-_.".contains(c))
}
fn valid_model(m: &str) -> bool {
    (1..=80).contains(&m.len()) && m.chars().all(|c| c.is_ascii_alphanumeric() || "-_.:".contains(c))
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

/// Ask the provider to review `prompt`; returns the model's text answer.
pub fn review(provider: &str, model: &str, prompt: &str) -> Result<String, String> {
    if !valid_model(model) {
        return Err("That model name looks wrong.".into());
    }
    let key = entry(provider)?.get_password().map_err(|_| "No API key saved yet. Add one in the risk scan setup.".to_string())?;
    if !valid_key(&key) {
        return Err("The saved API key looks wrong. Add it again.".into());
    }
    let (url, auth, body) = match provider {
        "anthropic" => ("https://api.anthropic.com/v1/messages", format!("header = \"x-api-key: {key}\"\nheader = \"anthropic-version: 2023-06-01\"\n"),
            json!({ "model": model, "max_tokens": 700, "messages": [{ "role": "user", "content": prompt }] })),
        _ => ("https://api.openai.com/v1/chat/completions", format!("header = \"authorization: Bearer {key}\"\n"),
            json!({ "model": model, "messages": [{ "role": "user", "content": prompt }] })),
    };
    let mut child = crate::hidden(if cfg!(windows) { "curl.exe" } else { "/usr/bin/curl" }) // Windows 10+ ships curl.exe
        .args(["-sS", "--max-time", "120", "-K", "-", "-H", "content-type: application/json", "--data-raw"])
        .arg(body.to_string())
        .arg(url)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| e.to_string())?;
    child.stdin.take().ok_or("no stdin")?.write_all(auth.as_bytes()).map_err(|e| e.to_string())?; // dropped here, closing stdin
    let out = child.wait_with_output().map_err(|e| e.to_string())?;
    if !out.status.success() {
        return Err(format!("Couldn't reach {provider}: {}", String::from_utf8_lossy(&out.stderr).trim()));
    }
    let j: Value = serde_json::from_slice(&out.stdout).map_err(|_| "The provider sent an answer Sweepy couldn't read.".to_string())?;
    if let Some(msg) = j["error"]["message"].as_str() {
        return Err(msg.to_string());
    }
    let text = if provider == "anthropic" { j["content"][0]["text"].as_str() } else { j["choices"][0]["message"]["content"].as_str() };
    text.map(str::to_string).ok_or_else(|| "The provider sent an empty answer.".into())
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
        assert!(valid_model("claude-sonnet-5-5") && valid_model("gpt-5-mini"));
        assert!(!valid_model("x; rm -rf ~"));
    }

    #[test]
    fn unknown_providers_are_refused() {
        assert!(save("evil", "sk-0123456789").is_err());
        assert!(review("evil", "m", "p").is_err());
    }
}
