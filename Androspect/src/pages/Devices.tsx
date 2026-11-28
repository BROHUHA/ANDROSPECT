import { Monitor, Eye, RefreshCw, Radio } from 'lucide-react';
import { useDeviceStore, useLogStore } from '../store';
import { useNavigate } from 'react-router-dom';

export default function Devices() {
  const devices = useDeviceStore((s) => s.devices);
  const selectDevice = useDeviceStore((s) => s.selectDevice);
  const addLog = useLogStore((s) => s.addLog);
  const navigate = useNavigate();
  const deviceList = Object.values(devices);

  const handleOpenLab = (id: string) => {
    selectDevice(id);
    navigate(`/spectate/${id}`);
  };

  const handleRefresh = () => {
    addLog(`Active device count: ${deviceList.length}. Waiting for incoming device handshakes on receiver port.`, 'info');
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <Monitor size={22} />
          Connected Devices
        </div>
        <button className="glass-btn primary" onClick={handleRefresh}>
          <RefreshCw size={14} />
          Refresh
        </button>
      </div>

      {deviceList.length === 0 ? (
        <div className="glass-card">
          <div className="empty-state">
            <Radio size={48} style={{ color: 'var(--accent-blue)', opacity: 0.8 }} />
            <div className="empty-state-title">Awaiting Device Connections</div>
            <div className="empty-state-text">
              Start the C2 Server on the Dashboard and deploy an APK payload to connect target Android devices. Incoming handshakes will register automatically.
            </div>
            <button
              className="glass-btn"
              onClick={() => navigate('/')}
              style={{ marginTop: 16 }}
            >
              Go to Dashboard
            </button>
          </div>
        </div>
      ) : (
        <div className="glass-card p-0" style={{ padding: 0 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Status</th>
                <th>Country</th>
                <th>Manufacturer</th>
                <th>Model</th>
                <th>Release</th>
                <th>IP Address</th>
                <th>Port</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {deviceList.map((device) => (
                <tr key={device.id} className="clickable" onClick={() => handleOpenLab(device.id)}>
                  <td>
                    <span className={`status-dot ${device.connected ? 'online' : 'offline'}`} />
                  </td>
                  <td>{device.country || '--'}</td>
                  <td>{device.manufacturer}</td>
                  <td>{device.model}</td>
                  <td>{device.release}</td>
                  <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{device.ip}</td>
                  <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{device.port}</td>
                  <td>
                    <button
                      className="glass-btn primary"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenLab(device.id);
                      }}
                      style={{ padding: '4px 12px', fontSize: 11 }}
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
    </div>
  );
}
