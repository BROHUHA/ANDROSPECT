import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Monitor,
  Play,
  Square as StopIcon,
  TerminalSquare,
  Eye,
  Zap,
  ExternalLink,
  ArrowRight,
  ShieldAlert,
  Power,
} from 'lucide-react';
import GlassCard from '../components/glass/GlassCard';
import LogTerminal from '../components/terminal/LogTerminal';
import TacticalRadar from '../components/dashboard/TacticalRadar';
import PortManagerModal from '../components/dashboard/PortManagerModal';
import { useDeviceStore, useSocketStore } from '../store';
import { useSocket } from '../hooks/useSocket';
import { DEFAULT_PORT } from '../lib/protocol';

function BentoPixelMatrix({ variant }: { variant: 1 | 2 | 3 | 4 }) {
  if (variant === 1) {
    return (
      <div className="bento-pixel-matrix v1">
        <span className="pixel-col"><i className="p off" /><i className="p off" /><i className="p on" /></span>
        <span className="pixel-col"><i className="p on" /><i className="p on" /><i className="p on" /></span>
        <span className="pixel-col"><i className="p off" /><i className="p on" /><i className="p on" /></span>
        <span className="pixel-col"><i className="p off" /><i className="p off" /><i className="p on" /></span>
      </div>
    );
  }
  if (variant === 2) {
    return (
      <div className="bento-pixel-matrix v2">
        <span className="pixel-col"><i className="p on" /><i className="p off" /><i className="p on" /></span>
        <span className="pixel-col"><i className="p on" /><i className="p on" /><i className="p off" /></span>
        <span className="pixel-col"><i className="p off" /><i className="p on" /><i className="p on" /></span>
      </div>
    );
  }
  if (variant === 3) {
    return (
      <div className="bento-pixel-matrix v3">
        <span className="pixel-col"><i className="p on" /><i className="p on" /></span>
        <span className="pixel-col"><i className="p off" /><i className="p on" /></span>
      </div>
    );
  }
  return (
    <div className="bento-pixel-matrix v4">
      <span className="pixel-col"><i className="p on" /><i className="p off" /><i className="p on" /></span>
      <span className="pixel-col"><i className="p on" /><i className="p on" /><i className="p on" /></span>
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const devices = useDeviceStore((s) => s.devices);
  const { isListening, port, setPort } = useSocketStore();
  const { startServer, stopServer } = useSocket();
  const [inputPort, setInputPort] = useState(String(port));

  const deviceList = Object.values(devices);
  const onlineCount = deviceList.filter((d) => d.connected).length;

  const [showPortManager, setShowPortManager] = useState(false);
  const [currentPortStatus, setCurrentPortStatus] = useState<{
    isOpen: boolean;
    pid: number | null;
    processName: string | null;
  }>({ isOpen: false, pid: null, processName: null });
  const [totalOpenPorts, setTotalOpenPorts] = useState(0);

  const checkPortStatus = useCallback(async () => {
    const isTauri =
      typeof window !== 'undefined' &&
      ('__TAURI_INTERNALS__' in window || '__TAURI__' in window);
    if (!isTauri) return;

    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const p = parseInt(inputPort, 10) || DEFAULT_PORT;
      const res = (await invoke('get_ports_status', {
        ports: [p, 42474, 3001, 1420],
      })) as Array<{
        port: number;
        is_open: boolean;
        pid: number | null;
        process_name: string | null;
      }>;

      const current = res.find((r) => r.port === p);
      if (current) {
        setCurrentPortStatus({
          isOpen: current.is_open,
          pid: current.pid,
          processName: current.process_name,
        });
      }

      const openCount = res.filter((r) => r.is_open).length;
      setTotalOpenPorts(openCount);
    } catch {
      // ignore
    }
  }, [inputPort]);

  useEffect(() => {
    checkPortStatus();
    const interval = setInterval(checkPortStatus, 4000);
    return () => clearInterval(interval);
  }, [checkPortStatus]);

  const handleQuickKillCurrentPort = async () => {
    const isTauri =
      typeof window !== 'undefined' &&
      ('__TAURI_INTERNALS__' in window || '__TAURI__' in window);
    if (!isTauri) return;

    const p = parseInt(inputPort, 10) || DEFAULT_PORT;
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('kill_port_process', { port: p });
      await checkPortStatus();
    } catch (err) {
      console.error('Quick kill failed:', err);
    }
  };

  // Enforce scrolling from top on mount
  useEffect(() => {
    const mainEl = document.querySelector('.main-content');
    if (mainEl) {
      mainEl.scrollTop = 0;
    }
    window.scrollTo(0, 0);
  }, []);

  const handleListen = () => {
    const p = parseInt(inputPort, 10) || DEFAULT_PORT;
    setPort(p);
    startServer(p);
  };

  const handleStop = () => {
    stopServer();
  };

  const handlePresetPort = (preset: number) => {
    setInputPort(String(preset));
    if (!isListening) {
      setPort(preset);
    }
  };

  return (
    <div className="dashboard-container tactical-hud">
      {/* Outer framing corner crosshairs */}
      <span className="hud-corner-crosshair top-left">+</span>
      <span className="hud-corner-crosshair top-right">+</span>
      <span className="hud-corner-crosshair mid-left">+</span>
      <span className="hud-corner-crosshair mid-right">+</span>
      <span className="hud-corner-crosshair bottom-left">+</span>
      <span className="hud-corner-crosshair bottom-right">+</span>

      {/* ============================================================
          CLEAN & MINIMAL EXECUTIVE HERO
          ============================================================ */}
      <section className="executive-command-header minimal-hero">
        <div className="command-header-main">
          <div className="command-eyebrow-container">
            <span className="hud-bracket tl">┌</span>
            <span className="hud-bracket tr">┐</span>
            <span className="hud-bracket bl">└</span>
            <span className="hud-bracket br">┘</span>
            <div className="eyebrow-badge">
              <span>SYSTEM ACTIVE // V2.5</span>
              <span style={{ opacity: 0.4 }}>•</span>
              <span style={{ color: '#64748b' }}>ENGINE: STANDBY</span>
            </div>
          </div>

          <h1 className="command-title">Security Operations Center</h1>
          <p className="command-subtitle">
            Android forensic instrumentation, live viewport streaming, and automated payload synthesis.
          </p>
        </div>

        {/* Center Technical Data Indicator Badge */}
        <div className="command-header-indicator">
          [ DATA INDICATOR ]
        </div>

        {/* Clean Port & Daemon Control */}
        <div className="command-header-controls">
          <div className="control-panel-glass minimal-controls hud-card">
            <span className="hud-card-corner tl">+</span>
            <span className="hud-card-corner tr">+</span>
            <span className="hud-card-corner bl">+</span>
            <span className="hud-card-corner br">+</span>

            <div className="port-selector-row">
              <span className="port-control-label">PORT:</span>
              <div className="port-preset-chips">
                {[42474, 8080, 8443, 9001].map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`preset-chip ${Number(inputPort) === p ? 'active' : ''}`}
                    onClick={() => handlePresetPort(p)}
                    disabled={isListening}
                  >
                    {p}
                  </button>
                ))}
              </div>

              {/* Port Guardian & Terminator Trigger */}
              <button
                type="button"
                className={`port-manager-trigger-btn ${totalOpenPorts > 0 ? 'has-open' : ''}`}
                onClick={() => setShowPortManager(true)}
                title="Open Port Guardian & Process Terminator to inspect open ports and kill processes"
              >
                <ShieldAlert size={12} />
                <span>Ports &amp; Kill {totalOpenPorts > 0 ? `(${totalOpenPorts})` : ''}</span>
              </button>
            </div>

            <div className="control-action-row">
              <div className="port-input-box">
                <span className="port-prefix">:</span>
                <input
                  className="port-input-field"
                  type="number"
                  value={inputPort}
                  onChange={(e) => setInputPort(e.target.value)}
                  placeholder="Port"
                  min={1025}
                  max={65535}
                  disabled={isListening}
                />
              </div>

              {!isListening ? (
                <button className="primary-action-btn start" onClick={handleListen}>
                  <Play size={14} className="fill-current" />
                  <span>Start Server</span>
                </button>
              ) : (
                <button className="primary-action-btn stop" onClick={handleStop}>
                  <StopIcon size={14} className="fill-current" />
                  <span>Halt Server</span>
                </button>
              )}

              {/* Quick kill button if current port is occupied while server is idle */}
              {currentPortStatus.isOpen && !isListening && (
                <button
                  type="button"
                  className="port-quick-kill-btn"
                  onClick={handleQuickKillCurrentPort}
                  title={`Port ${inputPort} is locked by ${currentPortStatus.processName || 'PID ' + currentPortStatus.pid}. Click to kill it.`}
                >
                  <Power size={13} />
                  <span>Kill :{inputPort}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          OPERATIONAL BENTO TILES (4 Primary Mission Vectors)
          ============================================================ */}
      <section className="operational-bento-grid">
        {/* Bento 1: Target Devices */}
        <div
          className="bento-tile interactive hud-card"
          onClick={() => navigate('/devices')}
        >
          <span className="hud-card-corner tl">+</span>
          <span className="hud-card-corner tr">+</span>
          <span className="hud-card-corner bl">+</span>
          <span className="hud-card-corner br">+</span>
          <div className="bento-tile-glow" />
          <div className="bento-header">
            <div className="bento-icon-group">
              <div className="bento-icon-wrap">
                <Monitor size={17} />
              </div>
              <BentoPixelMatrix variant={1} />
            </div>
            <span className="bento-badge">
              {onlineCount > 0 ? `${onlineCount} ONLINE` : 'AWAITING'}
            </span>
          </div>
          <div className="bento-content">
            <div className="bento-stat-num">{onlineCount}</div>
            <div className="bento-title">Target Devices</div>
            <div className="bento-desc">Live session streams & remote telemetry</div>
          </div>
          <div className="bento-footer">
            <span>Manage Targets</span>
            <ArrowRight size={13} className="bento-arrow" />
          </div>
        </div>

        {/* Bento 2: Payload Builder */}
        <div
          className="bento-tile interactive hud-card"
          onClick={() => navigate('/payload')}
        >
          <span className="hud-card-corner tl">+</span>
          <span className="hud-card-corner tr">+</span>
          <span className="hud-card-corner bl">+</span>
          <span className="hud-card-corner br">+</span>
          <div className="bento-tile-glow" />
          <div className="bento-header">
            <div className="bento-icon-group">
              <div className="bento-icon-wrap">
                <TerminalSquare size={17} />
              </div>
              <BentoPixelMatrix variant={2} />
            </div>
            <span className="bento-badge">READY</span>
          </div>
          <div className="bento-content">
            <div className="bento-stat-num font-mono">APK</div>
            <div className="bento-title">Payload Factory</div>
            <div className="bento-desc">Decompile, inject hook, and recompile APK</div>
          </div>
          <div className="bento-footer">
            <span>Build Payload</span>
            <ArrowRight size={13} className="bento-arrow" />
          </div>
        </div>

        {/* Bento 3: Live Spectator */}
        <div
          className="bento-tile interactive hud-card"
          onClick={() => navigate('/spectate')}
        >
          <span className="hud-card-corner tl">+</span>
          <span className="hud-card-corner tr">+</span>
          <span className="hud-card-corner bl">+</span>
          <span className="hud-card-corner br">+</span>
          <div className="bento-tile-glow" />
          <div className="bento-header">
            <div className="bento-icon-group">
              <div className="bento-icon-wrap">
                <Eye size={17} />
              </div>
              <BentoPixelMatrix variant={3} />
            </div>
            <span className="bento-badge">
              {onlineCount > 0 ? 'STREAMING' : 'STANDBY'}
            </span>
          </div>
          <div className="bento-content">
            <div className="bento-stat-num font-mono">LIVE</div>
            <div className="bento-title">Screen Spectator</div>
            <div className="bento-desc">Low-latency screen streaming viewport</div>
          </div>
          <div className="bento-footer">
            <span>Open Viewport</span>
            <ArrowRight size={13} className="bento-arrow" />
          </div>
        </div>

        {/* Bento 4: Traffic & Engine Integrity */}
        <div
          className="bento-tile interactive hud-card"
          onClick={() => navigate('/telemetry')}
        >
          <span className="hud-card-corner tl">+</span>
          <span className="hud-card-corner tr">+</span>
          <span className="hud-card-corner bl">+</span>
          <span className="hud-card-corner br">+</span>
          <div className="bento-tile-glow" />
          <div className="bento-header">
            <div className="bento-icon-group">
              <div className="bento-icon-wrap">
                <Zap size={17} />
              </div>
              <BentoPixelMatrix variant={4} />
            </div>
            <span className="bento-badge">ARMED</span>
          </div>
          <div className="bento-content">
            <div className="bento-stat-num">
              {isListening ? `${(onlineCount * 14.2 + 2.4).toFixed(1)}` : '0.0'}
              <span className="bento-unit">KB/s</span>
            </div>
            <div className="bento-title">Network & Engine</div>
            <div className="bento-desc">Hardware utilization & socket throughput</div>
          </div>
          <div className="bento-footer">
            <span>View Forensics</span>
            <ArrowRight size={13} className="bento-arrow" />
          </div>
        </div>
      </section>

      {/* ============================================================
          ACTIVE SESSIONS & REAL-TIME LOG TERMINAL
          ============================================================ */}
      <section className="dashboard-lower-grid">
        {/* Active Target Sessions Table / Radar */}
        <GlassCard
          title={`Target Sessions (${deviceList.length})`}
          icon={<Monitor size={15} style={{ color: '#ffffff' }} />}
          className="hud-card"
          action={
            <button
              type="button"
              className="glass-btn-xs"
              onClick={() => navigate('/devices')}
            >
              All Targets
              <ExternalLink size={11} />
            </button>
          }
        >
          {deviceList.length === 0 ? (
            <TacticalRadar port={port} />
          ) : (
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Target Device</th>
                    <th>Endpoint</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {deviceList.map((device) => (
                    <tr
                      key={device.id}
                      className="clickable"
                      onClick={() => navigate(`/spectate/${device.id}`)}
                    >
                      <td>
                        <div className="flex items-center gap-6">
                          <span className={`status-dot ${device.connected ? 'online' : 'offline'}`} />
                          <span className="status-text">{device.connected ? 'Online' : 'Offline'}</span>
                        </div>
                      </td>
                      <td>
                        <div className="device-name-cell">
                          <span className="device-model-text">{device.model || 'Android Target'}</span>
                          <span className="device-manf-tag">{device.manufacturer}</span>
                        </div>
                      </td>
                      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                        {device.ip}:{device.port || port}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="glass-btn-xs accent"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/spectate/${device.id}`);
                          }}
                        >
                          <Eye size={12} />
                          Spectate
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </GlassCard>

        {/* Live Terminal */}
        <div className="dashboard-terminal-wrap">
          <LogTerminal maxHeight="380px" />
        </div>
      </section>

      {/* Port Guardian & Process Terminator Modal */}
      <PortManagerModal
        isOpen={showPortManager}
        onClose={() => {
          setShowPortManager(false);
          checkPortStatus();
        }}
        highlightPort={parseInt(inputPort, 10) || DEFAULT_PORT}
      />
    </div>
  );
}
