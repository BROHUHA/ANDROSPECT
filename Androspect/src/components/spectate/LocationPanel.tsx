import { useState, useEffect, useCallback } from 'react';
import { MapPin, RefreshCw, AlertTriangle, ExternalLink } from 'lucide-react';
import GlassCard from '../glass/GlassCard';
import { useLogStore } from '../../store';
import { useSocket } from '../../hooks/useSocket';

interface LocationPanelProps {
  deviceId: string;
}

export default function LocationPanel({ deviceId }: LocationPanelProps) {
  const addLog = useLogStore((s) => s.addLog);
  const { sendOrder } = useSocket();
  const [location, setLocation] = useState<{ lat: number; lng: number; altitude?: number; accuracy?: number } | null>(null);
  const [gpsEnabled, setGpsEnabled] = useState(true);
  const [loading, setLoading] = useState(false);



  const fetchLocation = useCallback(async () => {
    setLoading(true);
    addLog(`Transmitting GPS location request to device ${deviceId}...`, 'info');
    try {
      await sendOrder(deviceId, 'order', { order: 'x0000lm' });
    } catch (err) {
      setLoading(false);
      addLog(`Failed to query GPS: ${err}`, 'error');
    }
  }, [deviceId, sendOrder, addLog]);

  // Listen for real location telemetry from device
  useEffect(() => {
    const handler = (e: Event) => {
      const customEvent = e as CustomEvent;
      const { event, source, data } = customEvent.detail || {};
      if (source === deviceId && event === 'x0000lm') {
        setLoading(false);
        if (data) {
          try {
            if (data.enabled === false || data.status === 'disabled') {
              setGpsEnabled(false);
              addLog(`Location services are disabled on target device`, 'error');
              return;
            }
            const lat = typeof data.lat === 'number' ? data.lat : parseFloat(data.lat || data.latitude);
            const lng = typeof data.lng === 'number' ? data.lng : parseFloat(data.lng || data.longitude);

            if (!isNaN(lat) && !isNaN(lng)) {
              setGpsEnabled(true);
              setLocation({
                lat,
                lng,
                altitude: data.altitude ? parseFloat(data.altitude) : undefined,
                accuracy: data.accuracy ? parseFloat(data.accuracy) : undefined,
              });
              addLog(`GPS coordinates received: ${lat.toFixed(6)}, ${lng.toFixed(6)}`, 'success');
            }
          } catch (err) {
            addLog(`Error parsing location coordinates: ${err}`, 'error');
          }
        }
      }
    };

    window.addEventListener('androspect-data', handler);
    return () => window.removeEventListener('androspect-data', handler);
  }, [deviceId, addLog]);

  // Auto-fetch on mount
  useEffect(() => {
    fetchLocation();
  }, []);

  const openInMaps = () => {
    if (location) {
      const url = `https://www.google.com/maps?q=${location.lat},${location.lng}`;
      window.open(url, '_blank');
    }
  };

  return (
    <GlassCard
      title="Device Location"
      icon={<MapPin size={16} />}
      actions={
        <div className="flex gap-8">
          <button
            className="glass-btn primary"
            onClick={fetchLocation}
            disabled={loading}
            style={{ padding: '4px 10px' }}
          >
            <RefreshCw size={12} className={loading ? 'spin' : ''} />
            Refresh
          </button>
          {location && (
            <button
              className="glass-btn success"
              onClick={openInMaps}
              style={{ padding: '4px 10px' }}
            >
              <ExternalLink size={12} />
              Google Maps
            </button>
          )}
        </div>
      }
    >
      {loading ? (
        <div className="flex items-center gap-8" style={{ padding: 48, justifyContent: 'center' }}>
          <div className="spinner" />
          <span className="text-muted">Querying GPS hardware on device...</span>
        </div>
      ) : !gpsEnabled ? (
        <div className="empty-state" style={{ padding: 32 }}>
          <AlertTriangle size={36} style={{ color: 'var(--accent-amber)' }} />
          <div className="empty-state-title">GPS Disabled</div>
          <div className="empty-state-text">
            Location provider is switched off or unavailable on the target device
          </div>
        </div>
      ) : location ? (
        <div>
          <div className="flex gap-16 mb-16">
            <div className="widget" style={{ flex: 1 }}>
              <div className="widget-label">Latitude</div>
              <div className="widget-value" style={{ fontSize: 18 }}>
                {location.lat.toFixed(6)}
              </div>
            </div>
            <div className="widget" style={{ flex: 1 }}>
              <div className="widget-label">Longitude</div>
              <div className="widget-value" style={{ fontSize: 18 }}>
                {location.lng.toFixed(6)}
              </div>
            </div>
            {location.accuracy !== undefined && (
              <div className="widget" style={{ flex: 1 }}>
                <div className="widget-label">Accuracy</div>
                <div className="widget-value" style={{ fontSize: 18 }}>
                  ±{location.accuracy.toFixed(1)}m
                </div>
              </div>
            )}
          </div>

          <div
            style={{
              padding: '16px',
              borderRadius: 8,
              background: 'var(--bg-terminal)',
              border: 'var(--border-glass)',
              fontFamily: 'var(--font-mono)',
              fontSize: 12,
              lineHeight: 1.8,
            }}
          >
            <div className="text-muted">Target Coordinates:</div>
            <div style={{ color: 'var(--accent-cyan)' }}>
              GeoURI: geo:{location.lat},{location.lng}
            </div>
            <div>
              Google Maps:{' '}
              <a
                href={`https://www.google.com/maps?q=${location.lat},${location.lng}`}
                target="_blank"
                rel="noreferrer"
                style={{ color: 'var(--accent-green)', textDecoration: 'underline' }}
              >
                https://www.google.com/maps?q={location.lat},{location.lng}
              </a>
            </div>
          </div>
        </div>
      ) : (
        <div className="empty-state" style={{ padding: 32 }}>
          <MapPin size={36} />
          <div className="empty-state-text">
            Click Refresh to fetch live GPS coordinates from the device
          </div>
        </div>
      )}
    </GlassCard>
  );
}
