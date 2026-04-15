import { useState } from 'react';
import * as api from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import { useI18n } from '@/i18n/I18nContext';
import { AuthSignInButton } from '@/components/auth/AuthSignInButton';
import { AuthAmbient } from '@/components/AuthAmbient';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { LOGO_GITERA_URL } from '@/assets/logo';

export function ForgotPasswordPage() {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  /** Hide “Send” after success until the user reloads or navigates away and returns. */
  const [linkSent, setLinkSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setMsg('');
    setLoading(true);
    try {
      const r = await api.forgotPassword(email.trim());
      setMsg(r.message);
      setLinkSent(true);
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-wrap">
      <AuthAmbient />
      <div className="auth-card auth-card--premium">
        <LanguageSwitcher variant="authCard" />
        <div className="auth-logo auth-logo--brand">
          <img
            src={LOGO_GITERA_URL}
            alt={t('brand.company')}
            className="auth-logo-img"
            loading="eager"
            decoding="async"
          />
        </div>
        <h1 style={{ fontFamily: "'Syne',sans-serif", fontSize: 22, fontWeight: 800, marginBottom: 12 }}>
          {t('auth.forgotTitle')}
        </h1>
        <p className="muted">{t('auth.forgotHint')}</p>
        <form onSubmit={submit} style={{ marginTop: 20 }}>
          <div className="form-group">
            <label>{t('auth.email')}</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              readOnly={linkSent}
              disabled={linkSent}
              autoComplete="email"
            />
          </div>
          {err && <p className="err">{err}</p>}
          {linkSent && (
            <div className="auth-forgot-success" role="status">
              <p className="auth-forgot-success__title">{t('auth.forgotLinkSentTitle')}</p>
              <p className="auth-forgot-success__body">{t('auth.forgotLinkSentBody')}</p>
              {msg && (
                <p className="auth-forgot-success__body" style={{ marginTop: 8 }}>
                  {msg}
                </p>
              )}
              <p className="auth-forgot-success__footer">{t('auth.forgotLinkSentFooter')}</p>
            </div>
          )}
          {!linkSent && (
            <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: 12 }} disabled={loading}>
              {loading ? <i className="fa-solid fa-spinner fa-spin" aria-hidden /> : null}{' '}
              {t('auth.send')}
            </button>
          )}
        </form>
        <AuthSignInButton />
      </div>
    </div>
  );
}
