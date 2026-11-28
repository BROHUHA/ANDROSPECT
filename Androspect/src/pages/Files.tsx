import { useState } from 'react';
import {
  FolderOpen,
  FileText,
  Download,
  Trash2,
  Search,
  HardDrive,
} from 'lucide-react';
import GlassCard from '../components/glass/GlassCard';

interface SavedFile {
  id: string;
  name: string;
  type: 'image' | 'audio' | 'text' | 'apk' | 'csv';
  size: number;
  device: string;
  timestamp: number;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleString();
}

function getTypeColor(type: string): string {
  switch (type) {
    case 'image': return 'var(--accent-blue)';
    case 'audio': return 'var(--accent-purple)';
    case 'csv': return 'var(--accent-green)';
    case 'apk': return 'var(--accent-orange)';
    default: return 'var(--text-muted)';
  }
}

export default function Files() {
  const [files] = useState<SavedFile[]>([]);
  const [search, setSearch] = useState('');

  const filtered = files.filter((f) =>
    f.name.toLowerCase().includes(search.toLowerCase()) ||
    f.device.toLowerCase().includes(search.toLowerCase())
  );

  const totalSize = files.reduce((sum, f) => sum + f.size, 0);

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <FolderOpen size={22} />
          Files
        </div>
        <div className="flex items-center gap-8">
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            background: 'var(--glass-bg)',
            border: '1px solid var(--glass-border)',
            borderRadius: 8,
            padding: '6px 12px',
          }}>
            <Search size={14} style={{ color: 'var(--text-muted)' }} />
            <input
              className="glass-input"
              placeholder="Search files..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ border: 'none', background: 'transparent', padding: 0, width: 180 }}
            />
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid-3" style={{ marginBottom: 16 }}>
        <div className="widget">
          <div className="widget-label"><FileText size={12} /> Total Files</div>
          <div className="widget-value">{files.length}</div>
        </div>
        <div className="widget">
          <div className="widget-label"><HardDrive size={12} /> Total Size</div>
          <div className="widget-value">{formatSize(totalSize)}</div>
        </div>
        <div className="widget">
          <div className="widget-label"><FolderOpen size={12} /> Devices</div>
          <div className="widget-value">{new Set(files.map((f) => f.device)).size}</div>
        </div>
      </div>

      {/* File Table */}
      <GlassCard title="Downloaded Files" icon={<FolderOpen size={16} />}>
        {filtered.length === 0 ? (
          <div className="empty-state" style={{ padding: 32 }}>
            <FolderOpen size={36} />
            <div className="empty-state-title">No files found</div>
            <div className="empty-state-text">
              Files captured from connected devices will appear here
            </div>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Size</th>
                <th>Device</th>
                <th>Date</th>
                <th style={{ width: 80 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((file) => (
                <tr key={file.id}>
                  <td>
                    <div className="flex items-center gap-8">
                      <FileText size={14} style={{ color: getTypeColor(file.type) }} />
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>{file.name}</span>
                    </div>
                  </td>
                  <td>
                    <span className="badge" style={{
                      background: `color-mix(in srgb, ${getTypeColor(file.type)} 15%, transparent)`,
                      color: getTypeColor(file.type),
                      fontSize: 10,
                      padding: '2px 8px',
                      borderRadius: 4,
                    }}>
                      {file.type.toUpperCase()}
                    </span>
                  </td>
                  <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                    {formatSize(file.size)}
                  </td>
                  <td>{file.device}</td>
                  <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {formatTime(file.timestamp)}
                  </td>
                  <td>
                    <div className="flex items-center gap-4">
                      <button className="icon-btn" title="Download">
                        <Download size={14} />
                      </button>
                      <button className="icon-btn" title="Delete" style={{ color: 'var(--accent-red)' }}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </GlassCard>
    </div>
  );
}
