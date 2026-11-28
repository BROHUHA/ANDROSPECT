import {
  BookOpen,
  TerminalSquare,
  Monitor,
  Eye,
  Wifi,
  Shield,
  Hammer,
  ChevronRight,
  ShieldAlert,
} from 'lucide-react';
import GlassCard from '../components/glass/GlassCard';
import { useState } from 'react';

const sections = [
  {
    title: 'Overview',
    icon: <BookOpen size={16} />,
    content: `Androspect is a modern Android security research and device administration platform rebuilt from the ground up with Tauri 2 (Rust), React 19, and a premium dark glass UI.

It provides complete feature parity with the original project while adding embedded dependency management, a terminal-first payload builder, modern Android 15+ v3/v2/v1 signing, and advanced telemetry monitoring.`,
  },
  {
    title: 'Prerequisites & Embedded Tools',
    icon: <Monitor size={16} />,
    content: `Androspect is designed to be fully self-contained. The core compilation and packaging tools are bundled directly with the application.

USER SYSTEM REQUIREMENTS:
• Java JDK 11+ (or JDK 17 / 21) : Required on the host machine to execute apktool and apksigner
• Node.js v20+ : Required on the host machine for the background sidecar servers

EMBEDDED FACTORY TOOLCHAIN (Pre-packaged):
• Android Platform Tools (ADB v35+)
• Android Build Tools (zipalign & apksigner.jar)
• Apktool v2.9.3 (AAPT2 compilation)

AUTOMATED OUTPUT DIRECTORY:
All synthesized APK artifacts are automatically saved directly to:
Downloads\\Androspect\\`,
  },
  {
    title: 'Quick Start',
    icon: <ChevronRight size={16} />,
    content: `1. Open the Dependencies page and verify Java and Node.js are detected.
2. Go to Dashboard and click "Listen" to start the socket.io C2 server (port 42474).
3. Open Payload Builder and click "Auto Host IP" or enter your server IP.
4. Select your desired permissions and click "Build Payload".
5. Click "Open in Explorer" to locate your signed APK in Downloads\\Androspect.
6. Deploy the APK to your test device (with authorization).
7. Connected devices appear in the Devices tab with full hardware telemetry.`,
  },
  {
    title: 'Building & Signing (Android 15+)',
    icon: <Hammer size={16} />,
    content: `The Payload Builder provides two deployment modes with automated modern signing:

1. STANDALONE PAYLOAD APK (Default):
Compiles a self-contained research APK. Androspect patches IOSocket.smali with your server IP/port, configures selected permissions in AndroidManifest.xml, and compiles resources with AAPT2.

2. BIND / INJECT INTO EXISTING APK:
Injects the payload engine directly into any legitimate third-party APK:
• On Boot Hook : Injects a BOOT_COMPLETED receiver so the payload starts upon system reboot.
• Activity Hook : Injects bytecode into the host app's launcher Activity.onCreate() method so the payload runs whenever the user launches the app.

MODERN SIGNING SCHEME (Android 15+ Compliant):
Legacy signing (jarsigner / sign.jar v1 only) fails on Android 14 and 15. Androspect automatically signs with apksigner using:
• Scheme v3 (Primary) : Full compliance with Android 9 through Android 15+
• Scheme v2 (Secondary) : Full compliance with Android 7 through 13
• Scheme v1 (Fallback) : Legacy JAR signature verification
• Min SDK Version : 24 (Android 7.0+)`,
  },
  {
    title: 'Antivirus & Troubleshooting',
    icon: <ShieldAlert size={16} />,
    content: `Because Androspect compiles Android remote management bytecode, Windows Defender or host Antivirus scanners may flag temporary build files.

COMMON ISSUE: "Operation did not complete because the file contains a virus"
During the "Building APK with apktool" step, apktool smalis the classes into classes.dex. Windows Real-Time Protection may intercept and quarantine classes.dex, resulting in a FileNotFoundException.

RECOMMENDED SOLUTION:
Add folder exclusions in your Antivirus settings (Windows Security -> Virus & threat protection settings -> Manage settings -> Exclusions):

1. Project Installation Folder:
   e.g., E:\\androspec backup\\ANDROSPECT\\

2. Target Output Folder:
   C:\\Users\\<Username>\\Downloads\\Androspect\\

STEALTH OPTIMIZATION:
Enable "Randomize Package Name" in the Payload Builder to rotate package identifiers and bypass simple static signature matching on Android devices.`,
  },
  {
    title: 'Connecting Devices',
    icon: <Wifi size={16} />,
    content: `Once a payload APK is installed and opened on the target device:

1. The device connects via socket.io client to your server IP:port.
2. The initial handshake transmits hardware model, Android release, battery level, and unique device UUID.
3. GeoIP lookup resolves country and network telemetry from the connection IP.
4. The device is registered in the live Devices database.
5. Native desktop notifications alert you to new client handshakes.`,
  },
  {
    title: 'Spectate / Lab Features',
    icon: <Eye size={16} />,
    content: `Click "Spectate" on any connected device to access 7 live lab features:

• Camera : Query front/back sensors, capture remote frames, save stills.
• Files : Full remote filesystem browser starting at /storage/emulated/0/ with single-click download.
• SMS : Read inbox/sent SMS threads, send SMS messages, export to CSV.
• Calls : Query call history (incoming, outgoing, missed), export to CSV.
• Contacts : Extract device address book with names and phone numbers.
• Microphone : Record custom duration audio clips with instant in-browser playback.
• Location : Real-time GPS coordinate extraction with interactive Leaflet map rendering.`,
  },
  {
    title: 'Terminal Output',
    icon: <TerminalSquare size={16} />,
    content: `The Payload Builder features a live terminal streaming server-sent events (SSE). Every stage (permission trimming, smali socket configuration, DEX smaling, AAPT2 compilation, zipalign 4-byte verification, and apksigner v3 telemetry) is displayed in real time with verbose diagnostics.`,
  },
  {
    title: 'Legal and Security',
    icon: <Shield size={16} />,
    content: `IMPORTANT: Androspect is for EDUCATIONAL and AUTHORIZED SECURITY AUDITING purposes only.

• Always obtain explicit written authorization before testing any device.
• Unauthorized access to computer or mobile systems is illegal under cybersecurity laws.
• The developers assume no liability for misuse or damages caused by this software.
• Use strictly within controlled test environments or authorized penetration testing engagements.`,
  },
];

export default function Guide() {
  const [activeSection, setActiveSection] = useState(0);

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <BookOpen size={22} />
          User Guide
        </div>
      </div>

      <div style={{ display: 'flex', gap: 16 }}>
        {/* Section Nav */}
        <div style={{ width: 240, minWidth: 240 }}>
          <GlassCard>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {sections.map((section, i) => (
                <div
                  key={i}
                  className={`nav-item ${activeSection === i ? 'active' : ''}`}
                  onClick={() => setActiveSection(i)}
                >
                  {section.icon}
                  <span>{section.title}</span>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>

        {/* Content */}
        <div style={{ flex: 1 }}>
          <GlassCard
            title={sections[activeSection].title}
            icon={sections[activeSection].icon}
          >
            <div style={{
              whiteSpace: 'pre-line',
              lineHeight: 1.8,
              fontSize: 13,
              color: 'var(--text-secondary)',
            }}>
              {sections[activeSection].content}
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}
