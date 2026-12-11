//! Privacy switches: turn a tool's usage stats on or off by changing ONE known key in its settings file.
//! The page sends only the switch id and on/off. The file, key and values come from the last scan,
//! and the file must be one of the few settings files below, so the page can't write anything else
//! (for example a hook into ~/.claude/settings.json).
use serde_json::{Map, Value};
use std::path::Path;

/// The only files a switch may change (relative to home).
const FILES: &[&str] = &[
    ".claude/settings.json",
    ".gemini/settings.json",
    "Library/Application Support/Code/User/settings.json",
    "Library/Application Support/Cursor/User/settings.json",
    "Library/Application Support/Windsurf/User/settings.json",
    "Library/Preferences/nextjs-nodejs/config.json",
    // Linux keeps the same files in ~/.config
    ".config/Code/User/settings.json",
    ".config/Cursor/User/settings.json",
    ".config/Windsurf/User/settings.json",
    ".config/nextjs-nodejs/config.json",
    // Windows: AppData
    "AppData/Roaming/Code/User/settings.json",
    "AppData/Roaming/Cursor/User/settings.json",
    "AppData/Roaming/Windsurf/User/settings.json",
    "AppData/Roaming/nextjs-nodejs/Config/config.json",
];

/// Change switch `id` (found in the scan's privacy.settings) to sharing on (`share`) or off. Keeps `<file>.bak`.
pub fn set(scan: &Value, id: &str, share: bool, home: &Path) -> Result<(), String> {
    let sw = scan["privacy"]["settings"].as_array().and_then(|a| a.iter().find(|x| x["id"] == id)).ok_or("That switch isn't in the last scan. Rescan first.")?;
    let file = sw["file"].as_str().map(|f| f.replace('\\', "/")); // Windows scans write ~\AppData\...
    let rel = file.as_deref().and_then(|f| f.strip_prefix("~/")).ok_or("This switch has no settings file")?;
    if !FILES.contains(&rel) {
        return Err(format!("Sweepy doesn't change ~/{rel}"));
    }
    let path = home.join(rel);
    if std::fs::symlink_metadata(&path).map(|m| m.file_type().is_symlink()).unwrap_or(false) {
        return Err(format!("~/{rel} is a link; change it in the tool itself"));
    }
    let old = match std::fs::read_to_string(&path) {
        Ok(t) => Some(t),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => None,
        Err(e) => return Err(e.to_string()),
    };
    let new = match sw["kind"].as_str() {
        Some("json") => {
            let keys: Vec<&str> = sw["path"].as_array().map(|a| a.iter().filter_map(Value::as_str).collect()).unwrap_or_default();
            // sharing on: the tool's own "on" value if it has one, else remove the key (the tool's default is on)
            let value = if share { sw.get("onValue").cloned() } else { Some(sw["offValue"].clone()) };
            set_json(old.as_deref(), &keys, value).map_err(|_| format!("~/{rel} isn't plain JSON; change it in the tool itself"))?
        }
        Some("flat") => {
            let key = sw["key"].as_str().ok_or("Switch has no key")?;
            let value = if share { "all" } else { sw["offValue"].as_str().unwrap_or("off") };
            set_flat(old.as_deref(), key, value)
        }
        _ => return Err("This switch isn't a settings-file switch".into()),
    };
    if let Some(t) = &old {
        std::fs::write(path.with_extension(format!("{}.bak", path.extension().and_then(|e| e.to_str()).unwrap_or(""))), t).map_err(|e| e.to_string())?;
    }
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    std::fs::write(&path, new).map_err(|e| e.to_string())
}

/// Set (or with `None`, remove) one nested key in a JSON file's text, keeping everything else.
fn set_json(old: Option<&str>, keys: &[&str], value: Option<Value>) -> Result<String, serde_json::Error> {
    let mut root: Value = match old {
        Some(t) if !t.trim().is_empty() => serde_json::from_str(t)?,
        _ => Value::Object(Map::new()),
    };
    if !root.is_object() {
        root = Value::Object(Map::new());
    }
    let Some((last, parents)) = keys.split_last() else { return Ok(serde_json::to_string_pretty(&root)? + "\n") };
    let mut obj = root.as_object_mut().expect("object");
    for k in parents {
        let slot = obj.entry(k.to_string()).or_insert_with(|| Value::Object(Map::new()));
        if !slot.is_object() {
            *slot = Value::Object(Map::new());
        }
        obj = slot.as_object_mut().expect("object");
    }
    match value {
        Some(v) => { obj.insert(last.to_string(), v); }
        None => { obj.remove(*last); }
    }
    Ok(serde_json::to_string_pretty(&root)? + "\n")
}

/// Editor settings may have comments, so change just the one `"key": value` in the text (or add it).
fn set_flat(old: Option<&str>, key: &str, value: &str) -> String {
    let quoted = format!("\"{key}\"");
    let v = serde_json::to_string(value).expect("string");
    let Some(t) = old.filter(|t| t.contains('{')) else { return format!("{{\n  {quoted}: {v}\n}}\n") };
    if let Some(i) = t.find(&quoted) {
        let after = i + quoted.len();
        if let Some(colon) = t[after..].find(':').filter(|c| t[after..after + c].trim().is_empty()) {
            let mut start = after + colon + 1;
            start += t[start..].len() - t[start..].trim_start().len();
            let end = if t[start..].starts_with('"') {
                t[start + 1..].find('"').map(|e| start + 1 + e + 1)
            } else {
                Some(t[start..].find(|c: char| !(c.is_alphanumeric() || c == '_' || c == '-')).map_or(t.len(), |e| start + e))
            };
            if let Some(end) = end {
                return format!("{}{}{}", &t[..start], v, &t[end..]);
            }
        }
    }
    let b = t.find('{').expect("has {");
    format!("{}\n  {quoted}: {v},{}", &t[..=b], &t[b + 1..])
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn home(name: &str) -> std::path::PathBuf {
        let d = std::env::temp_dir().join(format!("sweepy-privacy-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(d.join(".claude")).unwrap();
        d
    }
    fn scan() -> Value {
        json!({ "privacy": { "settings": [
            { "id": "cc-stats", "kind": "json", "file": "~/.claude/settings.json", "path": ["env", "DISABLE_TELEMETRY"], "offValue": "1" },
            { "id": "gm-stats", "kind": "json", "file": "~/.gemini/settings.json", "path": ["privacy", "usageStatisticsEnabled"], "offValue": false, "onValue": true },
            { "id": "ed-code", "kind": "flat", "file": "~/Library/Application Support/Code/User/settings.json", "key": "telemetry.telemetryLevel", "offValue": "off" },
            { "id": "evil", "kind": "json", "file": "~/.zshrc", "path": ["x"], "offValue": "1" },
            { "id": "brew", "kind": "cmd" }
        ] } })
    }

    #[test]
    fn turns_claude_stats_off_and_on_keeping_other_settings() {
        let h = home("cc");
        let f = h.join(".claude/settings.json");
        std::fs::write(&f, r#"{"model":"opus","hooks":{"Stop":[]},"env":{"FOO":"1"}}"#).unwrap();
        set(&scan(), "cc-stats", false, &h).unwrap();
        let v: Value = serde_json::from_str(&std::fs::read_to_string(&f).unwrap()).unwrap();
        assert_eq!(v["env"]["DISABLE_TELEMETRY"], "1");
        assert_eq!(v["env"]["FOO"], "1");
        assert_eq!(v["hooks"], json!({ "Stop": [] }), "hooks untouched");
        assert!(h.join(".claude/settings.json.bak").exists());
        set(&scan(), "cc-stats", true, &h).unwrap();
        let v: Value = serde_json::from_str(&std::fs::read_to_string(&f).unwrap()).unwrap();
        assert!(v["env"].get("DISABLE_TELEMETRY").is_none());
    }

    #[test]
    fn creates_a_missing_settings_file() {
        let h = home("gm");
        set(&scan(), "gm-stats", false, &h).unwrap();
        let v: Value = serde_json::from_str(&std::fs::read_to_string(h.join(".gemini/settings.json")).unwrap()).unwrap();
        assert_eq!(v["privacy"]["usageStatisticsEnabled"], false);
    }

    #[test]
    fn refuses_unknown_switches_files_and_links() {
        let h = home("bad");
        assert!(set(&scan(), "nope", false, &h).is_err());
        assert!(set(&scan(), "evil", false, &h).unwrap_err().contains(".zshrc"));
        assert!(set(&scan(), "brew", false, &h).is_err());
        #[cfg(unix)]
        {
            std::os::unix::fs::symlink("/etc/hosts", h.join(".claude/settings.json")).unwrap();
            assert!(set(&scan(), "cc-stats", false, &h).unwrap_err().contains("link"));
        }
    }

    #[test]
    fn refuses_to_rewrite_json_it_cannot_read() {
        let h = home("broken");
        std::fs::write(h.join(".claude/settings.json"), "{ not json").unwrap();
        assert!(set(&scan(), "cc-stats", false, &h).is_err());
        assert_eq!(std::fs::read_to_string(h.join(".claude/settings.json")).unwrap(), "{ not json");
    }

    #[test]
    fn editor_settings_keep_their_comments() {
        let t = "{\n  // my editor\n  \"editor.fontSize\": 13,\n  \"telemetry.telemetryLevel\": \"all\"\n}\n";
        let out = set_flat(Some(t), "telemetry.telemetryLevel", "off");
        assert_eq!(out, t.replace("\"all\"", "\"off\""));
        let out = set_flat(Some("{\n  // c\n}"), "telemetry.telemetryLevel", "off");
        assert!(out.contains("// c") && out.contains("\"telemetry.telemetryLevel\": \"off\""));
        assert_eq!(set_flat(None, "k", "off"), "{\n  \"k\": \"off\"\n}\n");
    }
}
