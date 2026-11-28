import { useState, useEffect, useCallback } from 'react';
import {
  X,
  RefreshCw,
  Power,
  Skull,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  Plus,
  Terminal,
  Zap,
} from 'lucide-react';
import { useLogStore } from '../../store';

export interface PortProcessInfo {
  port: number;
  is_open: boolean;
  pid: number | null;
  process_name: string | null;
}

const DEFAULT_PORT_DESCRIPTIONS: Record<number, string> = {
  42474: 'C2 Receiver Daemon (Socket.io)',
  3001: 'APK Build & Signing Compiler',
  1420: 'Vite UI Development Server',
  8080: 'Secondary HTTP Payload Listener',
  8443: 'Secondary HTTPS Secured Listener',
  9001: 'Telemetry Stream Socket',
};

const DEFAULT_MONITORED_PORTS = [42474, 3001, 1420, 8080, 8443, 9001];

interface PortManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  highlightPort?: number;
}

export default function PortManagerModal({
  isOpen,
  onClose,
  highlightPort,
}: PortManagerModalProps) {
  const addLog = useLogStore((s) => s.addLog);
  const [monitoredPorts, setMonitoredPorts] = useState<number[]>(DEFAULT_MONITORED_PORTS);
  const [portStatuses, setPortStatuses] = useState<Record<number, PortProcessInfo>>({});
  const [loading, setLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [customPortInput, setCustomPortInput] = useState('');
  const [killingPort, setKillingPort] = useState<number | null>(null);
  const [killingAll, setKillingAll] = useState(false);

  const isTauri =
    typeof window !== 'undefined' &&
    ('__TAURI_INTERNALS__' in window || '__TAURI__' in window);

  // Scan current port statuses
  const scanPorts = useCallback(
    async (portsToScan?: number[]) => {
      const targetPorts = portsToScan || monitoredPorts;
      if (!isTauri) {
        // Fallback for browser preview
        const dummy: Record<number, PortProcessInfo> = {};
        for (const p of targetPorts) {
          dummy[p] = {
            port: p,
            is_open: false,
            pid: null,
            process_name: null,
          };
        }
        setPortStatuses(dummy);
        return;
      }

      setLoading(true);
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        const results = (await invoke('get_ports_status', {
          ports: targetPorts,
        })) as PortProcessInfo[];

        const map: Record<number, PortProcessInfo> = {};
        for (const item of results) {
          map[item.port] = item;
        }
        setPortStatuses(map);
      } catch (err) {
        console.error('Failed to get ports status:', err);
      } finally {
        setLoading(false);
      }
    },
    [isTauri, monitoredPorts]
  );

  // Initial scan and periodic refresh when modal is open
  useEffect(() => {
    if (!isOpen) return;
    scanPorts();
    const timer = setInterval(() => {
      scanPorts();
    }, 4000);
    return () => clearInterval(timer);
  }, [isOpen, scanPorts]);

  // If a highlight port was requested and isn't in monitored list, add it
  useEffect(() => {
    if (highlightPort && !monitoredPorts.includes(highlightPort)) {
      setMonitoredPorts((prev) => [highlightPort, ...prev]);
    }
  }, [highlightPort, monitoredPorts]);

  // Kill individual port process
  const handleKillPort = async (port: number) => {
    if (!isTauri) {
      setActionMessage({ text: 'Port killing requires desktop runtime', type: 'error' });
      return;
    }

    setKillingPort(port);
    setActionMessage(null);
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const res = (await invoke('kill_port_process', { port })) as string;
      setActionMessage({ text: res, type: 'success' });
      addLog(`[Port Manager] ${res}`, 'success');
      // Rescan after killing
      await scanPorts();
    } catch (err: any) {
      const errMsg = typeof err === 'string' ? err : err?.message || 'Failed to kill port process';
      setActionMessage({ text: errMsg, type: 'error' });
      addLog(`[Port Manager Error] ${errMsg}`, 'error');
    } finally {
      setKillingPort(null);
    }
  };

  // Kill all unwanted / service ports
  const handleKillAllPorts = async () => {
    if (!isTauri) {
      setActionMessage({ text: 'Port killing requires desktop runtime', type: 'error' });
      return;
    }

    setKillingAll(true);
    setActionMessage(null);
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const killed = (await invoke('kill_all_unwanted_ports', {
        ports: monitoredPorts,
      })) as number[];

      if (killed.length > 0) {
        const msg = `Successfully killed and freed ${killed.length} port(s): ${killed.join(', ')}`;
        setActionMessage({ text: msg, type: 'success' });
        addLog(`[Port Manager] ${msg}`, 'success');
      } else {
        setActionMessage({ text: 'No unwanted listening ports were found to kill.', type: 'info' });
      }
      // Rescan after mass kill
      await scanPorts();
    } catch (err: any) {
      const errMsg = typeof err === 'string' ? err : err?.message || 'Failed to kill all ports';
      setActionMessage({ text: errMsg, type: 'error' });
      addLog(`[Port Manager Error] ${errMsg}`, 'error');
    } finally {
      setKillingAll(false);
    }
  };

  // Add custom port to list
  const handleAddCustomPort = (e: React.FormEvent) => {
    e.preventDefault();
    const p = parseInt(customPortInput.trim(), 10);
    if (!p || p < 1 || p > 65535) {
      setActionMessage({ text: 'Please enter a valid port between 1 and 65535', type: 'error' });
      return;
    }
    if (!monitoredPorts.includes(p)) {
      const updated = [p, ...monitoredPorts];
      setMonitoredPorts(updated);
      scanPorts(updated);
    }
    setCustomPortInput('');
  };

  if (!isOpen) return null;

  const openPortsCount = Object.values(portStatuses).filter((s) => s.is_open).length;

  return (
    <div className="port-manager-backdrop" onClick={onClose}>
      <div
        className="port-manager-modal hud-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        {/* Corner Crosshairs */}
        <span className="hud-card-corner tl">+</span>
        <span className="hud-card-corner tr">+</span>
        <span className="hud-card-corner bl">+</span>
        <span className="hud-card-corner br">+</span>

        {/* Modal Header */}
        <div className="port-manager-header">
          <div className="flex items-center gap-10">
            <div className="port-manager-icon-box">
              <ShieldAlert size={18} className="text-white" />
            </div>
            <div>
              <div className="port-manager-title">
                PORT GUARDIAN &amp; PROCESS TERMINATOR
              </div>
              <div className="port-manager-subtitle">
                Inspect open TCP listening ports, detect conflicts &amp; kill orphaned background processes
              </div>
            </div>
          </div>
          <button
            type="button"
            className="port-manager-close-btn"
            onClick={onClose}
            title="Close Port Manager"
          >
            <X size={16} />
          </button>
        </div>

        {/* Action Message Banner */}
        {actionMessage && (
          <div className={`port-action-banner ${actionMessage.type}`}>
            {actionMessage.type === 'success' && <CheckCircle2 size={15} />}
            {actionMessage.type === 'error' && <AlertCircle size={15} />}
            {actionMessage.type === 'info' && <Terminal size={15} />}
            <span>{actionMessage.text}</span>
          </div>
        )}

        {/* Master Toolbar */}
        <div className="port-manager-toolbar">
          <div className="flex items-center gap-8">
            <button
              type="button"
              className="port-tool-btn refresh"
              onClick={() => scanPorts()}
              disabled={loading}
              title="Refresh port statuses"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>{loading ? 'Scanning...' : 'Refresh Status'}</span>
            </button>

            <span className="port-summary-badge">
              {openPortsCount} of {monitoredPorts.length} Ports Open
            </span>
          </div>

          {/* Master Kill All Unwanted Ports Button */}
          <button
            type="button"
            className="port-tool-btn kill-all"
            onClick={handleKillAllPorts}
            disabled={killingAll || openPortsCount === 0}
            title="Force-terminate all processes holding monitored service ports"
          >
            <Skull size={14} className="fill-current" />
            <span>{killingAll ? 'Terminating All...' : 'CLOSE ALL UNWANTED PORTS'}</span>
          </button>
        </div>

        {/* Custom Port Add Row */}
        <form onSubmit={handleAddCustomPort} className="port-custom-add-form">
          <div className="port-custom-input-wrap">
            <span className="port-prefix">:</span>
            <input
              type="number"
              className="port-custom-input"
              placeholder="Check or kill custom port (e.g. 5000, 8000)..."
              value={customPortInput}
              onChange={(e) => setCustomPortInput(e.target.value)}
              min={1}
              max={65535}
            />
          </div>
          <button type="submit" className="port-tool-btn add-btn">
            <Plus size={13} />
            <span>Inspect Port</span>
          </button>
        </form>

        {/* Ports List */}
        <div className="port-items-container">
          {monitoredPorts.map((p) => {
            const status = portStatuses[p];
            const isOpen = status?.is_open || false;
            const pid = status?.pid;
            const procName = status?.process_name || (isOpen ? 'Active Process' : 'None');
            const desc = DEFAULT_PORT_DESCRIPTIONS[p] || 'Custom Monitored Port';
            const isTargetHighlight = highlightPort === p;

            return (
              <div
                key={p}
                className={`port-item-card ${isOpen ? 'is-open' : 'is-closed'} ${
                  isTargetHighlight ? 'highlighted' : ''
                }`}
              >
                <div className="port-item-left">
                  <div className="port-item-badge-col">
                    <span className="port-number">:{p}</span>
                    <span className={`port-status-pill ${isOpen ? 'open' : 'free'}`}>
                      <span className="status-dot" />
                      {isOpen ? 'LISTENING' : 'FREE'}
                    </span>
                  </div>

                  <div className="port-item-details">
                    <div className="port-service-name">{desc}</div>
                    <div className="port-meta-line">
                      {isOpen ? (
                        <>
                          <span className="text-secondary">Process:</span>{' '}
                          <span className="font-mono text-white">{procName}</span>
                          {pid && (
                            <>
                              <span className="meta-separator">•</span>
                              <span className="text-secondary">PID:</span>{' '}
                              <span className="font-mono text-white">{pid}</span>
                            </>
                          )}
                        </>
                      ) : (
                        <span className="text-muted">Port is available and clear for binding</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="port-item-actions">
                  {isOpen ? (
                    <button
                      type="button"
                      className="port-kill-btn"
                      onClick={() => handleKillPort(p)}
                      disabled={killingPort === p}
                      title={`Kill process ${procName} (PID ${pid}) occupying port ${p}`}
                    >
                      <Power size={13} />
                      <span>{killingPort === p ? 'Killing...' : 'Kill / Free Port'}</span>
                    </button>
                  ) : (
                    <div className="port-ready-tag">
                      <Zap size={12} className="text-muted" />
                      <span>Available</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer info note */}
        <div className="port-manager-footer-note">
          <span>
            💡 <strong>Quick Tip:</strong> If your C2 server or build service fails with <code>EADDRINUSE</code>, click <strong>CLOSE ALL UNWANTED PORTS</strong> above to release all locked sockets.
          </span>
        </div>
      </div>
    </div>
  );
}
