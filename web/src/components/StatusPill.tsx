import type { ReactNode } from 'react';
import type { TokenStatus } from '@shared/types';
import { useT } from '../i18n/useT';
import { BellIcon, CheckCircleIcon, ClockIcon, XCircleIcon } from './icons';

export interface StatusPillProps {
  status: TokenStatus;
  className?: string;
}

interface StatusStyle {
  bg: string;
  border: string;
  ink: string;
  icon: ReactNode;
}

const statusStyles: Record<TokenStatus, StatusStyle> = {
  waiting: {
    bg: 'var(--status-waiting-bg)',
    border: 'var(--status-waiting-border)',
    ink: 'var(--status-waiting-ink)',
    icon: <ClockIcon width={18} height={18} />,
  },
  get_ready: {
    bg: 'var(--status-get-ready-bg)',
    border: 'var(--status-get-ready-border)',
    ink: 'var(--status-get-ready-ink)',
    icon: <BellIcon width={18} height={18} />,
  },
  your_turn: {
    bg: 'var(--status-your-turn-bg)',
    border: 'var(--status-your-turn-border)',
    ink: 'var(--status-your-turn-ink)',
    icon: <CheckCircleIcon width={18} height={18} />,
  },
  missed: {
    bg: 'var(--status-missed-bg)',
    border: 'var(--status-missed-border)',
    ink: 'var(--status-missed-ink)',
    icon: <XCircleIcon width={18} height={18} />,
  },
  closed: {
    bg: 'var(--status-missed-bg)',
    border: 'var(--status-missed-border)',
    ink: 'var(--status-missed-ink)',
    icon: <XCircleIcon width={18} height={18} />,
  },
};

export function StatusPill({ status, className = '' }: StatusPillProps) {
  const { t } = useT();
  const style = statusStyles[status];

  return (
    <span
      className={[
        'inline-flex items-center gap-2 rounded-[var(--radius-pill)] border px-3.5 py-1.5 text-sm font-semibold leading-none',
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
      <span>{t(`status.${status}`)}</span>
    </span>
  );
}
