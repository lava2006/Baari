import type { ReactNode } from 'react';
import { AlertTriangleIcon, CheckCircleIcon, InfoIcon, WifiOffIcon, XCircleIcon } from './icons';

export type BannerTone = 'info' | 'warning' | 'offline' | 'error' | 'success';

export interface BannerProps {
  tone: BannerTone;
  children: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

const toneStyles: Record<BannerTone, { bg: string; border: string; ink: string; icon: ReactNode }> = {
  info: {
    bg: 'var(--status-waiting-bg)',
    border: 'var(--status-waiting-border)',
    ink: 'var(--status-waiting-ink)',
    icon: <InfoIcon className="mt-0.5 shrink-0" width={20} height={20} />,
  },
  warning: {
    bg: 'var(--status-get-ready-bg)',
    border: 'var(--status-get-ready-border)',
    ink: 'var(--status-get-ready-ink)',
    icon: <AlertTriangleIcon className="mt-0.5 shrink-0" width={20} height={20} />,
  },
  offline: {
    bg: 'var(--color-accent-soft)',
    border: 'var(--color-accent-ring)',
    ink: 'var(--color-accent-soft-ink)',
    icon: <WifiOffIcon className="mt-0.5 shrink-0" width={20} height={20} />,
  },
  error: {
    bg: 'var(--status-missed-bg)',
    border: 'var(--status-missed-border)',
    ink: 'var(--status-missed-ink)',
    icon: <XCircleIcon className="mt-0.5 shrink-0" width={20} height={20} />,
  },
  success: {
    bg: 'var(--status-your-turn-bg)',
    border: 'var(--status-your-turn-border)',
    ink: 'var(--status-your-turn-ink)',
    icon: <CheckCircleIcon className="mt-0.5 shrink-0" width={20} height={20} />,
  },
};

export function Banner({ tone, children, actionLabel, onAction, className = '' }: BannerProps) {
  const style = toneStyles[tone];

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={[
        'flex items-start gap-3 rounded-[var(--radius-md)] border px-4 py-3 text-sm font-medium leading-snug',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={{
        backgroundColor: style.bg,
        borderColor: style.border,
        color: style.ink,
      }}
    >
      {style.icon}
      <div className="flex flex-1 flex-wrap items-center justify-between gap-2">
        <span>{children}</span>
        {actionLabel && onAction ? (
          <button
            type="button"
            onClick={onAction}
            className="min-h-[48px] shrink-0 rounded-[var(--radius-sm)] border border-current px-3.5 text-sm font-semibold underline-offset-2 hover:underline"
          >
            {actionLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}
