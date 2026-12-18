import { useT } from '../i18n/useT';

export function LanguageToggle({ className = '' }: { className?: string }) {
  const { lang, toggleLang, t } = useT();
  const nextLabel = lang === 'en' ? t('lang.hi') : t('lang.en');

  return (
    <button
      type="button"
      onClick={toggleLang}
      aria-label={`${t('lang.toggleLabel')}: ${nextLabel}`}
      className={[
        'inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-[var(--radius-pill)] border border-border bg-surface px-3.5 text-sm font-semibold text-text hover:bg-surface-sunken',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {nextLabel}
    </button>
  );
}
