import { Suspense, lazy, useEffect, useState } from 'react';
import type { PublicQueue } from '@shared/types';
import { getApiClient } from '../api/client';
import { Banner, BilingualLine, Button, Card, Screen, Skeleton } from '../components';
import { PrinterIcon } from '../components/icons';
import { useT } from '../i18n/useT';
import type { Theme } from '../theme/useTheme';
import { getOperatorJoinKey } from '../utils/storage';

const QrCodeBox = lazy(() => import('../components/QrCodeBox'));

interface PosterPageProps {
  queueId: string;
  theme: Theme;
  onToggleTheme: () => void;
  onNavigate: (path: string) => void;
}

export default function PosterPage({ queueId, theme, onToggleTheme, onNavigate }: PosterPageProps) {
  const { t } = useT();
  const [queue, setQueue] = useState<PublicQueue | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const api = await getApiClient();
        setQueue(await api.getQueue(queueId));
      } catch {
        setError(t('notFound.body'));
      }
    })();
  }, [queueId, t]);

  const joinKey = getOperatorJoinKey(queueId) ?? (queueId === 'DEMO26' ? 'warm2026' : '');
  const joinPath = joinKey
    ? `/q/${queueId}/join?k=${encodeURIComponent(joinKey)}`
    : `/q/${queueId}/join`;
  const fullJoinUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${joinPath}` : joinPath;

  return (
    <Screen theme={theme} onToggleTheme={onToggleTheme} maxWidthClass="max-w-2xl">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-text">{t('poster.title')}</h1>
          <p className="text-sm text-text-muted">{t('poster.subtitle')}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => onNavigate(joinPath)}>
            {t('poster.openJoin')}
          </Button>
          <Button variant="primary" onClick={() => window.print()}>
            <PrinterIcon width={18} height={18} />
            <span>{t('poster.printCta')}</span>
          </Button>
        </div>
      </div>

      {error ? <Banner tone="error">{error}</Banner> : null}

      <Card
        className="baari-poster-sheet space-y-6 border-2 p-6 text-center sm:p-10"
        style={{ backgroundColor: '#FFFFFF', borderColor: '#0B1020', color: '#0B1020' }}
      >
        <div className="space-y-1">
          <p className="text-sm font-extrabold tracking-[0.2em] text-[#0B1020] uppercase">
            BAARI · बारी
          </p>
          <h2 className="text-2xl font-extrabold text-[#0B1020] sm:text-3xl">
            {queue?.name ?? t('common.loading')}
          </h2>
        </div>

        <BilingualLine
          en="Hold your place in line without standing in it."
          hi="लाइन में खड़े हुए बिना अपनी जगह पक्की करें।"
          className="text-lg font-bold text-[#0B1020]"
          mutedClassName="text-[#334155]"
        />

        <div className="flex flex-col items-center gap-2 py-2">
          <Suspense fallback={<Skeleton className="h-[260px] w-[260px]" />}>
            <QrCodeBox
              value={fullJoinUrl}
              size={260}
              label={`QR code for ${queue?.name ?? queueId}`}
              className="border-4 border-[#0B1020] p-4"
            />
          </Suspense>
          <p className="text-sm font-bold text-[#0B1020]">{t('poster.scanHint')}</p>
          <p className="text-xs font-semibold text-[#334155]">{t('poster.noApp')}</p>
        </div>

        <ol className="mx-auto max-w-md space-y-3 border-t-2 border-[#0B1020] pt-5 text-left">
          <li className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-[#0B1020] text-base font-extrabold">
              1
            </span>
            <BilingualLine
              en="Scan this QR code with your phone camera."
              hi="अपने फोन के कैमरे से यह QR कोड स्कैन करें।"
              className="font-semibold text-[#0B1020]"
              mutedClassName="text-[#334155]"
            />
          </li>
          <li className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-[#0B1020] text-base font-extrabold">
              2
            </span>
            <BilingualLine
              en="Tap “Take a number” — no app install needed."
              hi="“नंबर लें” दबाएं — कोई ऐप डाउनलोड नहीं करना।"
              className="font-semibold text-[#0B1020]"
              mutedClassName="text-[#334155]"
            />
          </li>
          <li className="flex gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-[#0B1020] text-base font-extrabold">
              3
            </span>
            <BilingualLine
              en="Wait indoors. Come back when your phone alerts you."
              hi="अंदर इंतज़ार करें। अलर्ट आने पर गेट पर आएं।"
              className="font-semibold text-[#0B1020]"
              mutedClassName="text-[#334155]"
            />
          </li>
        </ol>
      </Card>
    </Screen>
  );
}
