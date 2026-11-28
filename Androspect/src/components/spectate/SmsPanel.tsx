import { useState, useEffect, useCallback } from 'react';
import { MessageSquare, Send, Download, RefreshCw } from 'lucide-react';
import GlassCard from '../glass/GlassCard';
import { useLogStore } from '../../store';
import { useSocket } from '../../hooks/useSocket';
import type { SmsEntry } from '../../lib/protocol';

interface SmsPanelProps {
  deviceId: string;
}

export default function SmsPanel({ deviceId }: SmsPanelProps) {
  const addLog = useLogStore((s) => s.addLog);
  const { sendOrder } = useSocket();
  const [smsList, setSmsList] = useState<SmsEntry[]>([]);
  const [phoneNo, setPhoneNo] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);



  const fetchSmsList = useCallback(async () => {
    setLoading(true);
    addLog(`Transmitting SMS retrieval order to ${deviceId}...`, 'info');
    try {
      await sendOrder(deviceId, 'order', { order: 'x0000sm', extra: 'ls' });
    } catch (err) {
      setLoading(false);
      addLog(`Failed to query SMS: ${err}`, 'error');
    }
  }, [deviceId, sendOrder, addLog]);

  // Listen for real SMS telemetry
  useEffect(() => {
    const handler = (e: Event) => {
      const customEvent = e as CustomEvent;
      const { event, source, data } = customEvent.detail || {};
      if (source === deviceId && event === 'x0000sm') {
        setLoading(false);
        if (data) {
          try {
            const rawList = Array.isArray(data) ? data : data.smsList || data.list;
            if (Array.isArray(rawList)) {
              const mapped: SmsEntry[] = rawList.map((item: any) => ({
                phoneNo: item.phoneNo || item.address || item.number || 'Unknown',
                name: item.name || item.person || '',
                date: item.date ? (typeof item.date === 'number' ? new Date(item.date).toLocaleDateString() : String(item.date)) : '--',
                msg: item.msg || item.body || item.message || '',
                type: item.type === 1 || item.type === 'inbox' ? 'inbox' : 'sent',
              }));
              setSmsList(mapped);
              addLog(`Extracted ${mapped.length} SMS messages from device`, 'success');
            } else if (data.status === 'sent' || data.success) {
              setSending(false);
              addLog(`SMS successfully dispatched by device!`, 'success');
            }
          } catch (err) {
            addLog(`Error parsing SMS stream: ${err}`, 'error');
          }
        }
      }
    };

    window.addEventListener('androspect-data', handler);
    return () => window.removeEventListener('androspect-data', handler);
  }, [deviceId, addLog]);

  // Auto-fetch on mount
  useEffect(() => {
    fetchSmsList();
  }, []);

  const handleSendSms = async () => {
    if (!phoneNo.trim() || !message.trim()) {
      addLog('Destination phone number and message body are required', 'error');
      return;
    }
    setSending(true);
    addLog(`Requesting device to send SMS to ${phoneNo}...`, 'info');
    try {
      await sendOrder(deviceId, 'order', {
        order: 'x0000sm',
        extra: 'sendSMS',
        to: phoneNo.trim(),
        sms: message.trim(),
      });
      setMessage('');
      setTimeout(() => setSending(false), 2000);
    } catch (err) {
      setSending(false);
      addLog(`Failed to send SMS command: ${err}`, 'error');
    }
  };

  const handleSaveCsv = () => {
    if (smsList.length === 0) return;
    const headers = ['Phone', 'Name', 'Date', 'Type', 'Message'];
    const rows = smsList.map((s) => [
      `"${s.phoneNo.replace(/"/g, '""')}"`,
      `"${(s.name || '').replace(/"/g, '""')}"`,
      `"${s.date || '--'}"`,
      `"${s.type || 'inbox'}"`,
      `"${s.msg.replace(/"/g, '""')}"`,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `sms_${deviceId}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    addLog(`Exported ${smsList.length} SMS messages to CSV`, 'success');
  };

  return (
    <div className="grid-2">
      {/* Send SMS */}
      <GlassCard title="Send SMS" icon={<Send size={16} />}>
        <div className="form-group">
          <label className="form-label">Phone Number</label>
          <input
            className="glass-input"
            value={phoneNo}
            onChange={(e) => setPhoneNo(e.target.value)}
            placeholder="+1 234 567 8900"
          />
        </div>
        <div className="form-group">
          <label className="form-label">Message</label>
          <textarea
            className="glass-input"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Type your message..."
            rows={4}
            style={{ resize: 'vertical' }}
          />
        </div>
        <button className="glass-btn primary" onClick={handleSendSms} disabled={sending}>
          {sending ? <div className="spinner" /> : <Send size={14} />}
          {sending ? 'Dispatching...' : 'Send SMS'}
        </button>
      </GlassCard>

      {/* SMS List */}
      <GlassCard
        title="SMS Inbox & Logs"
        icon={<MessageSquare size={16} />}
        actions={
          <div className="flex gap-8">
            <button className="glass-btn" onClick={fetchSmsList} disabled={loading} style={{ padding: '4px 10px' }}>
              <RefreshCw size={12} className={loading ? 'spin' : ''} />
              Fetch
            </button>
            <button className="glass-btn success" onClick={handleSaveCsv} disabled={smsList.length === 0} style={{ padding: '4px 10px' }}>
              <Download size={12} />
              CSV
            </button>
          </div>
        }
      >
        {loading ? (
          <div className="flex items-center gap-8" style={{ padding: 24, justifyContent: 'center' }}>
            <div className="spinner" />
            <span className="text-muted">Fetching messages from device...</span>
          </div>
        ) : smsList.length === 0 ? (
          <div className="empty-state" style={{ padding: 24 }}>
            <MessageSquare size={36} />
            <div className="empty-state-text">No SMS messages found or waiting for device response</div>
          </div>
        ) : (
          <div style={{ maxHeight: 380, overflowY: 'auto' }}>
            {smsList.map((sms, i) => (
              <div
                key={i}
                style={{
                  padding: '8px 12px',
                  borderBottom: '1px solid rgba(255,255,255,0.03)',
                }}
              >
                <div className="flex items-center justify-between" style={{ marginBottom: 4 }}>
                  <div className="flex items-center gap-8">
                    <span style={{ fontSize: 13, fontWeight: 500 }}>
                      {sms.name || sms.phoneNo}
                    </span>
                    <span
                      style={{
                        fontSize: 10,
                        padding: '1px 6px',
                        borderRadius: 4,
                        background: sms.type === 'inbox' ? 'rgba(74, 222, 128, 0.1)' : 'rgba(96, 165, 250, 0.1)',
                        color: sms.type === 'inbox' ? 'var(--accent-green)' : 'var(--accent-cyan)',
                      }}
                    >
                      {(sms.type || 'inbox').toUpperCase()}
                    </span>
                  </div>
                  <span className="text-muted text-xs">{sms.date}</span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                  {sms.msg}
                </div>
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </div>
  );
}
