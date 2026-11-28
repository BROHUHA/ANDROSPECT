import { useState, useEffect, useCallback } from 'react';
import { Users, Download, RefreshCw } from 'lucide-react';
import GlassCard from '../glass/GlassCard';
import { useLogStore } from '../../store';
import { useSocket } from '../../hooks/useSocket';
import type { ContactEntry } from '../../lib/protocol';

interface ContactsPanelProps {
  deviceId: string;
}

export default function ContactsPanel({ deviceId }: ContactsPanelProps) {
  const addLog = useLogStore((s) => s.addLog);
  const { sendOrder } = useSocket();
  const [contactsList, setContactsList] = useState<ContactEntry[]>([]);
  const [loading, setLoading] = useState(false);



  const fetchContacts = useCallback(async () => {
    setLoading(true);
    addLog(`Transmitting contact book query to device ${deviceId}...`, 'info');
    try {
      await sendOrder(deviceId, 'order', { order: 'x0000cn' });
    } catch (err) {
      setLoading(false);
      addLog(`Failed to query contacts: ${err}`, 'error');
    }
  }, [deviceId, sendOrder, addLog]);

  // Listen for real contacts telemetry
  useEffect(() => {
    const handler = (e: Event) => {
      const customEvent = e as CustomEvent;
      const { event, source, data } = customEvent.detail || {};
      if (source === deviceId && event === 'x0000cn') {
        setLoading(false);
        if (data) {
          try {
            const rawList = Array.isArray(data) ? data : data.contactsList || data.list;
            if (Array.isArray(rawList)) {
              const mapped: ContactEntry[] = rawList.map((item: any) => ({
                name: item.name || 'Unnamed',
                phoneNo: item.phoneNo || item.number || '--',
              }));
              // Alphabetical sort by name
              mapped.sort((a, b) => a.name.localeCompare(b.name));
              setContactsList(mapped);
              addLog(`Extracted ${mapped.length} contacts from device address book`, 'success');
            }
          } catch (err) {
            addLog(`Error parsing contacts: ${err}`, 'error');
          }
        }
      }
    };

    window.addEventListener('androspect-data', handler);
    return () => window.removeEventListener('androspect-data', handler);
  }, [deviceId, addLog]);

  // Auto-fetch on mount
  useEffect(() => {
    fetchContacts();
  }, []);

  const handleSaveCsv = () => {
    if (contactsList.length === 0) return;
    const headers = ['Name', 'Phone Number'];
    const rows = contactsList.map((c) => [
      `"${c.name.replace(/"/g, '""')}"`,
      `"${c.phoneNo.replace(/"/g, '""')}"`,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `contacts_${deviceId}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    addLog(`Exported ${contactsList.length} contacts to CSV`, 'success');
  };

  return (
    <GlassCard
      title="Contacts"
      icon={<Users size={16} />}
      actions={
        <div className="flex gap-8">
          <button className="glass-btn" onClick={fetchContacts} disabled={loading} style={{ padding: '4px 10px' }}>
            <RefreshCw size={12} className={loading ? 'spin' : ''} />
            Fetch
          </button>
          <button
            className="glass-btn success"
            onClick={handleSaveCsv}
            disabled={contactsList.length === 0}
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
          <span className="text-muted">Fetching device contacts...</span>
        </div>
      ) : contactsList.length === 0 ? (
        <div className="empty-state" style={{ padding: 24 }}>
          <Users size={36} />
          <div className="empty-state-text">No contacts found on device or waiting for response</div>
        </div>
      ) : (
        <div style={{ maxHeight: 420, overflowY: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Phone Number</th>
              </tr>
            </thead>
            <tbody>
              {contactsList.map((contact, i) => (
                <tr key={i}>
                  <td style={{ fontWeight: 500 }}>{contact.name}</td>
                  <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{contact.phoneNo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </GlassCard>
  );
}
