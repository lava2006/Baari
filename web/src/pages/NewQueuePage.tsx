import { useState, type FormEvent } from 'react';
import type { CreateQueueResponse } from '@shared/types';
import { getApiClient } from '../api/client';
import { Banner, Button, Card, Field, Screen } from '../components';
import { useT } from '../i18n/useT';
import type { Theme } from '../theme/useTheme';
import { setOperatorJoinKey, setOperatorSession } from '../utils/storage';

interface NewQueuePageProps {
  theme: Theme;
  onToggleTheme: () => void;
  onNavigate: (path: string) => void;
}

export default function NewQueuePage({ theme, onToggleTheme, onNavigate }: NewQueuePageProps) {
  const { t } = useT();
  const [placeName, setPlaceName] = useState('');
  const [queueName, setQueueName] = useState('');
  const [pin, setPin] = useState('');
  const [errors, setErrors] = useState<{ place?: string; queue?: string; pin?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<CreateQueueResponse | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const nextErr: { place?: string; queue?: string; pin?: string } = {};
    if (placeName.trim().length < 2) nextErr.place = t('new.errPlace');
    if (queueName.trim().length < 2) nextErr.queue = t('new.errQueue');
    if (!/^\d{4}$/.test(pin.trim())) nextErr.pin = t('new.errPin');
    setErrors(nextErr);
    if (Object.keys(nextErr).length > 0) return;

    setBusy(true);
    setSubmitError(null);
    try {
      const api = await getApiClient();
      const res = await api.createQueue({
        placeName: placeName.trim(),
        queueName: queueName.trim(),
        pin: pin.trim(),
      });
      setOperatorSession(res.queue.id, res.operatorToken);
      setOperatorJoinKey(res.queue.id, res.queue.joinKey);
      setCreated(res);
    } catch {
      setSubmitError(t('join.errNetworkBody'));
    } finally {
      setBusy(false);
    }
  };

  if (created) {
    return (
      <Screen theme={theme} onToggleTheme={onToggleTheme} title={t('new.doneTitle')}>
        <p className="text-base text-text-muted">{t('new.doneBody')}</p>
        <Card className="space-y-2">
          <p className="text-lg font-bold text-text">{created.queue.placeName}</p>
          <p className="text-sm font-medium text-text-muted">{created.queue.name}</p>
        </Card>
        <div className="flex flex-col gap-3">
          <Button variant="primary" fullWidth onClick={() => onNavigate(created.posterPath)}>
            {t('new.openPoster')}
          </Button>
          <Button variant="secondary" fullWidth onClick={() => onNavigate(created.operatorPath)}>
            {t('new.openOperator')}
          </Button>
          <Button variant="secondary" fullWidth onClick={() => onNavigate(created.boardPath)}>
            {t('new.openBoard')}
          </Button>
        </div>
      </Screen>
    );
  }

  return (
    <Screen theme={theme} onToggleTheme={onToggleTheme} title={t('new.title')}>
      <p className="text-base text-text-muted">{t('new.subtitle')}</p>
      {submitError ? <Banner tone="error">{submitError}</Banner> : null}
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Card className="flex flex-col gap-4">
          <Field
            label={t('new.placeLabel')}
            placeholder={t('new.placePlaceholder')}
            value={placeName}
            error={errors.place}
            onInput={(e) => setPlaceName((e.target as HTMLInputElement).value)}
            onChange={(e) => setPlaceName((e.target as HTMLInputElement).value)}
            required
          />
          <Field
            label={t('new.queueLabel')}
            placeholder={t('new.queuePlaceholder')}
            value={queueName}
            error={errors.queue}
            onInput={(e) => setQueueName((e.target as HTMLInputElement).value)}
            onChange={(e) => setQueueName((e.target as HTMLInputElement).value)}
            required
          />
          <Field
            label={t('new.pinLabel')}
            placeholder={t('new.pinPlaceholder')}
            hint={t('new.pinHint')}
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={pin}
            error={errors.pin}
            onInput={(e) =>
              setPin((e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 4))
            }
            onChange={(e) =>
              setPin((e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 4))
            }
            required
          />
        </Card>
        <Button type="submit" variant="primary" fullWidth loading={busy}>
          {t('new.submit')}
        </Button>
      </form>
    </Screen>
  );
}
