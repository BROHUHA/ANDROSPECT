// Socket protocol constants — Androspect protocol layer
// These event names MUST match exactly for the Android client to work

export const ORDER = 'order';

export const EVENTS = {
  camera: 'x0000ca',
  fileManager: 'x0000fm',
  sms: 'x0000sm',
  calls: 'x0000cl',
  contacts: 'x0000cn',
  mic: 'x0000mc',
  location: 'x0000lm',
} as const;

export const DEFAULT_PORT = 42474;

export const PERMISSIONS = [
  'android.permission.WAKE_LOCK',
  'android.permission.CAMERA',
  'android.permission.WRITE_EXTERNAL_STORAGE',
  'android.permission.INTERNET',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.READ_SMS',
  'android.permission.SEND_SMS',
  'android.hardware.camera',
  'android.hardware.camera.autofocus',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.READ_PHONE_STATE',
  'android.permission.READ_EXTERNAL_STORAGE',
  'android.permission.READ_CALL_LOG',
  'android.permission.RECORD_AUDIO',
  'android.permission.MODIFY_AUDIO_SETTINGS',
  'android.permission.ACCESS_FINE_LOCATION',
  'android.permission.READ_CONTACTS',
] as const;

export type EventKey = keyof typeof EVENTS;
export type EventCode = typeof EVENTS[EventKey];

// Device info from handshake
export interface DeviceInfo {
  id: string;
  ip: string;
  port: number;
  country: string | null;
  manufacturer: string;
  model: string;
  release: string;
  connected: boolean;
  connectedAt: number;
}

// Log entry
export interface LogEntry {
  timestamp: number;
  message: string;
  level: 'info' | 'success' | 'error';
}

// Payload build configuration
export interface PayloadConfig {
  serverIp: string;
  serverPort: number;
  bindEnabled: boolean;
  bindMethod: 'BOOT' | 'ACTIVITY';
  targetApkPath: string | null;
  permissions: string[];
}

// SMS entry
export interface SmsEntry {
  phoneNo: string;
  msg: string;
  name?: string;
  date?: string;
  type?: string;
}

// Call log entry
export interface CallEntry {
  phoneNo: string;
  name: string | null;
  duration: string;
  type: number; // 1=INCOMING, 2=OUTGOING
}

// Contact entry
export interface ContactEntry {
  phoneNo: string;
  name: string;
}

// File entry
export interface FileEntry {
  name: string;
  path: string;
  isDir: boolean;
  size?: number;
}

// Camera info
export interface CameraInfo {
  id: string;
  name: string;
}

// Location data
export interface LocationData {
  enable: boolean;
  lat: number;
  lng: number;
}
