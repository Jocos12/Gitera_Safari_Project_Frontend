import { Link } from 'react-router-dom';
import { useI18n } from '@/i18n/I18nContext';

/** Full-width outline “back to sign in” for auth cards (forgot / reset / register). */
export function AuthSignInButton() {
  const { t } = useI18n();
  return (
    <div className="auth-signin-nav">
      <Link to="/login" className="auth-signin-nav__btn">
        <i className="fa-solid fa-arrow-right-to-bracket" style={{ fontSize: 15, opacity: 0.9 }} aria-hidden />
        {t('auth.signInCta')}
      </Link>
    </div>
  );
}
