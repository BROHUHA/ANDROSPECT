# Androspect -- Run Instructions

---

## Prerequisites

| Dependency | Version | Purpose |
|---|---|---|
| Node.js | v18+ | Frontend build, sidecar server |
| npm | v9+ | Package management |
| Rust | 1.70+ | Tauri backend (desktop build only) |
| Java JDK | 11+ | APK payload building (optional) |

---

## Quick Start (Browser Preview)

This runs the frontend only in your browser -- no Rust/Tauri required.

```bash
cd Androspect
npm install
npm run dev
```

Open **http://localhost:1420** in your browser.

> All pages, navigation, charts, and UI components work in browser mode.
> Features that require Tauri (file dialogs, shell commands, sidecar) will
> fall back to demo mode automatically.

---

## Full Desktop App (Tauri)

Requires Rust toolchain installed via [rustup](https://rustup.rs/).

```bash
cd Androspect
npm install
npm run tauri dev
```

This compiles the Rust backend and opens the native desktop window with:
- Frameless window with custom titlebar
- System dependency detection
- Sidecar process management
- Native file dialogs

---

## Production Build

```bash
cd Androspect
npm run tauri build
```

Output installers are placed in `src-tauri/target/release/bundle/`.

---

## Project Structure

```
Androspect/
  src/                    Frontend (React + TypeScript)
    components/           Reusable UI components
      glass/              GlassCard frosted containers
      layout/             Sidebar, Titlebar
      spectate/           7 device lab panels
      terminal/           LogTerminal component
    hooks/                useSocket (sidecar lifecycle)
    lib/                  protocol.ts (socket constants)
    pages/                9 routed pages
    store/                Zustand state stores
    styles/               Dark glass CSS design system
  src-tauri/              Rust backend
    src/lib.rs            Tauri commands
  sidecar/                Node.js socket.io server
    server.js             Androspect-compatible protocol
  Factory/                APK build tools (apktool, sign)
```

---

## Pages

| Route | Page | Description |
|---|---|---|
| `/` | Dashboard | Server controls, device stats, live log |
| `/devices` | Devices | Connected device table |
| `/spectate` | Spectate | 7-panel device lab (Camera, Files, SMS, Calls, Contacts, Mic, Location) |
| `/telemetry` | Telemetry | Live CPU, RAM, Network charts |
| `/files` | Files | Downloaded file manager |
| `/payload` | Payload Builder | Terminal-first APK build interface |
| `/settings` | Settings | App configuration |
| `/dependencies` | Dependencies | Dependency checker with auto-install |
| `/guide` | Guide | User documentation |

---

## Troubleshooting

**Port already in use**
```bash
npx kill-port 1420
npm run dev
```

**Rust compilation errors**
```bash
rustup update
cd src-tauri
cargo clean
cd ..
npm run tauri dev
```

**Node modules issues**
```bash
Remove-Item -Recurse -Force node_modules
npm install
```

**Vite pre-bundling warnings**
These are non-blocking. The app runs fine. Tauri plugin imports resolve
at runtime inside the desktop app.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Zustand, Recharts, Lucide Icons
- **Backend**: Rust (Tauri 2.x)
- **Sidecar**: Node.js + Socket.io (Androspect protocol compatible)
- **Styling**: Vanilla CSS dark glass design system
- **Fonts**: Inter, JetBrains Mono
