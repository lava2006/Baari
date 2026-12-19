import { useT } from '../i18n/useT';

/**
 * Unambiguous bilingual language selector showing both autonyms at all times:
 * "English | हिन्दी" — active option is highlighted.
 */
export function LanguageToggle({ className = '' }: { className?: string }) {
  const { lang, setLang, t } = useT();

  return (
    <div
      role="group"
      aria-label={t('lang.toggleLabel')}
      className={[
        'inline-flex items-center rounded-[var(--radius-pill)] border border-border bg-surface p-0.5',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <button
        type="button"
        lang="en"
        aria-pressed={lang === 'en'}
        onClick={() => setLang('en')}
        className={[
          'inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-pill)] px-3 text-[13px] font-semibold leading-none whitespace-nowrap transition-colors',
          lang === 'en'
            ? 'bg-text text-bg'
            : 'bg-transparent text-text-muted hover:text-text',
        ].join(' ')}
      >
        English
      </button>
      <span aria-hidden="true" className="select-none text-xs text-border">
        |
      </span>
      <button
        type="button"
        lang="hi"
        aria-pressed={lang === 'hi'}
        onClick={() => setLang('hi')}
        className={[
          'inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-pill)] px-3 text-[13px] font-semibold leading-none whitespace-nowrap transition-colors',
          lang === 'hi'
            ? 'bg-text text-bg'
            : 'bg-transparent text-text-muted hover:text-text',
        ].join(' ')}
      >
        हिन्दी
      </button>
    </div>
  );
}
