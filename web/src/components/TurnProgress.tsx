import type { DisplayTokenState } from '@shared/types';
import { useT } from '../i18n/useT';

export interface TurnProgressProps {
  /** 0 to 1 */
  progress: number;
  state: DisplayTokenState;
  peopleAhead: number;
  tokenNumber: number;
}

const strokeColorByState: Record<DisplayTokenState, string> = {
  waiting: 'var(--status-waiting-border)',
  get_ready: 'var(--status-get-ready-border)',
  your_turn: 'var(--status-your-turn-border)',
  served: 'var(--status-served-border)',
  paused: 'var(--status-paused-border)',
  missed: 'var(--status-missed-border)',
  closed: 'var(--status-missed-border)',
};

/**
 * Signature calm visual: circular progress ring wrapping the massive token number.
 * Smooth CSS transitions respect prefers-reduced-motion automatically.
 */
export function TurnProgress({ progress, state, peopleAhead, tokenNumber }: TurnProgressProps) {
  const { t } = useT();
  const radius = 104;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0.03, Math.min(1, progress));
  const offset = circumference * (1 - clamped);
  const strokeColor = strokeColorByState[state];

  const aheadLabel =
    peopleAhead === 0
      ? t('common.noneAhead')
      : peopleAhead === 1
        ? `1 ${t('common.personAhead')}`
        : `${peopleAhead} ${t('common.peopleAhead')}`;

  return (
    <div className="relative mx-auto flex h-[244px] w-[244px] items-center justify-center">
      <svg
        width="244"
        height="244"
        viewBox="0 0 244 244"
        className="-rotate-90"
        role="progressbar"
        aria-label={t('token.positionLabel')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(clamped * 100)}
      >
        <circle
          cx="122"
          cy="122"
          r={radius}
          fill="none"
          stroke="var(--color-surface-sunken)"
          strokeWidth="12"
        />
        <circle
          cx="122"
          cy="122"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 650ms cubic-bezier(0.22, 1, 0.36, 1), stroke 350ms ease' }}
        />
      </svg>

      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-xs font-semibold tracking-wider text-text-muted uppercase">
          {t('token.label')}
        </span>
        <span
          className="baari-big-number text-text"
          style={{ fontSize: 'clamp(4.25rem, 22vw, 5.25rem)' }}
          aria-label={`${t('token.label')}: ${tokenNumber}`}
        >
          {tokenNumber}
        </span>
        {state === 'waiting' || state === 'get_ready' || state === 'paused' ? (
          <span className="mt-1.5 max-w-[160px] text-xs font-semibold leading-tight text-text-muted">
            {aheadLabel}
          </span>
        ) : null}
      </div>
    </div>
  );
}
