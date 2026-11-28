import { useState, useEffect } from 'react';
import {
  PackageCheck,
  Coffee,
  Hexagon,
  Smartphone,
  Wrench,
  Download,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Shield,
  ShieldCheck,
  FileSignature,
} from 'lucide-react';
import GlassCard from '../components/glass/GlassCard';
import { useLogStore } from '../store';

interface Dependency {
  name: string;
  key: string;
  icon: React.ReactNode;
  description: string;
  checkCommand: string;
  detected: boolean | null;
  version: string | null;
  installing: boolean;
  installUrl?: string;
}

const BUILD_SERVER = 'http://localhost:3001';

const initialDeps: Dependency[] = [
  {
    name: 'Java JDK',
    key: 'java',
    icon: <Coffee size={20} />,
    description: 'Required for building and signing APK payloads (JDK 11+)',
    checkCommand: 'java -version',
    detected: null,
    version: null,
    installing: false,
    installUrl: 'https://adoptium.net/',
  },
  {
    name: 'Node.js',
    key: 'node',
    icon: <Hexagon size={20} />,
    description: 'Required for the socket.io server sidecar',
    checkCommand: 'node --version',
    detected: null,
    version: null,
    installing: false,
    installUrl: 'https://nodejs.org/',
  },
  {
    name: 'ADB',
    key: 'adb',
    icon: <Smartphone size={20} />,
    description: 'Android Debug Bridge for device management',
    checkCommand: 'adb version',
    detected: null,
    version: null,
    installing: false,
    installUrl: 'https://developer.android.com/tools/releases/platform-tools',
  },
  {
    name: 'apktool',
    key: 'apktool',
    icon: <Wrench size={20} />,
    description: 'APK decompilation and recompilation tool (bundled in Factory/)',
    checkCommand: 'Check Factory/apktool.jar',
    detected: null,
    version: null,
    installing: false,
  },
  {
    name: 'sign.jar',
    key: 'signjar',
    icon: <FileSignature size={20} />,
    description: 'APK signing tool with v1+v2 scheme support (bundled in Factory/)',
    checkCommand: 'Check Factory/sign.jar',
    detected: null,
    version: null,
    installing: false,
  },
  {
    name: 'apksigner',
    key: 'apksigner',
    icon: <Shield size={20} />,
    description: 'Android SDK signing tool with v1+v2+v3 support (optional, sign.jar is used as fallback)',
    checkCommand: 'apksigner --version',
    detected: null,
    version: null,
    installing: false,
    installUrl: 'https://developer.android.com/tools',
  },
];

export default function Dependencies() {
  const addLog = useLogStore((s) => s.addLog);
  const [deps, setDeps] = useState<Dependency[]>(initialDeps);
  const [checking, setChecking] = useState(false);
  const [whitelisting, setWhitelisting] = useState(false);

  const handleWhitelistDefender = async () => {
    setWhitelisting(true);
    addLog('Requesting Windows Defender exclusion via UAC prompt...', 'info');
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const excluded = await invoke<string>('add_defender_exclusion');
      addLog(`Windows Defender exclusion granted for: ${excluded}`, 'success');
    } catch (e: any) {
      addLog(`Failed to request Defender exclusion: ${e}`, 'error');
    } finally {
      setWhitelisting(false);
    }
  };

  // Auto-check on mount
  useEffect(() => {
    handleCheckAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const checkViaBuildServer = async (): Promise<Record<string, { detected: boolean; version: string | null }> | null> => {
    try {
      const response = await fetch(`${BUILD_SERVER}/api/check-deps`);
      if (response.ok) {
        return await response.json();
      }
    } catch {
      // Build server not running
    }
    return null;
  };

  const checkSingleDep = async (dep: Dependency): Promise<Dependency> => {
    // Try Tauri first
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const result = await invoke<{
        name: string;
        detected: boolean;
        version: string | null;
        path: string | null;
      }>('check_dependency', { name: dep.key });

      return {
        ...dep,
        detected: result.detected,
        version: result.version,
      };
    } catch {
      // Not in Tauri — will use build server results
      return dep;
    }
  };

  const handleCheckAll = async () => {
    setChecking(true);
    addLog('Checking all dependencies...');

    // Reset all to checking state
    setDeps((prev) => prev.map((d) => ({ ...d, detected: null, version: null })));

    // Try build server first (works in browser mode)
    const serverResults = await checkViaBuildServer();

    if (serverResults) {
      // Use real results from build server
      setDeps((prev) =>
        prev.map((d) => {
          const result = serverResults[d.key];
          if (result) {
            return { ...d, detected: result.detected, version: result.version };
          }
          return { ...d, detected: false, version: null };
        })
      );
    } else {
      // Fallback: try Tauri checks
      const results = await Promise.all(
        deps.map((dep) => checkSingleDep(dep))
      );
      setDeps(results);
    }

    setChecking(false);

    // Count results after state updates
    const results = serverResults
      ? Object.values(serverResults)
      : deps.map((d) => ({ detected: d.detected }));
    const found = results.filter((r) => r.detected).length;
    const missing = results.filter((r) => !r.detected).length;
    addLog(
      `Dependency check complete: ${found} found, ${missing} missing`,
      missing > 0 ? 'error' : 'success'
    );
  };

  const handleInstall = async (index: number) => {
    const dep = deps[index];

    setDeps((prev) =>
      prev.map((d, i) => (i === index ? { ...d, installing: true } : d))
    );

    // For ADB and apksigner, use the build server's auto-install API
    if (dep.key === 'adb' || dep.key === 'apksigner') {
      addLog(`Auto-installing ${dep.name}... This may take a moment.`);
      try {
        const response = await fetch(`${BUILD_SERVER}/api/install`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: dep.key }),
        });
        const result = await response.json();

        if (result.success) {
          addLog(`${dep.name} installed successfully: ${result.message}`, 'success');
          // Re-check all deps to update status
          setTimeout(() => handleCheckAll(), 500);
        } else {
          addLog(`${dep.name} auto-install issue: ${result.error || 'Unknown error'}. Trying manual download...`, 'error');
          if (dep.installUrl) {
            window.open(dep.installUrl, '_blank');
            addLog(`Opened download page for ${dep.name}. After installing, click "Check All" to verify.`, 'info');
          }
        }
      } catch (err) {
        addLog(`Build server offline — opening download page for ${dep.name}...`, 'error');
        if (dep.installUrl) {
          window.open(dep.installUrl, '_blank');
          addLog(`After installing ${dep.name}, click "Check All" to verify.`, 'info');
        }
      }

      setDeps((prev) =>
        prev.map((d, i) => (i === index ? { ...d, installing: false } : d))
      );
      return;
    }

    // For java and node, open the download URL
    if (dep.installUrl) {
      addLog(`Opening download page for ${dep.name}...`);
      window.open(dep.installUrl, '_blank');
      addLog(`After installing ${dep.name}, click "Check All" to verify`, 'info');
      setTimeout(() => {
        setDeps((prev) =>
          prev.map((d, i) =>
            i === index ? { ...d, installing: false } : d
          )
        );
      }, 5000);
    } else {
      addLog(`${dep.name} is bundled and should be available automatically`, 'info');
      setDeps((prev) =>
        prev.map((d, i) => (i === index ? { ...d, installing: false } : d))
      );
    }
  };

  const statusIcon = (dep: Dependency) => {
    if (dep.installing) {
      return <div className="spinner" />;
    }
    if (dep.detected === null) {
      return <div style={{ width: 18, height: 18, borderRadius: '50%', background: 'rgba(255,255,255,0.06)' }} />;
    }
    if (dep.detected) {
      return <CheckCircle2 size={18} style={{ color: 'var(--accent-green)' }} />;
    }
    return <XCircle size={18} style={{ color: 'var(--accent-red)' }} />;
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <PackageCheck size={22} />
          Dependencies
        </div>
        <button className="glass-btn primary" onClick={handleCheckAll} disabled={checking}>
          {checking ? <div className="spinner" /> : <RefreshCw size={14} />}
          {checking ? 'Checking...' : 'Check All'}
        </button>
      </div>

      <div className="grid-2">
        {deps.map((dep, index) => (
          <GlassCard key={dep.key}>
            <div className="flex items-center justify-between" style={{ marginBottom: 12 }}>
              <div className="flex items-center gap-12">
                <div style={{
                  width: 40,
                  height: 40,
                  borderRadius: 10,
                  background: dep.detected
                    ? 'rgba(74, 222, 128, 0.1)'
                    : dep.detected === false
                      ? 'rgba(248, 113, 113, 0.1)'
                      : 'rgba(255, 255, 255, 0.04)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: dep.detected
                    ? 'var(--accent-green)'
                    : dep.detected === false
                      ? 'var(--accent-red)'
                      : 'var(--text-muted)',
                  transition: 'all 0.3s ease',
                }}>
                  {dep.icon}
                </div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{dep.name}</div>
                  {dep.version && (
                    <div className="text-xs text-mono" style={{ color: 'var(--accent-green)' }}>
                      {dep.version}
                    </div>
                  )}
                </div>
              </div>
              {statusIcon(dep)}
            </div>

            <div className="text-sm text-secondary" style={{ marginBottom: 12 }}>
              {dep.description}
            </div>

            <div style={{
              padding: '6px 10px',
              background: 'var(--bg-terminal)',
              borderRadius: 6,
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
              color: 'var(--text-muted)',
              marginBottom: 12,
            }}>
              $ {dep.checkCommand}
            </div>

            {dep.detected === false && !dep.installing && dep.installUrl && (
              <button
                className="glass-btn primary w-full"
                onClick={() => handleInstall(index)}
                style={{ width: '100%', justifyContent: 'center' }}
              >
                <Download size={14} />
                Download & Install
              </button>
            )}
            {dep.detected === false && !dep.installing && !dep.installUrl && (
              <div className="badge" style={{ fontSize: 11, background: 'rgba(248,113,113,0.15)', color: 'var(--accent-red)' }}>
                <XCircle size={10} /> Missing — should be bundled
              </div>
            )}
            {dep.detected === true && (
              <div className="badge online" style={{ fontSize: 11 }}>
                <CheckCircle2 size={10} /> Installed
              </div>
            )}
            {dep.installing && (
              <div className="flex items-center gap-8" style={{ padding: '8px 0' }}>
                <div className="spinner" />
                <span className="text-sm text-secondary">Opening download page... Install, then click Check All</span>
              </div>
            )}
          </GlassCard>
        ))}
      </div>

      {/* Windows Defender Whitelist Helper Card */}
      <div style={{ marginTop: 20 }}>
        <GlassCard>
          <div className="flex items-center justify-between" style={{ gap: 16 }}>
            <div className="flex items-center gap-12">
              <div style={{
                width: 44,
                height: 44,
                borderRadius: 10,
                background: 'rgba(59, 130, 246, 0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--accent-blue)',
                flexShrink: 0
              }}>
                <Shield size={22} />
              </div>
              <div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>Windows Defender Whitelist Helper</div>
                <div className="text-xs text-secondary" style={{ marginTop: 2 }}>
                  Prevents Windows Antivirus from deleting temporary APK compilation bytecode (classes.dex)
                </div>
              </div>
            </div>
            <button
              className="glass-btn primary"
              onClick={handleWhitelistDefender}
              disabled={whitelisting}
              style={{ flexShrink: 0 }}
            >
              <ShieldCheck size={14} />
              <span>{whitelisting ? 'Prompting UAC...' : 'Whitelist Build Folder'}</span>
            </button>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
