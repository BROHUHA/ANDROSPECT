# Androspect

**Version:** Beta (latest)

Androspect is a modern Android Remote Administration Tool (RAT) consisting of:

- **Server (Control Panel):** A Tauri + React desktop application that manages connected clients, receives logs, and issues commands.
- **Client (Payload):** An Android APK backdoor that runs on the target device and communicates with the server.

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Installation Options](#installation-options)
   - [From Source](#from-source)
   - [From Pre‑built Binaries](#from-pre-built-binaries)
3. [Running the Server (Androspect)](#running-the-server)
4. [Generating a Payload APK](#generating-a-payload-apk)
   - [Simple Payload](#simple-payload)
   - [Binding to an Existing APK](#binding-to-an-existing-apk)
5. [Using the Control Panel](#using-the-control-panel)
6. [Common Commands & Features](#common-commands)
7. [Troubleshooting](#troubleshooting)
8. [Legal & Disclaimer](#legal-disclaimer)
9. [Contributing & Support](#contributing-support)

---

## Prerequisites

- **Node.js** (≥ 14) – required for the Electron server.
- **Java JDK** (≥ 8) – used by the built‑in APK toolchain.
- **Git** – to clone the repository.
- **npm** – comes with Node.js, used to install dependencies.
- **Optional:** `electron-builder` and `electron-packager` if you intend to create your own binaries.

---

## Installation Options

### From Source

1. **Clone the repository**
   ```bash
   git clone https://github.com/AhMyth/AhMyth-Android-RAT.git
   cd AhMyth-Android-RAT/Androspect
   ```
2. **Install dependencies**
   ```bash
   npm install
   ```
3. **Start the server UI**
   ```bash
   npm start
   ```
   This launches **Androspect** at `http://localhost:1420`.

### From Pre‑built Binaries

1. Download the latest release from the [GitHub Releases page](https://github.com/AhMyth/AhMyth-Android-RAT/releases).
2. Extract the archive and run `Androspect.exe` (Windows) or the corresponding binary for macOS/Linux.
3. Ensure **Java** is installed and added to your `PATH` – the binary will use it to build the payload.

---

## Running the Server (Androspect)

- Launch the application (`npm start` or the binary).
- The UI opens in your default browser at `http://localhost:1420`.
- You will see a **Terminal** pane, a **Device List**, and a **Configuration** sidebar.
- The server listens on **port 12345** by default (configurable in the UI).

---

## Generating a Payload APK

The UI provides a **Payload Builder** page (accessible from the sidebar). Follow the steps below:

### Simple Payload

1. Enter the **Server IP** and **Port** where the control panel is running.
2. Click **Build Payload**.
3. The generated APK is saved to:
   ```
   <project_root>/Androspect/Output/Androspect.s.apk
   ```
   This file can be installed on any Android device (enable **Unknown Sources**).

### Binding to an Existing APK

1. Enable **Bind with APK** toggle.
2. Click **Browse** and select the target APK you wish to inject the backdoor into.
3. Choose a **Bind Method** – `BOOT` (recommended) adds a boot‑receiver; `ACTIVITY` injects into the launcher activity.
4. Click **Build Payload**.
5. The tool de‑compiles the selected APK, injects the payload, rebuilds, and signs it. The final signed APK resides at:
   ```
   <project_root>/Androspect/Output/Androspect.s.apk
   ```

> **Note:** The original APK remains untouched; the output directory contains the modified version.

### Accessing the Built APK

The generated (signed) APK is placed in the project's `Androspect/Output` folder:

```
<project_root>/Androspect/Output/Androspect.s.apk
```

You can:

- **Copy to device manually:** Transfer the APK via USB, email, or any file‑sharing method, then install it on the target Android device (enable **Unknown Sources**).
- **Install via ADB:** Connect the device and run:
  ```bash
  adb install -r <project_root>/Androspect/Output/Androspect.s.apk
  ```
- **Verify installation:** Open the app on the device; it will automatically connect to the server if the IP/port match.

After installation, the payload will appear in the **Device List** of the Androspect UI.

---

## Using the Control Panel

- **Device List:** Shows connected victims with their IP, device model, and connection time.
- **Terminal:** Execute shell commands on the infected device in real time.
- **File Manager:** Browse, upload, and download files from the victim.
- **SMS/Call Logs:** View and send SMS, access call history.
- **Location:** Retrieve GPS coordinates of the device.
- **Camera & Mic:** Capture photos, record audio, and stream video.

All actions are logged in the terminal pane for audit purposes.

---

## Common Commands & Features

| Feature               | Description                                    |
|-----------------------|------------------------------------------------|
| `shell <cmd>`         | Run an arbitrary Android shell command.        |
| `sms send <num> <msg>`| Send an SMS to a phone number.                |
| `call <num>`          | Initiate a call (requires permission).        |
| `location`            | Retrieve current GPS location.                |
| `camera snap`         | Take a photo using the device camera.         |
| `mic record <sec>`    | Record audio for a given duration.            |
| `file upload <src>`   | Push a file from the server to the device.    |
| `file download <path>`| Pull a file from the device to the server.    |

---

## Troubleshooting

- **Server not connecting:** Verify that the target device and the server are on the same network and that no firewall blocks port `12345`.
- **APK fails to install:** Ensure the device allows installation from unknown sources. If signing fails, check that `java` is correctly set in the `PATH`.
- **Androspect crashes on start:** Delete `node_modules` and run `npm install` again. For Windows, run the batch file (`start.bat`) with administrative rights.
- **Missing permissions:** The payload requests required Android permissions at runtime. Grant them manually if the prompt is ignored.

---

## Legal & Disclaimer

> **I will not be responsible for any direct or indirect damage caused due to the usage of this tool.** It is provided strictly for **educational and research purposes**. Use it only on devices you own or have explicit permission to test.

---

## Contributing & Support

- **Issues:** Open a GitHub issue for bugs or feature requests.
- **Pull Requests:** Contributions are welcome – please follow the existing code style.
- **Community:** Follow the developer on Twitter: [@AhMythDev](https://twitter.com/AhMythDev).
- **Donations:** Support the project via Bitcoin – `1EVwLuwmbsEuej7qJnNquFeQJLsgd2b8Lq`.

---

*Enjoy exploring Androspect and stay safe!*
