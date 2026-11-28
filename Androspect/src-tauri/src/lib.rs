use serde::{Deserialize, Serialize};
use std::io::{BufRead, BufReader, Write};
use std::net::{SocketAddr, TcpStream, UdpSocket};
use std::path::PathBuf;
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, State};

// ---- Process Supervisor State ----

#[derive(Default)]
pub struct ProcessState {
    pub build_server: Mutex<Option<Child>>,
    pub c2_server: Mutex<Option<Child>>,
    pub c2_stdin: Mutex<Option<ChildStdin>>,
    pub c2_port: Mutex<u16>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ServicesStatus {
    pub build_server_running: bool,
    pub c2_server_running: bool,
    pub c2_port: u16,
}

// ---- Data Structures ----

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct NetworkInterfaceInfo {
    pub name: String,
    pub address: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct NetworkDetectionResult {
    pub ip: String,
    pub interface_name: String,
    pub interfaces: Vec<NetworkInterfaceInfo>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct DependencyStatus {
    pub name: String,
    pub detected: bool,
    pub version: Option<String>,
    pub path: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct SystemInfo {
    pub os: String,
    pub hostname: String,
}

// ---- Process Helper Functions ----

fn is_port_listening(port: u16) -> bool {
    TcpStream::connect_timeout(
        &SocketAddr::from(([127, 0, 0, 1], port)),
        Duration::from_millis(300),
    )
    .is_ok()
}

fn terminate_child(mut child: Child) {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let pid = child.id();
        let _ = Command::new("taskkill")
            .args(["/F", "/T", "/PID", &pid.to_string()])
            .creation_flags(CREATE_NO_WINDOW)
            .status();
    }
    let _ = child.kill();
}

fn resolve_script_path(app: &AppHandle, script_name: &str) -> Option<(PathBuf, PathBuf)> {
    let mut candidates = Vec::new();

    // 1. Current working directory
    if let Ok(cwd) = std::env::current_dir() {
        candidates.push(cwd);
    }

    // 2. Executable parent directories (walk up to 5 levels for target/release → project root)
    if let Ok(exe) = std::env::current_exe() {
        let mut current = exe.as_path();
        for _ in 0..5 {
            if let Some(parent) = current.parent() {
                candidates.push(parent.to_path_buf());
                current = parent;
            } else {
                break;
            }
        }
    }

    // 3. Tauri resource directory (for packaged MSI/NSIS installation)
    if let Ok(res_dir) = app.path().resource_dir() {
        candidates.push(res_dir);
    }

    for dir in candidates {
        // A. Standard layout: dir/sidecar/script.js
        let sidecar_script = dir.join("sidecar").join(script_name);
        if sidecar_script.exists() {
            return Some((sidecar_script, dir));
        }

        // B. Tauri v2 bundled resource layout with .. prefix: dir/_up_/sidecar/script.js
        let up_dir = dir.join("_up_");
        let up_script = up_dir.join("sidecar").join(script_name);
        if up_script.exists() {
            return Some((up_script, up_dir));
        }

        // C. Tauri resources nested subfolder: dir/resources/sidecar/script.js
        let res_dir = dir.join("resources");
        let res_script = res_dir.join("sidecar").join(script_name);
        if res_script.exists() {
            return Some((res_script, res_dir));
        }

        // D. Tauri resources _up_ subfolder: dir/resources/_up_/sidecar/script.js
        let res_up_dir = res_dir.join("_up_");
        let res_up_script = res_up_dir.join("sidecar").join(script_name);
        if res_up_script.exists() {
            return Some((res_up_script, res_up_dir));
        }

        // E. Direct script: dir/script.js
        let direct_script = dir.join(script_name);
        if direct_script.exists() {
            let parent = dir.parent().unwrap_or(&dir).to_path_buf();
            return Some((direct_script, parent));
        }
    }

    None
}

fn resolve_factory_dir(app: &AppHandle, work_dir: &PathBuf) -> Option<PathBuf> {
    let mut check_dirs = Vec::new();
    check_dirs.push(work_dir.clone());
    if let Ok(cwd) = std::env::current_dir() {
        check_dirs.push(cwd);
    }
    if let Ok(exe) = std::env::current_exe() {
        let mut current = exe.as_path();
        for _ in 0..5 {
            if let Some(parent) = current.parent() {
                check_dirs.push(parent.to_path_buf());
                current = parent;
            } else {
                break;
            }
        }
    }
    if let Ok(res_dir) = app.path().resource_dir() {
        check_dirs.push(res_dir);
    }

    for dir in check_dirs {
        // Direct Factory/
        let f1 = dir.join("Factory");
        if f1.exists() && f1.join("apktool.jar").exists() {
            return Some(f1);
        }
        // _up_/Factory/
        let f2 = dir.join("_up_").join("Factory");
        if f2.exists() && f2.join("apktool.jar").exists() {
            return Some(f2);
        }
        // resources/Factory/
        let f3 = dir.join("resources").join("Factory");
        if f3.exists() && f3.join("apktool.jar").exists() {
            return Some(f3);
        }
        // resources/_up_/Factory/
        let f4 = dir.join("resources").join("_up_").join("Factory");
        if f4.exists() && f4.join("apktool.jar").exists() {
            return Some(f4);
        }
    }
    None
}

fn get_node_binary() -> PathBuf {
    if let Ok(p) = which::which("node") {
        return p;
    }
    for cand in &[
        "C:\\Program Files\\nodejs\\node.exe",
        "C:\\Program Files (x86)\\nodejs\\node.exe",
    ] {
        let pb = PathBuf::from(cand);
        if pb.exists() {
            return pb;
        }
    }
    PathBuf::from("node")
}

fn ensure_build_server_running(app: &AppHandle, state: &ProcessState) {
    if is_port_listening(3001) {
        println!("[Androspect Supervisor] Build Server is already active on port 3001");
        return;
    }

    if let Some((script_path, work_dir)) = resolve_script_path(app, "build-server.js") {
        println!(
            "[Androspect Supervisor] Spawning Build Server: {:?} (cwd: {:?})",
            script_path, work_dir
        );

        let node_bin = get_node_binary();
        let mut cmd = Command::new(node_bin);
        cmd.arg(&script_path);
        cmd.current_dir(&work_dir);

        // Pass resolved Factory path so build-server.js never fails to find apktool/smali/keystore
        if let Some(factory_dir) = resolve_factory_dir(app, &work_dir) {
            println!(
                "[Androspect Supervisor] Resolved Factory directory: {:?}",
                factory_dir
            );
            cmd.env("FACTORY_DIR", &factory_dir);

            // Prepend bundled tools (platform-tools, build-tools) to PATH for the build server
            let platform_tools = factory_dir.join("platform-tools");
            let build_tools = factory_dir.join("build-tools").join("35.0.0");
            let mut prepended = String::new();
            if platform_tools.exists() {
                prepended.push_str(&platform_tools.to_string_lossy());
                prepended.push(';');
            }
            if build_tools.exists() {
                prepended.push_str(&build_tools.to_string_lossy());
                prepended.push(';');
            }
            if !prepended.is_empty() {
                if let Ok(sys_path) = std::env::var("PATH") {
                    prepended.push_str(&sys_path);
                    cmd.env("PATH", prepended);
                }
            }
        }

        if let Some(parent) = script_path.parent() {
            let nm = parent.join("node_modules");
            if nm.exists() {
                cmd.env("NODE_PATH", nm);
            }
        }

        cmd.stdin(Stdio::null());
        cmd.stdout(Stdio::piped());
        cmd.stderr(Stdio::piped());

        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x08000000;
            cmd.creation_flags(CREATE_NO_WINDOW);
        }

        match cmd.spawn() {
            Ok(mut child) => {
                if let Some(stdout) = child.stdout.take() {
                    std::thread::spawn(move || {
                        let reader = BufReader::new(stdout);
                        for line in reader.lines() {
                            if let Ok(l) = line {
                                println!("[Build Server] {}", l);
                            }
                        }
                    });
                }
                if let Some(stderr) = child.stderr.take() {
                    std::thread::spawn(move || {
                        let reader = BufReader::new(stderr);
                        for line in reader.lines() {
                            if let Ok(l) = line {
                                eprintln!("[Build Server ERR] {}", l);
                            }
                        }
                    });
                }
                if let Ok(mut lock) = state.build_server.lock() {
                    *lock = Some(child);
                }
                println!("[Androspect Supervisor] Build Server started successfully.");
            }
            Err(e) => {
                eprintln!("[Androspect Supervisor] Failed to spawn Build Server: {}", e);
            }
        }
    } else {
        eprintln!("[Androspect Supervisor] Could not locate sidecar/build-server.js");
    }
}

fn stop_c2_server_internal(state: &ProcessState) {
    if let Ok(mut lock) = state.c2_stdin.lock() {
        if let Some(mut stdin) = lock.take() {
            let _ = writeln!(stdin, "{{\"action\":\"stop\"}}");
            let _ = stdin.flush();
        }
    }
    if let Ok(mut lock) = state.c2_server.lock() {
        if let Some(child) = lock.take() {
            terminate_child(child);
        }
    }
}

fn stop_all_services(state: &ProcessState) {
    println!("[Androspect Supervisor] Cleaning up background processes...");
    if let Ok(mut lock) = state.build_server.lock() {
        if let Some(child) = lock.take() {
            terminate_child(child);
        }
    }
    stop_c2_server_internal(state);
    println!("[Androspect Supervisor] All background processes terminated cleanly.");
}

fn spawn_c2_server(app: &AppHandle, state: &ProcessState, port: u16) -> Result<(), String> {
    stop_c2_server_internal(state);

    if is_port_listening(port) {
        println!("[Androspect Supervisor] C2 Socket.io server already active on port {}", port);
        if let Ok(mut p_lock) = state.c2_port.lock() {
            *p_lock = port;
        }
        let _ = app.emit(
            "androspect-sidecar",
            serde_json::json!({
                "event": "server_started",
                "port": port
            })
            .to_string(),
        );
        return Ok(());
    }

    if let Some((script_path, work_dir)) = resolve_script_path(app, "server.js") {
        println!(
            "[Androspect Supervisor] Spawning C2 Socket.io Server: {:?} on port {} (cwd: {:?})",
            script_path, port, work_dir
        );

        let node_bin = get_node_binary();
        let mut cmd = Command::new(node_bin);
        cmd.arg(&script_path);
        cmd.arg(port.to_string());
        cmd.current_dir(&work_dir);

        if let Some(parent) = script_path.parent() {
            let nm = parent.join("node_modules");
            if nm.exists() {
                cmd.env("NODE_PATH", nm);
            }
        }
        cmd.stdin(Stdio::piped());
        cmd.stdout(Stdio::piped());
        cmd.stderr(Stdio::piped());

        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x08000000;
            cmd.creation_flags(CREATE_NO_WINDOW);
        }

        match cmd.spawn() {
            Ok(mut child) => {
                if let Some(stdin) = child.stdin.take() {
                    if let Ok(mut lock) = state.c2_stdin.lock() {
                        *lock = Some(stdin);
                    }
                }

                if let Some(stdout) = child.stdout.take() {
                    let app_clone = app.clone();
                    std::thread::spawn(move || {
                        let reader = BufReader::new(stdout);
                        for line in reader.lines() {
                            if let Ok(l) = line {
                                let trimmed = l.trim();
                                if !trimmed.is_empty() {
                                    let _ = app_clone.emit("androspect-sidecar", trimmed);
                                }
                            }
                        }
                    });
                }

                if let Ok(mut lock) = state.c2_server.lock() {
                    *lock = Some(child);
                }
                if let Ok(mut p_lock) = state.c2_port.lock() {
                    *p_lock = port;
                }
                Ok(())
            }
            Err(e) => Err(format!("Failed to spawn C2 Server: {}", e)),
        }
    } else {
        Err("Could not locate sidecar/server.js".to_string())
    }
}

// ---- Tauri Commands ----

#[tauri::command]
fn get_services_status(state: State<'_, ProcessState>) -> ServicesStatus {
    let port = state.c2_port.lock().map(|p| *p).unwrap_or(42474);
    ServicesStatus {
        build_server_running: is_port_listening(3001),
        c2_server_running: is_port_listening(port),
        c2_port: port,
    }
}

#[tauri::command]
fn start_c2_server(app: AppHandle, state: State<'_, ProcessState>, port: u16) -> Result<(), String> {
    spawn_c2_server(&app, &state, port)
}

#[tauri::command]
fn stop_c2_server(state: State<'_, ProcessState>) -> Result<(), String> {
    stop_c2_server_internal(&state);
    Ok(())
}

#[tauri::command]
fn send_c2_order(state: State<'_, ProcessState>, order_json: String) -> Result<(), String> {
    if let Ok(mut lock) = state.c2_stdin.lock() {
        if let Some(ref mut stdin) = *lock {
            writeln!(stdin, "{}", order_json).map_err(|e| e.to_string())?;
            stdin.flush().map_err(|e| e.to_string())?;
            return Ok(());
        }
    }
    Err("C2 server process stdin is not active".to_string())
}

#[tauri::command]
fn restart_build_server(app: AppHandle, state: State<'_, ProcessState>) -> Result<(), String> {
    if let Ok(mut lock) = state.build_server.lock() {
        if let Some(child) = lock.take() {
            terminate_child(child);
        }
    }
    ensure_build_server_running(&app, &state);
    Ok(())
}

/// Check if a dependency is available on the system
#[tauri::command]
fn check_dependency(app: AppHandle, name: &str) -> DependencyStatus {
    match name {
        "java" => {
            let output = Command::new("java").arg("-version").output();
            match output {
                Ok(out) => {
                    let stderr = String::from_utf8_lossy(&out.stderr);
                    let version = stderr.lines().next().map(|l| l.to_string());
                    DependencyStatus {
                        name: "Java JDK".to_string(),
                        detected: out.status.success(),
                        version,
                        path: which::which("java").ok().map(|p| p.to_string_lossy().to_string()),
                    }
                }
                Err(_) => DependencyStatus {
                    name: "Java JDK".to_string(),
                    detected: false,
                    version: None,
                    path: None,
                },
            }
        }
        "node" => {
            let output = Command::new("node").arg("--version").output();
            match output {
                Ok(out) => {
                    let version = String::from_utf8_lossy(&out.stdout).trim().to_string();
                    DependencyStatus {
                        name: "Node.js".to_string(),
                        detected: out.status.success(),
                        version: Some(version),
                        path: which::which("node").ok().map(|p| p.to_string_lossy().to_string()),
                    }
                }
                Err(_) => DependencyStatus {
                    name: "Node.js".to_string(),
                    detected: false,
                    version: None,
                    path: None,
                },
            }
        }
        "adb" => {
            let output = Command::new("adb").arg("version").output();
            match output {
                Ok(out) if out.status.success() => {
                    let version = String::from_utf8_lossy(&out.stdout)
                        .lines()
                        .next()
                        .map(|l| l.to_string());
                    DependencyStatus {
                        name: "ADB".to_string(),
                        detected: true,
                        version,
                        path: which::which("adb").ok().map(|p| p.to_string_lossy().to_string()),
                    }
                }
                _ => {
                    // Check bundled ADB in Factory/platform-tools/adb.exe
                    if let Ok(cwd) = std::env::current_dir() {
                        if let Some(factory_dir) = resolve_factory_dir(&app, &cwd) {
                            let bundled_adb = factory_dir.join("platform-tools").join("adb.exe");
                            if bundled_adb.exists() {
                                let b_out = Command::new(&bundled_adb).arg("version").output();
                                let version = b_out.ok().and_then(|o| {
                                    String::from_utf8_lossy(&o.stdout).lines().next().map(|l| l.to_string())
                                }).or_else(|| Some("Bundled (platform-tools)".to_string()));
                                return DependencyStatus {
                                    name: "ADB (Bundled)".to_string(),
                                    detected: true,
                                    version,
                                    path: Some(bundled_adb.to_string_lossy().to_string()),
                                };
                            }
                        }
                    }
                    DependencyStatus {
                        name: "ADB".to_string(),
                        detected: false,
                        version: None,
                        path: None,
                    }
                }
            }
        }
        "apktool" => {
            let cwd = std::env::current_dir().unwrap_or_default();
            if let Some(factory_dir) = resolve_factory_dir(&app, &cwd) {
                let jar = factory_dir.join("apktool.jar");
                if jar.exists() {
                    return DependencyStatus {
                        name: "apktool".to_string(),
                        detected: true,
                        version: Some("Bundled (Factory/apktool.jar)".to_string()),
                        path: Some(jar.to_string_lossy().to_string()),
                    };
                }
            }
            DependencyStatus {
                name: "apktool".to_string(),
                detected: false,
                version: None,
                path: None,
            }
        }
        "signjar" => {
            let cwd = std::env::current_dir().unwrap_or_default();
            if let Some(factory_dir) = resolve_factory_dir(&app, &cwd) {
                let jar = factory_dir.join("sign.jar");
                if jar.exists() {
                    return DependencyStatus {
                        name: "sign.jar".to_string(),
                        detected: true,
                        version: Some("Bundled (Factory/sign.jar)".to_string()),
                        path: Some(jar.to_string_lossy().to_string()),
                    };
                }
            }
            DependencyStatus {
                name: "sign.jar".to_string(),
                detected: false,
                version: None,
                path: None,
            }
        }
        "apksigner" => {
            if let Ok(p) = which::which("apksigner") {
                return DependencyStatus {
                    name: "apksigner".to_string(),
                    detected: true,
                    version: Some("System PATH".to_string()),
                    path: Some(p.to_string_lossy().to_string()),
                };
            }
            let cwd = std::env::current_dir().unwrap_or_default();
            if let Some(factory_dir) = resolve_factory_dir(&app, &cwd) {
                let direct = factory_dir.join("apksigner.jar");
                if direct.exists() {
                    return DependencyStatus {
                        name: "apksigner".to_string(),
                        detected: true,
                        version: Some("Local (Factory/apksigner.jar)".to_string()),
                        path: Some(direct.to_string_lossy().to_string()),
                    };
                }
                let bt_dir = factory_dir.join("build-tools");
                if let Ok(entries) = std::fs::read_dir(&bt_dir) {
                    for entry in entries.flatten() {
                        let p = entry.path();
                        let jar = p.join("lib").join("apksigner.jar");
                        if jar.exists() {
                            return DependencyStatus {
                                name: "apksigner".to_string(),
                                detected: true,
                                version: Some("Local (Factory/build-tools)".to_string()),
                                path: Some(jar.to_string_lossy().to_string()),
                            };
                        }
                        let bat = p.join("apksigner.bat");
                        if bat.exists() {
                            return DependencyStatus {
                                name: "apksigner".to_string(),
                                detected: true,
                                version: Some("Local (Factory/build-tools)".to_string()),
                                path: Some(bat.to_string_lossy().to_string()),
                            };
                        }
                    }
                }
            }
            DependencyStatus {
                name: "apksigner".to_string(),
                detected: false,
                version: None,
                path: None,
            }
        }
        _ => DependencyStatus {
            name: name.to_string(),
            detected: false,
            version: None,
            path: None,
        },
    }
}

/// Get basic system information
#[tauri::command]
fn get_system_info() -> SystemInfo {
    SystemInfo {
        os: std::env::consts::OS.to_string(),
        hostname: std::env::var("COMPUTERNAME")
            .or_else(|_| std::env::var("HOSTNAME"))
            .unwrap_or_else(|_| "unknown".to_string()),
    }
}

/// Greet - placeholder for testing
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Androspect: Hello, {}!", name)
}

/// Detect the active system IPv4 address directly from the OS
#[tauri::command]
fn get_system_network_ip() -> NetworkDetectionResult {
    let mut interfaces: Vec<NetworkInterfaceInfo> = Vec::new();
    let mut primary_ip = String::new();

    // 1. Query outbound routing socket to discover the active adapter IP
    if let Ok(socket) = UdpSocket::bind("0.0.0.0:0") {
        if socket.connect("8.8.8.8:80").is_ok() {
            if let Ok(addr) = socket.local_addr() {
                let ip_str = addr.ip().to_string();
                if !ip_str.starts_with("127.") && !ip_str.is_empty() {
                    primary_ip = ip_str;
                }
            }
        }
    }

    // 2. Discover Windows network adapters and their assigned IPv4 addresses
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;

        let output = Command::new("powershell")
            .args([
                "-NoProfile",
                "-Command",
                "Get-CimInstance Win32_NetworkAdapterConfiguration -Filter 'IPEnabled=True' -ErrorAction SilentlyContinue | ForEach-Object { ($_.Description -replace '\\|',' ') + '|' + ($_.IPAddress -join ',') }"
            ])
            .creation_flags(CREATE_NO_WINDOW)
            .output();

        if let Ok(out) = output {
            let stdout = String::from_utf8_lossy(&out.stdout);
            for line in stdout.lines() {
                let parts: Vec<&str> = line.trim().split('|').collect();
                if parts.len() == 2 {
                    let desc = parts[0].trim();
                    let ips: Vec<&str> = parts[1].split(',').collect();
                    for ip_cand in ips {
                        let ip_trimmed = ip_cand.trim();
                        // Valid IPv4 check (exclude loopback, APIPA 169.254, and IPv6 colons)
                        if ip_trimmed.contains('.')
                            && !ip_trimmed.contains(':')
                            && !ip_trimmed.starts_with("127.")
                            && !ip_trimmed.starts_with("169.254.")
                        {
                            let clean_name = if desc.to_lowercase().contains("wi-fi")
                                || desc.to_lowercase().contains("wireless")
                                || desc.to_lowercase().contains("802.11")
                            {
                                "Wi-Fi".to_string()
                            } else if desc.to_lowercase().contains("ethernet")
                                || desc.to_lowercase().contains("gigabit")
                                || desc.to_lowercase().contains("realtek")
                            {
                                "Ethernet".to_string()
                            } else {
                                desc.to_string()
                            };

                            interfaces.push(NetworkInterfaceInfo {
                                name: clean_name,
                                address: ip_trimmed.to_string(),
                            });

                            if primary_ip.is_empty() {
                                primary_ip = ip_trimmed.to_string();
                            }
                        }
                    }
                }
            }
        }
    }

    if primary_ip.is_empty() && !interfaces.is_empty() {
        primary_ip = interfaces[0].address.clone();
    }
    if primary_ip.is_empty() {
        primary_ip = "127.0.0.1".to_string();
    }

    let iface_name = interfaces
        .iter()
        .find(|i| i.address == primary_ip)
        .map(|i| i.name.clone())
        .unwrap_or_else(|| {
            if primary_ip != "127.0.0.1" {
                "Active Network".to_string()
            } else {
                "Localhost".to_string()
            }
        });

    NetworkDetectionResult {
        ip: primary_ip,
        interface_name: iface_name,
        interfaces,
    }
}

/// Fetch the public (WAN) IP address for internet-based C2 connections
#[tauri::command]
async fn get_public_ip() -> Result<serde_json::Value, String> {
    // Try fetching public IP via PowerShell with multiple fallback services
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;

        let ps_script = r#"
            $urls = @(
                'https://api.ipify.org',
                'https://ifconfig.me/ip',
                'https://icanhazip.com',
                'http://checkip.amazonaws.com'
            )
            foreach ($url in $urls) {
                try {
                    $ip = (Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 5).Content.Trim()
                    if ($ip -match '^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$') {
                        Write-Output $ip
                        exit 0
                    }
                } catch {}
            }
            Write-Output ''
        "#;

        let output = Command::new("powershell")
            .args(["-NoProfile", "-Command", ps_script])
            .creation_flags(CREATE_NO_WINDOW)
            .output()
            .map_err(|e| format!("Failed to run PowerShell: {}", e))?;

        let ip = String::from_utf8_lossy(&output.stdout).trim().to_string();

        if !ip.is_empty() {
            return Ok(serde_json::json!({
                "ip": ip,
                "detected": true,
                "source": "native"
            }));
        }
    }

    Ok(serde_json::json!({
        "ip": "",
        "detected": false,
        "source": ""
    }))
}

/// Launch an elevated UAC prompt to add the specified or resolved Factory folder to Windows Defender exclusions
#[tauri::command]
fn add_defender_exclusion(app: AppHandle, folder: Option<String>) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;

        let path_to_exclude = if let Some(f) = folder {
            f
        } else if let Some(factory) = resolve_factory_dir(&app, &std::env::current_dir().unwrap_or_default()) {
            factory.to_string_lossy().to_string()
        } else if let Ok(res_dir) = app.path().resource_dir() {
            res_dir.to_string_lossy().to_string()
        } else {
            return Err("Could not determine application folder to exclude".to_string());
        };

        let escaped = path_to_exclude.replace('\'', "''");
        let ps_cmd = format!(
            "Start-Process powershell -Verb RunAs -ArgumentList \"-NoProfile -Command Add-MpPreference -ExclusionPath '{}'\"",
            escaped
        );

        let status = Command::new("powershell")
            .args(["-NoProfile", "-Command", &ps_cmd])
            .creation_flags(CREATE_NO_WINDOW)
            .status()
            .map_err(|e| format!("Failed to launch elevated prompt: {}", e))?;

        if status.success() {
            Ok(path_to_exclude)
        } else {
            Err("Failed to execute elevation prompt".to_string())
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok("Defender exclusions only apply to Windows".to_string())
    }
}

/// Check if a firewall rule already exists for a given port
#[cfg(target_os = "windows")]
fn firewall_rule_exists(port: u16) -> bool {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x08000000;
    let output = Command::new("netsh")
        .args(["advfirewall", "firewall", "show", "rule", "name=all", "dir=in"])
        .creation_flags(CREATE_NO_WINDOW)
        .output();
    if let Ok(out) = output {
        let stdout = String::from_utf8_lossy(&out.stdout);
        // Check for Androspect-named rules first (fast path)
        if stdout.contains("Androspect") {
            // Verify it specifically covers this port
            let port_str = port.to_string();
            for line in stdout.lines() {
                let trimmed = line.trim();
                if trimmed.starts_with("LocalPort:") {
                    let value = trimmed.trim_start_matches("LocalPort:").trim();
                    if value == port_str {
                        return true;
                    }
                }
            }
        }
        // Also check if ANY inbound rule covers this port (whitespace-agnostic)
        let port_str = port.to_string();
        for line in stdout.lines() {
            let trimmed = line.trim();
            if trimmed.starts_with("LocalPort:") {
                let value = trimmed.trim_start_matches("LocalPort:").trim();
                if value == port_str {
                    return true;
                }
            }
        }
    }
    false
}

/// Check firewall status for a specific port and return detailed info
#[cfg(target_os = "windows")]
fn check_firewall_status(port: u16) -> (bool, bool) {
    // Returns (rule_exists, rule_is_allow)
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x08000000;

    let output = Command::new("netsh")
        .args([
            "advfirewall", "firewall", "show", "rule",
            "name=all", "dir=in", "protocol=tcp",
        ])
        .creation_flags(CREATE_NO_WINDOW)
        .output();

    if let Ok(out) = output {
        let stdout = String::from_utf8_lossy(&out.stdout);
        let port_str = port.to_string();
        let mut found_port = false;

        for line in stdout.lines() {
            let trimmed = line.trim();
            if trimmed.starts_with("LocalPort:") {
                let value = trimmed.trim_start_matches("LocalPort:").trim();
                found_port = value == port_str;
            }
            if found_port && trimmed.starts_with("Action:") {
                let value = trimmed.trim_start_matches("Action:").trim();
                if value == "Allow" {
                    return (true, true);
                }
                found_port = false; // reset for next rule block
            }
        }
    }
    (false, false)
}

/// Silently ensure firewall rules exist for Androspect ports (runs at startup, no UAC)
#[cfg(target_os = "windows")]
fn ensure_firewall_rules_silent() {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x08000000;

    let ports = [(42474, "Androspect C2 Receiver"), (3001, "Androspect Build Server")];

    for (port, name) in &ports {
        if firewall_rule_exists(*port) {
            println!("[Androspect Firewall] Rule already exists for port {}", port);
            continue;
        }

        println!("[Androspect Firewall] Adding inbound rule for port {} ({})", port, name);
        // Try adding without elevation first (works if app is running as admin)
        let result = Command::new("netsh")
            .args([
                "advfirewall", "firewall", "add", "rule",
                &format!("name={}", name),
                "dir=in", "action=allow", "protocol=TCP",
                &format!("localport={}", port),
                "profile=any",
            ])
            .creation_flags(CREATE_NO_WINDOW)
            .output();

        match result {
            Ok(out) if out.status.success() => {
                println!("[Androspect Firewall] ✓ Rule added for port {}", port);
            }
            _ => {
                // Try program-based rule as fallback (allows Node.js regardless of port)
                println!("[Androspect Firewall] Port-based rule failed for {} — trying program-based approach", port);
                let node_path = get_node_binary();
                let node_str = node_path.to_string_lossy().to_string();
                let prog_result = Command::new("netsh")
                    .args([
                        "advfirewall", "firewall", "add", "rule",
                        &format!("name={}", name),
                        "dir=in", "action=allow",
                        &format!("program={}", node_str),
                        "profile=any",
                    ])
                    .creation_flags(CREATE_NO_WINDOW)
                    .output();

                match prog_result {
                    Ok(out) if out.status.success() => {
                        println!("[Androspect Firewall] ✓ Program-based rule added for {} ({})", name, node_str);
                    }
                    _ => {
                        println!("[Androspect Firewall] Non-admin — port {} rule deferred to manual/UAC setup", port);
                    }
                }
            }
        }
    }
}

/// Request Windows Firewall rule to allow incoming C2 sender connections (single port, with UAC)
#[tauri::command]
fn open_firewall_port(port: Option<u16>) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let p = port.unwrap_or(42474);
        let rule_name = format!("Androspect C2 Receiver Port {}", p);
        let ps_cmd = format!(
            "Start-Process netsh -Verb RunAs -ArgumentList 'advfirewall firewall add rule name=\"{}\" dir=in action=allow protocol=TCP localport={} profile=any'",
            rule_name, p
        );

        let status = Command::new("powershell")
            .args(["-NoProfile", "-Command", &ps_cmd])
            .creation_flags(CREATE_NO_WINDOW)
            .status()
            .map_err(|e| format!("Failed to request firewall rule elevation: {}", e))?;

        if status.success() {
            Ok(format!("Firewall rule for port {} requested", p))
        } else {
            Err("Failed to execute firewall elevation".to_string())
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok("Firewall configuration only needed on Windows".to_string())
    }
}

/// Open all Androspect ports in Windows Firewall with a single UAC prompt
#[tauri::command]
fn open_all_firewall_ports(c2_port: Option<u16>) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let c2 = c2_port.unwrap_or(42474);

        // Build a PowerShell script that adds all rules in one elevated session
        // Also cleans up old rules with different port numbers to avoid stale entries
        let ps_script = format!(
            r#"Start-Process powershell -Verb RunAs -Wait -ArgumentList '-NoProfile -Command "
                netsh advfirewall firewall delete rule name=""Androspect C2 Receiver"" 2>$null;
                netsh advfirewall firewall delete rule name=""Androspect Build Server"" 2>$null;
                netsh advfirewall firewall delete rule name=""Androspect C2 Receiver Port {c2}"" 2>$null;
                netsh advfirewall firewall delete rule name=""Androspect C2 Port {c2}"" 2>$null;
                netsh advfirewall firewall add rule name=""Androspect C2 Receiver"" dir=in action=allow protocol=TCP localport={c2} profile=any;
                netsh advfirewall firewall add rule name=""Androspect Build Server"" dir=in action=allow protocol=TCP localport=3001 profile=any;
                Write-Host ""Firewall rules added for ports {c2} and 3001""
            "'"#,
            c2 = c2
        );

        let status = Command::new("powershell")
            .args(["-NoProfile", "-Command", &ps_script])
            .creation_flags(CREATE_NO_WINDOW)
            .status()
            .map_err(|e| format!("Failed to request firewall elevation: {}", e))?;

        if status.success() {
            Ok(format!("Firewall rules requested for ports {} and 3001", c2))
        } else {
            Err("Failed to execute firewall elevation".to_string())
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok("Firewall configuration only needed on Windows".to_string())
    }
}

/// Check whether the firewall is properly configured for Androspect's C2 listener port
/// Returns a JSON object with status details the frontend can display
#[tauri::command]
fn check_firewall_ready(c2_port: Option<u16>) -> Result<serde_json::Value, String> {
    let port = c2_port.unwrap_or(42474);

    #[cfg(target_os = "windows")]
    {
        let (rule_exists, _rule_is_allow) = check_firewall_status(port);
        let (build_rule, _build_allow) = check_firewall_status(3001);
        let node_rule_exists = {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x08000000;
            let output = Command::new("netsh")
                .args(["advfirewall", "firewall", "show", "rule", "name=all", "dir=in"])
                .creation_flags(CREATE_NO_WINDOW)
                .output();
            if let Ok(out) = output {
                let stdout = String::from_utf8_lossy(&out.stdout);
                stdout.contains("Node.js") || stdout.contains("node.exe")
            } else {
                false
            }
        };

        // C2 port is ready if there's a specific port rule OR a Node.js program rule
        let c2_ready = rule_exists || node_rule_exists;
        let build_ready = build_rule || node_rule_exists;

        Ok(serde_json::json!({
            "c2_port": port,
            "c2_port_ready": c2_ready,
            "build_port_ready": build_ready,
            "all_ready": c2_ready && build_ready,
            "node_program_rule": node_rule_exists,
            "needs_elevation": !c2_ready || !build_ready,
            "message": if c2_ready && build_ready {
                format!("Firewall is configured — ports {} and 3001 are open for incoming connections", port)
            } else if !c2_ready && !build_ready {
                format!("Firewall is blocking incoming connections on ports {} and 3001 — click 'Open Firewall' to fix", port)
            } else if !c2_ready {
                format!("Firewall is blocking the C2 listener port {} — click 'Open Firewall' to fix", port)
            } else {
                "Firewall is blocking the build server port 3001 — click 'Open Firewall' to fix".to_string()
            }
        }))
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok(serde_json::json!({
            "c2_port": port,
            "c2_port_ready": true,
            "build_port_ready": true,
            "all_ready": true,
            "node_program_rule": false,
            "needs_elevation": false,
            "message": "Firewall configuration not required on this OS"
        }))
    }
}

/// Ensure firewall rule exists for a dynamically chosen port (called when user changes port)
/// Tries silently first, falls back to UAC elevation only if needed
#[tauri::command]
fn ensure_firewall_for_port(port: u16) -> Result<serde_json::Value, String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;

        // Already covered?
        if firewall_rule_exists(port) {
            return Ok(serde_json::json!({
                "status": "exists",
                "port": port,
                "message": format!("Firewall rule already exists for port {}", port)
            }));
        }

        // Try adding silently (works if admin)
        let rule_name = format!("Androspect C2 Port {}", port);
        let result = Command::new("netsh")
            .args([
                "advfirewall", "firewall", "add", "rule",
                &format!("name={}", rule_name),
                "dir=in", "action=allow", "protocol=TCP",
                &format!("localport={}", port),
                "profile=any",
            ])
            .creation_flags(CREATE_NO_WINDOW)
            .output();

        match result {
            Ok(out) if out.status.success() => {
                println!("[Androspect Firewall] ✓ Rule added silently for port {}", port);
                Ok(serde_json::json!({
                    "status": "added",
                    "port": port,
                    "message": format!("Firewall rule added for port {}", port)
                }))
            }
            _ => {
                // Need UAC — use Start-Process with RunAs
                println!("[Androspect Firewall] Requesting UAC elevation for port {}", port);
                let ps_cmd = format!(
                    "Start-Process netsh -Verb RunAs -ArgumentList 'advfirewall firewall add rule name=\"{}\" dir=in action=allow protocol=TCP localport={} profile=any' -Wait",
                    rule_name, port
                );

                let status = Command::new("powershell")
                    .args(["-NoProfile", "-Command", &ps_cmd])
                    .creation_flags(CREATE_NO_WINDOW)
                    .status()
                    .map_err(|e| format!("Failed to request elevation: {}", e))?;

                if status.success() {
                    Ok(serde_json::json!({
                        "status": "elevated",
                        "port": port,
                        "message": format!("Firewall rule added (elevated) for port {}", port)
                    }))
                } else {
                    Ok(serde_json::json!({
                        "status": "failed",
                        "port": port,
                        "message": format!("Could not add firewall rule for port {} — please open it manually", port)
                    }))
                }
            }
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok(serde_json::json!({
            "status": "not_needed",
            "port": port,
            "message": "Firewall configuration not required on this OS"
        }))
    }
}

// ---- Port Management & Process Killing ----

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct PortProcessInfo {
    pub port: u16,
    pub is_open: bool,
    pub pid: Option<u32>,
    pub process_name: Option<String>,
}

#[cfg(target_os = "windows")]
fn scan_listening_tcp_ports_win() -> Vec<(u16, u32)> {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x08000000;

    let mut results = Vec::new();
    let output = match Command::new("netstat")
        .args(["-ano", "-p", "tcp"])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
    {
        Ok(out) => out,
        Err(_) => return results,
    };

    let text = String::from_utf8_lossy(&output.stdout);
    for line in text.lines() {
        let trimmed = line.trim();
        if !trimmed.starts_with("TCP") || !trimmed.contains("LISTENING") {
            continue;
        }
        let parts: Vec<&str> = trimmed.split_whitespace().collect();
        if parts.len() >= 5 {
            let local_addr = parts[1];
            if let Some(colon_idx) = local_addr.rfind(':') {
                let port_str = &local_addr[colon_idx + 1..];
                if let Ok(port) = port_str.parse::<u16>() {
                    if let Ok(pid) = parts[parts.len() - 1].parse::<u32>() {
                        results.push((port, pid));
                    }
                }
            }
        }
    }
    results
}

#[cfg(target_os = "windows")]
fn get_process_names_win(pids: &[u32]) -> std::collections::HashMap<u32, String> {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x08000000;

    let mut map = std::collections::HashMap::new();
    if pids.is_empty() {
        return map;
    }

    if let Ok(output) = Command::new("tasklist")
        .args(["/FO", "CSV", "/NH"])
        .creation_flags(CREATE_NO_WINDOW)
        .output()
    {
        let text = String::from_utf8_lossy(&output.stdout);
        for line in text.lines() {
            let trimmed = line.trim();
            if trimmed.starts_with('"') {
                let cols: Vec<&str> = trimmed.split("\",\"").collect();
                if cols.len() >= 2 {
                    let name = cols[0].trim_start_matches('"');
                    let pid_str = cols[1].trim_matches('"');
                    if let Ok(pid) = pid_str.parse::<u32>() {
                        if pids.contains(&pid) {
                            map.insert(pid, name.to_string());
                        }
                    }
                }
            }
        }
    }
    map
}

#[cfg(target_os = "windows")]
fn kill_pid_win(pid: u32) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x08000000;

    let my_pid = std::process::id();
    if pid == my_pid {
        return Err(format!("Cannot kill the active Androspect UI process (PID {})", pid));
    }
    if pid <= 4 {
        return Err(format!("Cannot kill system critical process (PID {})", pid));
    }

    let status = Command::new("taskkill")
        .args(["/F", "/T", "/PID", &pid.to_string()])
        .creation_flags(CREATE_NO_WINDOW)
        .status()
        .map_err(|e| format!("Failed to run taskkill: {}", e))?;

    if status.success() {
        Ok(())
    } else {
        Err(format!("Process {} could not be killed (exit code: {:?})", pid, status.code()))
    }
}

/// Check the listening status and owning PID of a list of TCP ports
#[tauri::command]
fn get_ports_status(ports: Vec<u16>) -> Result<Vec<PortProcessInfo>, String> {
    #[cfg(target_os = "windows")]
    {
        let listening = scan_listening_tcp_ports_win();
        let mut port_pid_map = std::collections::HashMap::new();
        for (port, pid) in listening {
            port_pid_map.insert(port, pid);
        }

        let pids_to_lookup: Vec<u32> = ports
            .iter()
            .filter_map(|p| port_pid_map.get(p).copied())
            .collect();
        let name_map = get_process_names_win(&pids_to_lookup);

        let mut results = Vec::new();
        for port in ports {
            if let Some(&pid) = port_pid_map.get(&port) {
                let proc_name = name_map.get(&pid).cloned();
                results.push(PortProcessInfo {
                    port,
                    is_open: true,
                    pid: Some(pid),
                    process_name: proc_name,
                });
            } else {
                results.push(PortProcessInfo {
                    port,
                    is_open: false,
                    pid: None,
                    process_name: None,
                });
            }
        }
        Ok(results)
    }
    #[cfg(not(target_os = "windows"))]
    {
        let mut results = Vec::new();
        for port in ports {
            let open = is_port_listening(port);
            results.push(PortProcessInfo {
                port,
                is_open: open,
                pid: None,
                process_name: None,
            });
        }
        Ok(results)
    }
}

/// Kill the process holding a specific TCP port
#[tauri::command]
fn kill_port_process(port: u16, state: State<ProcessState>) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        let listening = scan_listening_tcp_ports_win();
        let pid_opt = listening.iter().find(|(p, _)| *p == port).map(|(_, pid)| *pid);

        if let Some(pid) = pid_opt {
            let my_pid = std::process::id();
            if pid == my_pid {
                return Err(format!("Cannot kill port {} because it belongs to the active Androspect UI (PID {})", port, pid));
            }
            if pid <= 4 {
                return Err(format!("Port {} is held by a protected system service (PID {})", port, pid));
            }

            if let Ok(mut lock) = state.build_server.lock() {
                if let Some(ref child) = *lock {
                    if child.id() == pid {
                        let _ = lock.take();
                    }
                }
            }
            if let Ok(mut lock) = state.c2_server.lock() {
                if let Some(ref child) = *lock {
                    if child.id() == pid {
                        let _ = lock.take();
                    }
                }
            }

            kill_pid_win(pid)?;
            Ok(format!("Killed process (PID {}) on port {}", pid, port))
        } else {
            Err(format!("Port {} is not currently listening", port))
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        Err("Process termination is only supported on Windows".to_string())
    }
}

/// Kill all processes occupying unwanted or service ports
#[tauri::command]
fn kill_all_unwanted_ports(ports: Option<Vec<u16>>, state: State<ProcessState>) -> Result<Vec<u16>, String> {
    #[cfg(target_os = "windows")]
    {
        let targets = ports.unwrap_or_else(|| vec![42474, 3001, 1420, 8080, 8443, 9001]);
        let listening = scan_listening_tcp_ports_win();
        let my_pid = std::process::id();

        let mut killed_ports = Vec::new();
        let mut pids_to_kill = Vec::new();

        for (port, pid) in listening {
            if targets.contains(&port) && pid != my_pid && pid > 4 {
                pids_to_kill.push((port, pid));
            }
        }

        for (port, pid) in pids_to_kill {
            if let Ok(mut lock) = state.build_server.lock() {
                if let Some(ref child) = *lock {
                    if child.id() == pid {
                        let _ = lock.take();
                    }
                }
            }
            if let Ok(mut lock) = state.c2_server.lock() {
                if let Some(ref child) = *lock {
                    if child.id() == pid {
                        let _ = lock.take();
                    }
                }
            }

            if kill_pid_win(pid).is_ok() {
                killed_ports.push(port);
            }
        }

        Ok(killed_ports)
    }
    #[cfg(not(target_os = "windows"))]
    {
        Err("Process termination is only supported on Windows".to_string())
    }
}

/// Reveal a file or folder in native Windows File Explorer
#[tauri::command]
fn open_in_explorer(path: String) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let win_path = path.replace('/', "\\");
        let p = std::path::Path::new(&win_path);
        if p.exists() {
            if p.is_file() {
                let _ = Command::new("explorer")
                    .arg(format!("/select,{}", win_path))
                    .creation_flags(CREATE_NO_WINDOW)
                    .spawn()
                    .map_err(|e| e.to_string())?;
                return Ok(format!("Selected in Explorer: {}", win_path));
            } else {
                let _ = Command::new("explorer")
                    .arg(&win_path)
                    .creation_flags(CREATE_NO_WINDOW)
                    .spawn()
                    .map_err(|e| e.to_string())?;
                return Ok(format!("Opened folder: {}", win_path));
            }
        } else if let Some(parent) = p.parent() {
            if parent.exists() {
                let parent_str = parent.to_string_lossy().to_string();
                let _ = Command::new("explorer")
                    .arg(&parent_str)
                    .creation_flags(CREATE_NO_WINDOW)
                    .spawn()
                    .map_err(|e| e.to_string())?;
                return Ok(format!("Opened parent folder: {}", parent_str));
            }
        }
        Err(format!("Path does not exist on disk: {}", win_path))
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok("Explorer reveal only available on Windows".to_string())
    }
}

// ---- App Entry ----

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(ProcessState::default())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let handle = app.handle().clone();
            let state = app.state::<ProcessState>();

            // Auto-add firewall rules for Androspect ports (silent, no UAC)
            #[cfg(target_os = "windows")]
            {
                std::thread::spawn(|| {
                    ensure_firewall_rules_silent();
                });
            }

            ensure_build_server_running(&handle, &state);
            let _ = spawn_c2_server(&handle, &state, 42474);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            greet,
            check_dependency,
            get_system_info,
            get_system_network_ip,
            get_public_ip,
            get_services_status,
            start_c2_server,
            stop_c2_server,
            send_c2_order,
            restart_build_server,
            add_defender_exclusion,
            open_firewall_port,
            open_all_firewall_ports,
            check_firewall_ready,
            ensure_firewall_for_port,
            get_ports_status,
            kill_port_process,
            kill_all_unwanted_ports,
            open_in_explorer,
        ])
        .build(tauri::generate_context!())
        .expect("error while building Androspect")
        .run(|app_handle, event| {
            match event {
                tauri::RunEvent::ExitRequested { .. } | tauri::RunEvent::Exit => {
                    if let Some(state) = app_handle.try_state::<ProcessState>() {
                        stop_all_services(&state);
                    }
                }
                _ => {}
            }
        });
}
