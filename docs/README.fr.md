<div align="center">
  <img src="../.github/assets/logo.png" width="120" alt="Sweepy logo">
  <h1>Sweepy</h1>
  <p><b>Tes outils de code IA, bien rangés.</b></p>
  <p>Une app gratuite pour Mac, Windows et Linux qui trouve ce que laissent Claude Code, Codex, Cursor et tes outils de dev (vieux chats, modèles, caches, données Docker, serveurs de dev oubliés, extensions à risque) et ne nettoie que quand tu le dis.</p>
  <p>
    <a href="../README.md">English</a> · <a href="README.es.md">Español</a> · <b>Français</b> · <a href="README.de.md">Deutsch</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh.md">简体中文</a> · <a href="README.ko.md">한국어</a>
  </p>
  <p>
    <a href="https://github.com/ankit-aglawe/sweepy/releases/latest"><img src="https://img.shields.io/github/v/release/ankit-aglawe/sweepy?style=flat-square&label=download&color=7b60ed" alt="Latest release"></a>
    <img src="https://img.shields.io/badge/macOS%20·%20Windows%20·%20Linux-555?style=flat-square" alt="macOS, Windows and Linux">
    <img src="https://img.shields.io/badge/telemetry-none-22c06b?style=flat-square" alt="No telemetry">
    <a href="../LICENSE"><img src="https://img.shields.io/github/license/ankit-aglawe/sweepy?style=flat-square" alt="MIT license"></a>
    <a href="https://github.com/ankit-aglawe/sweepy/stargazers"><img src="https://img.shields.io/github/stars/ankit-aglawe/sweepy?style=flat-square&color=fbd34d" alt="GitHub stars"></a>
  </p>
  <p>
    <a href="https://sweepy.sh/fr/download.html"><b>Télécharger</b></a> · <a href="https://sweepy.sh/fr/">Site web</a> · <a href="https://sweepy.sh/demo.html?lang=fr">Essayer la démo en direct</a>
  </p>
</div>

<p align="center">
  <img src="../.github/assets/home.webp" alt="Écran d’accueil de Sweepy : 34,2 Go libérables sans risque, Docker, outils de dev en cours, caches IA et extensions en un coup d’œil" width="900">
</p>

> [!TIP]
> Si Sweepy te libère de la place, ⭐ **mets une étoile à ce dépôt**. C’est le moyen le plus simple d’aider d’autres développeurs à le trouver.

## Pourquoi Sweepy

Les outils de code IA ne rangent jamais derrière eux. Chaque chat est gardé pour toujours, chaque modèle reste téléchargé, chaque `npm install` laisse un `node_modules`, et le serveur de dev lancé par un chat il y a des semaines tourne souvent encore. Sur une machine bien utilisée, ça fait des dizaines de gigaoctets et quelques gigaoctets de mémoire.

Sweepy trouve tout ça en une minute environ, explique en mots simples ce qu’est chaque élément et ce qui se passe si tu le supprimes, et ne nettoie que ce que tu choisis.

## À voir en 40 secondes

https://github.com/user-attachments/assets/5678f6de-7e1a-4a47-9027-8efd737a84d3

## Fonctionnalités

<table>
  <tr>
    <td width="50%"><img src="../.github/assets/clean.gif" alt="Le nettoyage intelligent libère 34 Go en un clic"></td>
    <td width="50%"><h3>Nettoyage intelligent</h3>Vieux chats, modèles, caches et restes de Docker, trouvés en une minute. Ce qui est sûr part en un clic ; ce que tu pourrais vouloir garder attend que tu regardes.</td>
  </tr>
  <tr>
    <td><h3>Serveurs de dev oubliés</h3>Tu as fermé un chat il y a des semaines ? Son serveur de dev tourne sûrement encore. Sweepy trouve les processus dont la session IA est terminée, montre ce qu’ils utilisent et les arrête.</td>
    <td><img src="../.github/assets/sessions.gif" alt="Serveurs de dev restants trouvés et arrêtés"></td>
  </tr>
  <tr>
    <td><img src="../.github/assets/addons.gif" alt="Skills, serveurs MCP et plugins vérifiés pour repérer les signaux d’alerte"></td>
    <td><h3>Vérification des skills et MCP</h3>Chaque skill, serveur MCP et plugin installé, vérifié. Ceux qui posent risque sont signalés : clés d’API en clair, hooks qui lancent des commandes tout seuls ou serveurs qui téléchargent une nouvelle version à chaque démarrage.</td>
  </tr>
  <tr>
    <td><h3>Qui écoute</h3>Vois avec quels serveurs tes apps IA communiquent en ce moment, et coupe ce qu’elles partagent, comme les statistiques d’usage et les rapports de plantage.</td>
    <td><img src="../.github/assets/privacy.gif" alt="Connexions réseau des apps IA et leurs interrupteurs de partage"></td>
  </tr>
  <tr>
    <td><img src="../.github/assets/hidden.gif" alt="Espace caché dans les disques Docker et de machines virtuelles"></td>
    <td><h3>Espace disque caché</h3>Espace vide dans les disques Docker et de machines virtuelles, worktrees git oubliés, vieux journaux et simulateurs. Le travail en cours est toujours gardé.</td>
  </tr>
</table>

**Et aussi :**

- **Alerte d’espace faible.** Une vérification discrète en arrière-plan, et une seule alerte quand l’espace libre passe sous 10 Go.
- **Projets.** `node_modules`, `target`, `.venv` et dossiers de build dans les projets que tu n’as pas touchés depuis un moment.
- **Démarrage et ports.** Ce qui se lance avec ton ordinateur et les serveurs qui occupent des ports, arrêtables en un clic.
- **Terminal et agents IA.** Une commande `sweepy`, et un serveur MCP en lecture seule pour que Claude Code, Codex ou Pi puissent regarder et planifier avec toi.
- **7 langues.** Anglais, espagnol, français, allemand, japonais, chinois et coréen, en thème clair ou sombre.

## Installation

| | Téléchargement | Configuration |
|---|---|---|
| **macOS** | [`.dmg`](https://github.com/ankit-aglawe/sweepy/releases/latest) | Apple Silicon (M1 ou plus récent), macOS 13+ |
| **Windows** | [`setup.exe`](https://github.com/ankit-aglawe/sweepy/releases/latest) | Windows 10 ou 11, 64 bits, sans droits administrateur |
| **Linux** | [`.deb` / `.rpm`](https://github.com/ankit-aglawe/sweepy/releases/latest) | x86_64 ou ARM (Ubuntu, Debian, Fedora, openSUSE…) |

Ou récupère le bon fichier pour ton ordinateur sur **[sweepy.sh/download](https://sweepy.sh/fr/download.html)**.

<details>
<summary><b>Premier lancement sur Mac</b></summary>

Sweepy n’est pas encore signé par Apple, donc macOS demande la première fois. Ouvre Sweepy, puis va dans **Réglages Système → Confidentialité et sécurité** et clique sur **Ouvrir quand même**. Sur macOS 13 et 14, tu peux aussi faire un clic droit sur Sweepy et choisir **Ouvrir**.

Pour compter la Corbeille et les caches propres aux apps, clique sur **Autoriser l’accès** dans Sweepy et active-le dans la liste Accès complet au disque. Sweepy ne lit que des tailles et ne nettoie rien sans ton accord.
</details>

<details>
<summary><b>Premier lancement sur Windows</b></summary>

Sweepy n’est pas encore signé, donc SmartScreen peut dire qu’il a protégé ton PC. Clique sur **Informations complémentaires**, puis sur **Exécuter quand même**.
</details>

<details>
<summary><b>Linux</b></summary>

```bash
sudo apt install ./Sweepy_*.deb     # Ubuntu, Debian, Mint, Pop!_OS
sudo dnf install ./Sweepy-*.rpm     # Fedora, openSUSE
```
</details>

Mises à jour : sur Mac et Windows, Sweepy se met à jour depuis l’app, et chaque mise à jour est signée. Sur Linux, installe le nouveau paquet de la même façon.

## Notre promesse

- **Rien ne part sans ton accord.** Tu vois toujours le plan d’abord : ce qui part, sa taille et ce qui se passe ensuite.
- **Les éléments délicats vont à la Corbeille**, pour que tu puisses les récupérer. Ce qui est définitif est indiqué comme tel avant que tu cliques.
- **Pas de peur pour vendre.** Pas d’alarmes rouges, pas de « ton ordinateur est en danger ». Chaque élément dit ce qu’il est en mots simples.
- **Ton analyse reste sur ton ordinateur.** Pas de compte, pas de pistage, pas d’envoi.
- **Il ne nettoie que ce qu’il a trouvé.** L’app n’exécute que les actions de sa propre analyse, jamais des commandes quelconques.

## Ligne de commande

```bash
sweepy scan        # ce qui prend de la place et de la mémoire
sweepy processes   # chats, serveurs de dev et MCP ; les oubliés sont signalés
sweepy audit       # skills, serveurs MCP et plugins avec signaux d’alerte
sweepy clean       # choisir, confirmer, nettoyer
sweepy privacy     # à qui parlent les apps IA, et les interrupteurs de partage
```

Sur Linux, `sweepy` marche tout de suite. Sur Mac et Windows, ouvre **Réglages → Pour toi → Terminal** dans Sweepy et clique sur **Copier l’installation**.

**Pour les agents IA :** `sweepy mcp` est un serveur MCP en lecture seule. Ajoute-le dans **Réglages → Pour les agents IA** (Claude Code, Codex et Pi), ou à la main :

```bash
claude mcp add sweepy -- sweepy mcp
```

Les agents peuvent regarder et planifier ; le nettoyage passe toujours par toi.

## Compiler depuis les sources

Il faut Node, Rust et [bun](https://bun.sh).

```bash
cd app
npm install
npm test
npm run app            # app Mac (Apple Silicon)
./build-linux.sh       # .deb et .rpm Linux dans Docker (ajoute amd64 pour x86_64)
```

`app/src-tauri` est l’app de bureau (Tauri, Rust), `app/src` l’interface, `app/scan.mjs` l’analyseur et `app/sweepy.mjs` la ligne de commande et le serveur MCP.

## Soutenir Sweepy

- ⭐ **Mets une étoile à ce dépôt** pour que plus de développeurs le trouvent.
- Partage-le : [publier sur X](https://x.com/intent/tweet?text=Sweepy%20cleans%20up%20after%20Claude%20Code%2C%20Codex%2C%20Cursor%20and%20your%20dev%20tools.%20Free%20for%20Mac%2C%20Windows%20and%20Linux.&url=https%3A%2F%2Fsweepy.sh).
- Un bug ou une idée ? [Ouvre une issue](https://github.com/ankit-aglawe/sweepy/issues).
- [Offre-moi un café](https://buymeacoffee.com/AnkitAI) ☕

## Licence

[MIT](../LICENSE) © Ankit Aglawe
