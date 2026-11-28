import { Monitor, TerminalSquare } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface TacticalRadarProps {
  port: number;
}

export default function TacticalRadar({ port }: TacticalRadarProps) {
  const navigate = useNavigate();

  return (
    <div className="tactical-radar-container">
      {/* Outer corner crosshairs */}
      <div className="radar-crosshair tl">+</div>
      <div className="radar-crosshair tr">+</div>
      <div className="radar-crosshair bl">+</div>
      <div className="radar-crosshair br">+</div>

      {/* SVG Polar Sonar Grid */}
      <svg className="tactical-radar-svg" viewBox="0 0 500 420" preserveAspectRatio="xMidYMid meet">
        <defs>
          <radialGradient id="radarSweepGradient" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(255, 255, 255, 0.05)" />
            <stop offset="60%" stopColor="rgba(255, 255, 255, 0.02)" />
            <stop offset="100%" stopColor="rgba(255, 255, 255, 0)" />
          </radialGradient>
        </defs>

        {/* Concentric Sonar Rings */}
        <circle cx="250" cy="200" r="180" className="sonar-ring outer" />
        <circle cx="250" cy="200" r="135" className="sonar-ring mid-outer" />
        <circle cx="250" cy="200" r="90" className="sonar-ring mid-inner" />
        <circle cx="250" cy="200" r="45" className="sonar-ring inner" />
        <circle cx="250" cy="200" r="180" fill="url(#radarSweepGradient)" />

        {/* Polar Axis Lines */}
        <line x1="70" y1="200" x2="430" y2="200" className="sonar-axis horizontal" />
        <line x1="250" y1="20" x2="250" y2="380" className="sonar-axis vertical" />

        {/* Tactical Coordinate Labels */}
        <text x="256" y="70" className="sonar-coord-label">0.00</text>
        <text x="385" y="195" className="sonar-coord-label">20.00</text>
        <text x="80" y="270" className="sonar-coord-label">30.00</text>
        <text x="120" y="340" className="sonar-coord-label">N2.80</text>
        <text x="360" y="340" className="sonar-coord-label">V2.80</text>
      </svg>

      {/* Center Target Lock Reticle */}
      <div className="radar-center-content">
        <div className="radar-target-reticle">
          <span className="reticle-bracket tl" />
          <span className="reticle-bracket tr" />
          <span className="reticle-bracket bl" />
          <span className="reticle-bracket br" />
          <div className="reticle-icon-box">
            <Monitor size={22} className="reticle-monitor-icon" />
          </div>
        </div>

        <div className="radar-status-title">No Targets Synchronized</div>
        <div className="radar-status-desc">
          Start listener on port {port} and launch payload on the target Android device to inspect session telemetry.
        </div>

        <button
          type="button"
          className="radar-action-btn"
          onClick={() => navigate('/payload')}
        >
          <TerminalSquare size={13} className="radar-btn-icon" />
          <span>Generate Payload APK</span>
        </button>
      </div>
    </div>
  );
}
