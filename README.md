<div align="center">
  <img src="website/logo.png" alt="Androspect Logo" width="96" />
  <h1>Androspect</h1>
  <p><strong>Modern Android Telemetry, Device Management &amp; Automated APK Build Platform</strong></p>

  <p>
    <a href="https://github.com/BROHUHA/ANDROSPECT/releases/latest">
      <img src="https://img.shields.io/badge/release-v0.1.0-1cc8db?style=flat-square" alt="Release v0.1.0" />
    </a>
    <img src="https://img.shields.io/badge/platform-Windows%20x64-0d1117?style=flat-square" alt="Platform Windows x64" />
    <img src="https://img.shields.io/badge/tauri-v2-fbc02d?style=flat-square" alt="Tauri v2" />
    <img src="https://img.shields.io/badge/react-19-1cc8db?style=flat-square" alt="React 19" />
  </p>
</div>

---

## Overview

**Androspect** is a desktop platform built with **Tauri v2**, **React**, **TypeScript**, and **Node.js** sidecar services. It combines a native desktop control panel, real-time Socket.IO device telemetry, Windows Firewall automation, and an integrated APK synthesis and signing pipeline.

---

## Key Features

- **Native Desktop Shell (`Androspect/`):** Lightweight Rust/Tauri v2 backend with process supervision for local sidecar services.
- **Automated APK Build Pipeline (`sidecar/build-server.js`):** Streamed build progress over SSE (`http://localhost:3001`) with `apktool`, `zipalign`, and `apksigner` (v1/v2/v3 signing) plus `sign.jar` fallback.
- **Standalone & APK Binding Modes:** Build standalone Android packages (`Androspect-Client/`) or inject into existing APKs using `ACTIVITY` or `BOOT` entry hooks with granular permission selection.
- **Live Device Telemetry (`sidecar/server.js`):** Socket.IO listener (`0.0.0.0:42474`, `allowEIO3: true`) with real-time device status, file browsing, SMS/call/contact inspection, camera/mic capture, and location tracking.
- **Network & Firewall Automation:** Automatic LAN/WAN IP detection, dynamic port readiness checks (`check_firewall_ready`), and one-click Windows Firewall rule setup.

---

## Architecture

| Component | Path | Port | Description |
|---|---|---|---|
| **Desktop UI & Shell** | `Androspect/` | `1420` (dev) | Tauri v2 + React + TypeScript frontend and Rust supervisor |
| **Build Server** | `Androspect/sidecar/build-server.js` | `3001` | Local HTTP/SSE server for APK compilation, patching, and signing |
| **Telemetry Listener** | `Androspect/sidecar/server.js` | `42474` | Socket.IO server accepting incoming device connections |
| **Android Client** | `Androspect-Client/` | — | Android client source (`androspect.mine.king.androspect`) |
| **Landing Page** | `website/` | — | Static Vercel-ready web landing page |

---

## Prerequisites

- **Node.js** (v18+ recommended) and **npm**
- **Java JDK** (JDK 11+ / 17+ recommended, used by `apktool.jar`, `keytool`, and `apksigner`)
- **Rust & Cargo** (required only when building from source)
- **Android SDK Build-Tools / Platform-Tools** (`apksigner`, `adb` — can be installed from the in-app **Dependencies** page)

---

## Getting Started

### Option 1: Pre-built Windows Installer (Recommended)

1. Download the latest installer (`Androspect_0.1.0_x64-setup.exe` or `Androspect_0.1.0_x64_en-US.msi`) from the [Releases](https://github.com/BROHUHA/ANDROSPECT/releases/latest) page.
2. Ensure **Node.js** and **Java JDK** are installed on your system `PATH`.
3. Launch **Androspect**.

### Option 2: Run from Source

1. **Clone the repository**
   ```bash
   git clone https://github.com/BROHUHA/ANDROSPECT.git
   cd ANDROSPECT/Androspect
   ```

2. **Install frontend and sidecar dependencies**
   ```bash
   npm install
   cd sidecar
   npm install
   cd ..
   ```

3. **Run in development mode**
   ```bash
   npm run tauri dev
   ```
   Tauri automatically launches the Vite frontend (`http://localhost:1420`), build server (`http://localhost:3001`), and Socket.IO listener (`0.0.0.0:42474`).

4. **Build production installers**
   ```bash
   npm run tauri build
   ```

---

## Building & Connecting an APK

1. Open **Payload Builder** in the Androspect UI.
2. Select your network mode:
   - **LAN:** Best when the device and PC share the same Wi-Fi or mobile hotspot.
   - **Public IP:** For remote networks (requires router port forwarding on your listener port).
   - **Custom / DDNS:** For custom hostnames or tunnels.
3. Verify the host IP and listener port (`42474` by default).
4. Choose **Standalone** or **Inject into existing APK** (`ACTIVITY` or `BOOT`) and select the desired permission modules.
5. Click **Build**. Signed output APKs are saved to `Downloads/Androspect/`.

---

## Troubleshooting

- **Device not connecting:**
  - Confirm the device can reach `http://<server-ip>:42474/` in a mobile browser (it should return `{"status":"online","service":"androspect-c2"}`).
  - Verify Windows Firewall allows inbound TCP on the active listener port.
  - Open the installed app at least once on the Android device (newly sideloaded apps remain in a stopped state until launched).
- **APK fails to install on Android 14–16:**
  - Uninstall any existing app with the same package name (`INSTALL_FAILED_UPDATE_INCOMPATIBLE`).
  - Ensure `apksigner` (v2/v3 signing) is installed via the **Dependencies** page.
  - Use **Standalone** mode if a target APK uses `extractNativeLibs="false"`.
- **Antivirus flags `classes.dex` during compilation:**
  - Use the in-app Windows Defender exclusion helper or exclude `Androspect/Factory`.

---

## Disclaimer

This software is provided strictly for **educational, authorized testing, and security research purposes**. Use it only on devices you own or have explicit authorization to manage.
