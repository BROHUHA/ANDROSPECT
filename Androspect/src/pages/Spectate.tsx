import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Eye,
  Camera,
  FolderOpen,
  MessageSquare,
  Phone,
  Users,
  Mic,
  MapPin,
  ArrowLeft,
} from 'lucide-react';
import { useDeviceStore } from '../store';
import CameraPanel from '../components/spectate/CameraPanel';
import FilePanel from '../components/spectate/FilePanel';
import SmsPanel from '../components/spectate/SmsPanel';
import CallsPanel from '../components/spectate/CallsPanel';
import ContactsPanel from '../components/spectate/ContactsPanel';
import MicPanel from '../components/spectate/MicPanel';
import LocationPanel from '../components/spectate/LocationPanel';

const tabs = [
  { key: 'camera', label: 'Camera', icon: Camera },
  { key: 'files', label: 'Files', icon: FolderOpen },
  { key: 'sms', label: 'SMS', icon: MessageSquare },
  { key: 'calls', label: 'Calls', icon: Phone },
  { key: 'contacts', label: 'Contacts', icon: Users },
  { key: 'mic', label: 'Mic', icon: Mic },
  { key: 'location', label: 'Location', icon: MapPin },
] as const;

type TabKey = typeof tabs[number]['key'];

export default function Spectate() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const device = useDeviceStore((s) => (id ? s.devices[id] : undefined));
  const [activeTab, setActiveTab] = useState<TabKey>('camera');

  if (!id || !device) {
    return (
      <div>
        <div className="page-header">
          <div className="page-title">
            <Eye size={22} />
            Spectate
          </div>
        </div>
        <div className="glass-card">
          <div className="empty-state">
            <Eye size={48} />
            <div className="empty-state-title">No Device Selected</div>
            <div className="empty-state-text">
              Select an active device from the Connected Devices list to launch live inspection, camera streaming, and telemetry gathering.
            </div>
            <div style={{ display: 'flex', gap: 12, marginTop: 16 }}>
              <button
                className="glass-btn primary"
                onClick={() => navigate('/devices')}
              >
                <ArrowLeft size={14} />
                View Devices
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const renderPanel = () => {
    switch (activeTab) {
      case 'camera': return <CameraPanel deviceId={id} />;
      case 'files': return <FilePanel deviceId={id} />;
      case 'sms': return <SmsPanel deviceId={id} />;
      case 'calls': return <CallsPanel deviceId={id} />;
      case 'contacts': return <ContactsPanel deviceId={id} />;
      case 'mic': return <MicPanel deviceId={id} />;
      case 'location': return <LocationPanel deviceId={id} />;
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Header */}
      <div className="page-header">
        <div className="page-title">
          <Eye size={22} />
          Spectate
          <span style={{
            fontSize: 13,
            fontWeight: 400,
            color: 'var(--text-secondary)',
            fontFamily: 'var(--font-mono)',
          }}>
            {device.manufacturer} {device.model} ({device.ip})
          </span>
        </div>
        <div className="flex items-center gap-8">
          <span className={`badge ${device.connected ? 'online' : 'offline'}`}>
            {device.connected ? 'Connected' : 'Disconnected'}
          </span>
          <button className="glass-btn" onClick={() => navigate('/devices')}>
            <ArrowLeft size={14} />
            Back
          </button>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="tab-nav">
        {tabs.map((tab) => (
          <div
            key={tab.key}
            className={`tab-item ${activeTab === tab.key ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
          >
            <tab.icon size={14} />
            {tab.label}
          </div>
        ))}
      </div>

      {/* Panel Content */}
      <div style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
        {renderPanel()}
      </div>
    </div>
  );
}
