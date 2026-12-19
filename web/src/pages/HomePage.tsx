import { BigNumber, Button, Card, Screen, StatusPill } from '../components';
import { ChevronRightIcon, MonitorIcon, PrinterIcon, QrIcon } from '../components/icons';
import { useT } from '../i18n/useT';
import type { Theme } from '../theme/useTheme';

interface HomePageProps {
  theme: Theme;
  onToggleTheme: () => void;
  onNavigate: (path: string) => void;
}

export default function HomePage({ theme, onToggleTheme, onNavigate }: HomePageProps) {
  const { t } = useT();

  const demoLinks = [
    { path: '/q/DEMO26/join?k=warm2026', label: t('home.demoJoin'), icon: <QrIcon width={18} height={18} /> },
    { path: '/t/demoTok047', label: t('home.demoToken'), icon: <ChevronRightIcon width={18} height={18} /> },
    { path: '/q/DEMO26/operator', label: t('home.demoOperator'), icon: <ChevronRightIcon width={18} height={18} /> },
    { path: '/q/DEMO26/board', label: t('home.demoBoard'), icon: <MonitorIcon width={18} height={18} /> },
    { path: '/q/DEMO26/poster', label: t('home.demoPoster'), icon: <PrinterIcon width={18} height={18} /> },
  ];

  return (
    <Screen theme={theme} onToggleTheme={onToggleTheme}>
      <div className="space-y-3 pt-2">
        <span className="inline-flex rounded-[var(--radius-pill)] bg-accent-soft px-3 py-1 text-xs font-semibold tracking-wide text-accent-soft-ink uppercase">
          {t('home.badge')}
        </span>
        <h1 className="text-3xl font-extrabold tracking-tight text-text leading-tight">
          {t('home.heading')}
        </h1>
        <p className="text-base text-text-muted">{t('home.body')}</p>
        <div className="pt-1">
          <Button variant="primary" fullWidth onClick={() => onNavigate('/new')}>
            {t('home.startQueue')}
          </Button>
        </div>
      </div>

      <Card className="flex flex-col items-center gap-4 py-7">
        <StatusPill status="waiting" />
        <BigNumber value={47} label={t('home.yourTokenSample')} />
        <p className="text-sm font-medium text-text-muted">{t('home.nowServingSample')}: 32</p>
      </Card>

      <section className="space-y-2.5" aria-labelledby="demo-links-heading">
        <h2
          id="demo-links-heading"
          className="text-sm font-bold tracking-wide text-text-muted uppercase"
        >
          {t('home.demoSection')}
        </h2>
        <Card padded={false} className="divide-y divide-border overflow-hidden">
          {demoLinks.map((item) => (
            <button
              key={item.path}
              type="button"
              onClick={() => onNavigate(item.path)}
              className="flex min-h-[54px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-base font-semibold text-text hover:bg-surface-sunken"
            >
              <span>{item.label}</span>
              <span className="text-accent">{item.icon}</span>
            </button>
          ))}
        </Card>
      </section>
    </Screen>
  );
}
