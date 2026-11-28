import { useState } from 'react';
import {
  Settings as SettingsIcon,
  Bell,
  FolderOpen,
  Wifi,
  Shield,
  Sidebar as SidebarIcon,
  ShieldAlert,
  Skull,
  Flame,
  CheckCircle2,
} from 'lucide-react';
import GlassCard from '../components/glass/GlassCard';
import PortManagerModal from '../components/dashboard/PortManagerModal';
import { useSettingsStore, useSocketStore } from '../store';

export default function Settings() {
  const {
    sidebarCollapsed,
    toggleSidebar,
    notificationsEnabled,
    downloadPath,
    setNotifications,
    setDownloadPath,
  } = useSettingsStore();

  const { port, setPort } = useSocketStore();
  const [portInput, setPortInput] = useState(String(port));
  const [showPortManager, setShowPortManager] = useState(false);
  const [firewallStatus, setFirewallStatus] = useState<string | null>(null);
  const [killingAll, setKillingAll] = useState(false);

  const isTauri =
    typeof window !== 'undefined' &&
    ('__TAURI_INTERNALS__' in window || '__TAURI__' in window);

  const handleOpenFirewall = async () => {
    if (!isTauri) return;
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const p = parseInt(portInput, 10) || 42474;
      const res = (await invoke('open_firewall_port', { port: p })) as string;
      setFirewallStatus(res);
      setTimeout(() => setFirewallStatus(null), 4000);
    } catch (err: any) {
      setFirewallStatus(`Error: ${err}`);
      setTimeout(() => setFirewallStatus(null), 4000);
    }
  };

  const handleQuickKillAll = async () => {
    if (!isTauri) return;
    setKillingAll(true);
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const killed = (await invoke('kill_all_unwanted_ports', {
        ports: [42474, 3001, 1420, 8080, 8443, 9001, parseInt(portInput, 10) || 42474],
      })) as number[];
      if (killed.length > 0) {
        setFirewallStatus(`Killed & freed ${killed.length} port(s): ${killed.join(', ')}`);
      } else {
        setFirewallStatus('No unwanted active ports detected.');
      }
      setTimeout(() => setFirewallStatus(null), 4000);
    } catch (err: any) {
      setFirewallStatus(`Failed to kill: ${err}`);
      setTimeout(() => setFirewallStatus(null), 4000);
    } finally {
      setKillingAll(false);
    }
  };

  return (
    <div className="settings-page">
      <div className="page-header">
        <div className="page-title">
          <SettingsIcon size={22} />
          System Settings
        </div>
      </div>

      <div className="grid-2">
        {/* Interface Preferences */}
        <div style={{ gridColumn: '1 / -1' }}>
          <GlassCard title="Interface Preferences" icon={<SidebarIcon size={16} />}>
            <div className="settings-theme-section">
              {/* Sidebar Mode Toggle */}
              <div className="flex items-center justify-between">
                <div>
                  <div className="form-label flex items-center gap-6">
                    <SidebarIcon size={14} />
                    Compact Sidebar Mode
                  </div>
                  <div className="text-xs text-muted">
                    Collapses navigation to a sleek icon-only rail for maximum screen workspace
                  </div>
                </div>
                <div
                  className={`toggle-switch ${sidebarCollapsed ? 'active' : ''}`}
                  onClick={toggleSidebar}
                />
              </div>
            </div>
          </GlassCard>
        </div>

        {/* Server Configuration */}
        <GlassCard title="Server Configuration" icon={<Wifi size={16} />}>
          <div className="form-group">
            <label className="form-label">Default Listening Port</label>
            <input
              className="glass-input"
              type="number"
              value={portInput}
              onChange={(e) => setPortInput(e.target.value)}
              onBlur={() => setPort(parseInt(portInput, 10) || 42474)}
              min={1025}
              max={65535}
            />
            <span className="text-xs text-muted">Port for the socket.io server (1025-65535)</span>
          </div>

          <div style={{ marginTop: 14 }}>
            <button
              type="button"
              className="glass-btn-xs"
              onClick={handleOpenFirewall}
              title="Add Windows Firewall inbound rule for this port"
            >
              <Shield size={13} />
              <span>Allow Port {portInput} Through Windows Firewall</span>
            </button>
            {firewallStatus && (
              <div className="text-xs" style={{ marginTop: 8, color: 'var(--accent-red)' }}>
                {firewallStatus}
              </div>
            )}
          </div>
        </GlassCard>

        {/* Port Guardian & Process Terminator */}
        <GlassCard title="Port Guardian & Process Killer" icon={<ShieldAlert size={16} />}>
          <div className="form-group">
            <label className="form-label">Active Port &amp; Zombie Process Manager</label>
            <span className="text-xs text-muted" style={{ display: 'block', marginBottom: 12 }}>
              Inspect which local TCP ports are open, detect background process conflicts (EADDRINUSE), and kill zombie Node/compiler processes.
            </span>

            <div className="flex items-center gap-10" style={{ flexWrap: 'wrap' }}>
              <button
                type="button"
                className="port-tool-btn refresh"
                onClick={() => setShowPortManager(true)}
              >
                <ShieldAlert size={14} />
                <span>Launch Port Guardian</span>
              </button>

              <button
                type="button"
                className="port-tool-btn kill-all"
                onClick={handleQuickKillAll}
                disabled={killingAll}
              >
                <Skull size={14} />
                <span>{killingAll ? 'Killing...' : 'CLOSE ALL UNWANTED PORTS'}</span>
              </button>
            </div>
          </div>
        </GlassCard>

        {/* Notifications */}
        <GlassCard title="Notifications" icon={<Bell size={16} />}>
          <div className="form-group">
            <label className="form-label">Desktop Notifications</label>
            <div className="flex items-center gap-12" style={{ marginTop: 4 }}>
              <div
                className={`toggle-switch ${notificationsEnabled ? 'active' : ''}`}
                onClick={() => setNotifications(!notificationsEnabled)}
              />
              <span className="text-sm text-secondary">
                {notificationsEnabled ? 'Enabled' : 'Disabled'}
              </span>
            </div>
            <span className="text-xs text-muted" style={{ marginTop: 6 }}>
              Show system notifications when new target devices establish a connection
            </span>
          </div>
        </GlassCard>

        {/* Download Path */}
        <GlassCard title="Download Path" icon={<FolderOpen size={16} />}>
          <div className="form-group">
            <label className="form-label">Save Directory</label>
            <input
              className="glass-input"
              value={downloadPath}
              onChange={(e) => setDownloadPath(e.target.value)}
            />
            <span className="text-xs text-muted">Where captured files, photos, and audio are saved</span>
          </div>
        </GlassCard>

        {/* Security & Disclaimer */}
        <GlassCard title="Security & Compliance" icon={<Shield size={16} />}>
          <div style={{
            padding: 16,
            background: 'rgba(248, 113, 113, 0.08)',
            border: '1px solid rgba(248, 113, 113, 0.2)',
            borderRadius: 8,
            fontSize: 12,
            color: 'var(--text-secondary)',
            lineHeight: 1.6,
          }}>
            <div style={{ fontWeight: 600, marginBottom: 8, color: 'var(--accent-red)' }}>
              Legal Disclaimer
            </div>
            Androspect is for educational and authorized security testing purposes only.
            Unauthorized access to devices is illegal. Always obtain written authorization
            before any testing. The developers assume no liability for misuse.
          </div>
        </GlassCard>
      </div>

      <PortManagerModal
        isOpen={showPortManager}
        onClose={() => setShowPortManager(false)}
        highlightPort={parseInt(portInput, 10) || 42474}
      />
    </div>
  );
}
