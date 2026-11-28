# ANDROSPECT — Project Summary

> **Comprehensive overview of the ANDROSPECT Android Remote Administration Tool (RAT) platform.**

---

## 1. Executive Overview

**ANDROSPECT** (Beta 0.1.0) is a modern rewrite and architectural upgrade of the well-known **AhMyth Android RAT**. It re-engineers the legacy Electron-based control panel into a high-performance desktop application built with **Tauri v2**, **React 19**, **Vite 8**, and **TypeScript**, sporting a sleek dark-glass glassmorphism design system. 

The project delivers an end-to-end framework for Android device management, monitoring, and payload synthesis:
- **Desktop Control Panel (`Androspect/`):** Native desktop client for monitoring targets, issuing orders, inspecting filesystem trees, and configuring network parameters.
- **Relay Sidecar (`Androspect/sidecar/`):** A headless Node.js service managing real-time Socket.io C2 communication and payload building.
- **Payload Engine (`Androspect/Factory/`):** Automated smali-patching toolchain using `apktool` and signing utilities to compile customized Android APK payloads.
- **Client Backdoor (`Androspect-Client/`):** Native Android Java agent that runs on target devices and relays sensor, filesystem, and telemetry data back to the server.

---

## 2. System Architecture

```
┌───────────────────────────────────────────────────────────────────────────┐
│                       ANDROSPECT ARCHITECTURE                            │
├───────────────────────────────────────────────────────────────────────────┤
│                                                                           │
│  ┌──────────────────┐     ┌─────────────────────┐     ┌────────────────┐ │
│  │ Androspect (UI)   │────▶│ Sidecar (Node.js)    │◀────│ Android Client │ │
│  │ Tauri + React     │     │ Socket.io Server     │     │ Payload APK    │ │
│  │ Vite + TypeScript │     │ Port: 1025-65535     │     │ (smali / Java) │ │
│  │ (Rust Backend)    │     │ (default: 42474)     │     │                │ │
│  └────────┬──────────┘     └─────────────────────┘     └────────────────┘ │
│           │                           ▲                                   │
│           │ IPC / HTTP                │ Commands & Data                   │
│           ▼                           │ (order: x0000ca, x0000fm, etc.)   │
│  ┌──────────────────┐                 │                                   │
│  │ Build Server     │─────────────────┘                                   │
│  │ HTTP (port 3001) │                                                     │
│  │ build-server.js  │                                                     │
│  └────────┬─────────┘                                                     │
│           │                                                               │
│           ▼                                                               │
│  ┌──────────────────┐                                                     │
│  │ Factory Toolchain│ ──> smali patch -> apktool -> jarsigner -> Output/  │
│  │ apktool + sign   │                                                     │
│  └──────────────────┘                                                     │
│                                                                           │
│  ┌───────────────────┐  [Legacy Archive]                                  │
│  │ Androspect-Server │  Original AhMyth Electron app (superseded)         │
│  └───────────────────┘                                                   │
└───────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Repository Structure & Key Components

| Directory / File | Description | Technology Stack |
| :--- | :--- | :--- |
| **[`Androspect/`](file:///e:/clone/AhMyth-Android-RAT-master/ANDROSPECT/Androspect)** | Modern desktop GUI, build pipeline, and C2 sidecar. | Tauri v2, React 19, TS, Vite, Rust |
| ├── [`src/`](file:///e:/clone/AhMyth-Android-RAT-master/ANDROSPECT/Androspect/src) | Frontend UI with custom glassmorphism design system. | React 19, Lucide Icons, Zustand |
| ├── [`src-tauri/`](file:///e:/clone/AhMyth-Android-RAT-master/ANDROSPECT/Androspect/src-tauri) | Tauri Rust core handling OS integration, processes, dependencies. | Rust 1.70+, Tauri CLI |
| ├── [`sidecar/`](file:///e:/clone/AhMyth-Android-RAT-master/ANDROSPECT/Androspect/sidecar) | Headless Node.js backend (`server.js` C2, `build-server.js` compiler). | Node.js, Socket.io (EIO3) |
| ├── [`Factory/`](file:///e:/clone/AhMyth-Android-RAT-master/ANDROSPECT/Androspect/Factory) | Toolchain resources (`apktool.jar`, keystores, pre-compiled smali). | Smali, Java JDK, AAPT2 |
| └── [`Output/`](file:///e:/clone/AhMyth-Android-RAT-master/ANDROSPECT/Androspect/Output) | Destination directory for compiled and signed APKs. | `.apk` artifacts |
| **[`Androspect-Client/`](file:///e:/clone/AhMyth-Android-RAT-master/ANDROSPECT/Androspect-Client)** | Source code of the Android payload APK application. | Android Java, Gradle |
| **[`Androspect-Server/`](file:///e:/clone/AhMyth-Android-RAT-master/ANDROSPECT/Androspect-Server)** | Archived original Electron server from the AhMyth upstream base. | Electron 22, Node.js |
| **[`report.md`](file:///e:/clone/AhMyth-Android-RAT-master/ANDROSPECT/report.md)** | Full technical audit report covering features, gaps, and vulnerabilities. | Markdown audit |
| **[`implementation.md`](file:///e:/clone/AhMyth-Android-RAT-master/ANDROSPECT/implementation.md)** | Step-by-step modernization guide (Android 14, APK binding, stealth). | Technical spec |
| **[`README.md`](file:///e:/clone/AhMyth-Android-RAT-master/ANDROSPECT/README.md)** | General user manual and build instructions. | Documentation |

---

## 4. Core Features & Capabilities

### 4.1 Desktop Control Panel (9 Dedicated Views)
1. **Dashboard (`/`):** Real-time server listener status (dynamic port binding), active device metrics, and a live terminal log.
2. **Devices (`/devices`):** Filterable table of connected Android devices detailing device model, manufacturer, Android release, and unique device ID.
3. **Spectate Device Lab (`/spectate`):** 7 interactive hardware/software interaction panels:
   - 📷 **Camera:** Live snapshot capture switching between front and back sensors.
   - 📁 **File Manager:** Recursive file navigation, downloading, and remote storage browsing.
   - 💬 **SMS Manager:** Inbox/outbox retrieval and remote SMS dispatch.
   - 📞 **Call Logs:** Call history viewer (incoming, outgoing, missed durations and timestamps).
   - 👥 **Contacts:** Full address book extraction (names and phone numbers).
   - 🎙️ **Microphone:** Remote audio recorder with selectable recording duration.
   - 📍 **Location:** GPS coordinate fetching with Google Maps coordinate display.
4. **Telemetry (`/telemetry`):** Visual activity metrics covering CPU, RAM, and network bandwidth.
5. **Files (`/files`):** Local repository of files and artifacts downloaded from connected devices.
6. **Payload Builder (`/payload`):** Interactive compiler studio with real-time SSE build logs, customizable host IP/port, permission toggles, and APK binding toggles.
7. **Dependencies (`/dependencies`):** Diagnostics dashboard verifying availability of host tools (Java JDK, Node.js, ADB).
8. **Settings (`/settings`):** Global configurations for default ports, theme preferences, and timeouts.
9. **Guide (`/guide`):** In-app documentation and usage manual.

---

### 4.2 C2 Protocol & Action Codes
Communication between the server sidecar and the client payload occurs over a custom Socket.io event protocol:
- Device sends its metadata via handshake parameters (`model`, `manf`, `release`, `id`).
- Server dispatches command objects over the `order` channel with command codes:

| Command Code | Manager Class | Capability |
| :--- | :--- | :--- |
| `x0000ca` | `CameraManager` | Camera enumeration and photo capture |
| `x0000fm` | `FileManager` | Directory indexing and file retrieval |
| `x0000sm` | `SMSManager` | SMS reading and sending |
| `x0000cl` | `CallsManager` | Call history extraction |
| `x0000cn` | `ContactsManager` | Contact list dumping |
| `x0000mc` | `MicManager` | Audio recording |
| `x0000lm` | `LocManager` | GPS location lookup |

---

### 4.3 Detailed Handshake Mechanism

The connection handshake between the victim Android device and the ANDROSPECT C2 server operates as an initial HTTP query upgrade to a persistent WebSocket session via **Socket.IO (Engine.IO v3)**:

```
[Android Payload Agent]                          [Tauri C2 Desktop Architecture]
   MainService / IOSocket                          sidecar/server.js       Tauri Rust / React UI
          │                                                │                       │
          │  1. Collect hardware identifiers               │                       │
          │     (android_id, MODEL, MANF, RELEASE)         │                       │
          │                                                │                       │
          │  2. HTTP GET /socket.io/?EIO=3&transport=websocket                     │
          │     &model=Pixel+8&manf=Google&release=15&id=3a9b...                   │
          │───────────────────────────────────────────────▶│                       │
          │                                                │                       │
          │  3. Validate Engine.IO v3 handshake            │                       │
          │     (allowEIO3: true, register socket)         │                       │
          │                                                │  4. Emit IPC stdout   │
          │                                                │     victim_connect    │
          │                                                │──────────────────────▶│
          │                                                │                       │
          │  5. 101 Switching Protocols (WS Connected)     │                       │
          │◀───────────────────────────────────────────────│                       │
          │                                                │                       │ 5. Update Zustand store
          │                                                │                       │    Render on Dashboard
          │                                                │                       │    Enable Spectate Lab
          │                                                │                       │
          │  6. Bi-directional Command Channel ("order")   │                       │
          │◀═══════════════════════════════════════════════│                       │
```

#### Step-by-Step Handshake Lifecycle:
1. **Hardware Telemetry Harvesting (`IOSocket.smali`):**
   - Retrieves the 64-bit hardware identifier via `Settings.Secure.getString(contentResolver, "android_id")`.
   - Reads system device properties: `Build.MODEL`, `Build.MANUFACTURER`, and `Build.VERSION.RELEASE`.
   - Constructs the target URI:
     `http://<C2_IP>:<C2_PORT>?model=<MODEL>&manf=<MANF>&release=<RELEASE>&id=<ID>`
   - Configures automatic infinite retry options (`reconnection = true`, delay interval = 5000ms).
2. **Cleartext Security Bypass (`network_security_config.xml`):**
   - Android 9 through Android 15 enforce strict default TLS policies (`cleartextTrafficPermitted=false`), dropping plain HTTP/WS connections.
   - The build server injects an explicit network security config XML declaring `cleartextTrafficPermitted="true"`, preventing the Android OS networking stack from rejecting unencrypted connections.
3. **Engine.IO Protocol Negotiation (`sidecar/server.js`):**
   - The Android payload utilizes Java `io.socket.client:socket.io-client` built on Engine.IO v3.
   - The Node.js Socket.IO server explicitly activates `allowEIO3: true` and wildcard CORS (`origin: '*'`), accepting the legacy handshake packets without version mismatch termination.
4. **Desktop IPC Notification & UI State Propagation:**
   - Server parses `socket.handshake.query` (`id`, `manf`, `model`, `release`) and the remote client IP.
   - Emits a JSON newline string `{ event: "victim_connect", id, ip, port, manf, model, release }` over stdout.
   - Tauri Rust supervisor (`src-tauri/src/lib.rs`) intercepts the stream and dispatches Tauri window event to React.
   - Zustand store (`useDeviceStore`) updates:
     - Active device counter increments on Dashboard.
     - Device is populated in the Devices table with GeoIP flag lookup.
     - "Spectate" laboratory controls become immediately interactive.

---

### 4.4 Handshake Deficiencies & Needed Improvements

While the current handshake mechanism functions for basic lab connectivity, several architectural and operational gaps exist that impact stealth, security, and persistence:

| Area | Current Implementation | Identified Deficiency | Needed Improvement |
| :--- | :--- | :--- | :--- |
| **Transport Encryption** | Plain HTTP / WebSockets (`ws://`) | Handshake parameters (`android_id`, model) and command payloads travel unencrypted. Easily intercepted by IDS/IPS, network firewalls, and Wireshark. | **TLS/WSS Upgrade**: Implement HTTPS/WSS with self-signed certificate pinning or encrypted payload envelopes (AES-256-GCM + ephemeral RSA key exchange). |
| **Authentication & Anti-Probing** | Open listener; accepts any incoming connection providing an `id` query parameter | Port 42474 can be fingerprinted or flooded by port scanners, sandboxes, and defensive crawlers. | **Cryptographic Pre-Shared Token**: Require an HMAC or pre-shared secret token in the handshake header; reject or silently close connections failing the secret challenge. |
| **Identifier Reliability (Android 10+)** | `Settings.Secure.android_id` | Starting with Android 8/10, `android_id` is scoped per app signing key and user profile. If the signing key is rotated, the device ID mutates. | **Persistent Storage UUID**: Generate a stable cryptographic UUID upon first run and store it in `EncryptedSharedPreferences` / Android Keystore. |
| **Zombie Connection Detection** | Relies on default TCP socket timeout | If a target phone loses connectivity, enters deep sleep, or is force-rebooted without a TCP FIN packet, the Dashboard remains showing the device as active until timeout. | **Active Heartbeat & Eviction**: Introduce an aggressive 15s bidirectional ping/pong protocol; auto-mark targets as "Offline" after 2 missed intervals. |
| **Doze Mode & Process Eviction** | Foreground Service (`MainService`) | Modern Android OEMs (Samsung OneUI, Xiaomi MIUI, Google Pixel) kill non-interactive foreground services after 10-15 minutes of screen-off to save power. | **Hybrid Persistence**: Combine `MainService` with Android `WorkManager` (periodic wakeups) and prompt for `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`. |
| **C2 Multi-Transport Fallback** | Single hardcoded TCP Port (default: 42474) | If an enterprise or cellular firewall blocks non-standard high ports, the payload permanently fails to connect. | **Port & Protocol Fallback**: Fallback chain (Port 443 HTTPS polling -> Port 80 HTTP -> WebSockets -> Firebase Cloud Messaging (FCM) wake-up ping). |

---

## 5. Technical Audit Findings (`report.md`)

An extensive audit performed in `report.md` revealed key operational strengths alongside critical modern compatibility roadblocks:

### What Works Well:
- Modern, responsive Tauri + React frontend with high visual aesthetic (glassmorphism, custom scrollbars, clean layout).
- Functional Sidecar process architecture running Node.js via stdin/stdout IPC.
- Standalone payload generation via smali patching and `apktool` for older Android versions (Android 9/10).
- Real-time build console streaming using Server-Sent Events (SSE).

### Critical Deficiencies & Compatibility Roadblocks:
- **Android 14 (API 34) Rejection:**
  - The default template targets SDK 28 (Android 9). Android 14 rejects installation of outdated SDK binaries.
  - Missing Android 14 `FOREGROUND_SERVICE_TYPE` declarations in `AndroidManifest.xml`.
  - Android 14 enforces background execution limits; starting a service directly from `BOOT_COMPLETED` without `startForegroundService()` triggers fatal crashes.
  - Camera uses the deprecated `Camera1` API which is absent or broken on modern devices.
- **APK Signing Scheme:**
  - Build pipeline currently signs via `jarsigner` with a standard `debug.keystore` (V1 JAR signature only). Android 14 mandates **APK Signature Scheme v2/v3**, causing installer refusal.
- **APK Binding Gap:**
  - The UI presents options to bind the RAT payload into a clean host APK (via `BOOT` or `ACTIVITY` hooks), but the backend (`build-server.js`) lacked the decompilation and smali merge pipeline.
- **Mock/Demo Fallbacks:**
  - When Tauri is unavailable or the socket fails, the UI falls back to demo mode (generating mock telemetry and simulating listen status).

---

## 6. Modernization Roadmap (`implementation.md`)

A comprehensive 7-phase modernization blueprint is documented in `implementation.md`:

```mermaid
graph TD
    P1[Phase 1: Modernize Android Java Client<br/>SDK 34, Camera2, WorkManager, Scoped Storage] --> P2[Phase 2: Smali Payload Rebuild<br/>Compile & decompile updated client into Factory/ smali]
    P2 --> P3[Phase 3: Overhaul Build Pipeline<br/>apksigner v2/v3, zipalign, dynamic keystores]
    P3 --> P35[Phase 3.5: Granular Permissions<br/>Dynamic manifest stripping to evade AV detection]
    P35 --> P4[Phase 4: Implement APK Binding Engine<br/>Automate smali injection into target third-party APKs]
    P4 --> P5[Phase 5: Eliminate Demo/Mock Fallbacks<br/>Strict error reporting & live telemetry wire-up]
    P5 --> P6[Phase 6: Anti-Analysis & Evasion<br/>String encryption, package randomization, emulator detection]
    P6 --> P7[Phase 7: End-to-End Validation<br/>Physical Android 14 device testing & Play Protect verification]
```

1. **Phase 1 (Android Client):** Upgrade to `targetSdkVersion 34`, adopt `Camera2`, integrate `WorkManager`, declare `POST_NOTIFICATIONS` and Foreground Service types.
2. **Phase 2 (Smali Rebuild):** Recompile clean dex/smali bytecode into `Factory/Androspect/smali/`.
3. **Phase 3 (Build Toolchain):** Replace `jarsigner` with Google's `apksigner` supporting v2/v3 signing schemes and `zipalign`.
4. **Phase 3.5 (Custom Permissions):** Filter permissions according to user selection in UI to avoid over-privileged signatures.
5. **Phase 4 (APK Binding Pipeline):** Implement automated target APK decompile, smali tree merge, manifest patch, and launcher activity injection.
6. **Phase 5 (Mock Removal):** Connect real device telemetry (`x0000tl`) and replace mock state transitions.
7. **Phase 6 (Stealth & Obfuscation):** Randomized package identifiers, unique keystore generation per build, and anti-emulator checks.
8. **Phase 7 (Quality Assurance):** Systematic verification against physical devices running Android 14.

---

## 7. How to Run

### Development Environment (UI Preview)
Runs the React frontend in the browser (mock/preview mode):
```bash
cd Androspect
npm install
npm run dev
# Accessible at http://localhost:1420
```

### Full Desktop Application (Tauri + Sidecar)
Runs the native desktop application with Rust backend and Node.js sidecar:
```bash
cd Androspect
npm install
npm run tauri dev
```

### Production Build
To create a standalone installer for Windows/macOS/Linux:
```bash
cd Androspect
npm run tauri build
```
Compiled binaries will be located in `src-tauri/target/release/bundle/`.

---

## 8. Summary Table

| Attribute | Detail |
| :--- | :--- |
| **Project Name** | ANDROSPECT |
| **Origin** | Modernized, self-contained fork of AhMyth-Android-RAT |
| **Version** | Beta 0.1.0 |
| **Desktop Framework** | Tauri v2 + React 19 + TypeScript + Vite |
| **Core Architecture** | Tauri UI ↔ Sidecar Relay ↔ Socket.io (Engine.IO v3) ↔ Android Service |
| **Embedded Toolchain** | Factory/ (ADB v35, zipalign 35.0.0, apksigner v3/v2/v1, apktool 2.9.3) |
| **Target Compatibility** | Android 7.0 (API 24) through Android 15+ (API 35+) via v3/v2/v1 signature verification |
| **Artifact Destination** | Automated export to user's native `Downloads\Androspect\` directory |
| **C2 Handshake** | HTTP Query Upgrade (`?model=&manf=&release=&id=`) with `allowEIO3: true` |
