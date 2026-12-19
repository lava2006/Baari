import type { ReactNode } from 'react';
import { useT } from '../i18n/useT';
import type { Theme } from '../theme/useTheme';
import { LanternMarkIcon } from './icons';
import { LanguageToggle } from './LanguageToggle';
import { ThemeToggle } from './ThemeToggle';

export interface ScreenProps {
  theme: Theme;
  onToggleTheme: () => void;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  maxWidthClass?: string;
}

export function Screen({
  theme,
  onToggleTheme,
  title,
  children,
  footer,
  maxWidthClass = 'max-w-lg',
}: ScreenProps) {
  const { t } = useT();

  return (
    <div className="flex min-h-[100svh] flex-col bg-bg text-text">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-[var(--radius-sm)] focus:bg-accent focus:px-4 focus:py-3 focus:font-semibold focus:text-accent-ink"
      >
        {t('app.skipToMain')}
      </a>

      <header className="sticky top-0 z-20 border-b border-border/80 bg-bg/95 backdrop-blur-sm">
        <div
          className={[
            'mx-auto flex w-full items-center justify-between gap-2 px-3 py-2',
            maxWidthClass,
          ].join(' ')}
        >
          <a
            href="/"
            className="inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-[var(--radius-sm)] pr-1 text-text no-underline"
          >
            <LanternMarkIcon width={26} height={26} />
            <span className="text-base font-bold tracking-tight whitespace-nowrap">
              {t('app.name')}
            </span>
          </a>

          <div className="flex shrink-0 items-center gap-1.5">
            <LanguageToggle />
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          </div>
        </div>
      </header>

      <main
        id="main-content"
        className={['mx-auto flex w-full flex-1 flex-col gap-5 px-4 py-6', maxWidthClass].join(' ')}
      >
        {title ? (
          <h1 className="text-2xl font-extrabold tracking-tight text-text leading-tight">
            {title}
          </h1>
        ) : null}
        {children}
      </main>

      {footer ? (
        <footer className="sticky bottom-0 z-10 border-t border-border/80 bg-bg/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-sm">
          <div className={['mx-auto w-full', maxWidthClass].join(' ')}>{footer}</div>
        </footer>
      ) : null}
    </div>
  );
}
