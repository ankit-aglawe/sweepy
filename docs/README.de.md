<div align="center">
  <img src="../.github/assets/logo.png" width="120" alt="Sweepy logo">
  <h1>Sweepy</h1>
  <p><b>Deine KI-Coding-Tools, aufgeräumt.</b></p>
  <p>Eine kostenlose App für Mac, Windows und Linux, die findet, was Claude Code, Codex, Cursor und deine Dev-Tools zurücklassen (alte Chats, Modelle, Caches, Docker-Daten, vergessene Dev-Server, riskante Add-ons), und nur aufräumt, wenn du es sagst.</p>
  <p>
    <a href="../README.md">English</a> · <a href="README.es.md">Español</a> · <a href="README.fr.md">Français</a> · <b>Deutsch</b> · <a href="README.ja.md">日本語</a> · <a href="README.zh.md">简体中文</a> · <a href="README.ko.md">한국어</a>
  </p>
  <p>
    <a href="https://github.com/ankit-aglawe/sweepy/releases/latest"><img src="https://img.shields.io/github/v/release/ankit-aglawe/sweepy?style=flat-square&label=download&color=7b60ed" alt="Latest release"></a>
    <img src="https://img.shields.io/badge/macOS%20·%20Windows%20·%20Linux-555?style=flat-square" alt="macOS, Windows and Linux">
    <img src="https://img.shields.io/badge/telemetry-none-22c06b?style=flat-square" alt="No telemetry">
    <a href="../LICENSE"><img src="https://img.shields.io/github/license/ankit-aglawe/sweepy?style=flat-square" alt="MIT license"></a>
    <a href="https://github.com/ankit-aglawe/sweepy/stargazers"><img src="https://img.shields.io/github/stars/ankit-aglawe/sweepy?style=flat-square&color=fbd34d" alt="GitHub stars"></a>
  </p>
  <p>
    <a href="https://sweepy.sh/de/download.html"><b>Herunterladen</b></a> · <a href="https://sweepy.sh/de/">Website</a> · <a href="https://sweepy.sh/demo.html?lang=de">Live-Demo ausprobieren</a>
  </p>
</div>

<p align="center">
  <img src="../.github/assets/home.webp" alt="Startbildschirm von Sweepy: 34,2 GB sicher freizugeben, Docker, laufende Dev-Tools, KI-Caches und Add-ons auf einen Blick" width="900">
</p>

> [!TIP]
> Wenn Sweepy dir Platz verschafft, ⭐ **gib diesem Repo bitte einen Stern**. So finden andere Entwickler es am leichtesten.

## Warum Sweepy

KI-Coding-Tools räumen nie hinter sich auf. Jeder Chat wird für immer gespeichert, jedes Modell bleibt heruntergeladen, jedes `npm install` hinterlässt ein `node_modules`, und der Dev-Server, den ein Chat vor Wochen gestartet hat, läuft oft noch. Auf einem viel genutzten Rechner kommen so Dutzende Gigabyte Speicher und ein paar Gigabyte Arbeitsspeicher zusammen.

Sweepy findet all das in etwa einer Minute, erklärt in klaren Worten, was jedes Element ist und was passiert, wenn du es entfernst, und räumt nur auf, was du auswählst.

## In 40 Sekunden sehen

https://github.com/user-attachments/assets/83cd5b42-0ac2-4d9d-a1b6-41d3f264f8cf

## Funktionen

<table>
  <tr>
    <td width="50%"><img src="../.github/assets/clean.gif" alt="Smart Clean gibt mit einem Klick 34 GB frei"></td>
    <td width="50%"><h3>Smart Clean</h3>Alte Chats, Modelle, Caches und Docker-Reste, in einer Minute gefunden. Das Sichere geht mit einem Klick; was du vielleicht behalten willst, wartet, bis du es dir ansiehst.</td>
  </tr>
  <tr>
    <td><h3>Vergessene Dev-Server</h3>Einen Chat vor Wochen geschlossen? Sein Dev-Server läuft wahrscheinlich noch. Sweepy findet Prozesse, deren KI-Sitzung beendet ist, zeigt, was sie belegen, und stoppt sie.</td>
    <td><img src="../.github/assets/sessions.gif" alt="Übrig gebliebene Dev-Server gefunden und gestoppt"></td>
  </tr>
  <tr>
    <td><img src="../.github/assets/addons.gif" alt="Skills, MCP-Server und Plugins auf Warnzeichen geprüft"></td>
    <td><h3>Skill- und MCP-Check</h3>Jeder installierte Skill, MCP-Server und jedes Plugin, geprüft. Riskante werden markiert, etwa API-Schlüssel im Klartext, Hooks, die selbst Befehle ausführen, oder Server, die bei jedem Start eine neue Version laden.</td>
  </tr>
  <tr>
    <td><h3>Wer mithört</h3>Sieh, mit welchen Servern deine KI-Apps gerade sprechen, und schalte ab, was sie teilen, zum Beispiel Nutzungsstatistiken und Absturzberichte.</td>
    <td><img src="../.github/assets/privacy.gif" alt="Netzwerkverbindungen der KI-Apps und ihre Schalter zum Teilen von Daten"></td>
  </tr>
  <tr>
    <td><img src="../.github/assets/hidden.gif" alt="Versteckter Platz in Docker- und VM-Disks"></td>
    <td><h3>Versteckter Speicher</h3>Leerer Platz in Docker- und VM-Disks, vergessene Git-Worktrees, alte Logs und Simulatoren. Laufende Arbeit bleibt immer erhalten.</td>
  </tr>
</table>

**Außerdem:**

- **Warnung bei wenig Platz.** Eine leise Prüfung im Hintergrund und ein einziger Hinweis, wenn der freie Speicher unter 10 GB fällt.
- **Projekte.** `node_modules`, `target`, `.venv` und Build-Ordner in Projekten, die du länger nicht angefasst hast.
- **Autostart und Ports.** Was mit deinem Computer startet und Server, die Ports belegen, mit einem Klick gestoppt.
- **Terminal und KI-Agenten.** Ein `sweepy`-Befehl und ein MCP-Server nur zum Lesen, damit Claude Code, Codex oder Pi mit dir schauen und planen können.
- **7 Sprachen.** Englisch, Spanisch, Französisch, Deutsch, Japanisch, Chinesisch und Koreanisch, mit hellem und dunklem Design.

## Installation

| | Download | Voraussetzungen |
|---|---|---|
| **macOS** | [`.dmg`](https://github.com/ankit-aglawe/sweepy/releases/latest) | Apple Silicon (M1 oder neuer), macOS 13+ |
| **Windows** | [`setup.exe`](https://github.com/ankit-aglawe/sweepy/releases/latest) | Windows 10 oder 11, 64 Bit, ohne Administratorrechte |
| **Linux** | [`.deb` / `.rpm`](https://github.com/ankit-aglawe/sweepy/releases/latest) | x86_64 oder ARM (Ubuntu, Debian, Fedora, openSUSE…) |

Oder hol dir die passende Datei für deinen Computer auf **[sweepy.sh/download](https://sweepy.sh/de/download.html)**.

<details>
<summary><b>Erster Start auf dem Mac</b></summary>

Sweepy ist noch nicht von Apple signiert, daher fragt macOS beim ersten Mal nach. Öffne Sweepy, geh dann zu **Systemeinstellungen → Datenschutz & Sicherheit** und klick auf **Dennoch öffnen**. Unter macOS 13 und 14 kannst du Sweepy auch mit der rechten Maustaste anklicken und **Öffnen** wählen.

Damit Sweepy den Papierkorb und die eigenen Caches der Apps mitzählt, klick in Sweepy auf **Zugriff erlauben** und schalte es in der Liste Festplattenvollzugriff ein. Sweepy liest nur Größen und räumt nichts auf, bevor du es sagst.
</details>

<details>
<summary><b>Erster Start unter Windows</b></summary>

Sweepy ist noch nicht codesigniert, daher meldet SmartScreen vielleicht, dass es deinen PC geschützt hat. Klick auf **Weitere Informationen**, dann auf **Trotzdem ausführen**.
</details>

<details>
<summary><b>Linux</b></summary>

```bash
sudo apt install ./Sweepy_*.deb     # Ubuntu, Debian, Mint, Pop!_OS
sudo dnf install ./Sweepy-*.rpm     # Fedora, openSUSE
```
</details>

Updates: Auf Mac und Windows aktualisiert sich Sweepy direkt in der App, und jedes Update ist signiert. Unter Linux installierst du das neue Paket genauso wie das erste.

## Unser Versprechen

- **Nichts geht ohne dein OK.** Du siehst immer zuerst den Plan: was geht, wie groß es ist und was danach passiert.
- **Heikle Elemente kommen in den Papierkorb**, damit du sie zurückholen kannst. Was endgültig ist, wird vor deinem Klick als endgültig markiert.
- **Keine Panikmache.** Keine roten Alarme, kein "dein Computer ist in Gefahr". Jedes Element sagt in klaren Worten, was es ist.
- **Dein Scan bleibt auf deinem Computer.** Kein Konto, kein Tracking, kein Upload.
- **Es räumt nur auf, was es gefunden hat.** Die App führt nur die Aktionen aus ihrem eigenen Scan aus, nie beliebige Befehle.

## Kommandozeile

```bash
sweepy scan        # was Speicher und Arbeitsspeicher belegt
sweepy processes   # Chats, Dev-Server und MCP-Server; vergessene markiert
sweepy audit       # Skills, MCP-Server und Plugins mit Warnzeichen
sweepy clean       # auswählen, bestätigen, aufräumen
sweepy privacy     # mit wem KI-Apps sprechen, und die Schalter zum Teilen
```

Unter Linux läuft `sweepy` sofort. Auf Mac und Windows öffnest du in Sweepy **Einstellungen → Für dich → Terminal** und klickst auf **Einrichtung kopieren**.

**Für KI-Agenten:** `sweepy mcp` ist ein MCP-Server nur zum Lesen. Füge ihn unter **Einstellungen → Für KI-Agenten** hinzu (Claude Code, Codex und Pi) oder von Hand:

```bash
claude mcp add sweepy -- sweepy mcp
```

Agenten können schauen und planen; zum Aufräumen braucht es immer dich.

## Aus dem Quellcode bauen

Du brauchst Node, Rust und [bun](https://bun.sh).

```bash
cd app
npm install
npm test
npm run app            # Mac-App (Apple Silicon)
./build-linux.sh       # Linux-.deb und -.rpm in Docker (amd64 für x86_64 anhängen)
```

`app/src-tauri` ist die Desktop-App (Tauri, Rust), `app/src` die Oberfläche, `app/scan.mjs` der Scanner und `app/sweepy.mjs` die Kommandozeile und der MCP-Server.

## Sweepy unterstützen

- ⭐ **Gib diesem Repo einen Stern**, damit mehr Entwickler es finden.
- Teile es: [auf X posten](https://x.com/intent/tweet?text=Sweepy%20cleans%20up%20after%20Claude%20Code%2C%20Codex%2C%20Cursor%20and%20your%20dev%20tools.%20Free%20for%20Mac%2C%20Windows%20and%20Linux.&url=https%3A%2F%2Fsweepy.sh).
- Einen Fehler gefunden oder einen Wunsch? [Issue öffnen](https://github.com/ankit-aglawe/sweepy/issues).
- [Spendier mir einen Kaffee](https://buymeacoffee.com/AnkitAI) ☕

## Lizenz

[MIT](../LICENSE) © Ankit Aglawe
