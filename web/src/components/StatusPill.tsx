import type { ReactNode } from 'react';
import type { DisplayTokenState } from '@shared/types';
import { useT } from '../i18n/useT';
import {
  BellIcon,
  CheckCircleIcon,
  ClockIcon,
  PauseIcon,
  XCircleIcon,
} from './icons';

export interface StatusPillProps {
  status: DisplayTokenState;
  className?: string;
}

interface StatusStyle {
  bg: string;
  border: string;
  ink: string;
  icon: ReactNode;
}

const statusStyles: Record<DisplayTokenState, StatusStyle> = {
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
  served: {
    bg: 'var(--status-served-bg)',
    border: 'var(--status-served-border)',
    ink: 'var(--status-served-ink)',
    icon: <CheckCircleIcon width={18} height={18} />,
  },
  paused: {
    bg: 'var(--status-paused-bg)',
    border: 'var(--status-paused-border)',
    ink: 'var(--status-paused-ink)',
    icon: <PauseIcon width={18} height={18} />,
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
        'inline-flex items-center gap-2 rounded-[var(--radius-pill)] border px-3.5 py-1.5 text-sm font-semibold leading-none whitespace-nowrap',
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
