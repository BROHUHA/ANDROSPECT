import { useState, useEffect, useCallback } from 'react';
import { FolderOpen, File, Download, ArrowLeft, ChevronRight, RefreshCw } from 'lucide-react';
import GlassCard from '../glass/GlassCard';
import { useLogStore } from '../../store';
import { useSocket } from '../../hooks/useSocket';

interface FilePanelProps {
  deviceId: string;
}

interface FileItem {
  name: string;
  isDir: boolean;
  size?: number;
}

export default function FilePanel({ deviceId }: FilePanelProps) {
  const addLog = useLogStore((s) => s.addLog);
  const { sendOrder } = useSocket();
  const [currentPath, setCurrentPath] = useState('/storage/emulated/0/');
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(false);



  // Fetch directory listing
  const fetchDirectory = useCallback(async (dirPath: string) => {
    setLoading(true);
    addLog(`Requesting directory listing for: ${dirPath}`, 'info');
    try {
      await sendOrder(deviceId, 'order', {
        order: 'x0000fm',
        extra: 'ls',
        path: dirPath,
      });
    } catch (err) {
      setLoading(false);
      addLog(`Failed to send file listing request: ${err}`, 'error');
    }
  }, [deviceId, sendOrder, addLog]);

  // Listen for real incoming file manager events from device
  useEffect(() => {
    const handler = (e: Event) => {
      const customEvent = e as CustomEvent;
      const { event, source, data } = customEvent.detail || {};
      if (source === deviceId && event === 'x0000fm') {
        setLoading(false);
        if (data) {
          try {
            // Case 1: Directory listing
            const rawList = Array.isArray(data) ? data : data.list;
            if (Array.isArray(rawList)) {
              const mapped: FileItem[] = rawList.map((item: any) => ({
                name: item.name || String(item),
                isDir: Boolean(item.isDir ?? item.directory ?? false),
                size: typeof item.size === 'number' ? item.size : undefined,
              }));
              // Sort directories first, then alphabetical
              mapped.sort((a, b) => {
                if (a.isDir && !b.isDir) return -1;
                if (!a.isDir && b.isDir) return 1;
                return a.name.localeCompare(b.name);
              });
              setFiles(mapped);
              addLog(`Loaded ${mapped.length} items from ${currentPath}`, 'success');
              return;
            }

            // Case 2: File download payload
            if (data.file || data.buffer || data.data) {
              const rawData = data.file || data.buffer || data.data;
              const fileName = data.name || 'downloaded_file';
              let blob: Blob;

              if (typeof rawData === 'string') {
                const byteChars = atob(rawData);
                const byteNumbers = new Array(byteChars.length);
                for (let i = 0; i < byteChars.length; i++) {
                  byteNumbers[i] = byteChars.charCodeAt(i);
                }
                blob = new Blob([new Uint8Array(byteNumbers)]);
              } else {
                blob = new Blob([rawData]);
              }

              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = fileName;
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              URL.revokeObjectURL(url);
              addLog(`File successfully downloaded: ${fileName}`, 'success');
            }
          } catch (err) {
            addLog(`Error parsing file system response: ${err}`, 'error');
          }
        }
      }
    };

    window.addEventListener('androspect-data', handler);
    return () => window.removeEventListener('androspect-data', handler);
  }, [deviceId, currentPath, addLog]);

  // Initial fetch on mount
  useEffect(() => {
    fetchDirectory(currentPath);
  }, []);

  const handleNavigate = (dirName: string) => {
    const newPath = currentPath.endsWith('/')
      ? `${currentPath}${dirName}/`
      : `${currentPath}/${dirName}/`;
    setCurrentPath(newPath);
    fetchDirectory(newPath);
  };

  const handleBack = () => {
    const parts = currentPath.split('/').filter(Boolean);
    if (parts.length > 0) {
      parts.pop();
    }
    const newPath = parts.length > 0 ? `/${parts.join('/')}/` : '/storage/emulated/0/';
    setCurrentPath(newPath);
    fetchDirectory(newPath);
  };

  const handleDownload = async (fileName: string) => {
    const targetPath = currentPath.endsWith('/')
      ? `${currentPath}${fileName}`
      : `${currentPath}/${fileName}`;
    addLog(`Initiating download for: ${targetPath}`, 'info');
    try {
      await sendOrder(deviceId, 'order', {
        order: 'x0000fm',
        extra: 'dl',
        path: targetPath,
      });
    } catch (err) {
      addLog(`Failed to request download: ${err}`, 'error');
    }
  };

  const formatSize = (bytes?: number) => {
    if (bytes === undefined || bytes === null) return '--';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(1) + ' MB';
  };

  return (
    <GlassCard
      title="File Manager"
      icon={<FolderOpen size={16} />}
      actions={
        <div className="flex gap-8">
          <button className="glass-btn" onClick={handleBack} style={{ padding: '4px 10px' }}>
            <ArrowLeft size={12} />
            Back
          </button>
          <button
            className="glass-btn primary"
            onClick={() => fetchDirectory(currentPath)}
            disabled={loading}
            style={{ padding: '4px 10px' }}
          >
            <RefreshCw size={12} className={loading ? 'spin' : ''} />
            Refresh
          </button>
        </div>
      }
    >
      <div
        style={{
          padding: '6px 12px',
          background: 'var(--bg-terminal)',
          borderRadius: 6,
          fontFamily: 'var(--font-mono)',
          fontSize: 11,
          color: 'var(--text-muted)',
          marginBottom: 12,
        }}
      >
        {currentPath}
      </div>

      {loading ? (
        <div className="flex items-center gap-8" style={{ padding: 24, justifyContent: 'center' }}>
          <div className="spinner" />
          <span className="text-muted">Loading remote files...</span>
        </div>
      ) : files.length === 0 ? (
        <div className="empty-state" style={{ padding: 24 }}>
          <FolderOpen size={36} />
          <div className="empty-state-text">
            No files found in directory or waiting for response.
          </div>
        </div>
      ) : (
        <div style={{ maxHeight: 420, overflowY: 'auto' }}>
          {files.map((file, i) => (
            <div
              key={i}
              className="flex items-center justify-between"
              style={{
                padding: '8px 12px',
                borderBottom: '1px solid rgba(255,255,255,0.03)',
                cursor: file.isDir ? 'pointer' : 'default',
              }}
              onClick={() => file.isDir && handleNavigate(file.name)}
            >
              <div className="flex items-center gap-8">
                {file.isDir ? (
                  <FolderOpen size={16} style={{ color: 'var(--accent-amber)' }} />
                ) : (
                  <File size={16} style={{ color: 'var(--text-muted)' }} />
                )}
                <span style={{ fontSize: 13 }}>{file.name}</span>
              </div>
              <div className="flex items-center gap-12">
                {!file.isDir && (
                  <>
                    <span className="text-muted text-xs">{formatSize(file.size)}</span>
                    <button
                      className="glass-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDownload(file.name);
                      }}
                      title="Download File"
                      style={{ padding: '2px 8px' }}
                    >
                      <Download size={12} />
                    </button>
                  </>
                )}
                {file.isDir && <ChevronRight size={14} style={{ color: 'var(--text-muted)' }} />}
              </div>
            </div>
          ))}
        </div>
      )}
    </GlassCard>
  );
}
