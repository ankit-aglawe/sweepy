<div align="center">
  <img src="../.github/assets/logo.png" width="120" alt="Sweepy logo">
  <h1>Sweepy</h1>
  <p><b>AIコーディングツールの後片付けを、まるごと。</b></p>
  <p>Claude Code、Codex、Cursorや開発ツールが残していくもの（古いチャット、モデル、キャッシュ、Dockerデータ、忘れられた開発サーバー、危険なアドオン）を見つけ、あなたが指示したときだけ片付ける、Mac・Windows・Linux向けの無料アプリです。</p>
  <p>
    <a href="../README.md">English</a> · <a href="README.es.md">Español</a> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <b>日本語</b> · <a href="README.zh.md">简体中文</a> · <a href="README.ko.md">한국어</a>
  </p>
  <p>
    <a href="https://github.com/ankit-aglawe/sweepy/releases/latest"><img src="https://img.shields.io/github/v/release/ankit-aglawe/sweepy?style=flat-square&label=download&color=7b60ed" alt="Latest release"></a>
    <img src="https://img.shields.io/badge/macOS%20·%20Windows%20·%20Linux-555?style=flat-square" alt="macOS, Windows and Linux">
    <img src="https://img.shields.io/badge/telemetry-none-22c06b?style=flat-square" alt="No telemetry">
    <a href="../LICENSE"><img src="https://img.shields.io/github/license/ankit-aglawe/sweepy?style=flat-square" alt="MIT license"></a>
    <a href="https://github.com/ankit-aglawe/sweepy/stargazers"><img src="https://img.shields.io/github/stars/ankit-aglawe/sweepy?style=flat-square&color=fbd34d" alt="GitHub stars"></a>
  </p>
  <p>
    <a href="https://sweepy.sh/ja/download.html"><b>ダウンロード</b></a> · <a href="https://sweepy.sh/ja/">ウェブサイト</a> · <a href="https://sweepy.sh/demo.html?lang=ja">ライブデモを試す</a>
  </p>
</div>

<p align="center">
  <img src="../.github/assets/home.webp" alt="Sweepyのホーム画面：安全に空けられる34.2 GB、Docker、実行中の開発ツール、AIキャッシュ、アドオンをひと目で" width="900">
</p>

> [!TIP]
> Sweepyで空き容量が増えたら、ぜひ⭐**このリポジトリにスターを**お願いします。ほかの開発者に見つけてもらういちばん簡単な方法です。

## Sweepyが必要な理由

AIコーディングツールは後片付けをしません。チャットはずっと保存され、モデルはダウンロードされたまま、`npm install` のたびに `node_modules` が残り、何週間も前にチャットが起動した開発サーバーがまだ動いていることもよくあります。よく使うマシンでは、ディスクが数十GB、メモリが数GB埋まってしまいます。

Sweepyはそれを約1分ですべて見つけ、それぞれが何で、消すとどうなるかをわかりやすい言葉で伝え、あなたが選んだものだけを片付けます。

## 40秒で見る

https://github.com/user-attachments/assets/83cd5b42-0ac2-4d9d-a1b6-41d3f264f8cf

## 機能

<table>
  <tr>
    <td width="50%"><img src="../.github/assets/clean.gif" alt="スマートクリーンがワンクリックで34 GBを解放"></td>
    <td width="50%"><h3>スマートクリーン</h3>古いチャット、モデル、キャッシュ、Dockerの残りを1分で見つけます。安全なものはワンクリックで削除。残したいかもしれないものは、あなたが確認するまで待ちます。</td>
  </tr>
  <tr>
    <td><h3>忘れられた開発サーバー</h3>何週間も前に閉じたチャット、その開発サーバーはたぶんまだ動いています。SweepyはAIセッションが終わったプロセスを見つけ、使っているリソースを示し、停止します。</td>
    <td><img src="../.github/assets/sessions.gif" alt="残っていた開発サーバーを見つけて停止"></td>
  </tr>
  <tr>
    <td><img src="../.github/assets/addons.gif" alt="スキル、MCPサーバー、プラグインの警告サインをチェック"></td>
    <td><h3>スキルとMCPのチェック</h3>インストールしたスキル、MCPサーバー、プラグインをすべてチェック。平文のAPIキー、勝手にコマンドを実行するフック、起動のたびに新しいバージョンをダウンロードするサーバーなど、危険なものに印を付けます。</td>
  </tr>
  <tr>
    <td><h3>誰が聞いている？</h3>AIアプリが今どのサーバーと通信しているかを確認し、使用状況の統計やクラッシュレポートなど、共有しているものをオフにできます。</td>
    <td><img src="../.github/assets/privacy.gif" alt="AIアプリのネットワーク接続と共有スイッチ"></td>
  </tr>
  <tr>
    <td><img src="../.github/assets/hidden.gif" alt="DockerやVMディスク内の隠れた空き"></td>
    <td><h3>隠れたディスク容量</h3>DockerやVMディスク内の空き領域、忘れられたgit worktree、古いログやシミュレーター。作業中のものは必ず残します。</td>
  </tr>
</table>

**ほかにも：**

- **容量不足の警告。** バックグラウンドで静かにチェックし、空き容量が10 GBを切ったら一度だけお知らせします。
- **プロジェクト。** しばらく触っていないプロジェクトの `node_modules`、`target`、`.venv`、ビルドフォルダ。
- **自動起動とポート。** コンピュータと一緒に起動するものやポートを使っているサーバーを、ワンクリックで停止。
- **ターミナルとAIエージェント。** `sweepy` コマンドと読み取り専用のMCPサーバーで、Claude Code、Codex、Piがあなたと一緒に確認・計画できます。
- **7言語対応。** 英語、スペイン語、フランス語、ドイツ語、日本語、中国語、韓国語。ライトとダークのテーマ付き。

## インストール

| | ダウンロード | 動作環境 |
|---|---|---|
| **macOS** | [`.dmg`](https://github.com/ankit-aglawe/sweepy/releases/latest) | Apple Silicon（M1以降）、macOS 13以降 |
| **Windows** | [`setup.exe`](https://github.com/ankit-aglawe/sweepy/releases/latest) | Windows 10 / 11、64ビット、管理者権限は不要 |
| **Linux** | [`.deb` / `.rpm`](https://github.com/ankit-aglawe/sweepy/releases/latest) | x86_64 または ARM（Ubuntu、Debian、Fedora、openSUSE…） |

お使いのコンピュータに合ったファイルはこちらから： **[sweepy.sh/download](https://sweepy.sh/ja/download.html)**.

<details>
<summary><b>Macで初めて開くとき</b></summary>

SweepyはまだAppleの署名を受けていないため、初回はmacOSが確認を求めます。Sweepyを開いてから**システム設定 → プライバシーとセキュリティ**に進み、**このまま開く**をクリックしてください。macOS 13と14では、Sweepyを右クリックして**開く**を選ぶこともできます。

ゴミ箱やアプリ専用のキャッシュも数えるには、Sweepyで**アクセスを許可**をクリックし、フルディスクアクセスのリストでオンにしてください。Sweepyはサイズを読むだけで、あなたが指示するまで何も削除しません。
</details>

<details>
<summary><b>Windowsで初めて開くとき</b></summary>

Sweepyはまだコード署名されていないため、SmartScreenに「PCが保護されました」と表示されることがあります。**詳細情報**をクリックしてから、**実行**をクリックしてください。
</details>

<details>
<summary><b>Linux</b></summary>

```bash
sudo apt install ./Sweepy_*.deb     # Ubuntu, Debian, Mint, Pop!_OS
sudo dnf install ./Sweepy-*.rpm     # Fedora, openSUSE
```
</details>

アップデート：MacとWindowsでは、Sweepyはアプリ内で自動更新され、すべてのアップデートに署名があります。Linuxでは、新しいパッケージを同じ方法でインストールしてください。

## 私たちの約束

- **あなたのOKなしに消すものはありません。** 必ず先にプランを表示します。何を消すか、どれくらいの大きさか、その後どうなるか。
- **慎重な項目はゴミ箱へ。** だから元に戻せます。完全に消えるものは、クリックする前にそう表示します。
- **不安をあおりません。** 赤い警告も「あなたのコンピュータは危険です」もなし。各項目が何かをわかりやすく伝えます。
- **スキャン結果はあなたのコンピュータの中だけ。** アカウントなし、トラッキングなし、アップロードなし。
- **見つけたものだけを片付けます。** アプリは自分のスキャンで見つけた操作だけを実行し、任意のコマンドは実行しません。

## コマンドライン

```bash
sweepy scan        # 容量とメモリを使っているもの
sweepy processes   # チャット、開発サーバー、MCPサーバー。忘れられたものに印
sweepy audit       # 警告サインのあるスキル、MCPサーバー、プラグイン
sweepy clean       # 選んで、確認して、片付ける
sweepy privacy     # AIアプリの通信先と共有スイッチ
```

Linuxでは `sweepy` をすぐに使えます。MacとWindowsでは、Sweepyで**設定 → あなた向け → ターミナル**を開き、**セットアップをコピー**をクリックします。

**AIエージェント向け：** `sweepy mcp` は読み取り専用のMCPサーバーです。**設定 → AIエージェント向け**（Claude Code、Codex、Pi）から追加するか、手動で：

```bash
claude mcp add sweepy -- sweepy mcp
```

エージェントは確認と計画まで。削除には必ずあなたの操作が必要です。

## ソースからビルド

Node、Rust、[bun](https://bun.sh)が必要です。

```bash
cd app
npm install
npm test
npm run app            # Macアプリ（Apple Silicon）
./build-linux.sh       # DockerでLinuxの.debと.rpm（x86_64はamd64を追加）
```

`app/src-tauri` はデスクトップアプリ（Tauri、Rust）、`app/src` はUI、`app/scan.mjs` はスキャナー、`app/sweepy.mjs` はコマンドラインとMCPサーバーです。

## Sweepyを応援する

- ⭐ **このリポジトリにスターを。** もっと多くの開発者に届きます。
- シェアする：[Xに投稿](https://x.com/intent/tweet?text=Sweepy%20cleans%20up%20after%20Claude%20Code%2C%20Codex%2C%20Cursor%20and%20your%20dev%20tools.%20Free%20for%20Mac%2C%20Windows%20and%20Linux.&url=https%3A%2F%2Fsweepy.sh).
- バグを見つけた、または欲しい機能がある？ [Issueを作成](https://github.com/ankit-aglawe/sweepy/issues).
- [コーヒーをおごる](https://buymeacoffee.com/AnkitAI) ☕

## ライセンス

[MIT](../LICENSE) © Ankit Aglawe
