// Low-disk warning. Off until it's turned on in Settings. When on, Sweepy keeps a menu bar / tray icon after its
// window closes, checks free space on the home disk every 30 minutes and sends one notification when it drops below
// 10 GB. It warns again only after space has come back past 15 GB, so it never nags. Nothing leaves the computer.
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::time::Duration;
use tauri::{AppHandle, Manager};

pub const LOW: u64 = 10_000_000_000;

#[derive(Serialize, Deserialize, Default, Clone)]
#[serde(default)]
pub struct Prefs {
    pub on: bool,
    pub login: bool,
    /// the page's words for the notification and tray menu, in the person's language (English when empty)
    pub words: HashMap<String, String>,
}

fn file(app: &AppHandle) -> Option<std::path::PathBuf> { app.path().app_data_dir().ok().map(|d| d.join("watch.json")) }
pub fn prefs(app: &AppHandle) -> Prefs {
    file(app).and_then(|f| std::fs::read_to_string(f).ok()).and_then(|t| serde_json::from_str(&t).ok()).unwrap_or_default()
}
pub fn save(app: &AppHandle, p: &Prefs) -> Result<(), String> {
    let f = file(app).ok_or("No app data folder")?;
    if let Some(d) = f.parent() { std::fs::create_dir_all(d).map_err(|e| e.to_string())?; }
    std::fs::write(f, serde_json::to_string(p).map_err(|e| e.to_string())?).map_err(|e| e.to_string())
}

/// (free, total) bytes on the disk that holds the home folder
pub fn space() -> Option<(u64, u64)> {
    let h = crate::home_dir();
    Some((fs4::available_space(&h).ok()?, fs4::total_space(&h).ok()?))
}

/// One reading: true when it should notify. Warns once per dip below `low`; re-arms after free space passes 1.5 × low.
pub fn step(warned: &mut bool, free: u64, low: u64) -> bool {
    if free < low { return !std::mem::replace(warned, true) }
    if free > low + low / 2 { *warned = false; }
    false
}

fn gb(b: u64) -> String { format!("{:.1} GB", b as f64 / 1e9) }
fn word(p: &Prefs, k: &str, en: &str) -> String { p.words.get(k).filter(|s| !s.is_empty()).cloned().unwrap_or_else(|| en.into()) }

/// The checker thread: started once at launch, does nothing while the warning is off.
/// SWEEPY_LOW_GB and SWEEPY_WATCH_SECS change the limit and the interval (for trying it out).
pub fn start(app: AppHandle) {
    let env = |k: &str| std::env::var(k).ok().and_then(|v| v.parse::<f64>().ok());
    let low = env("SWEEPY_LOW_GB").map_or(LOW, |g| (g * 1e9) as u64);
    let every = env("SWEEPY_WATCH_SECS").map_or(1800, |s| s.max(5.0) as u64);
    std::thread::spawn(move || {
        let mut warned = false;
        std::thread::sleep(Duration::from_secs(every.min(60)));
        loop {
            let p = prefs(&app);
            if let (true, Some((free, _))) = (p.on, space()) {
                refresh_tray(&p, free);
                if step(&mut warned, free, low) { notify(&app, &p, free); }
            }
            std::thread::sleep(Duration::from_secs(every));
        }
    });
}

fn notify(app: &AppHandle, p: &Prefs, free: u64) {
    use tauri_plugin_notification::NotificationExt;
    let body = word(p, "body", "Only {n} left. Open Sweepy to see what you can clear.").replace("{n}", &gb(free));
    if let Err(e) = app.notification().builder().title(word(p, "title", "Disk space is low")).body(body).show() { eprintln!("low-disk notification: {e}"); }
}

// the free-space line of the tray menu, kept so a check only changes its text (a menu swapped while open loses clicks)
static STATUS: std::sync::Mutex<Option<tauri::menu::MenuItem<tauri::Wry>>> = std::sync::Mutex::new(None);
fn free_text(p: &Prefs, free: Option<u64>) -> String { free.map(|f| word(p, "free", "{n} free").replace("{n}", &gb(f))).unwrap_or_default() }

fn menu(app: &AppHandle, p: &Prefs) -> tauri::Result<tauri::menu::Menu<tauri::Wry>> {
    use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
    let status = MenuItem::with_id(app, "status", free_text(p, space().map(|s| s.0)), false, None::<&str>)?;
    let open = MenuItem::with_id(app, "open", word(p, "open", "Open Sweepy"), true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", word(p, "quit", "Quit Sweepy"), true, None::<&str>)?;
    let m = Menu::with_items(app, &[&status, &PredefinedMenuItem::separator(app)?, &open, &quit])?;
    *STATUS.lock().unwrap_or_else(|e| e.into_inner()) = Some(status);
    Ok(m)
}
fn refresh_tray(p: &Prefs, free: u64) {
    if let Some(s) = STATUS.lock().unwrap_or_else(|e| e.into_inner()).as_ref() { let _ = s.set_text(free_text(p, Some(free))); }
}

/// The menu bar / tray icon: there while the warning is on, so Sweepy can be opened or quit with its window closed.
/// On a Mac it's a one-colour template Mochi that macOS tints to match the menu bar; elsewhere the app icon.
pub fn tray(app: &AppHandle, on: bool) -> tauri::Result<()> {
    if !on { app.remove_tray_by_id("watch"); *STATUS.lock().unwrap_or_else(|e| e.into_inner()) = None; return Ok(()) }
    let p = prefs(app);
    if let Some(t) = app.tray_by_id("watch") { return t.set_menu(Some(menu(app, &p)?)) } // new words (language changed)
    let mut b = tauri::tray::TrayIconBuilder::with_id("watch")
        .tooltip("Sweepy")
        .menu(&menu(app, &p)?)
        .show_menu_on_left_click(true)
        .on_menu_event(|app, e| match e.id().as_ref() { "open" => crate::open_main(app), "quit" => app.exit(0), _ => {} });
    #[cfg(target_os = "macos")]
    { b = b.icon(tauri::image::Image::from_bytes(include_bytes!("../icons/tray-template.png"))?).icon_as_template(true); }
    #[cfg(not(target_os = "macos"))]
    if let Some(i) = app.default_window_icon() { b = b.icon(i.clone()); }
    b.build(app).map(|_| ())
}

#[cfg(test)]
mod tests {
    use super::step;
    const G: u64 = 1_000_000_000;
    #[test]
    fn warns_once_per_dip() {
        let mut w = false;
        assert!(!step(&mut w, 40 * G, 10 * G), "plenty of space: quiet");
        assert!(step(&mut w, 9 * G, 10 * G), "drops below 10 GB: warn");
        assert!(!step(&mut w, 8 * G, 10 * G), "still low: no second warning");
        assert!(!step(&mut w, 12 * G, 10 * G), "back over 10 GB but under 15: still no re-arm");
        assert!(!step(&mut w, 9 * G, 10 * G), "dips again before recovering: quiet");
        assert!(!step(&mut w, 16 * G, 10 * G), "recovered past 15 GB: re-armed, quiet");
        assert!(step(&mut w, 7 * G, 10 * G), "low again after recovering: warn");
    }
}
