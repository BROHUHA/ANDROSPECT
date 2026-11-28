import { useState, useEffect, useCallback } from 'react';
import { Phone, Download, PhoneIncoming, PhoneOutgoing, PhoneMissed, RefreshCw } from 'lucide-react';
import GlassCard from '../glass/GlassCard';
import { useLogStore } from '../../store';
import { useSocket } from '../../hooks/useSocket';
import type { CallEntry } from '../../lib/protocol';

interface CallsPanelProps {
  deviceId: string;
}

export default function CallsPanel({ deviceId }: CallsPanelProps) {
  const addLog = useLogStore((s) => s.addLog);
  const { sendOrder } = useSocket();
  const [callsList, setCallsList] = useState<CallEntry[]>([]);
  const [loading, setLoading] = useState(false);



  const fetchCalls = useCallback(async () => {
    setLoading(true);
    addLog(`Transmitting call log query to device ${deviceId}...`, 'info');
    try {
      await sendOrder(deviceId, 'order', { order: 'x0000cl' });
    } catch (err) {
      setLoading(false);
      addLog(`Failed to query call logs: ${err}`, 'error');
    }
  }, [deviceId, sendOrder, addLog]);

  // Listen for real call logs
  useEffect(() => {
    const handler = (e: Event) => {
      const customEvent = e as CustomEvent;
      const { event, source, data } = customEvent.detail || {};
      if (source === deviceId && event === 'x0000cl') {
        setLoading(false);
        if (data) {
          try {
            const rawList = Array.isArray(data) ? data : data.callsList || data.list;
            if (Array.isArray(rawList)) {
              const mapped: CallEntry[] = rawList.map((item: any) => ({
                phoneNo: item.phoneNo || item.number || 'Unknown',
                name: item.name || null,
                duration: item.duration ? `${item.duration}s` : '--',
                type: typeof item.type === 'number' ? item.type : parseInt(item.type, 10) || 1,
              }));
              setCallsList(mapped);
              addLog(`Retrieved ${mapped.length} call log entries from device`, 'success');
            }
          } catch (err) {
            addLog(`Error parsing call history: ${err}`, 'error');
          }
        }
      }
    };

    window.addEventListener('androspect-data', handler);
    return () => window.removeEventListener('androspect-data', handler);
  }, [deviceId, addLog]);

  // Auto-fetch on mount
  useEffect(() => {
    fetchCalls();
  }, []);

  const handleSaveCsv = () => {
    if (callsList.length === 0) return;
    const headers = ['Phone', 'Name', 'Duration', 'Type'];
    const rows = callsList.map((c) => [
      `"${c.phoneNo.replace(/"/g, '""')}"`,
      `"${(c.name || '').replace(/"/g, '""')}"`,
      `"${c.duration}"`,
      `"${c.type === 1 ? 'INCOMING' : c.type === 2 ? 'OUTGOING' : 'MISSED'}"`,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `calls_${deviceId}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    addLog(`Exported ${callsList.length} call logs to CSV`, 'success');
  };

  const renderCallIcon = (type: number) => {
    if (type === 1) {
      return <PhoneIncoming size={14} style={{ color: 'var(--accent-green)' }} />;
    }
    if (type === 2) {
      return <PhoneOutgoing size={14} style={{ color: 'var(--accent-cyan)' }} />;
    }
    return <PhoneMissed size={14} style={{ color: 'var(--accent-red)' }} />;
  };

  const getCallTypeLabel = (type: number) => {
    if (type === 1) return 'Incoming';
    if (type === 2) return 'Outgoing';
    return 'Missed';
  };

  return (
    <GlassCard
      title="Call Logs"
      icon={<Phone size={16} />}
      actions={
        <div className="flex gap-8">
          <button className="glass-btn" onClick={fetchCalls} disabled={loading} style={{ padding: '4px 10px' }}>
            <RefreshCw size={12} className={loading ? 'spin' : ''} />
            Fetch
          </button>
          <button
            className="glass-btn success"
            onClick={handleSaveCsv}
            disabled={callsList.length === 0}
            style={{ padding: '4px 10px' }}
          >
            <Download size={12} />
            CSV
          </button>
        </div>
      }
    >
      {loading ? (
        <div className="flex items-center gap-8" style={{ padding: 24, justifyContent: 'center' }}>
          <div className="spinner" />
          <span className="text-muted">Fetching call logs from device...</span>
        </div>
      ) : callsList.length === 0 ? (
        <div className="empty-state" style={{ padding: 24 }}>
          <Phone size={36} />
          <div className="empty-state-text">No call history recorded on device or waiting for response</div>
        </div>
      ) : (
        <div style={{ maxHeight: 420, overflowY: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Phone</th>
                <th>Name</th>
                <th>Duration</th>
              </tr>
            </thead>
            <tbody>
              {callsList.map((call, i) => (
                <tr key={i}>
                  <td>
                    <div className="flex items-center gap-6">
                      {renderCallIcon(call.type)}
                      <span className="text-xs text-muted">
                        {getCallTypeLabel(call.type)}
                      </span>
                    </div>
                  </td>
                  <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{call.phoneNo}</td>
                  <td>{call.name || 'Unknown'}</td>
                  <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{call.duration}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </GlassCard>
  );
}
