# Androspect

**Version:** 0.1.0 (Beta)

Androspect is an Android device management and inspection suite built with:

- **Desktop App (`Androspect/`):** A Tauri v2 + React + TypeScript desktop interface with Node.js sidecar services (`build-server.js` on port `3001` and `server.js` on port `42474`).
- **Android Client (`Androspect-Client/`):** The Android client module (`androspect.mine.king.androspect`).

---

## Prerequisites

- **Node.js** (v18+ recommended) and **npm**
- **Java JDK** (JDK 11+ / 17+ recommended, used by `apktool.jar`, `keytool`, and `apksigner`)
- **Rust & Cargo** (required to build and run the Tauri desktop shell)
- **Android SDK Build-Tools / Platform-Tools** (`apksigner`, `adb` — can also be installed from the in-app **Dependencies** page)

---

## Installation & Running from Source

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
   Tauri automatically starts the Vite frontend (`http://localhost:1420`), the build server (`http://localhost:3001`), and the Socket.IO listener (`0.0.0.0:42474`).

4. **Build production installer**
   ```bash
   npm run tauri build
   ```

---

## Ports & Networking

| Service | Default Port | Purpose |
|---|---|---|
| Build Server (`sidecar/build-server.js`) | `3001` | Local HTTP/SSE API for APK building, patching, and signing |
| Listener (`sidecar/server.js`) | `42474` | Socket.IO server (`allowEIO3: true`) for incoming device connections |
| Vite Dev Server | `1420` | Development UI server |

- **LAN / Same Hotspot:** Use the **LAN** tab in Payload Builder to auto-detect your local IPv4 address.
- **Public / Remote Networks:** Use **Public IP** (with router port forwarding) or **Custom / DDNS** (with a tunnel).
- **Windows Firewall:** Androspect checks and configures inbound firewall rules for the active listener port and port `3001`.

---

## Building an APK

1. Open **Payload Builder** in the Androspect UI.
2. Select your network mode (**LAN**, **Public IP**, or **Custom / DDNS**) and verify the host IP and port (`42474` by default).
3. Choose **Standalone** or **Inject into existing APK** (`ACTIVITY` or `BOOT` bind method) and select the required permission modules.
4. Click **Build**. The signed output APK is saved to `Downloads/Androspect/`.

---

## Troubleshooting

- **Device not connecting:** Verify the device can reach `http://<server-ip>:42474/` in a browser, confirm Windows Firewall allows inbound TCP on the configured port, and make sure the installed app has been opened at least once on the device.
- **APK fails to install on Android 14–16:** Uninstall any previous conflicting package with the same package name, ensure `apksigner` (v2/v3 signing) is available in **Dependencies**, and prefer Standalone builds if a target APK uses `extractNativeLibs="false"`.
- **Antivirus blocks `classes.dex` during build:** Use the in-app Windows Defender exclusion helper or add an exclusion for `Androspect/Factory`.

---

## Disclaimer

This software is provided strictly for **educational, authorized testing, and research purposes**. Use it only on devices you own or have explicit permission to manage.
