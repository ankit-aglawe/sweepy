<div align="center">
  <img src="../.github/assets/logo.png" width="120" alt="Sweepy logo">
  <h1>Sweepy</h1>
  <p><b>把你的 AI 编程工具收拾干净。</b></p>
  <p>一款适用于 Mac、Windows 和 Linux 的免费应用，找出 Claude Code、Codex、Cursor 和各种开发工具留下的东西（旧聊天记录、模型、缓存、Docker 数据、被遗忘的开发服务器、有风险的插件），只在你确认后才清理。</p>
  <p>
    <a href="../README.md">English</a> · <a href="README.es.md">Español</a> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <a href="README.ja.md">日本語</a> · <b>简体中文</b> · <a href="README.ko.md">한국어</a>
  </p>
  <p>
    <a href="https://github.com/ankit-aglawe/sweepy/releases/latest"><img src="https://img.shields.io/github/v/release/ankit-aglawe/sweepy?style=flat-square&label=download&color=7b60ed" alt="Latest release"></a>
    <img src="https://img.shields.io/badge/macOS%20·%20Windows%20·%20Linux-555?style=flat-square" alt="macOS, Windows and Linux">
    <img src="https://img.shields.io/badge/telemetry-none-22c06b?style=flat-square" alt="No telemetry">
    <a href="../LICENSE"><img src="https://img.shields.io/github/license/ankit-aglawe/sweepy?style=flat-square" alt="MIT license"></a>
    <a href="https://github.com/ankit-aglawe/sweepy/stargazers"><img src="https://img.shields.io/github/stars/ankit-aglawe/sweepy?style=flat-square&color=fbd34d" alt="GitHub stars"></a>
  </p>
  <p>
    <a href="https://sweepy.sh/zh/download.html"><b>下载</b></a> · <a href="https://sweepy.sh/zh/">官网</a> · <a href="https://sweepy.sh/demo.html?lang=zh">试试在线演示</a>
  </p>
</div>

<p align="center">
  <img src="../.github/assets/home.webp" alt="Sweepy 主界面：可安全释放 34.2 GB，Docker、正在运行的开发工具、AI 缓存和插件一目了然" width="900">
</p>

> [!TIP]
> 如果 Sweepy 帮你腾出了空间，请给这个仓库⭐**点个 Star**。这是帮助其他开发者发现它最简单的方式。

## 为什么需要 Sweepy

AI 编程工具从不收拾自己留下的东西。每段聊天都永久保存，每个模型都一直留在硬盘上，每次 `npm install` 都留下一个 `node_modules`，几周前某次聊天启动的开发服务器往往还在运行。在常用的电脑上，这些加起来能占掉几十 GB 磁盘和好几 GB 内存。

Sweepy 大约一分钟就能全部找出来，用通俗的话告诉你每一项是什么、删掉会怎样，并且只清理你选中的内容。

## 40 秒看懂

https://github.com/user-attachments/assets/83cd5b42-0ac2-4d9d-a1b6-41d3f264f8cf

## 功能

<table>
  <tr>
    <td width="50%"><img src="../.github/assets/clean.gif" alt="智能清理一键释放 34 GB"></td>
    <td width="50%"><h3>智能清理</h3>旧聊天记录、模型、缓存和 Docker 残留，一分钟内找到。安全的一键清理；你可能想保留的，会等你看过再说。</td>
  </tr>
  <tr>
    <td><h3>被遗忘的开发服务器</h3>几周前关掉的聊天？它启动的开发服务器很可能还在运行。Sweepy 会找出 AI 会话已经结束的进程，显示它们占用的资源，并帮你停止。</td>
    <td><img src="../.github/assets/sessions.gif" alt="找到并停止残留的开发服务器"></td>
  </tr>
  <tr>
    <td><img src="../.github/assets/addons.gif" alt="检查技能、MCP 服务器和插件的风险信号"></td>
    <td><h3>技能和 MCP 检查</h3>检查你安装的每个技能、MCP 服务器和插件，并标出有风险的：明文保存的 API 密钥、会自己运行命令的钩子，或每次启动都下载新版本的服务器。</td>
  </tr>
  <tr>
    <td><h3>谁在监听</h3>查看你的 AI 应用此刻正在和哪些服务器通信，并关闭它们分享的内容，比如使用统计和崩溃报告。</td>
    <td><img src="../.github/assets/privacy.gif" alt="AI 应用的网络连接和数据分享开关"></td>
  </tr>
  <tr>
    <td><img src="../.github/assets/hidden.gif" alt="Docker 和虚拟机磁盘里的隐藏空间"></td>
    <td><h3>隐藏的磁盘空间</h3>Docker 和虚拟机磁盘里的空闲空间、被遗忘的 git worktree、旧日志和模拟器。正在进行的工作始终保留。</td>
  </tr>
</table>

**另外还有：**

- **空间不足提醒。** 在后台安静检查，可用空间低于 10 GB 时只提醒一次。
- **项目。** 很久没动过的项目里的 `node_modules`、`target`、`.venv` 和构建文件夹。
- **开机启动和端口。** 随电脑启动的程序和占用端口的服务器，一键停止。
- **终端和 AI 智能体。** 一个 `sweepy` 命令，以及一个只读的 MCP 服务器，让 Claude Code、Codex 或 Pi 和你一起查看、制定计划。
- **7 种语言。** 英语、西班牙语、法语、德语、日语、中文和韩语，支持浅色和深色主题。

## 安装

| | 下载 | 系统要求 |
|---|---|---|
| **macOS** | [`.dmg`](https://github.com/ankit-aglawe/sweepy/releases/latest) | Apple Silicon（M1 或更新），macOS 13+ |
| **Windows** | [`setup.exe`](https://github.com/ankit-aglawe/sweepy/releases/latest) | Windows 10 或 11，64 位，无需管理员权限 |
| **Linux** | [`.deb` / `.rpm`](https://github.com/ankit-aglawe/sweepy/releases/latest) | x86_64 或 ARM（Ubuntu、Debian、Fedora、openSUSE…） |

也可以在这里下载适合你电脑的文件： **[sweepy.sh/download](https://sweepy.sh/zh/download.html)**.

<details>
<summary><b>在 Mac 上首次打开</b></summary>

Sweepy 还没有 Apple 签名，所以第一次打开时 macOS 会询问。先打开 Sweepy，再前往**系统设置 → 隐私与安全性**，点击**仍要打开**。在 macOS 13 和 14 上，也可以右键点击 Sweepy，然后选择**打开**。

如果想统计废纸篓和应用自己的缓存，在 Sweepy 里点击**允许访问**，然后在完全磁盘访问权限列表中打开它。Sweepy 只读取大小，你确认之前不会清理任何东西。
</details>

<details>
<summary><b>在 Windows 上首次打开</b></summary>

Sweepy 还没有代码签名，所以 SmartScreen 可能会提示“Windows 已保护你的电脑”。点击**更多信息**，然后点击**仍要运行**。
</details>

<details>
<summary><b>Linux</b></summary>

```bash
sudo apt install ./Sweepy_*.deb     # Ubuntu, Debian, Mint, Pop!_OS
sudo dnf install ./Sweepy-*.rpm     # Fedora, openSUSE
```
</details>

更新：在 Mac 和 Windows 上，Sweepy 会在应用内自动更新，每个更新都有签名。在 Linux 上，用同样的方式安装新的安装包即可。

## 我们的承诺

- **没有你的同意，什么都不会删。** 你总会先看到计划：删什么、有多大、之后会怎样。
- **需要谨慎的项目会移到废纸篓**，你随时可以放回去。永久删除的项目会在你点击前标明。
- **不制造焦虑。** 没有红色警报，没有“你的电脑有风险”。每一项都用通俗的话说明它是什么。
- **扫描结果只留在你的电脑上。** 无需账号，不追踪，不上传。
- **只清理它找到的东西。** 应用只执行自己扫描得出的操作，从不运行任意命令。

## 命令行

```bash
sweepy scan        # 什么在占用空间和内存
sweepy processes   # 聊天、开发服务器和 MCP 服务器；标出被遗忘的
sweepy audit       # 有风险信号的技能、MCP 服务器和插件
sweepy clean       # 选择、确认、清理
sweepy privacy     # AI 应用在和谁通信，以及数据分享开关
```

在 Linux 上，`sweepy` 装好就能用。在 Mac 和 Windows 上，打开 Sweepy 的**设置 → 给你 → 终端**，点击**复制安装命令**。

**给 AI 智能体：** `sweepy mcp` 是一个只读的 MCP 服务器。可以在**设置 → 给 AI 智能体**中添加（Claude Code、Codex 和 Pi），或者手动添加：

```bash
claude mcp add sweepy -- sweepy mcp
```

智能体可以查看和制定计划；清理始终要由你来确认。

## 从源码构建

需要 Node、Rust 和 [bun](https://bun.sh)。

```bash
cd app
npm install
npm test
npm run app            # Mac 应用（Apple Silicon）
./build-linux.sh       # 在 Docker 中构建 Linux 的 .deb 和 .rpm（x86_64 加上 amd64）
```

`app/src-tauri` 是桌面应用（Tauri、Rust），`app/src` 是界面，`app/scan.mjs` 是扫描器，`app/sweepy.mjs` 是命令行和 MCP 服务器。

## 支持 Sweepy

- ⭐ **给这个仓库点个 Star**，让更多开发者发现它。
- 分享它：[发到 X](https://x.com/intent/tweet?text=Sweepy%20cleans%20up%20after%20Claude%20Code%2C%20Codex%2C%20Cursor%20and%20your%20dev%20tools.%20Free%20for%20Mac%2C%20Windows%20and%20Linux.&url=https%3A%2F%2Fsweepy.sh).
- 发现了 bug 或想要新功能？[提交 Issue](https://github.com/ankit-aglawe/sweepy/issues).
- [请我喝杯咖啡](https://buymeacoffee.com/AnkitAI) ☕

## 许可证

[MIT](../LICENSE) © Ankit Aglawe
