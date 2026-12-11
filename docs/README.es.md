<div align="center">
  <img src="../.github/assets/logo.png" width="120" alt="Sweepy logo">
  <h1>Sweepy</h1>
  <p><b>Tus herramientas de IA para programar, ordenadas.</b></p>
  <p>Una app gratis para Mac, Windows y Linux que encuentra lo que dejan Claude Code, Codex, Cursor y tus herramientas de desarrollo (chats antiguos, modelos, cachés, datos de Docker, servidores de desarrollo olvidados, complementos arriesgados) y lo limpia solo cuando tú lo dices.</p>
  <p>
    <a href="../README.md">English</a> · <b>Español</b> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh.md">简体中文</a> · <a href="README.ko.md">한국어</a>
  </p>
  <p>
    <a href="https://github.com/ankit-aglawe/sweepy/releases/latest"><img src="https://img.shields.io/github/v/release/ankit-aglawe/sweepy?style=flat-square&label=download&color=7b60ed" alt="Latest release"></a>
    <img src="https://img.shields.io/badge/macOS%20·%20Windows%20·%20Linux-555?style=flat-square" alt="macOS, Windows and Linux">
    <img src="https://img.shields.io/badge/telemetry-none-22c06b?style=flat-square" alt="No telemetry">
    <a href="../LICENSE"><img src="https://img.shields.io/github/license/ankit-aglawe/sweepy?style=flat-square" alt="MIT license"></a>
    <a href="https://github.com/ankit-aglawe/sweepy/stargazers"><img src="https://img.shields.io/github/stars/ankit-aglawe/sweepy?style=flat-square&color=fbd34d" alt="GitHub stars"></a>
  </p>
  <p>
    <a href="https://sweepy.sh/es/download.html"><b>Descargar</b></a> · <a href="https://sweepy.sh/es/">Web</a> · <a href="https://sweepy.sh/demo.html?lang=es">Prueba la demo en vivo</a>
  </p>
</div>

<p align="center">
  <img src="../.github/assets/home.webp" alt="Pantalla de inicio de Sweepy: 34,2 GB que se pueden liberar con seguridad, Docker, herramientas en marcha, cachés de IA y complementos de un vistazo" width="900">
</p>

> [!TIP]
> Si Sweepy te libera espacio, por favor ⭐ **dale una estrella a este repositorio**. Es la forma más fácil de ayudar a que otros desarrolladores lo encuentren.

## Por qué Sweepy

Las herramientas de IA para programar nunca limpian lo que dejan. Cada chat se guarda para siempre, cada modelo sigue descargado, cada `npm install` deja una carpeta `node_modules`, y el servidor de desarrollo que abrió un chat hace semanas a menudo sigue en marcha. En un equipo con mucho uso eso suma decenas de gigabytes y unos cuantos gigabytes de memoria.

Sweepy lo encuentra todo en un minuto, te explica con palabras claras qué es cada cosa y qué pasa si la quitas, y limpia solo lo que tú eliges.

## Míralo en 40 segundos

https://github.com/user-attachments/assets/83cd5b42-0ac2-4d9d-a1b6-41d3f264f8cf

## Funciones

<table>
  <tr>
    <td width="50%"><img src="../.github/assets/clean.gif" alt="Limpieza inteligente libera 34 GB con un clic"></td>
    <td width="50%"><h3>Limpieza inteligente</h3>Chats antiguos, modelos, cachés y restos de Docker, encontrados en un minuto. Lo seguro se va con un clic; lo que quizá quieras conservar espera a que lo revises.</td>
  </tr>
  <tr>
    <td><h3>Servidores olvidados</h3>¿Cerraste un chat hace semanas? Su servidor de desarrollo probablemente sigue en marcha. Sweepy encuentra los procesos cuya sesión de IA ya terminó, muestra lo que usan y los detiene.</td>
    <td><img src="../.github/assets/sessions.gif" alt="Servidores de desarrollo sobrantes encontrados y detenidos"></td>
  </tr>
  <tr>
    <td><img src="../.github/assets/addons.gif" alt="Skills, servidores MCP y plugins revisados en busca de señales de alerta"></td>
    <td><h3>Revisión de skills y MCP</h3>Cada skill, servidor MCP y plugin que instalaste, revisado. Los arriesgados se marcan: claves de API en texto plano, hooks que ejecutan comandos por su cuenta o servidores que descargan una versión nueva en cada inicio.</td>
  </tr>
  <tr>
    <td><h3>Quién escucha</h3>Mira con qué servidores hablan tus apps de IA ahora mismo y desactiva lo que comparten, como estadísticas de uso e informes de errores.</td>
    <td><img src="../.github/assets/privacy.gif" alt="Conexiones de red de las apps de IA y sus interruptores para compartir datos"></td>
  </tr>
  <tr>
    <td><img src="../.github/assets/hidden.gif" alt="Espacio oculto dentro de discos de Docker y de máquinas virtuales"></td>
    <td><h3>Espacio oculto en disco</h3>Espacio vacío dentro de discos de Docker y de máquinas virtuales, worktrees de git olvidados, registros antiguos y simuladores. El trabajo en curso siempre se conserva.</td>
  </tr>
</table>

**Y además:**

- **Aviso de poco espacio.** Una comprobación discreta en segundo plano y un solo aviso cuando el espacio libre baja de 10 GB.
- **Proyectos.** `node_modules`, `target`, `.venv` y carpetas de compilación en proyectos que no tocas desde hace tiempo.
- **Inicio y puertos.** Lo que arranca con tu equipo y los servidores que ocupan puertos, con un clic para detenerlos.
- **Terminal y agentes de IA.** Un comando `sweepy` y un servidor MCP de solo lectura para que Claude Code, Codex o Pi puedan mirar y planificar contigo.
- **7 idiomas.** Inglés, español, francés, alemán, japonés, chino y coreano, con tema claro y oscuro.

## Instalación

| | Descarga | Requisitos |
|---|---|---|
| **macOS** | [`.dmg`](https://github.com/ankit-aglawe/sweepy/releases/latest) | Apple Silicon (M1 o posterior), macOS 13+ |
| **Windows** | [`setup.exe`](https://github.com/ankit-aglawe/sweepy/releases/latest) | Windows 10 u 11, 64 bits, sin permisos de administrador |
| **Linux** | [`.deb` / `.rpm`](https://github.com/ankit-aglawe/sweepy/releases/latest) | x86_64 o ARM (Ubuntu, Debian, Fedora, openSUSE…) |

O descarga el archivo adecuado para tu equipo en **[sweepy.sh/download](https://sweepy.sh/es/download.html)**.

<details>
<summary><b>Primer inicio en Mac</b></summary>

Sweepy aún no está firmado por Apple, así que macOS pregunta la primera vez. Abre Sweepy, ve a **Ajustes del Sistema → Privacidad y seguridad** y haz clic en **Abrir igualmente**. En macOS 13 y 14 también puedes hacer clic derecho en Sweepy y elegir **Abrir**.

Para contar la Papelera y las cachés propias de las apps, haz clic en **Permitir acceso** en Sweepy y actívalo en la lista de acceso total al disco. Sweepy solo lee tamaños y no limpia nada hasta que tú lo digas.
</details>

<details>
<summary><b>Primer inicio en Windows</b></summary>

Sweepy aún no tiene firma de código, así que SmartScreen puede decir que protegió tu PC. Haz clic en **Más información** y luego en **Ejecutar de todas formas**.
</details>

<details>
<summary><b>Linux</b></summary>

```bash
sudo apt install ./Sweepy_*.deb     # Ubuntu, Debian, Mint, Pop!_OS
sudo dnf install ./Sweepy-*.rpm     # Fedora, openSUSE
```
</details>

Actualizaciones: en Mac y Windows, Sweepy se actualiza solo desde la app, y cada actualización está firmada. En Linux, instala el paquete nuevo de la misma forma.

## Nuestra promesa

- **Nada se borra sin tu OK.** Siempre ves el plan primero: qué se va, cuánto ocupa y qué pasa después.
- **Lo delicado va a la Papelera**, así puedes recuperarlo. Lo permanente se marca como permanente antes de que hagas clic.
- **Sin alarmismo.** Sin alarmas rojas ni "tu equipo está en peligro". Cada elemento dice qué es con palabras claras.
- **Tu escaneo se queda en tu equipo.** Sin cuenta, sin rastreo, sin subidas.
- **Solo limpia lo que encontró.** La app ejecuta solo las acciones de su propio escaneo, nunca comandos arbitrarios.

## Línea de comandos

```bash
sweepy scan        # qué ocupa espacio y memoria
sweepy processes   # chats, servidores de desarrollo y MCP; los olvidados, marcados
sweepy audit       # skills, servidores MCP y plugins con señales de alerta
sweepy clean       # elige, confirma, limpia
sweepy privacy     # con quién hablan las apps de IA y los interruptores para compartir
```

En Linux, `sweepy` funciona al instante. En Mac y Windows, abre **Ajustes → Para ti → Terminal** en Sweepy y haz clic en **Copiar instalación**.

**Para agentes de IA:** `sweepy mcp` es un servidor MCP de solo lectura. Añádelo en **Ajustes → Para agentes de IA** (Claude Code, Codex y Pi) o a mano:

```bash
claude mcp add sweepy -- sweepy mcp
```

Los agentes pueden mirar y planificar; limpiar siempre depende de ti.

## Compilar desde el código

Necesitas Node, Rust y [bun](https://bun.sh).

```bash
cd app
npm install
npm test
npm run app            # app de Mac (Apple Silicon)
./build-linux.sh       # .deb y .rpm de Linux en Docker (añade amd64 para x86_64)
```

`app/src-tauri` es la app de escritorio (Tauri, Rust), `app/src` la interfaz, `app/scan.mjs` el escáner y `app/sweepy.mjs` la línea de comandos y el servidor MCP.

## Apoya a Sweepy

- ⭐ **Dale una estrella a este repositorio** para que más desarrolladores lo encuentren.
- Compártelo: [publica en X](https://x.com/intent/tweet?text=Sweepy%20cleans%20up%20after%20Claude%20Code%2C%20Codex%2C%20Cursor%20and%20your%20dev%20tools.%20Free%20for%20Mac%2C%20Windows%20and%20Linux.&url=https%3A%2F%2Fsweepy.sh).
- ¿Encontraste un error o quieres algo? [Abre un issue](https://github.com/ankit-aglawe/sweepy/issues).
- [Invítame a un café](https://buymeacoffee.com/AnkitAI) ☕

## Licencia

[MIT](../LICENSE) © Ankit Aglawe
