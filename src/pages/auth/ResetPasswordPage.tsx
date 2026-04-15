import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import * as api from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import { PasswordRequirements } from '@/components/auth/PasswordRequirements';
import { AuthSignInButton } from '@/components/auth/AuthSignInButton';
import { AuthAmbient } from '@/components/AuthAmbient';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { LOGO_GITERA_URL } from '@/assets/logo';
import { useI18n } from '@/i18n/I18nContext';
import { isPasswordStrong } from '@/lib/passwordValidation';

export function ResetPasswordPage() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const token = useMemo(() => (params.get('token') || '').trim(), [params]);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const canSubmit =
    Boolean(token) &&
    isPasswordStrong(newPassword) &&
    newPassword === confirmPassword &&
    confirmPassword.length > 0;

  const showUpdateButton = (canSubmit || loading) && !msg;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      setErr(t('auth.resetTokenMissing'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setErr(t('auth.passwordsMustMatch'));
      return;
    }
    if (!isPasswordStrong(newPassword)) {
      setErr(t('auth.passwordPolicy'));
      return;
    }
    setErr('');
    setMsg('');
    setLoading(true);
    try {
      const res = await api.resetPassword(token, newPassword, confirmPassword);
      setMsg(res.message || t('auth.passwordUpdated'));
      setNewPassword('');
      setConfirmPassword('');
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
          <img src={LOGO_GITERA_URL} alt="GITERA SAFARI" className="auth-logo-img" loading="eager" decoding="async" />
        </div>
        <h1 style={{ fontFamily: "'Syne',sans-serif", fontSize: 22, fontWeight: 800, marginBottom: 12 }}>
          {t('auth.resetTitle')}
        </h1>
        <p className="muted" style={{ fontSize: 13, marginBottom: 8 }}>
          {t('auth.passwordPolicy')}
        </p>
        {!token && <p className="err">{t('auth.resetTokenMissing')}</p>}
        <form onSubmit={submit} style={{ marginTop: 20 }}>
          <div className="form-group">
            <label htmlFor="reset-new-pw">{t('auth.newPassword')}</label>
            <input
              id="reset-new-pw"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              required
              maxLength={200}
              disabled={Boolean(msg)}
              aria-describedby="reset-pw-requirements"
            />
            <div id="reset-pw-requirements">
              <PasswordRequirements password={newPassword} idPrefix="reset-pw" />
            </div>
          </div>
          <div className="form-group">
            <label htmlFor="reset-confirm-pw">{t('auth.confirmPassword')}</label>
            <input
              id="reset-confirm-pw"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              required
              maxLength={200}
              disabled={Boolean(msg)}
            />
          </div>
          {err && <p className="err">{err}</p>}
          {msg && (
            <div className="auth-forgot-success" role="status" style={{ marginTop: 12 }}>
              <p className="auth-forgot-success__title">{t('auth.passwordUpdated')}</p>
              <p className="auth-forgot-success__body">{msg}</p>
            </div>
          )}
          {showUpdateButton && (
            <button type="submit" className="btn-auth-primary" style={{ marginTop: 16 }} disabled={loading || !canSubmit}>
              <span className="btn-auth-shimmer" />
              {loading ? <i className="fa-solid fa-spinner fa-spin" aria-hidden /> : null}{' '}
              {t('auth.updatePassword')}
            </button>
          )}
        </form>
        <AuthSignInButton />
      </div>
    </div>
  );
}
