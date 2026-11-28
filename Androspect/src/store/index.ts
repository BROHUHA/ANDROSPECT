import { create } from 'zustand';
import type { DeviceInfo, LogEntry } from '../lib/protocol';
import { getInitialTheme, applyTheme, type ThemeId } from '../lib/theme';

// ---- Device Store ----
interface DeviceState {
  devices: Record<string, DeviceInfo>;
  selectedDeviceId: string | null;
  addDevice: (device: DeviceInfo) => void;
  removeDevice: (id: string) => void;
  selectDevice: (id: string | null) => void;
  getDevice: (id: string) => DeviceInfo | undefined;
}

export const useDeviceStore = create<DeviceState>((set, get) => ({
  devices: {},
  selectedDeviceId: null,
  addDevice: (device) =>
    set((state) => ({
      devices: { ...state.devices, [device.id]: device },
    })),
  removeDevice: (id) =>
    set((state) => {
      const { [id]: _, ...rest } = state.devices;
      return {
        devices: rest,
        selectedDeviceId: state.selectedDeviceId === id ? null : state.selectedDeviceId,
      };
    }),
  selectDevice: (id) => set({ selectedDeviceId: id }),
  getDevice: (id) => get().devices[id],
}));

// ---- Socket Store ----
interface SocketState {
  isListening: boolean;
  port: number;
  setListening: (listening: boolean) => void;
  setPort: (port: number) => void;
}

export const useSocketStore = create<SocketState>((set) => ({
  isListening: false,
  port: 42474,
  setListening: (listening) => set({ isListening: listening }),
  setPort: (port) => set({ port }),
}));

// ---- Log Store ----
interface LogState {
  logs: LogEntry[];
  addLog: (message: string, level?: LogEntry['level']) => void;
  clearLogs: () => void;
}

export const useLogStore = create<LogState>((set) => ({
  logs: [],
  addLog: (message, level = 'info') =>
    set((state) => ({
      logs: [
        ...state.logs,
        { timestamp: Date.now(), message, level },
      ],
    })),
  clearLogs: () => set({ logs: [] }),
}));

// ---- Settings Store ----
interface SettingsState {
  theme: ThemeId;
  sidebarCollapsed: boolean;
  notificationsEnabled: boolean;
  downloadPath: string;
  setTheme: (theme: ThemeId) => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setNotifications: (enabled: boolean) => void;
  setDownloadPath: (path: string) => void;
}

const initialTheme = getInitialTheme();
applyTheme(initialTheme);

const initialSidebarCollapsed = (() => {
  try {
    return localStorage.getItem('androspect_sidebar_collapsed') === 'true';
  } catch {
    return false;
  }
})();

export const useSettingsStore = create<SettingsState>((set) => ({
  theme: initialTheme,
  sidebarCollapsed: initialSidebarCollapsed,
  notificationsEnabled: true,
  downloadPath: '~/Androspect/Downloads',
  setTheme: (theme) => {
    applyTheme(theme);
    set({ theme });
  },
  toggleSidebar: () =>
    set((state) => {
      const next = !state.sidebarCollapsed;
      try {
        localStorage.setItem('androspect_sidebar_collapsed', String(next));
      } catch {}
      return { sidebarCollapsed: next };
    }),
  setSidebarCollapsed: (collapsed) => {
    try {
      localStorage.setItem('androspect_sidebar_collapsed', String(collapsed));
    } catch {}
    set({ sidebarCollapsed: collapsed });
  },
  setNotifications: (enabled) => set({ notificationsEnabled: enabled }),
  setDownloadPath: (path) => set({ downloadPath: path }),
}));

