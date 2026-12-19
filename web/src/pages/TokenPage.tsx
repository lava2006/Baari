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
  refreshSignal?: number;
}

function deriveDisplayState(view: TokenView): DisplayTokenState {
  if (view.queue.status === 'closed') return 'closed';
  if (view.queue.status === 'paused' && (view.token.status === 'waiting' || view.token.status === 'get_ready')) {
    return 'paused';
  }
  return view.token.status;
}

export default function TokenPage({ tokenId, theme, onToggleTheme, refreshSignal = 0 }: TokenPageProps) {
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
      const next = await api.getTokenView(tokenId);
      setApiOffline(false);
      setNotFound(false);
      setView(next);
      saveCachedTokenView(tokenId, next);

      const nextState = deriveDisplayState(next);
      if (
        prevStateRef.current !== null &&
        prevStateRef.current !== nextState &&
        (nextState === 'get_ready' || nextState === 'your_turn')
      ) {
        triggerTurnAlert(nextState === 'your_turn');
      }
      prevStateRef.current = nextState;

      if (prevServingRef.current !== null && prevServingRef.current !== next.queue.nowServing) {
        setTickKey((k) => k + 1);
      }
      prevServingRef.current = next.queue.nowServing;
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

  // Sync instantly across tabs when mock client mutates localStorage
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
      ? `${t('token.shareTitle')}: #${view.token.number} — ${view.queue.placeName}`
      : t('token.shareTitle');
    if (navigator.share) {
      try {
        await navigator.share({ title: t('app.name'), text, url });
        return;
      } catch {
        /* fallback to copy */
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setToastMsg(t('common.copied'));
    } catch {
      setToastMsg(t('common.copied'));
    }
  };

  if (loading && !view) {
    return (
      <Screen theme={theme} onToggleTheme={onToggleTheme}>
        <Card className="flex flex-col items-center gap-4 py-8">
          <Skeleton className="h-7 w-28 rounded-full" />
          <Skeleton className="h-56 w-56 rounded-full" />
          <Skeleton className="h-5 w-40" />
        </Card>
        <Skeleton className="h-16 w-full" />
      </Screen>
    );
  }

  if (notFound || !view) {
    return (
      <Screen theme={theme} onToggleTheme={onToggleTheme}>
        <Banner tone="error" actionLabel={t('common.retry')} onAction={() => void fetchToken()}>
          <div className="space-y-0.5">
            <p className="font-bold">{t('token.notFoundTitle')}</p>
            <p>{t('token.notFoundBody')}</p>
          </div>
        </Banner>
      </Screen>
    );
  }

  const displayState = deriveDisplayState(view);
  const isOffline = !browserOnline || apiOffline;
  const minsAgo = formatMinutesAgo(view.updatedAt);

  const stateBannerMap: Record<DisplayTokenState, { tone: 'info' | 'warning' | 'error' | 'success'; text: string }> = {
    waiting: { tone: 'info', text: t('token.waitingBanner') },
    get_ready: { tone: 'warning', text: t('token.getReadyBanner') },
    your_turn: { tone: 'success', text: t('token.yourTurnBanner') },
    served: { tone: 'info', text: t('token.servedBanner') },
    missed: { tone: 'error', text: t('token.missedBanner') },
    paused: { tone: 'warning', text: t('token.pausedBanner') },
    closed: { tone: 'error', text: t('token.closedBanner') },
  };

  const bannerInfo = stateBannerMap[displayState];
  const estMinutes =
    view.estimatedWaitSeconds !== null ? Math.max(1, Math.round(view.estimatedWaitSeconds / 60)) : null;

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
          {t('common.offlinePrefix')} ({minsAgo === 0 ? t('common.justNow') : `${minsAgo} ${t('common.minAgo')}`}).
        </Banner>
      ) : null}

      {/* Place header */}
      <div className="text-center">
        <p className="text-sm font-semibold text-text-muted">{view.queue.placeName}</p>
        <p className="text-xs text-text-muted">{view.queue.name}</p>
      </div>

      {/* Main status + signature progress card */}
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
          tokenNumber={view.token.number}
        />

        {/* Now serving + honest estimate */}
        <div className="grid w-full grid-cols-2 gap-2.5 pt-1">
          <div className="rounded-[var(--radius-md)] bg-surface-sunken px-3 py-2.5">
            <p className="text-xs font-semibold text-text-muted uppercase">
              {t('common.nowServing')}
            </p>
            <p
              key={tickKey}
              className="baari-tick mt-0.5 text-2xl font-extrabold tabular-nums text-text"
            >
              {view.queue.nowServing > 0 ? view.queue.nowServing : '—'}
            </p>
          </div>
          <div className="rounded-[var(--radius-md)] bg-surface-sunken px-3 py-2.5">
            <p className="text-xs font-semibold text-text-muted uppercase">
              {t('token.positionLabel')}
            </p>
            <p className="mt-0.5 text-2xl font-extrabold tabular-nums text-text">
              {displayState === 'your_turn' ? '0' : displayState === 'served' || displayState === 'missed' || displayState === 'closed' ? '—' : view.peopleAhead}
            </p>
          </div>
        </div>

        {estMinutes !== null ? (
          <p className="text-sm font-semibold text-text">
            {t('token.estPrefix')} ~{estMinutes} {t('token.estMin')}
          </p>
        ) : view.estimateHiddenReason === 'paused' ? (
          <p className="text-sm font-medium text-text-muted">{t('token.estHiddenPaused')}</p>
        ) : view.estimateHiddenReason === 'stale' ? (
          <p className="text-sm font-medium text-text-muted">{t('token.estHiddenStale')}</p>
        ) : view.estimateHiddenReason === 'not_started' ? (
          <p className="text-sm font-medium text-text-muted">{t('token.estHiddenNotStarted')}</p>
        ) : null}
      </Card>

      {/* State-specific calm guidance banner */}
      <Banner tone={bannerInfo.tone}>{bannerInfo.text}</Banner>

      {/* One-tap audio unlock for cheap Android browsers */}
      {(displayState === 'waiting' || displayState === 'get_ready') ? (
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

      {/* P1: Cold-night advisory + warm shelter cards */}
      <ColdNightSection weather={view.weather} warmPlaces={view.warmPlaces} />

      <Toast message={toastMsg} onDismiss={() => setToastMsg(null)} />
    </Screen>
  );
}
