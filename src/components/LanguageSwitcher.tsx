import { useI18n } from '@/i18n/I18nContext';

type Props = {
  /** header: app bar · auth: fixed top-right (legacy) · authCard: top of auth form card */
  variant?: 'header' | 'auth' | 'authCard';
  className?: string;
};

export function LanguageSwitcher({ variant = 'header', className = '' }: Props) {
  const { locale, setLocale, t } = useI18n();
  const isAuthFloating = variant === 'auth';
  const isAuthCard = variant === 'authCard';

  return (
    <div
      className={`lang-switch ${isAuthFloating ? 'lang-switch--auth' : ''} ${isAuthCard ? 'lang-switch--card' : ''} ${className}`.trim()}
      role="group"
      aria-label={t('header.language')}
    >
      <button
        type="button"
        className={`lang-btn ${locale === 'en' ? 'active' : ''}`}
        onClick={() => setLocale('en')}
        lang="en"
      >
        EN
      </button>
      <button
        type="button"
        className={`lang-btn ${locale === 'fr' ? 'active' : ''}`}
        onClick={() => setLocale('fr')}
        lang="fr"
      >
        FR
      </button>
    </div>
  );
}
