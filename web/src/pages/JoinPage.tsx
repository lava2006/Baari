import { useCallback, useEffect, useState } from 'react';
import type { PublicQueue } from '@shared/types';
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
} from '../components';
import { useT } from '../i18n/useT';
import type { Theme } from '../theme/useTheme';
import { unlockAlertAudio } from '../utils/alert';
import { getDeviceTokenId, setDeviceTokenId } from '../utils/storage';

interface JoinPageProps {
  queueId: string;
  joinKey: string;
  theme: Theme;
  onToggleTheme: () => void;
  onNavigate: (path: string) => void;
}

export default function JoinPage({
  queueId,
  joinKey,
  theme,
  onToggleTheme,
  onNavigate,
}: JoinPageProps) {
  const { t } = useT();
  const [queue, setQueue] = useState<PublicQueue | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<'network' | 'not_found' | null>(null);
  const [joinError, setJoinError] = useState<'wrong_key' | 'closed' | 'network' | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const api = await getApiClient();
      const existing = getDeviceTokenId(queueId);
      if (existing) {
        try {
          await api.getTokenView(existing);
          onNavigate(`/t/${existing}`);
          return;
        } catch {
          /* stored token expired or reset — continue to join */
        }
      }
      const q = await api.getPublicQueue(queueId);
      setQueue(q);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setLoadError('not_found');
      } else {
        setLoadError('network');
      }
    } finally {
      setLoading(false);
    }
  }, [queueId, onNavigate]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const handleJoin = async () => {
    unlockAlertAudio();
    const cleanedPhone = phone.replace(/\D/g, '');
    if (cleanedPhone.length > 0 && cleanedPhone.length !== 10) {
      setPhoneError(t('join.phoneError'));
      return;
    }
    setPhoneError(undefined);
    setJoinError(null);
    setSubmitting(true);
    try {
      const api = await getApiClient();
      const res = await api.joinQueue(queueId, joinKey, {
        firstName: firstName.trim() || undefined,
        phone: cleanedPhone || undefined,
        existingTokenId: getDeviceTokenId(queueId),
      });
      setDeviceTokenId(queueId, res.tokenId);
      onNavigate(`/t/${res.tokenId}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setJoinError('wrong_key');
      } else if (err instanceof ApiError && err.status === 409) {
        setJoinError('closed');
      } else {
        setJoinError('network');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <Screen theme={theme} onToggleTheme={onToggleTheme}>
        <Skeleton className="h-8 w-2/3" />
        <Card className="space-y-4">
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-14 w-full" />
        </Card>
      </Screen>
    );
  }

  if (loadError) {
    return (
      <Screen theme={theme} onToggleTheme={onToggleTheme}>
        <Banner tone="error" actionLabel={t('common.retry')} onAction={() => void loadQueue()}>
          <div className="space-y-0.5">
            <p className="font-bold">
              {loadError === 'not_found' ? t('notFound.title') : t('join.errNetworkTitle')}
            </p>
            <p>{loadError === 'not_found' ? t('notFound.body') : t('join.errNetworkBody')}</p>
          </div>
        </Banner>
      </Screen>
    );
  }

  const isClosed = queue?.status === 'closed' || joinError === 'closed';

  return (
    <Screen
      theme={theme}
      onToggleTheme={onToggleTheme}
      footer={
        !isClosed && joinError !== 'wrong_key' ? (
          <Button variant="primary" fullWidth loading={submitting} onClick={() => void handleJoin()}>
            {submitting ? t('join.ctaBusy') : t('join.cta')}
          </Button>
        ) : undefined
      }
    >
      {/* Bilingual-by-design header on Join so families understand before choosing */}
      <div className="space-y-2 pt-1">
        <BilingualLine
          as="h1"
          en="Take your number"
          hi="अपना नंबर लें"
          className="text-3xl font-extrabold tracking-tight text-text"
        />
        {queue ? (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <p className="text-base font-semibold text-text-muted">{queue.placeName}</p>
            <StatusPill
              status={
                queue.status === 'paused'
                  ? 'paused'
                  : queue.status === 'closed'
                    ? 'closed'
                    : 'waiting'
              }
            />
          </div>
        ) : null}
      </div>

      {joinError === 'wrong_key' ? (
        <Banner tone="error">
          <div className="space-y-0.5">
            <p className="font-bold">{t('join.errWrongKeyTitle')}</p>
            <p>{t('join.errWrongKeyBody')}</p>
          </div>
        </Banner>
      ) : null}

      {isClosed ? (
        <Banner tone="error">
          <div className="space-y-0.5">
            <p className="font-bold">{t('join.errClosedTitle')}</p>
            <p>{t('join.errClosedBody')}</p>
          </div>
        </Banner>
      ) : null}

      {joinError === 'network' ? (
        <Banner tone="error" actionLabel={t('common.retry')} onAction={() => void handleJoin()}>
          <div className="space-y-0.5">
            <p className="font-bold">{t('join.errNetworkTitle')}</p>
            <p>{t('join.errNetworkBody')}</p>
          </div>
        </Banner>
      ) : null}

      {queue && !isClosed && joinError !== 'wrong_key' ? (
        <>
          <Card className="space-y-3">
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="rounded-[var(--radius-md)] bg-surface-sunken p-3">
                <p className="text-xs font-semibold text-text-muted uppercase">
                  {t('common.nowServing')}
                </p>
                <p className="mt-1 text-3xl font-extrabold tabular-nums text-text">
                  {queue.nowServing > 0 ? queue.nowServing : '—'}
                </p>
              </div>
              <div className="rounded-[var(--radius-md)] bg-surface-sunken p-3">
                <p className="text-xs font-semibold text-text-muted uppercase">
                  {t('common.waitingCount')}
                </p>
                <p className="mt-1 text-3xl font-extrabold tabular-nums text-text">
                  {queue.waitingCount}
                </p>
              </div>
            </div>
            <BilingualLine
              en="Wait somewhere warm. We will alert you when 10 people are left."
              hi="गर्म जगह इंतज़ार करें। आगे 10 लोग रहने पर हम आपको अलर्ट देंगे।"
              className="text-sm font-medium text-text"
            />
          </Card>

          <Card className="space-y-3">
            <button
              type="button"
              onClick={() => setShowDetails((v) => !v)}
              aria-expanded={showDetails}
              className="flex min-h-[48px] w-full items-center justify-between text-left text-sm font-semibold text-accent"
            >
              <span>{showDetails ? t('join.detailsHide') : t('join.detailsToggle')}</span>
              <span aria-hidden="true">{showDetails ? '−' : '+'}</span>
            </button>

            {showDetails ? (
              <div className="flex flex-col gap-4 pt-1">
                <Field
                  label={t('join.nameLabel')}
                  placeholder={t('join.namePlaceholder')}
                  hint={t('join.nameHint')}
                  value={firstName}
                  onInput={(e) => setFirstName((e.target as HTMLInputElement).value)}
                  onChange={(e) => setFirstName((e.target as HTMLInputElement).value)}
                />
                <Field
                  label={t('join.phoneLabel')}
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder={t('join.phonePlaceholder')}
                  hint={t('join.phoneHint')}
                  error={phoneError}
                  value={phone}
                  onInput={(e) =>
                    setPhone((e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 10))
                  }
                  onChange={(e) =>
                    setPhone((e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 10))
                  }
                />
              </div>
            ) : null}
          </Card>

          <p className="text-center text-xs text-text-muted">{t('join.privacy')}</p>
        </>
      ) : null}
    </Screen>
  );
}
