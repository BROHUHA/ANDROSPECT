import { type ReactNode } from 'react';

interface GlassCardProps {
  title?: string;
  icon?: ReactNode;
  actions?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  noPadding?: boolean;
}

export default function GlassCard({
  title,
  icon,
  actions,
  action,
  children,
  className = '',
  noPadding = false,
}: GlassCardProps) {
  const cardActions = actions || action;
  return (
    <div className={`glass-card ${className}`} style={noPadding ? { padding: 0 } : undefined}>
      {title && (
        <div className="glass-card-header" style={noPadding ? { padding: '16px 20px 0' } : undefined}>
          <div className="glass-card-title">
            {icon}
            {title}
          </div>
          {cardActions && <div className="flex items-center gap-8">{cardActions}</div>}
        </div>
      )}
      <div style={noPadding ? { padding: 0 } : undefined}>{children}</div>
    </div>
  );
}
