import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { CONFIG } from '@shared/config';
import type { PublicQueue } from '@shared/types';
import { getApiClient } from '../api/client';
import { Banner, LanguageToggle, Skeleton } from '../components';
import { LanternMarkIcon } from '../components/icons';
import { useVisibilityPoll } from '../hooks/useVisibilityPoll';
import { useWakeLock } from '../hooks/useWakeLock';
import { useT } from '../i18n/useT';
import { getOperatorJoinKey } from '../utils/storage';

const QrCodeBox = lazy(() => import('../components/QrCodeBox'));

interface BoardPageProps {
  queueId: string;
}

/**
 * Full-screen indigo-night display board readable from 5 metres.
 * Keeps screen awake with Wake Lock and animates Now Serving changes.
 */
export default function BoardPage({ queueId }: BoardPageProps) {
  const { t } = useT();
  const [queue, setQueue] = useState<PublicQueue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tickKey, setTickKey] = useState(0);
  const prevServing = useRef<number | null>(null);

  useWakeLock(true);

  const load = useCallback(async () => {
    try {
      const api = await getApiClient();
      const q = await api.getPublicQueue(queueId);
      setQueue(q);
      setError(null);
      if (prevServing.current !== null && prevServing.current !== q.nowServing) {
        setTickKey((k) => k + 1);
      }
      prevServing.current = q.nowServing;
    } catch {
      setError(t('join.errNetworkBody'));
    }
  }, [queueId, t]);

  useEffect(() => {
    void load();
  }, [load]);

  useVisibilityPoll(load, CONFIG.POLL_OPERATOR_MS, true);

  useEffect(() => {
    const onMock = () => void load();
    window.addEventListener('baari:mock-updated', onMock);
    window.addEventListener('storage', onMock);
    return () => {
      window.removeEventListener('baari:mock-updated', onMock);
      window.removeEventListener('storage', onMock);
    };
  }, [load]);

  const joinKey = getOperatorJoinKey(queueId) ?? (queueId === 'demo' ? 'warm2026' : '');
  const joinPath = joinKey ? `/q/${queueId}/join?k=${encodeURIComponent(joinKey)}` : `/q/${queueId}/join`;
  const fullJoinUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${joinPath}` : joinPath;

  const enterFullscreen = () => {
    if (document.documentElement.requestFullscreen) {
      void document.documentElement.requestFullscreen().catch(() => undefined);
    }
  };

  return (
    <div
      data-theme="dark"
      className="dark flex min-h-[100svh] flex-col bg-[#0B1020] text-[#F5F2EB]"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#314066] px-5 py-4">
        <div className="flex items-center gap-3">
          <LanternMarkIcon width={32} height={32} />
          <div>
            <p className="text-lg font-bold leading-tight">{queue?.placeName ?? t('app.name')}</p>
            {queue?.name ? <p className="text-sm text-[#B6BFD6]">{queue.name}</p> : null}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <button
            type="button"
            onClick={enterFullscreen}
            className="hidden min-h-[48px] rounded-[var(--radius-pill)] border border-[#314066] px-4 text-sm font-semibold text-[#F5F2EB] sm:inline-flex sm:items-center"
          >
            {t('board.fullscreen')}
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center gap-8 px-6 py-8 md:flex-row md:justify-between">
        {error ? (
          <Banner tone="error">{error}</Banner>
        ) : !queue ? (
          <Skeleton className="h-64 w-64 rounded-3xl" />
        ) : (
          <>
            <div className="flex flex-1 flex-col items-center text-center md:items-start md:text-left">
              <p className="text-xl font-bold tracking-widest text-[#F59E0B] uppercase sm:text-2xl">
                {t('common.nowServing')}
              </p>
              <div
                key={tickKey}
                className="baari-tick font-extrabold tabular-nums leading-none text-[#F5F2EB]"
                style={{ fontSize: 'clamp(7rem, 28vw, 18rem)', letterSpacing: '-0.04em' }}
                aria-live="polite"
              >
                {queue.nowServing > 0 ? queue.nowServing : '—'}
              </div>
              {queue.status === 'paused' ? (
                <p className="mt-4 rounded-[var(--radius-pill)] border border-[#F59E0B] bg-[#33250C] px-5 py-2 text-lg font-bold text-[#FDE68A]">
                  {t('board.pausedOverlay')}
                </p>
              ) : queue.status === 'closed' ? (
                <p className="mt-4 rounded-[var(--radius-pill)] border border-[#F87171] bg-[#36171B] px-5 py-2 text-lg font-bold text-[#FECACA]">
                  {t('board.closedOverlay')}
                </p>
              ) : queue.nowServing === 0 ? (
                <p className="mt-4 text-lg font-semibold text-[#B6BFD6]">{t('board.notStarted')}</p>
              ) : (
                <p className="mt-4 text-xl font-semibold text-[#B6BFD6]">
                  {t('board.waitingLabel')}: <strong className="text-[#F5F2EB] tabular-nums">{queue.waitingCount}</strong>
                </p>
              )}
            </div>

            <div className="flex flex-col items-center gap-3 rounded-[var(--radius-xl)] border border-[#314066] bg-[#141C33] p-6">
              <Suspense fallback={<Skeleton className="h-[220px] w-[220px]" />}>
                <QrCodeBox value={fullJoinUrl} size={220} label={t('board.scanToJoin')} />
              </Suspense>
              <p className="max-w-[220px] text-center text-base font-bold text-[#F5F2EB]">
                {t('board.scanToJoin')}
              </p>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
