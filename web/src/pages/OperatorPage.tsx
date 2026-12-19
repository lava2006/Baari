import { useCallback, useEffect, useRef, useState } from 'react';
import { CALL_NEXT_LOCK_MS, CONFIG } from '@shared/config';
import { normalizeIndianPhone } from '@shared/logic/index';
import type { OperatorQueue } from '@shared/types';
import { ApiError, getApiClient } from '../api/client';
import {
  Banner,
  BilingualLine,
  Button,
  Card,
  Field,
  Screen,
  Skeleton,
  StatusPill,
  Toast,
} from '../components';
import {
  BackspaceIcon,
  LockIcon,
  MonitorIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  PrinterIcon,
  RotateCcwIcon,
  XCircleIcon,
} from '../components/icons';
import { useVisibilityPoll } from '../hooks/useVisibilityPoll';
import { useWakeLock } from '../hooks/useWakeLock';
import { useT } from '../i18n/useT';
import type { Theme } from '../theme/useTheme';
import {
  clearOperatorSession,
  getOperatorSession,
  setOperatorJoinKey,
  setOperatorSession,
} from '../utils/storage';

interface OperatorPageProps {
  queueId: string;
  theme: Theme;
  onToggleTheme: () => void;
  onNavigate: (path: string) => void;
}

export default function OperatorPage({
  queueId,
  theme,
  onToggleTheme,
  onNavigate,
}: OperatorPageProps) {
  const { lang, t } = useT();
  const [session, setSession] = useState<string | null>(() => getOperatorSession(queueId));
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinBusy, setPinBusy] = useState(false);

  const [queue, setQueue] = useState<OperatorQueue | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [cooldownActive, setCooldownActive] = useState(false);
  const [cooldownProgress, setCooldownProgress] = useState(0);
  const cooldownRef = useRef<number | null>(null);

  // Dialogs
  const [recallOpen, setRecallOpen] = useState(false);
  const [recallInput, setRecallInput] = useState('');
  const [recallErr, setRecallErr] = useState<string | undefined>(undefined);
  const [issueOpen, setIssueOpen] = useState(false);
  const [issuePhone, setIssuePhone] = useState('');
  const [issueErr, setIssueErr] = useState<string | undefined>(undefined);
  const [issuedNumber, setIssuedNumber] = useState<number | null>(null);
  const [closeOpen, setCloseOpen] = useState(false);

  const wakeActive = useWakeLock(Boolean(session));

  const fetchQueue = useCallback(async () => {
    if (!session) return;
    try {
      const api = await getApiClient();
      const q = await api.getOperatorQueue(queueId, session);
      setQueue(q);
      setOperatorJoinKey(queueId, q.joinKey);
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearOperatorSession(queueId);
        setSession(null);
      } else {
        setError(t('join.errNetworkBody'));
      }
    } finally {
      setLoading(false);
    }
  }, [queueId, session, t]);

  useEffect(() => {
    if (session) {
      setLoading(true);
      void fetchQueue();
    }
  }, [session, fetchQueue]);

  useVisibilityPoll(fetchQueue, CONFIG.POLL_OPERATOR_MS, Boolean(session));

  useEffect(() => {
    const onMock = () => void fetchQueue();
    window.addEventListener('baari:mock-updated', onMock);
    window.addEventListener('storage', onMock);
    return () => {
      window.removeEventListener('baari:mock-updated', onMock);
      window.removeEventListener('storage', onMock);
    };
  }, [fetchQueue]);

  const startCooldown = () => {
    setCooldownActive(true);
    setCooldownProgress(0);
    const start = Date.now();
    if (cooldownRef.current) window.clearInterval(cooldownRef.current);
    cooldownRef.current = window.setInterval(() => {
      const pct = Math.min(1, (Date.now() - start) / CALL_NEXT_LOCK_MS);
      setCooldownProgress(pct);
      if (pct >= 1) {
        if (cooldownRef.current) window.clearInterval(cooldownRef.current);
        cooldownRef.current = null;
        setCooldownActive(false);
        setCooldownProgress(0);
      }
    }, 50);
  };

  useEffect(
    () => () => {
      if (cooldownRef.current) window.clearInterval(cooldownRef.current);
    },
    []
  );

  const submitPin = useCallback(
    async (value: string) => {
      setPinBusy(true);
      setPinError(null);
      try {
        const api = await getApiClient();
        const res = await api.login(queueId, value);
        setOperatorSession(queueId, res.operatorToken);
        setOperatorJoinKey(queueId, res.joinKey);
        setSession(res.operatorToken);
        setPin('');
      } catch (err) {
        setPin('');
        if (err instanceof ApiError && err.code === 'LOCKED_OUT') {
          setPinError(t('op.pinLocked'));
        } else {
          setPinError(t('op.pinWrong'));
        }
      } finally {
        setPinBusy(false);
      }
    },
    [queueId, t]
  );

  const handleDigit = (d: string) => {
    if (pinBusy || pin.length >= 4) return;
    const next = `${pin}${d}`;
    setPin(next);
    setPinError(null);
    if (next.length === 4) {
      void submitPin(next);
    }
  };

  const handleConflict = async () => {
    setToastMsg(t('op.conflictToast'));
    await fetchQueue();
  };

  const handleCallNext = async () => {
    if (!session || !queue || cooldownActive) return;
    startCooldown();
    try {
      const api = await getApiClient();
      const res = await api.callNext(queueId, session, queue.version);
      if (res.queueEmpty) setToastMsg(t('op.queueEmptyToast'));
      await fetchQueue();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        await handleConflict();
      } else {
        setError(t('join.errNetworkBody'));
      }
    }
  };

  const handleNotHere = async () => {
    if (!session || !queue || queue.nowServing === 0) return;
    try {
      const api = await getApiClient();
      await api.markMissed(queueId, session, queue.version);
      await fetchQueue();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) await handleConflict();
    }
  };

  const handleRecall = async (num: number) => {
    if (!session || !queue) return;
    if (!Number.isInteger(num) || num <= 0) {
      setRecallErr(t('op.recallErr'));
      return;
    }
    try {
      const api = await getApiClient();
      await api.recall(queueId, session, num, queue.version);
      setRecallOpen(false);
      setRecallInput('');
      setRecallErr(undefined);
      setToastMsg(`#${num} → ${t('op.upNext')}`);
      await fetchQueue();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        await handleConflict();
        setRecallOpen(false);
      } else {
        setRecallErr(t('op.recallErr'));
      }
    }
  };

  const handleIssueSubmit = async () => {
    if (!session) return;
    if (issuePhone.trim().length > 0 && !normalizeIndianPhone(issuePhone)) {
      setIssueErr(t('join.phoneError'));
      return;
    }
    setIssueErr(undefined);
    try {
      const api = await getApiClient();
      const res = await api.issueToken(queueId, session, {
        phone: issuePhone.trim() || undefined,
        lang,
      });
      setIssueOpen(false);
      setIssuePhone('');
      setIssuedNumber(res.number);
      await fetchQueue();
    } catch {
      setIssueErr(t('join.errNetworkBody'));
    }
  };

  const handleStatusChange = async (status: 'serving' | 'paused' | 'closed') => {
    if (!session || !queue) return;
    try {
      const api = await getApiClient();
      await api.setStatus(queueId, session, status, queue.version);
      setCloseOpen(false);
      await fetchQueue();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) await handleConflict();
    }
  };

  if (!session) {
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
    return (
      <Screen theme={theme} onToggleTheme={onToggleTheme} title={t('op.pinTitle')}>
        <p className="text-base text-text-muted">{t('op.pinSubtitle')}</p>
        <Card className="space-y-5 py-6">
          <div
            role="img"
            className="flex justify-center gap-4"
            aria-label={`${pin.length} of 4 digits entered`}
          >
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className={[
                  'h-4 w-4 rounded-full border-2 transition-colors',
                  i < pin.length ? 'border-accent bg-accent' : 'border-border bg-transparent',
                ].join(' ')}
              />
            ))}
          </div>

          {pinError ? <Banner tone="error">{pinError}</Banner> : null}

          <div className="mx-auto grid max-w-[280px] grid-cols-3 gap-2.5">
            {keys.map((d) => (
              <button
                key={d}
                type="button"
                disabled={pinBusy}
                onClick={() => handleDigit(d)}
                className="flex min-h-[60px] items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface-sunken text-2xl font-bold tabular-nums text-text active:scale-95"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              disabled={pinBusy}
              onClick={() => setPin('')}
              className="flex min-h-[60px] items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-sm font-semibold text-text-muted"
            >
              {t('op.pinClear')}
            </button>
            <button
              type="button"
              disabled={pinBusy}
              onClick={() => handleDigit('0')}
              className="flex min-h-[60px] items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface-sunken text-2xl font-bold tabular-nums text-text active:scale-95"
            >
              0
            </button>
            <button
              type="button"
              disabled={pinBusy}
              aria-label={t('op.pinClear')}
              onClick={() => setPin((p) => p.slice(0, -1))}
              className="flex min-h-[60px] items-center justify-center rounded-[var(--radius-md)] border border-border bg-surface text-text"
            >
              <BackspaceIcon width={22} height={22} />
            </button>
          </div>
          <p className="text-center text-xs text-text-muted">Demo PIN: 1234</p>
        </Card>
      </Screen>
    );
  }

  if (loading && !queue) {
    return (
      <Screen theme={theme} onToggleTheme={onToggleTheme}>
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-16 w-full" />
      </Screen>
    );
  }

  const isClosed = queue?.status === 'closed';
  const isPaused = queue?.status === 'paused';
  const isNotStarted = queue?.status === 'open';
  const updatedTime = queue
    ? new Date(queue.updatedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '';

  return (
    <Screen theme={theme} onToggleTheme={onToggleTheme}>
      {error ? (
        <Banner tone="error" actionLabel={t('common.retry')} onAction={() => void fetchQueue()}>
          {error}
        </Banner>
      ) : null}

      {queue ? (
        <>
          <Card
            className="space-y-4"
            style={{ backgroundColor: '#0F1629', borderColor: '#314066', color: '#F5F2EB' }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-[#B6BFD6]">{queue.name}</p>
                <p className="text-xs text-[#B6BFD6]">
                  {t('common.updated')}: {updatedTime}
                  {wakeActive ? ` · ${t('common.keepAwakeOn')}` : ''}
                </p>
              </div>
              <StatusPill
                status={
                  isClosed
                    ? 'closed'
                    : isPaused
                      ? 'paused'
                      : queue.status === 'serving'
                        ? 'your_turn'
                        : 'waiting'
                }
              />
            </div>

            <div className="flex items-end justify-between gap-4 py-1">
              <div>
                <p className="text-xs font-semibold tracking-wider text-[#B6BFD6] uppercase">
                  {t('common.nowServing')}
                </p>
                <p
                  className="baari-big-number text-[#F5F2EB]"
                  style={{ fontSize: 'clamp(4rem, 24vw, 6.5rem)' }}
                >
                  {queue.nowServing > 0 ? queue.nowServing : '—'}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3 text-right">
                <div>
                  <p className="text-xs text-[#B6BFD6]">{t('common.waitingCount')}</p>
                  <p className="text-2xl font-extrabold tabular-nums">{queue.waitingCount}</p>
                </div>
                <div>
                  <p className="text-xs text-[#B6BFD6]">{t('common.servedCount')}</p>
                  <p className="text-2xl font-extrabold tabular-nums">{queue.servedCount}</p>
                </div>
              </div>
            </div>

            {!isClosed ? (
              <div className="relative overflow-hidden rounded-[var(--radius-md)]">
                <Button
                  variant="primary"
                  fullWidth
                  disabled={cooldownActive || isPaused}
                  onClick={() => void handleCallNext()}
                  className="min-h-[64px] text-lg font-extrabold"
                  style={{ backgroundColor: '#F59E0B', color: '#0B1020' }}
                >
                  {cooldownActive ? (
                    <span>{t('op.cooldown')}</span>
                  ) : (
                    <span className="flex flex-col items-center leading-tight">
                      <span>{isNotStarted ? t('op.startServing') : t('op.callNext')}</span>
                      <span lang="hi" className="text-xs font-semibold">
                        {isNotStarted ? 'सेवा शुरू करें' : 'अगला बुलाएं'}
                      </span>
                    </span>
                  )}
                </Button>
                {cooldownActive ? (
                  <div
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 h-1.5 bg-[#0B1020]/50 transition-all duration-75"
                    style={{ width: `${Math.round(cooldownProgress * 100)}%` }}
                  />
                ) : null}
              </div>
            ) : null}
          </Card>

          <div className="grid grid-cols-2 gap-2.5">
            <Button
              variant="secondary"
              disabled={isClosed || queue.nowServing === 0}
              onClick={() => void handleNotHere()}
              className="flex-col gap-0.5 py-2.5"
            >
              <span className="flex items-center gap-1.5 text-sm font-bold">
                <XCircleIcon width={16} height={16} />
                {t('op.notHere')}
              </span>
              <span lang="hi" className="text-[11px] font-medium text-text-muted">मौजूद नहीं</span>
            </Button>

            <Button
              variant="secondary"
              disabled={isClosed}
              onClick={() => setRecallOpen(true)}
              className="flex-col gap-0.5 py-2.5"
            >
              <span className="flex items-center gap-1.5 text-sm font-bold">
                <RotateCcwIcon width={16} height={16} />
                {t('op.recall')}
              </span>
              <span lang="hi" className="text-[11px] font-medium text-text-muted">फिर बुलाएं</span>
            </Button>

            <Button
              variant="secondary"
              disabled={isClosed}
              onClick={() => setIssueOpen(true)}
              className="flex-col gap-0.5 py-2.5"
            >
              <span className="flex items-center gap-1.5 text-sm font-bold">
                <PlusIcon width={16} height={16} />
                {t('op.issueWalkIn')}
              </span>
              <span lang="hi" className="text-[11px] font-medium text-text-muted">नंबर जारी करें</span>
            </Button>

            <Button
              variant="secondary"
              disabled={isClosed}
              onClick={() => void handleStatusChange(isPaused ? 'serving' : 'paused')}
              className="flex-col gap-0.5 py-2.5"
            >
              <span className="flex items-center gap-1.5 text-sm font-bold">
                {isPaused ? <PlayIcon width={16} height={16} /> : <PauseIcon width={16} height={16} />}
                {isPaused ? t('op.resume') : t('op.pause')}
              </span>
              <span lang="hi" className="text-[11px] font-medium text-text-muted">
                {isPaused ? 'फिर शुरू करें' : 'रोकें'}
              </span>
            </Button>
          </div>

          <Card className="space-y-2.5">
            <h2 className="text-sm font-bold tracking-wide text-text-muted uppercase">
              {t('op.upNext')}
            </h2>
            {queue.waitingTokens.length === 0 ? (
              <p className="text-sm text-text-muted">{t('op.emptyWaiting')}</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {queue.waitingTokens.slice(0, 10).map((wt) => (
                  <span
                    key={wt.number}
                    className={[
                      'inline-flex items-center gap-1 rounded-[var(--radius-sm)] border px-3 py-1.5 text-sm font-bold tabular-nums',
                      wt.recalled
                        ? 'border-accent bg-accent-soft text-accent-soft-ink'
                        : 'border-border bg-surface-sunken text-text',
                    ].join(' ')}
                  >
                    #{wt.number}
                    {wt.name ? ` ${wt.name}` : ''}
                  </span>
                ))}
              </div>
            )}
          </Card>

          <Card className="space-y-2.5">
            <h2 className="text-sm font-bold tracking-wide text-text-muted uppercase">
              {t('op.links')}
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => onNavigate(`/q/${queueId}/poster`)}>
                <PrinterIcon width={16} height={16} />
                <span>Poster</span>
              </Button>
              <Button variant="secondary" onClick={() => onNavigate(`/q/${queueId}/board`)}>
                <MonitorIcon width={16} height={16} />
                <span>Board</span>
              </Button>
            </div>
            <div className="flex gap-2 pt-1">
              {!isClosed ? (
                <Button variant="danger" fullWidth onClick={() => setCloseOpen(true)}>
                  {t('op.closeQueue')}
                </Button>
              ) : null}
              <Button
                variant="secondary"
                className="shrink-0 whitespace-nowrap"
                onClick={() => {
                  clearOperatorSession(queueId);
                  setSession(null);
                }}
              >
                <LockIcon width={16} height={16} />
                <span>{t('op.signOut')}</span>
              </Button>
            </div>
          </Card>
        </>
      ) : null}

      {/* Recall sheet */}
      {recallOpen && queue ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('op.recallTitle')}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center"
        >
          <Card className="w-full max-w-sm space-y-4">
            <BilingualLine
              en={t('op.recallTitle')}
              hi="नंबर फिर बुलाएं"
              as="h2"
              className="text-lg font-bold"
            />
            <p className="text-sm text-text-muted">{t('op.recallHint')}</p>
            {queue.missedNumbers.length > 0 ? (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-text-muted uppercase">
                  {t('op.missedHeading')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {queue.missedNumbers.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => void handleRecall(n)}
                      className="min-h-[48px] rounded-[var(--radius-sm)] border border-accent bg-accent-soft px-3.5 text-base font-bold tabular-nums text-accent-soft-ink"
                    >
                      #{n}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            <Field
              label={t('op.recall')}
              type="number"
              inputMode="numeric"
              placeholder="e.g. 31"
              value={recallInput}
              error={recallErr}
              onInput={(e) => setRecallInput((e.target as HTMLInputElement).value)}
              onChange={(e) => setRecallInput((e.target as HTMLInputElement).value)}
            />
            <div className="flex gap-2">
              <Button variant="secondary" fullWidth onClick={() => setRecallOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button
                variant="primary"
                fullWidth
                onClick={() => void handleRecall(Number(recallInput))}
              >
                {t('op.recallSubmit')}
              </Button>
            </div>
          </Card>
        </div>
      ) : null}

      {/* Issue paper number sheet (with optional phone for SMS per F3) */}
      {issueOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('op.issueTitle')}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
        >
          <Card className="w-full max-w-sm space-y-4">
            <h2 className="text-lg font-bold text-text">{t('op.issueTitle')}</h2>
            <Field
              label={t('op.issuePhoneLabel')}
              type="tel"
              inputMode="numeric"
              maxLength={10}
              placeholder="10-digit number"
              value={issuePhone}
              error={issueErr}
              onInput={(e) =>
                setIssuePhone((e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 10))
              }
              onChange={(e) =>
                setIssuePhone((e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 10))
              }
            />
            <div className="flex gap-2">
              <Button variant="secondary" fullWidth onClick={() => setIssueOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button variant="primary" fullWidth onClick={() => void handleIssueSubmit()}>
                {t('op.issueSubmit')}
              </Button>
            </div>
          </Card>
        </div>
      ) : null}

      {/* Walk-in slip modal */}
      {issuedNumber !== null && queue ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('op.walkInTitle')}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
        >
          <Card className="baari-poster-sheet w-full max-w-sm space-y-4 py-8 text-center">
            <p className="text-sm font-semibold text-text-muted">{queue.name}</p>
            <p className="text-base font-bold text-text">{t('op.walkInTitle')}</p>
            <p className="baari-big-number text-text">#{issuedNumber}</p>
            <p className="text-sm text-text-muted">{t('op.walkInHint')}</p>
            <div className="no-print flex gap-2 pt-2">
              <Button variant="secondary" fullWidth onClick={() => window.print()}>
                <PrinterIcon width={18} height={18} />
                {t('op.printSlip')}
              </Button>
              <Button variant="primary" fullWidth onClick={() => setIssuedNumber(null)}>
                {t('common.close')}
              </Button>
            </div>
          </Card>
        </div>
      ) : null}

      {/* Close confirm dialog */}
      {closeOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('op.closeConfirmTitle')}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
        >
          <Card className="w-full max-w-sm space-y-4">
            <h2 className="text-lg font-bold text-text">{t('op.closeConfirmTitle')}</h2>
            <p className="text-sm text-text-muted">{t('op.closeConfirmBody')}</p>
            <div className="flex gap-2">
              <Button variant="secondary" fullWidth onClick={() => setCloseOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button
                variant="danger"
                fullWidth
                onClick={() => void handleStatusChange('closed')}
              >
                {t('op.closeConfirmAction')}
              </Button>
            </div>
          </Card>
        </div>
      ) : null}

      <Toast message={toastMsg} onDismiss={() => setToastMsg(null)} />
    </Screen>
  );
}
