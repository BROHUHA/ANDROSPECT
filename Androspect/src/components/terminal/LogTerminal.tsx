import { useLogStore } from '../../store';
import { TerminalSquare, Trash2 } from 'lucide-react';
import { useEffect, useRef } from 'react';

interface LogTerminalProps {
  maxHeight?: string;
}

export default function LogTerminal({ maxHeight = '180px' }: LogTerminalProps) {
  const { logs, clearLogs } = useLogStore();
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [logs]);

  const levelColor = (level: string) => {
    switch (level) {
      case 'success': return 'var(--accent-green)';
      case 'error': return 'var(--accent-red)';
      default: return 'var(--text-secondary)';
    }
  };

  const formatTime = (ts: number) => {
    const d = new Date(ts);
    return d.toLocaleTimeString('en-US', { hour12: false });
  };

  return (
    <div className="terminal-container hud-card">
      <span className="hud-card-corner tl">+</span>
      <span className="hud-card-corner tr">+</span>
      <span className="hud-card-corner bl">+</span>
      <span className="hud-card-corner br">+</span>

      <div className="terminal-header">
        <div className="terminal-title">
          <TerminalSquare size={13} style={{ color: '#ffffff' }} />
          <span>System Log</span>
        </div>
        <button
          className="titlebar-btn"
          onClick={clearLogs}
          title="Clear logs"
          style={{ width: 22, height: 22, color: '#94a3b8' }}
        >
          <Trash2 size={12} />
        </button>
      </div>
      <div ref={bodyRef} className="terminal-body" style={{ maxHeight, overflowY: 'auto', fontFamily: 'var(--font-mono)', fontSize: 11 }}>
        {logs.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontStyle: 'italic', padding: '8px 4px' }}>
            [SYSTEM] Daemon ready. Receiver listening for inbound device connections and orders.
          </div>
        ) : (
          logs.map((log, i) => (
            <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 2 }}>
              <span style={{ color: 'var(--text-muted)', flexShrink: 0 }}>
                [{formatTime(log.timestamp)}]
              </span>
              <span style={{ color: levelColor(log.level) }}>
                {log.message}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
