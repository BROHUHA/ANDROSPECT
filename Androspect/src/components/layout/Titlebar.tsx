import { useState, useEffect } from 'react';
import { Minus, Square, Copy, X, Maximize2, Minimize2 } from 'lucide-react';
import { useSettingsStore } from '../../store';

interface TitlebarProps {
  isListening?: boolean;
}

export default function Titlebar({ isListening: _isListening }: TitlebarProps) {
  const { sidebarCollapsed, toggleSidebar } = useSettingsStore();
  const [isMaximized, setIsMaximized] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Sync window state on mount & listen to resize / fullscreen
  useEffect(() => {
    let unlistenResize: (() => void) | undefined;

    const initWindowState = async () => {
      try {
        const { getCurrentWindow } = await import('@tauri-apps/api/window');
        const win = getCurrentWindow();
        const max = await win.isMaximized();
        const fs = await win.isFullscreen();
        setIsMaximized(max);
        setIsFullscreen(fs);

        unlistenResize = await win.onResized(async () => {
          try {
            const m = await win.isMaximized();
            const f = await win.isFullscreen();
            setIsMaximized(m);
            setIsFullscreen(f);
          } catch {
            // ignore
          }
        });
      } catch {
        // In browser mode, check document.fullscreenElement
        setIsFullscreen(!!document.fullscreenElement);
      }
    };

    initWindowState();

    // Listen to F11 keyboard shortcut
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F11') {
        e.preventDefault();
        handleToggleFullscreen();
      }
    };

    const handleBrowserFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('fullscreenchange', handleBrowserFullscreenChange);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('fullscreenchange', handleBrowserFullscreenChange);
      if (unlistenResize) unlistenResize();
    };
  }, []);

  const handleMinimize = async (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      await getCurrentWindow().minimize();
    } catch (err) {
      console.warn('[Window] Minimize not available outside Tauri desktop:', err);
    }
  };

  const handleMaximize = async (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      const win = getCurrentWindow();
      await win.toggleMaximize();
      const max = await win.isMaximized();
      setIsMaximized(max);
    } catch (err) {
      console.warn('[Window] Maximize not available outside Tauri desktop:', err);
    }
  };

  const handleToggleFullscreen = async (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      const win = getCurrentWindow();
      const nextFs = !isFullscreen;
      await win.setFullscreen(nextFs);
      setIsFullscreen(nextFs);
    } catch {
      // Browser fallback
      try {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
          setIsFullscreen(true);
        } else {
          await document.exitFullscreen();
          setIsFullscreen(false);
        }
      } catch (err) {
        console.warn('[Window] Fullscreen toggle error:', err);
      }
    }
  };

  const handleClose = async (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      await getCurrentWindow().close();
    } catch {
      window.close();
    }
  };

  return (
    <div
      className="titlebar"
      data-tauri-drag-region
      onDoubleClick={handleMaximize}
    >
      {/* Left: Collapse button & ANDROSPECT logo */}
      <div className="titlebar-brand" onDoubleClick={(e) => e.stopPropagation()}>
        <div
          className="titlebar-logo-wrap"
          onClick={toggleSidebar}
          style={{ cursor: 'pointer' }}
          title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="titlebar-brand-icon"
          >
            <rect width="18" height="18" x="3" y="3" rx="2" />
            <path d="M9 3v18" />
          </svg>
          <span className="titlebar-name">ANDROSPECT</span>
        </div>
      </div>

      {/* Right: Window Controls */}
      <div
        className="titlebar-controls"
        onDoubleClick={(e) => e.stopPropagation()}
        style={{ pointerEvents: 'auto' }}
      >
        {/* Fullscreen Toggle */}
        <button
          className="titlebar-btn"
          onClick={handleToggleFullscreen}
          title={isFullscreen ? 'Exit Fullscreen (F11)' : 'Fullscreen (F11)'}
          type="button"
        >
          {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
        </button>

        {/* Minimize */}
        <button
          className="titlebar-btn"
          onClick={handleMinimize}
          title="Minimize"
          type="button"
        >
          <Minus size={14} />
        </button>

        {/* Maximize / Restore */}
        <button
          className="titlebar-btn"
          onClick={handleMaximize}
          title={isMaximized ? 'Restore Window' : 'Maximize Window'}
          type="button"
        >
          {isMaximized ? <Copy size={12} /> : <Square size={12} />}
        </button>

        {/* Close */}
        <button
          className="titlebar-btn close"
          onClick={handleClose}
          title="Close"
          type="button"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
