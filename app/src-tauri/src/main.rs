// Sweepy for Mac: the same dashboard, plus live rescans and one-click cleaning.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod actions;
mod aikey;
mod privacy;

use actions::Action;
use serde::Serialize;
use std::process::Command;
use tauri::Manager;

#[derive(Serialize)]
struct Ran {
    cmd: String,
    ok: bool,
    output: String,
}

fn scan_file(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("scan.json"))
}

/// The newest scan saved by `rescan`, if there is one.
#[tauri::command]
fn load_scan(app: tauri::AppHandle) -> Option<String> {
    std::fs::read_to_string(scan_file(&app).ok()?).ok()
}

/// Scan the Mac again with the bundled scanner. It gets the login shell's PATH so it can find docker, brew, git….
#[tauri::command]
async fn rescan(app: tauri::AppHandle) -> Result<(), String> {
    // one scan at a time (a second click while scanning just waits for nothing)
    static SCANNING: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
    if SCANNING.swap(true, std::sync::atomic::Ordering::SeqCst) { return Err("A scan is already running.".into()); }
    struct Done; impl Drop for Done { fn drop(&mut self) { SCANNING.store(false, std::sync::atomic::Ordering::SeqCst); } }
    let _done = Done;
    let out = scan_file(&app)?;
    let res = Command::new(sweepy_cli()?).args(["__scan", "--json"]).arg(&out).env("PATH", login_path()).output().map_err(|e| e.to_string())?;
    if res.status.success() {
        Ok(())
    } else {
        Err(format!("The scan didn't finish. {}", String::from_utf8_lossy(&res.stderr).trim()))
    }
}

/// The scanner + CLI, compiled into one program that ships next to the app (Sweepy.app/Contents/MacOS, /usr/bin on Linux; no Node.js needed).
fn sweepy_cli() -> Result<std::path::PathBuf, String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let cli = exe.with_file_name(format!("sweepy-cli{}", std::env::consts::EXE_SUFFIX));
    if cli.exists() { Ok(cli) } else { Err("sweepy-cli is missing from the app. Reinstall Sweepy.".into()) }
}

/// Where the bundled `sweepy` CLI / MCP server lives, for the commands Settings shows.
#[tauri::command]
fn cli_path() -> Result<String, String> {
    sweepy_cli().map(|p| p.to_string_lossy().into_owned())
}

/// Settings "For agents": add Sweepy's read-only MCP server to Claude Code or Codex.
/// Fixed command lines; the only argument is the bundled script's path.
#[tauri::command]
async fn agent_add(tool: String) -> Result<(), String> {
    let cli = cli_path()?;
    let script = match tool.as_str() {
        "claude" => "claude mcp remove --scope user sweepy >/dev/null 2>&1; claude mcp add --scope user sweepy -- \"$0\" mcp",
        "codex" => "codex mcp remove sweepy >/dev/null 2>&1; codex mcp add sweepy -- \"$0\" mcp",
        _ => return Err("Unknown app".into()),
    };
    let res = if cfg!(windows) { // no login shell to go through: run the tool directly
        let bin = if tool == "claude" { "claude" } else { "codex" };
        let exe = which_tool(bin).ok_or(format!("{bin} isn't installed"))?;
        let _ = Command::new(&exe).args(if tool == "claude" { vec!["mcp", "remove", "--scope", "user", "sweepy"] } else { vec!["mcp", "remove", "sweepy"] }).output();
        Command::new(&exe).args(if tool == "claude" { vec!["mcp", "add", "--scope", "user", "sweepy", "--", &cli, "mcp"] } else { vec!["mcp", "add", "sweepy", "--", &cli, "mcp"] }).output()
    } else { Command::new(shell()).args(["-lc", script, &cli]).output() };
    let res = res.map_err(|e| e.to_string())?;
    if res.status.success() { Ok(()) } else { Err(String::from_utf8_lossy(&res.stderr).trim().to_string()) }
}

/// Your home folder: $HOME, or %USERPROFILE% on Windows.
fn home_dir() -> String {
    std::env::var("HOME").or_else(|_| std::env::var("USERPROFILE")).unwrap_or_default()
}

/// Windows: claude/codex as installed (claude.exe, or npm's claude.cmd shim), found on PATH.
fn which_tool(bin: &str) -> Option<std::path::PathBuf> {
    std::env::var("PATH").ok()?.split(';').flat_map(|d| [".exe", ".cmd"].map(|e| std::path::Path::new(d).join(format!("{bin}{e}")))).find(|p| p.is_file())
}

/// The person's login shell: zsh on a Mac, whatever $SHELL says on Linux (often bash).
fn shell() -> String {
    if cfg!(target_os = "macos") { return "/bin/zsh".into() }
    std::env::var("SHELL").ok().filter(|s| s.starts_with('/')).unwrap_or_else(|| "/bin/sh".into())
}

/// Where the app keeps its scan (Tauri's app data folder), for the Terminal modes that run without a window.
fn app_scan_path(home: &str) -> String {
    if cfg!(windows) {
        let roaming = std::env::var("APPDATA").unwrap_or_else(|_| format!("{home}\\AppData\\Roaming"));
        return format!("{roaming}\\sh.sweepy.app\\scan.json");
    }
    if cfg!(target_os = "linux") {
        let data = std::env::var("XDG_DATA_HOME").ok().filter(|d| d.starts_with('/')).unwrap_or_else(|| format!("{home}/.local/share"));
        format!("{data}/sh.sweepy.app/scan.json")
    } else {
        format!("{home}/Library/Application Support/sh.sweepy.app/scan.json")
    }
}

/// PATH of the person's login shell, read once (Homebrew, npm, docker live there; GUI apps get a bare PATH).
fn login_path() -> &'static str {
    static P: std::sync::OnceLock<String> = std::sync::OnceLock::new();
    P.get_or_init(|| {
        if cfg!(windows) { return std::env::var("PATH").unwrap_or_default() } // Windows apps already get the full PATH
        Command::new(shell()).args(["-lc", "printf %s \"$PATH\""]).output().ok()
            .map(|o| String::from_utf8_lossy(&o.stdout).trim().to_string()).filter(|p| !p.is_empty())
            .unwrap_or_else(|| "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin".into())
    })
}

/// Run the clean actions the person confirmed. Each must be one the last scan offered
/// (Reveal only shows a file in Finder, so it just has to be inside the home folder).
#[tauri::command]
async fn run_actions(app: tauri::AppHandle, actions: Vec<Action>) -> Vec<Ran> {
    let scan = load_scan(app).and_then(|t| serde_json::from_str(&t).ok()).unwrap_or(serde_json::Value::Null);
    run_batch(&scan, actions)
}

/// The one place cleaning happens, for the app and for `sweepy clean` in Terminal:
/// only actions the given scan offered, system jobs batched into one password prompt.
fn run_batch(scan: &serde_json::Value, actions: Vec<Action>) -> Vec<Ran> {
    let home = std::path::PathBuf::from(home_dir());
    let offered = actions::offered(scan);
    let allowed = |a: &Action| matches!(a, Action::Reveal { .. }) || offered.contains(a);
    // all system jobs in this batch share one password prompt
    let admin: Vec<usize> = (0..actions.len()).filter(|&k| matches!(actions[k], Action::Admin { .. }) && allowed(&actions[k])).collect();
    let mut admin_res = actions::run_admin(&admin.iter().map(|&k| actions[k].clone()).collect::<Vec<_>>(), &home).into_iter();
    let admin_res: std::collections::HashMap<usize, Result<String, String>> = admin.iter().map(|&k| (k, admin_res.next().unwrap())).collect();
    let mut admin_res = admin_res;
    actions
        .into_iter()
        .enumerate()
        .map(|(k, a)| {
            let res = if let Some(r) = admin_res.remove(&k) {
                r
            } else if allowed(&a) {
                actions::run(&a, &home, login_path())
            } else {
                Err("Blocked: the last scan didn't offer this. Rescan and try again.".into())
            };
            let cmd = format!("{a:?}");
            match res {
                Ok(output) => Ran { cmd, ok: true, output },
                Err(output) => Ran { cmd, ok: false, output },
            }
        })
        .collect()
}

/// On-demand AI safety check with the person's own Claude Code or Codex login.
/// Read-only: the add-on being checked is untrusted text and may try to make the agent run things.
#[tauri::command]
async fn ai_review(tool: String, dir: Option<String>, prompt: String) -> Result<String, String> {
    let home = home_dir();
    let dir = dir.map(|d| d.replacen('~', &home, 1)).unwrap_or_else(|| home.clone());
    let script = match tool.as_str() {
        "claude" => "cd \"$1\" 2>/dev/null; claude -p \"$0\" --permission-mode plan --disallowedTools Bash,Edit,Write,NotebookEdit,WebFetch",
        "codex" => "cd \"$1\" 2>/dev/null; codex exec --skip-git-repo-check --sandbox read-only \"$0\"",
        _ => return Err("Unknown AI tool".into()),
    };
    let out = if cfg!(windows) {
        let bin = if tool == "claude" { "claude" } else { "codex" };
        let exe = which_tool(bin).ok_or(format!("{bin} isn't installed"))?;
        let args: Vec<&str> = if tool == "claude" { vec!["-p", &prompt, "--permission-mode", "plan", "--disallowedTools", "Bash,Edit,Write,NotebookEdit,WebFetch"] } else { vec!["exec", "--skip-git-repo-check", "--sandbox", "read-only", &prompt] };
        Command::new(exe).args(args).current_dir(&dir).output()
    } else { Command::new(shell()).args(["-lc", script, &prompt, &dir]).output() };
    let out = out.map_err(|e| e.to_string())?;
    if out.status.success() {
        Ok(String::from_utf8_lossy(&out.stdout).into_owned())
    } else {
        Err(format!("{} couldn't run the check: {}", tool, String::from_utf8_lossy(&out.stderr).chars().take(300).collect::<String>()))
    }
}

/// Files Sweepy may open: Markdown and JSON inside AI tool folders in your home folder.
/// Writing is for Markdown only (SKILL.md, agents, commands) and never through a link.
/// Settings files are changed only by `set_privacy_switch`, one known key at a time.
fn ai_file(path: &str, write: bool) -> Result<std::path::PathBuf, String> {
    let home = std::path::PathBuf::from(home_dir());
    let p = match path.strip_prefix("~/").or_else(|| path.strip_prefix("~\\")) { Some(rest) => home.join(rest), None => std::path::PathBuf::from(path) };
    let roots = [".claude", ".codex", ".gemini", ".cursor", ".kimi", ".agents", ".config/opencode", ".continue"];
    let inside = roots.iter().any(|r| p.starts_with(home.join(r)) && p != home.join(r));
    let ext = p.extension().and_then(|e| e.to_str()).unwrap_or("");
    let ok_ext = ext == "md" || (!write && ext == "json");
    let plain = p.is_absolute() && !p.components().any(|c| matches!(c, std::path::Component::ParentDir));
    if !inside || !ok_ext || !plain {
        return Err(if write { "Sweepy only edits Markdown files inside AI tool folders." } else { "Sweepy only opens Markdown and JSON files inside AI tool folders." }.into());
    }
    if write && std::fs::symlink_metadata(&p).map(|m| m.file_type().is_symlink()).unwrap_or(false) {
        return Err("That file is a link; edit the original instead.".into());
    }
    Ok(p)
}

#[tauri::command]
fn read_text(path: String) -> Result<String, String> {
    std::fs::read_to_string(ai_file(&path, false)?).map_err(|e| e.to_string())
}

/// Save an edited SKILL.md (or agent/command .md). Keeps the previous version as <file>.bak.
#[tauri::command]
fn write_text(path: String, content: String) -> Result<(), String> {
    let p = ai_file(&path, true)?;
    if p.exists() { std::fs::copy(&p, format!("{}.bak", p.display())).map_err(|e| e.to_string())?; }
    std::fs::write(&p, content).map_err(|e| e.to_string())
}

/// Privacy page switch: sharing on or off for one tool. Which file and key come from the last scan.
#[tauri::command]
fn set_privacy_switch(app: tauri::AppHandle, id: String, share: bool) -> Result<(), String> {
    let home = std::path::PathBuf::from(home_dir());
    let scan = load_scan(app).and_then(|t| serde_json::from_str(&t).ok()).unwrap_or(serde_json::Value::Null);
    privacy::set(&scan, &id, share, &home)
}

/// "Your own API key" scans: the key goes into the Keychain and never comes back to the page.
#[tauri::command]
fn ai_key_save(provider: String, key: String) -> Result<(), String> { aikey::save(&provider, &key) }
#[tauri::command]
fn ai_key_clear(provider: String) -> Result<(), String> { aikey::clear(&provider) }
#[tauri::command]
fn ai_key_status(provider: String) -> bool { aikey::has(&provider) }
#[tauri::command]
async fn ai_key_review(provider: String, model: String, prompt: String) -> Result<String, String> { aikey::review(&provider, &model, &prompt) }

/// Updates: is a newer, signed Sweepy on sweepy.sh? (None when up to date or offline; never throws at the page)
#[tauri::command]
async fn update_check(app: tauri::AppHandle) -> Option<String> {
    use tauri_plugin_updater::UpdaterExt;
    app.updater().ok()?.check().await.ok()?.map(|u| u.version)
}

/// Download the update, check its signature against the key built into this app, install it and restart.
#[tauri::command]
async fn update_install(app: tauri::AppHandle) -> Result<(), String> {
    use tauri_plugin_updater::UpdaterExt;
    let update = app.updater().map_err(|e| e.to_string())?.check().await.map_err(|e| e.to_string())?.ok_or("Sweepy is up to date.")?;
    update.download_and_install(|_, _| {}, || {}).await.map_err(|e| e.to_string())?;
    app.restart();
}

/// Settings: open System Settings at Privacy & Security → Full Disk Access.
#[tauri::command]
fn open_full_disk_access() -> Result<(), String> {
    if !cfg!(target_os = "macos") { return Err("Only needed on a Mac.".into()) }
    Command::new("/usr/bin/open").arg("x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles").status().map(|_| ()).map_err(|e| e.to_string())
}

/// Privacy page "Check again": who AI apps talk to right now and every sharing switch (`sweepy-cli __scan --privacy`).
#[tauri::command]
async fn connections() -> Result<String, String> {
    let res = Command::new(sweepy_cli()?).args(["__scan", "--privacy"]).env("PATH", login_path()).output().map_err(|e| e.to_string())?;
    if res.status.success() { Ok(String::from_utf8_lossy(&res.stdout).into_owned()) } else { Err(String::from_utf8_lossy(&res.stderr).chars().take(300).collect()) }
}

/// `sweepy clean` in Terminal runs the app binary as `Sweepy --run-actions` with the chosen actions on stdin,
/// so the CLI uses exactly the app's checks. The scan is the one the app keeps (the CLI writes it there).
fn run_actions_headless() -> ! {
    use std::io::Read;
    let mut input = String::new();
    let _ = std::io::stdin().read_to_string(&mut input);
    let actions: Vec<Action> = match serde_json::from_str(&input) {
        Ok(a) => a,
        Err(e) => { eprintln!("Bad actions: {e}"); std::process::exit(2) }
    };
    let home = home_dir();
    let scan = std::fs::read_to_string(app_scan_path(&home))
        .ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or(serde_json::Value::Null);
    println!("{}", serde_json::to_string(&run_batch(&scan, actions)).unwrap_or_else(|_| "[]".into()));
    std::process::exit(0)
}

/// `sweepy privacy off <id>` in Terminal: the same typed switch the Privacy page uses (one known key in one known file,
/// a .bak kept), checked against the app's saved scan.
fn set_privacy_headless(id: &str, share: &str) -> ! {
    let home = home_dir();
    let scan = std::fs::read_to_string(app_scan_path(&home))
        .ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or(serde_json::Value::Null);
    match privacy::set(&scan, id, share == "on", std::path::Path::new(&home)) {
        Ok(()) => { println!("ok"); std::process::exit(0) }
        Err(e) => { eprintln!("{e}"); std::process::exit(1) }
    }
}

fn main() {
    let args: Vec<String> = std::env::args().collect();
    if args.get(1).map(String::as_str) == Some("--run-actions") {
        run_actions_headless();
    }
    if args.get(1).map(String::as_str) == Some("--set-privacy") && args.len() == 4 {
        set_privacy_headless(&args[2], &args[3]);
    }
    // Linux installs this app as /usr/bin/sweepy, so `sweepy …` typed in a terminal lands here: hand it to the CLI next to it.
    // The app menu starts it with no arguments and no terminal, so that still opens the window.
    #[cfg(target_os = "linux")]
    if args.len() > 1 || std::io::IsTerminal::is_terminal(&std::io::stdin()) {
        use std::os::unix::process::CommandExt;
        match sweepy_cli() {
            Ok(cli) => { let e = Command::new(cli).args(&args[1..]).exec(); eprintln!("{e}"); }
            Err(e) => eprintln!("{e}"),
        }
        std::process::exit(1);
    }
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![load_scan, rescan, run_actions, ai_review, read_text, write_text, set_privacy_switch, ai_key_save, ai_key_clear, ai_key_status, ai_key_review, open_full_disk_access, connections, cli_path, agent_add, update_check, update_install])
        .run(tauri::generate_context!())
        .expect("error while running Sweepy");
}

#[cfg(test)]
mod tests {
    use super::ai_file;

    #[test]
    fn write_text_is_for_markdown_in_ai_folders_only() {
        assert!(ai_file("~/.claude/skills/x/SKILL.md", true).is_ok());
        assert!(ai_file("~/.claude/agents/reviewer.md", true).is_ok());
        assert!(ai_file("~/.claude/settings.json", true).is_err(), "settings go through set_privacy_switch");
        assert!(ai_file("~/Library/Application Support/Code/User/settings.json", true).is_err());
        assert!(ai_file("~/.zshrc", true).is_err());
        assert!(ai_file("~/.claude/../.zshrc.md", true).is_err());
        assert!(ai_file("/etc/x.md", true).is_err());
        assert!(ai_file("~/.claude/settings.json", false).is_ok(), "reading JSON is fine");
        assert!(ai_file("~/.ssh/id_ed25519", false).is_err());
    }
}
