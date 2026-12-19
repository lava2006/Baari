import { useCallback, useEffect, useRef, useState } from 'react';
import { CONFIG } from '@shared/config';
import type { DisplayTokenState, TokenView } from '@shared/types';
import { ApiError, getApiClient } from '../api/client';
import {
  Banner,
  Button,
  Card,
  Screen,
  Skeleton,
  StatusPill,
  Toast,
} from '../components';
import { ColdNightSection } from '../components/ColdNightSection';
import { TurnProgress } from '../components/TurnProgress';
import { BellIcon, ShareIcon } from '../components/icons';
import { formatMinutesAgo, useOnlineStatus } from '../hooks/useOnlineStatus';
import { useVisibilityPoll } from '../hooks/useVisibilityPoll';
import { useT } from '../i18n/useT';
import type { Theme } from '../theme/useTheme';
import { triggerTurnAlert, unlockAlertAudio } from '../utils/alert';
import { loadCachedTokenView, saveCachedTokenView } from '../utils/storage';

interface TokenPageProps {
  tokenId: string;
  theme: Theme;
  onToggleTheme: () => void;
  onNavigate: (path: string) => void;
  refreshSignal?: number;
}

export default function TokenPage({
  tokenId,
  theme,
  onToggleTheme,
  onNavigate,
  refreshSignal = 0,
}: TokenPageProps) {
  const { t } = useT();
  const browserOnline = useOnlineStatus();
  const [view, setView] = useState<TokenView | null>(() => loadCachedTokenView(tokenId));
  const [loading, setLoading] = useState(() => !loadCachedTokenView(tokenId));
  const [apiOffline, setApiOffline] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [alertUnlocked, setAlertUnlocked] = useState(false);
  const [tickKey, setTickKey] = useState(0);

  const prevStateRef = useRef<DisplayTokenState | null>(null);
  const prevServingRef = useRef<number | null>(null);

  const fetchToken = useCallback(async () => {
    try {
      const api = await getApiClient();
      const next = await api.getToken(tokenId);
      setApiOffline(false);
      setNotFound(false);
      setView(next);
      saveCachedTokenView(tokenId, next);

      if (
        prevStateRef.current !== null &&
        prevStateRef.current !== next.displayState &&
        (next.displayState === 'get_ready' || next.displayState === 'your_turn')
      ) {
        triggerTurnAlert(next.displayState === 'your_turn');
      }
      prevStateRef.current = next.displayState;

      if (prevServingRef.current !== null && prevServingRef.current !== next.nowServing) {
        setTickKey((k) => k + 1);
      }
      prevServingRef.current = next.nowServing;
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setNotFound(true);
      } else {
        setApiOffline(true);
      }
    } finally {
      setLoading(false);
    }
  }, [tokenId]);

  useEffect(() => {
    void fetchToken();
  }, [fetchToken, refreshSignal]);

  useVisibilityPoll(fetchToken, CONFIG.POLL_TOKEN_MS, !notFound);

  useEffect(() => {
    const onMock = () => void fetchToken();
    window.addEventListener('baari:mock-updated', onMock);
    window.addEventListener('storage', onMock);
    return () => {
      window.removeEventListener('baari:mock-updated', onMock);
      window.removeEventListener('storage', onMock);
    };
  }, [fetchToken]);

  const handleShare = async () => {
    const url = window.location.href;
    const text = view
      ? `${t('token.shareTitle')}: #${view.number} — ${view.queue.name}`
      : t('token.shareTitle');
    if (navigator.share) {
      try {
        await navigator.share({ title: t('app.name'), text, url });
        return;
      } catch {
        /* fallback */
      }
    }
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      /* ignore */
    }
    setToastMsg(t('common.copied'));
  };

  if (loading && !view) {
    return (
      <Screen theme={theme} onToggleTheme={onToggleTheme}>
        <Card className="flex flex-col items-center gap-4 py-8">
          <Skeleton className="h-7 w-28 rounded-full" />
          <Skeleton className="h-56 w-56 rounded-full" />
          <Skeleton className="h-5 w-40" />
        </Card>
      </Screen>
    );
  }

  if (notFound || !view) {
    return (
      <Screen theme={theme} onToggleTheme={onToggleTheme} title={t('token.notFoundTitle')}>
        <Banner tone="error">
          {t('token.notFoundBody')}
        </Banner>
        <Button variant="primary" fullWidth onClick={() => onNavigate('/')}>
          {t('notFound.backHome')}
        </Button>
      </Screen>
    );
  }

  const displayState = view.displayState;
  const isOffline = !browserOnline || apiOffline;
  const minsAgo = formatMinutesAgo(view.updatedAt);

  // PRD rule: Done (served) shows a thank-you line and nothing else.
  if (displayState === 'served') {
    return (
      <Screen theme={theme} onToggleTheme={onToggleTheme}>
        <Card className="my-auto flex flex-col items-center gap-4 py-12 text-center">
          <StatusPill status="served" />
          <p className="baari-big-number text-text">{view.number}</p>
          <p className="text-lg font-semibold text-text">{t('token.servedThanks')}</p>
        </Card>
      </Screen>
    );
  }

  const stateBannerMap: Record<
    Exclude<DisplayTokenState, 'served'>,
    { tone: 'info' | 'warning' | 'error' | 'success'; text: string }
  > = {
    waiting: { tone: 'info', text: t('token.waitingBanner') },
    get_ready: { tone: 'warning', text: t('token.getReadyBanner') },
    your_turn: { tone: 'success', text: t('token.yourTurnBanner') },
    missed: { tone: 'error', text: t('token.missedBanner') },
    paused: { tone: 'warning', text: t('token.pausedBanner') },
    closed: { tone: 'error', text: t('token.closedBanner') },
  };
  const bannerInfo = stateBannerMap[displayState];

  return (
    <Screen
      theme={theme}
      onToggleTheme={onToggleTheme}
      footer={
        <Button variant="secondary" fullWidth onClick={() => void handleShare()}>
          <ShareIcon width={18} height={18} />
          <span>{t('common.share')}</span>
        </Button>
      }
    >
      {isOffline ? (
        <Banner tone="offline" actionLabel={t('common.retry')} onAction={() => void fetchToken()}>
          {t('common.offlinePrefix')} (
          {minsAgo === 0 ? t('common.justNow') : `${minsAgo} ${t('common.minAgo')}`}).
        </Banner>
      ) : null}

      <div className="text-center">
        <p className="text-base font-bold text-text">{view.queue.name}</p>
      </div>

      <Card
        key={displayState}
        className={[
          'baari-state-in flex flex-col items-center gap-4 py-6 text-center',
          displayState === 'your_turn' ? 'border-2 border-[var(--status-your-turn-border)]' : '',
          displayState === 'get_ready' ? 'border-2 border-[var(--status-get-ready-border)]' : '',
        ].join(' ')}
      >
        <div aria-live="polite" aria-atomic="true">
          <StatusPill status={displayState} />
        </div>

        <TurnProgress
          progress={view.progress}
          state={displayState}
          peopleAhead={view.peopleAhead}
          tokenNumber={view.number}
        />

        <div className="grid w-full grid-cols-2 gap-2.5 pt-1">
          <div className="rounded-[var(--radius-md)] bg-surface-sunken px-3 py-2.5">
            <p className="text-xs font-semibold text-text-muted uppercase">
              {t('common.nowServing')}
            </p>
            <p
              key={tickKey}
              className="baari-tick mt-0.5 text-2xl font-extrabold tabular-nums text-text"
            >
              {view.nowServing > 0 ? view.nowServing : '—'}
            </p>
          </div>
          <div className="rounded-[var(--radius-md)] bg-surface-sunken px-3 py-2.5">
            <p className="text-xs font-semibold text-text-muted uppercase">
              {t('token.positionLabel')}
            </p>
            <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-text">
              {displayState === 'your_turn'
                ? '0'
                : displayState === 'missed' || displayState === 'closed'
                  ? '—'
                  : view.peopleAhead}
            </p>
          </div>
        </div>

        {/* Estimate & be-back-by (exact PRD rules; hidden when paused/stale) */}
        {displayState === 'waiting' || displayState === 'get_ready' || displayState === 'paused' ? (
          view.estimateUnavailableReason ? (
            <div className="space-y-0.5 rounded-[var(--radius-md)] bg-surface-sunken px-4 py-2.5 w-full">
              <p className="text-sm font-bold text-text">{t('token.estimateUnavailable')}</p>
              <p className="text-xs text-text-muted">
                {view.estimateUnavailableReason === 'paused'
                  ? t('token.estHiddenPaused')
                  : t('token.estHiddenStale')}
              </p>
            </div>
          ) : view.estimatedLabel ? (
            <div className="grid w-full grid-cols-2 gap-2.5">
              <div className="rounded-[var(--radius-md)] border border-border px-3 py-2">
                <p className="text-[11px] font-semibold text-text-muted uppercase">
                  {t('token.estimatedLabel')}
                </p>
                <p className="text-sm font-bold text-text">{view.estimatedLabel}</p>
              </div>
              <div className="rounded-[var(--radius-md)] border border-accent bg-accent-soft px-3 py-2">
                <p className="text-[11px] font-semibold text-accent-soft-ink uppercase">
                  {t('token.beBackByLabel')}
                </p>
                <p className="text-sm font-bold text-accent-soft-ink">{view.beBackByLabel}</p>
              </div>
            </div>
          ) : null
        ) : null}
      </Card>

      <Banner tone={bannerInfo.tone}>{bannerInfo.text}</Banner>

      {displayState === 'waiting' || displayState === 'get_ready' ? (
        <button
          type="button"
          onClick={() => {
            unlockAlertAudio();
            setAlertUnlocked(true);
            triggerTurnAlert(false);
          }}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[var(--radius-md)] border border-border bg-surface px-4 text-sm font-semibold text-text hover:bg-surface-sunken"
        >
          <BellIcon width={18} height={18} />
          <span>{alertUnlocked ? t('token.enableAlerts') : t('token.unlockAlerts')}</span>
        </button>
      ) : null}

      <ColdNightSection
        coldNight={view.queue.coldNight}
        coldLowC={view.queue.coldLowC}
        places={view.queue.places}
      />

      <Toast message={toastMsg} onDismiss={() => setToastMsg(null)} />
    </Screen>
  );
}
