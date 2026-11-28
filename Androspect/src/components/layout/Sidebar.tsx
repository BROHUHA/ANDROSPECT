import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Monitor,
  Eye,
  BarChart3,
  FolderOpen,
  TerminalSquare,
  Settings,
  PackageCheck,
  BookOpen,
  Wifi,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useDeviceStore, useSettingsStore, useSocketStore } from '../../store';

export default function Sidebar() {
  const devices = useDeviceStore((s) => s.devices);
  const { sidebarCollapsed, toggleSidebar } = useSettingsStore();
  const { isListening, port } = useSocketStore();

  const deviceList = Object.values(devices);
  const onlineCount = deviceList.filter((d) => d.connected).length;

  const navItems = [
    { label: 'Dashboard', icon: LayoutDashboard, path: '/' },
    {
      label: 'Devices',
      icon: Monitor,
      path: '/devices',
      badge: onlineCount > 0 ? onlineCount : undefined,
      badgeType: 'success',
    },
    {
      label: 'Spectate',
      icon: Eye,
      path: '/spectate',
      badge: onlineCount > 0 ? `${onlineCount}` : undefined,
    },
    { label: 'Telemetry', icon: BarChart3, path: '/telemetry' },
    { label: 'Files', icon: FolderOpen, path: '/files' },
    { label: 'Payload Builder', icon: TerminalSquare, path: '/payload' },
  ];

  const utilItems = [
    { label: 'Settings', icon: Settings, path: '/settings' },
    { label: 'Dependencies', icon: PackageCheck, path: '/dependencies' },
    { label: 'User Guide', icon: BookOpen, path: '/guide' },
  ];

  return (
    <aside className={`sidebar ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      {/* Navigation Section */}
      <div className="sidebar-section">
        {!sidebarCollapsed && <div className="sidebar-label">Navigation</div>}
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            className={({ isActive }) =>
              `nav-item${isActive ? ' active' : ''}`
            }
            title={sidebarCollapsed ? item.label : undefined}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <>
                    <span className="nav-bracket tl">┌</span>
                    <span className="nav-bracket tr">┐</span>
                    <span className="nav-bracket bl">└</span>
                    <span className="nav-bracket br">┘</span>
                  </>
                )}
                <item.icon size={18} className="nav-icon" />
                {!sidebarCollapsed && (
                  <>
                    <span className="nav-label">{item.label}</span>
                    {item.badge !== undefined && (
                      <span className={`nav-badge ${item.badgeType || ''}`}>
                        {item.badge}
                      </span>
                    )}
                  </>
                )}
                {sidebarCollapsed && item.badge !== undefined && (
                  <span className="nav-badge-dot" />
                )}
              </>
            )}
          </NavLink>
        ))}
      </div>

      <div style={{ flex: 1 }} />

      {/* Utilities Section */}
      <div className="sidebar-section">
        {!sidebarCollapsed && <div className="sidebar-label">Utilities</div>}
        {utilItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) =>
              `nav-item${isActive ? ' active' : ''}`
            }
            title={sidebarCollapsed ? item.label : undefined}
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <>
                    <span className="nav-bracket tl">┌</span>
                    <span className="nav-bracket tr">┐</span>
                    <span className="nav-bracket bl">└</span>
                    <span className="nav-bracket br">┘</span>
                  </>
                )}
                <item.icon size={18} className="nav-icon" />
                {!sidebarCollapsed && <span className="nav-label">{item.label}</span>}
              </>
            )}
          </NavLink>
        ))}
      </div>

      {/* Sidebar Footer Info Card */}
      <div className="sidebar-footer">
        {!sidebarCollapsed ? (
          <div className="sidebar-status-box">
            <div className="sidebar-status-header">
              <div className="flex items-center gap-6">
                <Wifi size={13} className={isListening ? 'text-accent' : 'text-muted'} />
                <span className="sidebar-status-port">Port {port}</span>
              </div>
              <span className={`sidebar-status-tag ${isListening ? 'online' : 'offline'}`}>
                {isListening ? 'READY' : 'IDLE'}
              </span>
            </div>
            <div className="sidebar-status-details">
              <span>{onlineCount} device{onlineCount === 1 ? '' : 's'} linked</span>
              <button
                type="button"
                className="sidebar-collapse-trigger"
                onClick={toggleSidebar}
                title="Collapse Sidebar"
              >
                <ChevronLeft size={14} />
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="sidebar-expand-btn"
            onClick={toggleSidebar}
            title="Expand Sidebar"
          >
            <ChevronRight size={16} />
          </button>
        )}
      </div>
    </aside>
  );
}
