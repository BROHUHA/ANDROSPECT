import { useEffect, useRef, useCallback } from 'react';
import { useDeviceStore, useLogStore, useSocketStore } from '../store';
import type { DeviceInfo } from '../lib/protocol';

/**
 * useSocket — manages the socket.io sidecar lifecycle.
 * Communicates with the native Rust background process supervisor.
 */
export function useSocket() {
  const addDevice = useDeviceStore((s) => s.addDevice);
  const removeDevice = useDeviceStore((s) => s.removeDevice);
  const addLog = useLogStore((s) => s.addLog);
  const { setListening, port } = useSocketStore();
  const unlistenRef = useRef<(() => void) | null>(null);

  const isTauri =
    typeof window !== 'undefined' &&
    ('__TAURI_INTERNALS__' in window || '__TAURI__' in window);

  const handleSidecarMessage = useCallback(
    (msg: any) => {
      if (!msg) return;

      switch (msg.event) {
        case 'server_started':
          addLog(`Socket.io server listening on port ${msg.port}`, 'success');
          setListening(true);
          break;

        case 'victim_connect': {
          const device: DeviceInfo = {
            id: msg.id,
            ip: msg.ip,
            port: msg.port,
            country: null,
            manufacturer: msg.manf || 'Unknown',
            model: msg.model || 'Unknown',
            release: msg.release || 'Unknown',
            connected: true,
            connectedAt: Date.now(),
          };
          addDevice(device);
          addLog(
            `New device connected: ${device.manufacturer} ${device.model} (${device.ip})`,
            'success'
          );
          break;
        }

        case 'victim_disconnect':
          removeDevice(msg.id);
          addLog(`Device disconnected: ${msg.id}`, 'error');
          break;

        case 'error':
          addLog(`Server error: ${msg.message}`, 'error');
          break;

        // Device data events — dispatched via custom DOM events
        case 'x0000ca':
        case 'x0000fm':
        case 'x0000sm':
        case 'x0000cl':
        case 'x0000cn':
        case 'x0000mc':
        case 'x0000lm':
          window.dispatchEvent(
            new CustomEvent('androspect-data', {
              detail: { event: msg.event, source: msg.source, data: msg.data },
            })
          );
          break;
      }
    },
    [addDevice, removeDevice, addLog, setListening]
  );

  // Set up event listener and poll initial status
  useEffect(() => {
    if (!isTauri) return;

    let isMounted = true;

    async function initListener() {
      try {
        const { listen } = await import('@tauri-apps/api/event');
        const { invoke } = await import('@tauri-apps/api/core');

        const unlisten = await listen<string>('androspect-sidecar', (event) => {
          if (!isMounted) return;
          try {
            const raw = event.payload;
            const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
            handleSidecarMessage(parsed);
          } catch {
            addLog(`[C2 Server] ${event.payload}`, 'info');
          }
        });

        if (isMounted) {
          unlistenRef.current = unlisten;
        } else {
          unlisten();
        }

        // Query initial supervisor services status
        try {
          const status = await invoke<{
            build_server_running: boolean;
            c2_server_running: boolean;
            c2_port: number;
          }>('get_services_status');

          if (isMounted && status.c2_server_running) {
            setListening(true);
          }
        } catch {
          // Fallback if command not ready
        }
      } catch (err) {
        console.warn('Failed to initialize Tauri event listener:', err);
      }
    }

    initListener();

    return () => {
      isMounted = false;
      if (unlistenRef.current) {
        unlistenRef.current();
        unlistenRef.current = null;
      }
    };
  }, [isTauri, handleSidecarMessage, setListening, addLog]);

  const startServer = useCallback(
    async (listenPort?: number) => {
      const p = listenPort || port;

      if (isTauri) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          await invoke('start_c2_server', { port: p });
          setListening(true);
          addLog(`Server daemon activated on port ${p}`, 'success');
        } catch (err) {
          addLog(`Failed to start C2 server: ${err}`, 'error');
          setListening(false);
        }
      } else {
        addLog('Error: Desktop runtime required to manage background servers.', 'error');
        setListening(false);
      }
    },
    [port, addLog, setListening, isTauri]
  );

  const stopServer = useCallback(async () => {
    if (isTauri) {
      try {
        const { invoke } = await import('@tauri-apps/api/core');
        await invoke('stop_c2_server');
        setListening(false);
        addLog('C2 Server stopped', 'info');
      } catch (err) {
        addLog(`Failed to stop server: ${err}`, 'error');
      }
    } else {
      setListening(false);
      addLog('Server stopped', 'info');
    }
  }, [addLog, setListening, isTauri]);

  const sendOrder = useCallback(
    async (deviceId: string, event: string, data: any) => {
      if (isTauri) {
        try {
          const { invoke } = await import('@tauri-apps/api/core');
          await invoke('send_c2_order', {
            orderJson: JSON.stringify({
              target: deviceId,
              event: event,
              data: data,
            }),
          });
        } catch (err) {
          addLog(`Failed to send order: ${err}`, 'error');
        }
      } else {
        addLog('Error: Desktop runtime required to transmit orders.', 'error');
      }
    },
    [addLog, isTauri]
  );

  return { startServer, stopServer, sendOrder };
}
