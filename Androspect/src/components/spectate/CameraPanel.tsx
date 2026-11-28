import { useState, useEffect } from 'react';
import { Camera, Download, RefreshCw } from 'lucide-react';
import GlassCard from '../glass/GlassCard';
import { useLogStore } from '../../store';
import { useSocket } from '../../hooks/useSocket';

interface CameraPanelProps {
  deviceId: string;
}

export default function CameraPanel({ deviceId }: CameraPanelProps) {
  const addLog = useLogStore((s) => s.addLog);
  const { sendOrder } = useSocket();
  const [cameras] = useState([
    { id: '0', name: 'Back Camera' },
    { id: '1', name: 'Front Camera' },
  ]);
  const [selectedCam, setSelectedCam] = useState('1');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);



  // Listen for real incoming camera telemetry from device
  useEffect(() => {
    const handler = (e: Event) => {
      const customEvent = e as CustomEvent;
      const { event, source, data } = customEvent.detail || {};
      if (source === deviceId && event === 'x0000ca') {
        setLoading(false);
        if (data) {
          try {
            if (data.image && data.buffer) {
              const b64 = typeof data.buffer === 'string'
                ? data.buffer
                : btoa(String.fromCharCode.apply(null, Array.from(new Uint8Array(data.buffer))));
              setCapturedImage(`data:image/jpeg;base64,${b64}`);
              addLog(`Captured frame received from device ${deviceId}`, 'success');
            } else if (typeof data === 'string' && data.startsWith('data:image')) {
              setCapturedImage(data);
              addLog(`Captured frame received from device ${deviceId}`, 'success');
            } else if (typeof data === 'string') {
              setCapturedImage(`data:image/jpeg;base64,${data}`);
              addLog(`Captured frame received from device ${deviceId}`, 'success');
            }
          } catch (err) {
            addLog(`Error parsing camera frame: ${err}`, 'error');
          }
        }
      }
    };

    window.addEventListener('androspect-data', handler);
    return () => window.removeEventListener('androspect-data', handler);
  }, [deviceId, addLog]);

  const handleSnap = async () => {
    setLoading(true);
    addLog(`Transmitting camera snap order to ${deviceId} (camera: ${selectedCam})...`, 'info');
    try {
      await sendOrder(deviceId, 'order', { order: 'x0000ca', extra: selectedCam });
    } catch (err) {
      setLoading(false);
      addLog(`Failed to send camera order: ${err}`, 'error');
    }
  };

  const handleSave = () => {
    if (capturedImage) {
      const a = document.createElement('a');
      a.href = capturedImage;
      a.download = `photo_${deviceId}_${Date.now()}.jpg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      addLog(`Photo saved to local downloads`, 'success');
    }
  };

  return (
    <div className="grid-2">
      <GlassCard title="Camera Controls" icon={<Camera size={16} />}>
        <div className="form-group">
          <label className="form-label">Select Camera</label>
          <select
            className="glass-input"
            value={selectedCam}
            onChange={(e) => setSelectedCam(e.target.value)}
          >
            {cameras.map((cam) => (
              <option key={cam.id} value={cam.id}>
                {cam.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-8">
          <button className="glass-btn primary" onClick={handleSnap} disabled={loading}>
            {loading ? <div className="spinner" /> : <Camera size={14} />}
            {loading ? 'Capturing...' : 'Snap Photo'}
          </button>
          {capturedImage && (
            <button className="glass-btn success" onClick={handleSave}>
              <Download size={14} />
              Save Photo
            </button>
          )}
        </div>
      </GlassCard>

      <GlassCard title="Preview" icon={<RefreshCw size={16} />}>
        {capturedImage ? (
          <div style={{ textAlign: 'center' }}>
            <img
              src={capturedImage}
              alt="Captured"
              style={{
                maxWidth: '100%',
                maxHeight: 320,
                borderRadius: 8,
                border: 'var(--border-glass)',
                objectFit: 'contain',
              }}
            />
          </div>
        ) : (
          <div className="empty-state" style={{ padding: 32 }}>
            <Camera size={36} />
            <div className="empty-state-text">
              {loading ? 'Awaiting response from camera sensor...' : 'Snap a photo to preview it here'}
            </div>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
