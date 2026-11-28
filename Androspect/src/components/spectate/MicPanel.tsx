import { useState, useEffect } from 'react';
import { Mic, Square, Download, Volume2 } from 'lucide-react';
import GlassCard from '../glass/GlassCard';
import { useLogStore } from '../../store';
import { useSocket } from '../../hooks/useSocket';

interface MicPanelProps {
  deviceId: string;
}

export default function MicPanel({ deviceId }: MicPanelProps) {
  const addLog = useLogStore((s) => s.addLog);
  const { sendOrder } = useSocket();
  const [seconds, setSeconds] = useState(10);
  const [recording, setRecording] = useState(false);
  const [audioSrc, setAudioSrc] = useState<string | null>(null);

  // Listen for real audio responses from device
  useEffect(() => {
    const handler = (e: Event) => {
      const customEvent = e as CustomEvent;
      const { event, source, data } = customEvent.detail || {};
      if (source === deviceId && event === 'x0000mc') {
        setRecording(false);
        if (data) {
          try {
            if (data.file || data.buffer || data.data) {
              const rawData = data.file || data.buffer || data.data;
              let url: string;
              if (typeof rawData === 'string') {
                if (rawData.startsWith('data:audio')) {
                  url = rawData;
                } else {
                  url = `data:audio/mp3;base64,${rawData}`;
                }
              } else {
                const blob = new Blob([rawData], { type: 'audio/mp3' });
                url = URL.createObjectURL(blob);
              }
              setAudioSrc(url);
              addLog(`Audio sample successfully received from device ${deviceId}`, 'success');
            } else if (typeof data === 'string') {
              setAudioSrc(`data:audio/mp3;base64,${data}`);
              addLog(`Audio sample successfully received from device ${deviceId}`, 'success');
            }
          } catch (err) {
            addLog(`Error parsing microphone audio stream: ${err}`, 'error');
          }
        }
      }
    };

    window.addEventListener('androspect-data', handler);
    return () => window.removeEventListener('androspect-data', handler);
  }, [deviceId, addLog]);

  const handleRecord = async () => {
    if (seconds <= 0) {
      addLog('Recording duration must be at least 1 second', 'error');
      return;
    }
    setRecording(true);
    setAudioSrc(null);
    addLog(`Transmitting microphone record order (${seconds}s) to ${deviceId}...`, 'info');
    try {
      await sendOrder(deviceId, 'order', {
        order: 'x0000mc',
        sec: seconds,
      });
    } catch (err) {
      setRecording(false);
      addLog(`Failed to send mic record order: ${err}`, 'error');
    }
  };

  const handleSave = () => {
    if (audioSrc) {
      const a = document.createElement('a');
      a.href = audioSrc;
      a.download = `audio_${deviceId}_${Date.now()}.mp3`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      addLog(`Audio recording saved to local downloads`, 'success');
    }
  };

  return (
    <div className="grid-2">
      <GlassCard title="Microphone Controls" icon={<Mic size={16} />}>
        <div className="form-group">
          <label className="form-label">Recording Duration (seconds)</label>
          <input
            className="glass-input"
            type="number"
            value={seconds}
            onChange={(e) => setSeconds(Math.max(1, parseInt(e.target.value, 10) || 1))}
            min={1}
            max={300}
            placeholder="10"
          />
        </div>
        <div className="flex gap-8">
          <button
            className={`glass-btn ${recording ? 'danger' : 'primary'}`}
            onClick={handleRecord}
            disabled={recording}
          >
            {recording ? (
              <>
                <Square size={14} className="spin" />
                Recording ({seconds}s)...
              </>
            ) : (
              <>
                <Mic size={14} />
                Record Audio
              </>
            )}
          </button>
          {audioSrc && (
            <button className="glass-btn success" onClick={handleSave}>
              <Download size={14} />
              Save File
            </button>
          )}
        </div>
      </GlassCard>

      <GlassCard title="Audio Playback" icon={<Volume2 size={16} />}>
        {audioSrc ? (
          <div style={{ padding: '24px 16px', textAlign: 'center' }}>
            <audio controls src={audioSrc} style={{ width: '100%', marginBottom: 12 }}>
              Your browser does not support audio playback.
            </audio>
            <div className="text-muted text-xs">Audio format: MP3 / Raw Stream</div>
          </div>
        ) : (
          <div className="empty-state" style={{ padding: 32 }}>
            <Mic size={36} />
            <div className="empty-state-text">
              {recording ? `Recording in progress on target device (${seconds}s)...` : 'Record an audio clip to listen to it here'}
            </div>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
