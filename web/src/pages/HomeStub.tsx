import { BigNumber, Button, Card, Screen, StatusPill } from '../components';
import { useT } from '../i18n/useT';
import type { Theme } from '../theme/useTheme';

interface HomeStubProps {
  theme: Theme;
  onToggleTheme: () => void;
  onNavigate: (path: string) => void;
}

export default function HomeStub({ theme, onToggleTheme, onNavigate }: HomeStubProps) {
  const { t } = useT();

  return (
    <Screen
      theme={theme}
      onToggleTheme={onToggleTheme}
      footer={
        <Button variant="primary" fullWidth onClick={() => onNavigate('/__kit')}>
          {t('home.openKit')}
        </Button>
      }
    >
      <div className="space-y-3 pt-2">
        <span className="inline-flex rounded-[var(--radius-pill)] bg-accent-soft px-3 py-1 text-xs font-semibold tracking-wide text-accent-soft-ink uppercase">
          {t('home.badge')}
        </span>
        <h1 className="text-3xl font-extrabold tracking-tight text-text leading-tight">
          {t('home.heading')}
        </h1>
        <p className="text-base text-text-muted">{t('home.body')}</p>
      </div>

      <Card className="flex flex-col items-center gap-4 py-7">
        <StatusPill status="waiting" />
        <BigNumber value={47} label={t('home.yourTokenSample')} />
        <p className="text-sm font-medium text-text-muted">{t('home.nowServingSample')}: 32</p>
      </Card>
    </Screen>
  );
}
