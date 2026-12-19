import { Button, Card, Screen } from '../components';
import {
  BellIcon,
  CheckCircleIcon,
  ClockIcon,
  QrIcon,
  ShieldIcon,
} from '../components/icons';
import { useT } from '../i18n/useT';
import type { Theme } from '../theme/useTheme';

interface HomePageProps {
  theme: Theme;
  onToggleTheme: () => void;
  onNavigate: (path: string) => void;
}

export default function HomePage({ theme, onToggleTheme, onNavigate }: HomePageProps) {
  const { t } = useT();

  const steps = [
    {
      num: '1',
      icon: <QrIcon width={20} height={20} />,
      title: t('home.step1Title'),
      body: t('home.step1Body'),
    },
    {
      num: '2',
      icon: <ClockIcon width={20} height={20} />,
      title: t('home.step2Title'),
      body: t('home.step2Body'),
    },
    {
      num: '3',
      icon: <BellIcon width={20} height={20} />,
      title: t('home.step3Title'),
      body: t('home.step3Body'),
    },
  ];

  return (
    <Screen theme={theme} onToggleTheme={onToggleTheme} maxWidthClass="max-w-5xl">
      {/* Two-column responsive hero */}
      <section className="grid items-center gap-8 pt-2 pb-4 lg:grid-cols-12 lg:gap-12 lg:pt-8">
        <div className="space-y-5 lg:col-span-7">
          <span className="inline-flex items-center gap-2 rounded-[var(--radius-pill)] border border-border bg-accent-soft px-3.5 py-1.5 text-xs font-semibold tracking-wide text-accent-soft-ink">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: 'var(--color-warm)' }}
            />
            {t('home.badge')}
          </span>

          <h1 className="text-[34px] font-extrabold tracking-tight text-text leading-[1.12] sm:text-5xl">
            {t('home.heading')}
          </h1>

          <p className="max-w-xl text-base text-text-muted sm:text-lg leading-relaxed">
            {t('home.body')}
          </p>

          <div className="pt-1 sm:max-w-xs">
            <Button variant="primary" fullWidth onClick={() => onNavigate('/new')}>
              {t('home.startQueue')}
            </Button>
          </div>
        </div>

        {/* Clean SVG/CSS Phone Mockup previewing the live token experience */}
        <div className="mx-auto w-full max-w-[300px] lg:col-span-5" aria-hidden="true">
          <div
            className="rounded-[32px] border-[6px] border-[#0F172A] bg-bg p-3"
            style={{ boxShadow: 'var(--shadow-raised)' }}
          >
            <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-border-strong" />
            <div className="space-y-3 rounded-[20px] border border-border bg-surface p-4 text-center">
              <div className="flex items-center justify-between text-[11px] font-semibold text-text-muted">
                <span>District Hospital</span>
                <span
                  className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold"
                  style={{
                    backgroundColor: 'var(--status-waiting-bg)',
                    borderColor: 'var(--status-waiting-border)',
                    color: 'var(--status-waiting-ink)',
                  }}
                >
                  {t('status.waiting')}
                </span>
              </div>

              <div className="relative mx-auto flex h-36 w-36 items-center justify-center">
                <svg width="144" height="144" viewBox="0 0 144 144" className="-rotate-90">
                  <circle
                    cx="72"
                    cy="72"
                    r="60"
                    fill="none"
                    stroke="var(--color-surface-sunken)"
                    strokeWidth="10"
                  />
                  <circle
                    cx="72"
                    cy="72"
                    r="60"
                    fill="none"
                    stroke="var(--color-accent)"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={377}
                    strokeDashoffset={110}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-[10px] font-semibold tracking-wider text-text-muted uppercase">
                    {t('home.yourTokenSample')}
                  </span>
                  <span className="text-5xl font-extrabold tabular-nums text-text leading-none">
                    47
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="rounded-[10px] bg-surface-sunken px-2 py-1.5">
                  <p className="text-[10px] font-semibold text-text-muted uppercase">
                    {t('home.nowServingSample')}
                  </p>
                  <p className="text-lg font-extrabold tabular-nums text-text">35</p>
                </div>
                <div className="rounded-[10px] bg-accent-soft px-2 py-1.5">
                  <p className="text-[10px] font-semibold text-accent-soft-ink uppercase">
                    {t('token.beBackByLabel')}
                  </p>
                  <p className="text-sm font-extrabold tabular-nums text-accent-soft-ink leading-7">
                    7:25 am
                  </p>
                </div>
              </div>

              <p
                className="rounded-[10px] border px-2.5 py-1.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: 'var(--status-get-ready-bg)',
                  borderColor: 'var(--status-get-ready-border)',
                  color: 'var(--status-get-ready-ink)',
                }}
              >
                {t('home.previewAhead')}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How it works — 3 clean steps */}
      <section className="space-y-4 pt-2" aria-labelledby="how-title">
        <h2 id="how-title" className="text-xl font-extrabold tracking-tight text-text">
          {t('home.howTitle')}
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {steps.map((step) => (
            <Card key={step.num} className="space-y-2.5">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-accent-soft text-accent-soft-ink">
                  {step.icon}
                </span>
                <span className="text-xs font-bold tracking-wider text-text-muted uppercase">
                  0{step.num}
                </span>
              </div>
              <h3 className="text-base font-bold text-text">{step.title}</h3>
              <p className="text-sm text-text-muted leading-relaxed">{step.body}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Trust & AIIMS precedent (no fake stats) */}
      <Card className="space-y-3 border-border-strong">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-accent-soft text-accent-soft-ink">
            <ShieldIcon width={20} height={20} />
          </span>
          <div className="space-y-1">
            <h2 className="text-base font-bold text-text">{t('home.trustTitle')}</h2>
            <p className="text-sm text-text-muted leading-relaxed">{t('home.trustBody')}</p>
          </div>
        </div>
        <div className="grid gap-2 border-t border-border pt-3 text-xs text-text-muted sm:grid-cols-2">
          <p className="flex items-start gap-2">
            <CheckCircleIcon width={16} height={16} className="mt-0.5 shrink-0 text-accent" />
            <span>{t('home.trustPrivacy')}</span>
          </p>
          <p className="flex items-start gap-2">
            <CheckCircleIcon width={16} height={16} className="mt-0.5 shrink-0 text-accent" />
            <span>{t('home.trustChannels')}</span>
          </p>
        </div>
      </Card>

      <footer className="pb-4 text-center text-xs text-text-muted">{t('home.footerNote')}</footer>
    </Screen>
  );
}
