<div align="center">
  <img src="assets/readme/hero-banner.svg" alt="Androspect Animated Banner" width="100%" />

  <br /><br />

  <a href="https://androspect.vercel.app">
    <img src="https://img.shields.io/badge/Website-androspect.vercel.app-0c0c0e?style=for-the-badge&logo=vercel&logoColor=white" alt="Website" />
  </a>
  <a href="https://github.com/BROHUHA/ANDROSPECT/releases/latest">
    <img src="https://img.shields.io/badge/Release-v0.1.0-1CC8DB?style=for-the-badge&logo=github&logoColor=050507" alt="Release v0.1.0" />
  </a>
  <img src="https://img.shields.io/badge/Platform-Windows%20x64-0c0c0e?style=for-the-badge&logo=windows&logoColor=white" alt="Windows x64" />
  <img src="https://img.shields.io/badge/Tauri-v2-FBC02D?style=for-the-badge&logo=tauri&logoColor=050507" alt="Tauri v2" />
  <img src="https://img.shields.io/badge/React-19-1CC8DB?style=for-the-badge&logo=react&logoColor=050507" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-6-0c0c0e?style=for-the-badge&logo=typescript&logoColor=3178C6" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Node.js-Sidecar-0c0c0e?style=for-the-badge&logo=nodedotjs&logoColor=5FA04E" alt="Node.js" />

  <p align="center">
    <a href="#overview">Overview</a> •
    <a href="#capabilities">Capabilities</a> •
    <a href="#architecture">Architecture</a> •
    <a href="#getting-started">Getting Started</a> •
    <a href="#payload-studio--networking">Networking</a> •
    <a href="#troubleshooting">Troubleshooting</a>
  </p>
</div>

<img src="assets/readme/section-divider.svg" alt="" width="100%" />

## Overview

**Androspect** is a **Tauri v2 + React + TypeScript** desktop platform designed for **authorized Android security research, device telemetry, and automated APK build workflows**. It pairs a lightweight Rust process supervisor with Node.js sidecar services for real-time Socket.IO telemetry and streamed APK compilation, patching, and signing.

---

## Capabilities

| Module | Layer | Description |
| :--- | :--- | :--- |
| **Native Rust Supervisor** | `src-tauri` | Launches and monitors local sidecars (`build-server.js` & `server.js`), manages ports, and handles clean shutdown. |
| **Payload Studio** | `sidecar` | Real-time SSE build pipeline (`localhost:3001`) with `apktool`, `zipalign`, and `apksigner` (**v1 / v2 / v3** signing) + `sign.jar` fallback. |
| **Standalone & APK Binding** | `Factory` | Compile standalone APKs or inject into existing APKs via `ACTIVITY` or `BOOT` entry hooks with granular permission toggles. |
| **Firewall & Network Check** | `Windows` | Auto-detects active LAN/hotspot/WAN IPs, verifies Windows Firewall port rules (`check_firewall_ready`), and configures inbound rules cleanly. |
| **Live Device Telemetry** | `Socket.IO` | Listener (`0.0.0.0:42474`, `allowEIO3: true`) for device info, file browsing, SMS/calls/contacts, location, camera, and audio diagnostics. |
| **Dependency Manager** | `Toolchain` | Built-in checks and installers for Java JDK, Node.js, ADB (`platform-tools`), and Android `apksigner` (`build-tools`). |

<img src="assets/readme/section-divider.svg" alt="" width="100%" />

## Architecture

<div align="center">
  <img src="assets/readme/architecture-flow.svg" alt="Androspect Architecture Data Flow" width="100%" />
</div>

<br />

| Component | Path | Port | Protocol / Role |
| :--- | :--- | :---: | :--- |
| **Desktop UI & Shell** | `Androspect/src/` & `src-tauri/` | `1420` (dev) | React 19 Titanium HUD + Tauri v2 Rust backend |
| **APK Build Server** | `Androspect/sidecar/build-server.js` | `3001` | HTTP + SSE API for APK compilation, smali patching, and signing |
| **Telemetry Listener** | `Androspect/sidecar/server.js` | `42474` | Socket.IO server (`EIO3`) communicating with Tauri over JSON stdio |
| **Android Client** | `Androspect-Client/` | — | Android client module (`androspect.mine.king.androspect`) |
| **Web Landing Page** | `website/` | — | Responsive editorial site deployed at [androspect.vercel.app](https://androspect.vercel.app) |

<img src="assets/readme/section-divider.svg" alt="" width="100%" />

## Getting Started

### Option 1 — Pre-built Windows Installer (Recommended)

1. Download **`Androspect_0.1.0_x64-setup.exe`** (NSIS) or **`Androspect_0.1.0_x64_en-US.msi`** (MSI) from the [Latest Release](https://github.com/BROHUHA/ANDROSPECT/releases/latest).
2. Ensure **Node.js** (v18+) and **Java JDK** (JDK 11+ / 17+) are installed and available on your system `PATH`.
3. Launch **Androspect**.

### Option 2 — Build & Run from Source

```bash
# 1. Clone the repository
git clone https://github.com/BROHUHA/ANDROSPECT.git
cd ANDROSPECT/Androspect

# 2. Install frontend & sidecar dependencies
npm install
cd sidecar && npm install && cd ..

# 3. Run in development mode (launches Vite + Build Server + C2 Listener)
npm run tauri dev

# 4. Build production Windows installers (NSIS & MSI)
npm run tauri build
```

<details>
<summary><strong>Prerequisites Checklist</strong></summary>

- **Node.js** `>= 18` & `npm` — required for the frontend and both Node.js sidecars (`3001` & `42474`).
- **Java JDK** `>= 11` (17+ recommended) — required for `apktool.jar`, `keytool`, and `apksigner.jar`.
- **Rust & Cargo** — required only when compiling the Tauri shell from source.
- **Android SDK Build-Tools / Platform-Tools** — `apksigner` and `adb` (can also be installed from the in-app **Dependencies** page).

</details>

<img src="assets/readme/section-divider.svg" alt="" width="100%" />

## Payload Studio & Networking

1. Open **Payload Builder** in the desktop app.
2. Choose the network mode matching your test environment:
   - **LAN:** Best when your PC and Android device are on the **same Wi-Fi or mobile hotspot** (no router port forwarding required).
   - **Public IP:** For remote networks behind a router (requires forwarding TCP port `42474` to your PC's LAN IP).
   - **Custom / DDNS:** Ideal for custom domains or tunnels (e.g., `cloudflared`, `ngrok`, `pinggy`) when on CGNAT/mobile data.
3. Select **Standalone** or **Inject into existing APK** (`ACTIVITY` or `BOOT` hook) and choose your permission modules.
4. Click **Build** — Androspect verifies Windows Firewall rules and saves the signed APK to `Downloads/Androspect/`.

<img src="assets/readme/section-divider.svg" alt="" width="100%" />

## Troubleshooting

<details>
<summary><strong>Device installed the APK but does not connect to the server</strong></summary>

1. **Test reachability:** Open `http://<server-ip>:42474/` in the Android device's browser — it should return `{"status":"online","service":"androspect-c2","port":42474}`.
2. **Launch the app once:** Newly sideloaded Android apps stay in `FLAG_STOPPED_STATE` until manually opened at least once.
3. **Check bind method:** If you used `BOOT`, opening the app doesn't trigger `MainService` until reboot; use **ACTIVITY** or **Standalone** for immediate connection.
4. **Check Windows Firewall:** Ensure inbound TCP is allowed on your chosen listener port (`42474` by default).

</details>

<details>
<summary><strong>APK fails to install on Android 14 / 15 / 16</strong></summary>

- **`INSTALL_FAILED_UPDATE_INCOMPATIBLE`:** Uninstall any existing app on the phone with the same package name before installing.
- **`extractNativeLibs="false"` on bound APKs:** Android 15/16 devices with 16 KB page alignment may reject modified third-party native `.so` APKs; use **Standalone** mode instead.
- **Play Protect prompt:** Temporarily disable Play Protect scanning on your test device if it blocks unknown sideloaded builds.

</details>

<details>
<summary><strong>Windows Defender blocks <code>classes.dex</code> during APK compilation</strong></summary>

- Use the in-app **Windows Defender Exclusion** button or manually add an exclusion for `Androspect/Factory`.

</details>

<img src="assets/readme/section-divider.svg" alt="" width="100%" />

## Disclaimer

> This project is provided strictly for **educational, authorized testing, and security research purposes**. Use it only on devices you own or have explicit written authorization to test.

<div align="center">
  <sub>Built with <strong>Tauri v2</strong>, <strong>React</strong>, <strong>TypeScript</strong>, and <strong>Node.js</strong> • <a href="https://androspect.vercel.app">androspect.vercel.app</a></sub>
</div>
