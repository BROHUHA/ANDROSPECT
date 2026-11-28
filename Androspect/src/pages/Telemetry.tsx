import { useState, useEffect } from 'react';
import { BarChart3, Cpu, MemoryStick, Wifi, Activity, MonitorOff } from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from 'recharts';
import GlassCard from '../components/glass/GlassCard';
import { useDeviceStore } from '../store';

interface TelemetryPoint {
  time: number;
  value: number;
}

export default function Telemetry() {
  const devices = useDeviceStore((s) => s.devices);
  const deviceList = Object.values(devices).filter(d => d.connected);
  const [cpuData, setCpuData] = useState<TelemetryPoint[]>([]);
  const [ramData, setRamData] = useState<TelemetryPoint[]>([]);
  const [netData, setNetData] = useState<TelemetryPoint[]>([]);

  // Listen for real telemetry events from connected devices
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail.event === 'x0000tl' && detail.data) {
        const d = detail.data;
        const now = Date.now();
        if (d.cpu !== undefined) {
          setCpuData((prev) => [...prev.slice(-19), { time: now, value: d.cpu }]);
        }
        if (d.ram_used !== undefined) {
          setRamData((prev) => [...prev.slice(-19), { time: now, value: d.ram_used }]);
        }
        if (d.net_rx !== undefined) {
          setNetData((prev) => [...prev.slice(-19), { time: now, value: d.net_rx }]);
        }
      }
    };
    window.addEventListener('androspect-data', handler);
    return () => window.removeEventListener('androspect-data', handler);
  }, []);

  const chartTheme = {
    bg: 'transparent',
    grid: 'rgba(255,255,255,0.04)',
    text: '#64748b',
    tooltip: {
      backgroundColor: 'rgba(15, 22, 36, 0.95)',
      border: '1px solid rgba(255,255,255,0.08)',
      borderRadius: '8px',
      color: '#e2e8f0',
      fontSize: '12px',
    },
  };

  // Empty state when no devices connected or no data
  if (deviceList.length === 0) {
    return (
      <div>
        <div className="page-header">
          <div className="page-title"><BarChart3 size={22} /> Telemetry</div>
        </div>
        <div className="glass-card" style={{ padding: 48, textAlign: 'center' }}>
          <div className="empty-state">
            <MonitorOff size={48} style={{ color: 'var(--text-muted)', marginBottom: 12 }} />
            <div className="empty-state-title">No Devices Connected</div>
            <div className="empty-state-text">
              Deploy an APK payload to a target device to stream live real-time CPU, RAM, and Network telemetry graphs.
            </div>
          </div>
        </div>
      </div>
    );
  }

  const hasData = cpuData.length > 0 || ramData.length > 0 || netData.length > 0;
  const latestCpu = cpuData.length > 0 ? Math.round(cpuData[cpuData.length - 1].value) : 0;
  const latestRam = ramData.length > 0 ? Math.round(ramData[ramData.length - 1].value) : 0;
  const latestNet = netData.length > 0 ? Math.round(netData[netData.length - 1].value) : 0;

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <BarChart3 size={22} />
          Telemetry
        </div>
        <div className="status-pill">
          <span className="dot" />
          {hasData ? 'LIVE' : 'WAITING'}
        </div>
      </div>

      {/* Stat Widgets */}
      <div className="grid-3" style={{ marginBottom: 16 }}>
        <div className="widget">
          <div className="widget-label"><Cpu size={12} /> CPU Usage</div>
          <div className="widget-value" style={{ color: hasData ? (latestCpu > 80 ? 'var(--accent-red)' : 'var(--accent-teal)') : 'var(--text-muted)' }}>
            {hasData ? `${latestCpu}%` : 'N/A'}
          </div>
          <div className="widget-sub">{hasData ? 'Device processor utilization' : 'Awaiting telemetry data'}</div>
        </div>
        <div className="widget">
          <div className="widget-label"><MemoryStick size={12} /> RAM Usage</div>
          <div className="widget-value" style={{ color: hasData ? 'var(--accent-blue)' : 'var(--text-muted)' }}>
            {hasData ? `${(latestRam / 1024).toFixed(1)} GB` : 'N/A'}
          </div>
          <div className="widget-sub">{hasData ? 'Device memory usage' : 'Awaiting telemetry data'}</div>
        </div>
        <div className="widget">
          <div className="widget-label"><Wifi size={12} /> Network I/O</div>
          <div className="widget-value" style={{ color: hasData ? 'var(--accent-purple)' : 'var(--text-muted)' }}>
            {hasData ? `${latestNet} KB/s` : 'N/A'}
          </div>
          <div className="widget-sub">{hasData ? 'Socket traffic throughput' : 'Awaiting telemetry data'}</div>
        </div>
      </div>

      {!hasData ? (
        <GlassCard title="Awaiting Data" icon={<Activity size={16} />}>
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
            <Activity size={32} style={{ marginBottom: 8, opacity: 0.5 }} />
            <div>{deviceList.length} device(s) connected — waiting for telemetry events...</div>
            <div style={{ fontSize: 11, marginTop: 6, opacity: 0.7 }}>
              The device payload must implement the <code>x0000tl</code> telemetry event to stream data here.
            </div>
          </div>
        </GlassCard>
      ) : (
        <>
          {/* Charts */}
          <div className="grid-2" style={{ marginBottom: 16 }}>
            <GlassCard title="CPU Activity" icon={<Activity size={16} />}>
              <div style={{ height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={cpuData}>
                    <defs>
                      <linearGradient id="cpuGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2dd4bf" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#2dd4bf" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.grid} />
                    <XAxis dataKey="time" hide />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fill: chartTheme.text, fontSize: 10 }}
                      width={35}
                      tickFormatter={(v: number) => `${v}%`}
                    />
                    <Tooltip
                      contentStyle={chartTheme.tooltip}
                      formatter={(value: any) => [`${Math.round(Number(value))}%`, 'CPU']}
                      labelFormatter={() => ''}
                    />
                    <Area
                      type="monotone"
                      dataKey="value"
                      stroke="#2dd4bf"
                      strokeWidth={2}
                      fill="url(#cpuGrad)"
                      animationDuration={500}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </GlassCard>

            <GlassCard title="Memory Usage" icon={<MemoryStick size={16} />}>
              <div style={{ height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={ramData}>
                    <defs>
                      <linearGradient id="ramGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#38bdf8" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.grid} />
                    <XAxis dataKey="time" hide />
                    <YAxis
                      domain={[0, 8192]}
                      tick={{ fill: chartTheme.text, fontSize: 10 }}
                      width={45}
                      tickFormatter={(v: number) => `${(v / 1024).toFixed(1)}G`}
                    />
                    <Tooltip
                      contentStyle={chartTheme.tooltip}
                      formatter={(value: any) => [`${(Number(value) / 1024).toFixed(2)} GB`, 'RAM']}
                      labelFormatter={() => ''}
                    />
                    <Area
                      type="monotone"
                      dataKey="value"
                      stroke="#38bdf8"
                      strokeWidth={2}
                      fill="url(#ramGrad)"
                      animationDuration={500}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </GlassCard>
          </div>

          <GlassCard title="Network Traffic" icon={<Wifi size={16} />}>
            <div style={{ height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={netData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.grid} />
                  <XAxis dataKey="time" hide />
                  <YAxis
                    tick={{ fill: chartTheme.text, fontSize: 10 }}
                    width={45}
                    tickFormatter={(v: number) => `${v}KB`}
                  />
                  <Tooltip
                    contentStyle={chartTheme.tooltip}
                    formatter={(value: any) => [`${Math.round(Number(value))} KB/s`, 'Traffic']}
                    labelFormatter={() => ''}
                  />
                  <Bar
                    dataKey="value"
                    fill="#a78bfa"
                    radius={[4, 4, 0, 0]}
                    animationDuration={500}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>
        </>
      )}
    </div>
  );
}
