import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import * as api from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/i18n/I18nContext';
import { AuthAmbient } from '@/components/AuthAmbient';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { LOGO_GITERA_URL } from '@/assets/logo';

export function LoginPage() {
  const nav = useNavigate();
  const { setSession } = useAuth();
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'cred' | 'otp'>('cred');
  const [err, setErr] = useState('');
  const [accountNeedsVerification, setAccountNeedsVerification] = useState(false);
  const [requestingAdmin, setRequestingAdmin] = useState(false);
  const [loading, setLoading] = useState(false);
  /** After a successful OTP resend, hide “Resend” until user returns to the password step. */
  const [hideOtpResend, setHideOtpResend] = useState(false);

  useEffect(() => {
    if (step === 'cred') {
      setHideOtpResend(false);
    }
  }, [step]);

  async function submitCred(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setAccountNeedsVerification(false);
    setLoading(true);
    try {
      await api.login(email.trim(), password);
      setStep('otp');
    } catch (ex) {
      const msg = apiErrorMessage(ex);
      setErr(msg);
      setAccountNeedsVerification(msg.toLowerCase().includes('account not verified'));
    } finally {
      setLoading(false);
    }
  }

  async function submitOtp(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setLoading(true);
    try {
      const res = await api.verifyOtp(email.trim(), otp.trim());
      if (!res.accessToken || !res.refreshToken || !res.user) {
        setErr(res.message || t('auth.serverIncomplete'));
        setStep('cred');
        return;
      }
      setSession(res.accessToken, res.refreshToken, res.user);
      nav('/app/dashboard', { replace: true });
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    } finally {
      setLoading(false);
    }
  }

  async function resend(purpose: 'LOGIN' | 'EMAIL_VERIFY' = 'LOGIN') {
    setErr('');
    try {
      await api.resendOtp(email.trim(), purpose);
      setHideOtpResend(true);
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  async function requestAdminHelp() {
    if (!email.trim()) {
      setErr(t('auth.emailRequired'));
      return;
    }
    setErr('');
    setRequestingAdmin(true);
    try {
      await api.createOtpActivationRequest({
        email: email.trim(),
        requestType: 'RESEND_OTP',
      });
      setErr(t('auth.adminRequestSent'));
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    } finally {
      setRequestingAdmin(false);
    }
  }

  return (
    <div className="auth-wrap">
      <AuthAmbient />

      <div className="auth-card auth-card--premium">
        <div className="auth-card-topbar">
          <Link to="/" className="auth-home-link">
            <i className="fa-solid fa-house" aria-hidden />
            {t('auth.backToSite')}
          </Link>
          <LanguageSwitcher variant="authCard" />
        </div>

        <div className="auth-logo auth-logo--brand" style={{ marginBottom: '1.25rem' }}>
          <img
            src={LOGO_GITERA_URL}
            alt={t('brand.company')}
            className="auth-logo-img"
            loading="eager"
            decoding="async"
          />
          <div className="auth-brand-text">
            <span className="auth-brand-name--playfair">{t('brand.product')}</span>
            <span className="auth-brand-tag--lime">{t('brand.tagline')}</span>
          </div>
        </div>

        <div className="auth-divider">
          <div className="auth-divider-line" />
          <div className="auth-divider-text">{t('auth.loginSubtitle')}</div>
          <div className="auth-divider-line" />
        </div>

        {step === 'cred' ? (
          <form onSubmit={submitCred}>
            <h1
              style={{
                fontFamily: "'DM Sans',sans-serif",
                fontSize: '1.35rem',
                fontWeight: 700,
                marginBottom: 8,
                textAlign: 'center',
                color: '#fff',
              }}
            >
              {t('auth.loginTitle')}
            </h1>

            <div className="form-group">
              <label>{t('auth.email')}</label>
              <div className="auth-input-wrap">
                <i className="fa-solid fa-envelope fa-input-icon" aria-hidden />
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('auth.emailPlaceholder')}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label>{t('auth.password')}</label>
              <div className="auth-input-wrap auth-input-wrap--pwd">
                <i className="fa-solid fa-lock fa-input-icon" aria-hidden />
                <input
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('auth.passwordPlaceholder')}
                  required
                />
                <button
                  type="button"
                  className="auth-eye-btn"
                  onClick={() => setShowPwd(!showPwd)}
                  aria-label={t('auth.togglePassword')}
                >
                  <i className={`fa-solid ${showPwd ? 'fa-eye-slash' : 'fa-eye'}`} />
                </button>
              </div>
            </div>

            {err && (
              <div className="auth-error-alert" role="alert">
                <i className="fa-solid fa-circle-exclamation auth-error-icon" aria-hidden />
                <span>{err}</span>
              </div>
            )}

            {accountNeedsVerification && (
              <div
                style={{
                  marginTop: 16,
                  marginBottom: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                  padding: '10px',
                  borderRadius: 10,
                  background: 'rgba(255,255,255,0.03)',
                }}
              >
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => {
                      setHideOtpResend(true);
                      setStep('otp');
                    }}
                  >
                    {t('auth.verifyOtpNow')}
                  </button>
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={requestAdminHelp}
                  disabled={requestingAdmin}
                >
                  {requestingAdmin ? <i className="fa-solid fa-spinner fa-spin" /> : null} {t('auth.requestAdminApproval')}
                </button>
              </div>
            )}

            <button type="submit" className="btn-auth-primary" disabled={loading}>
              <span className="btn-auth-shimmer" />
              {loading ? <i className="fa-solid fa-spinner fa-spin" /> : null}{' '}
              {t('auth.continue')}
            </button>

            <div className="auth-link-pills">
              <Link to="/forgot-password" className="auth-link-pill auth-link-pill--accent">
                <i className="fa-solid fa-key" style={{ opacity: 0.85 }} aria-hidden />
                {t('auth.forgotPassword')}
              </Link>
              <Link to="/register" className="auth-link-pill auth-link-pill--muted">
                <i className="fa-solid fa-user-plus" style={{ opacity: 0.75 }} aria-hidden />
                {t('auth.createAccount')}
              </Link>
            </div>

            <p className="auth-footer-note">{t('auth.footerNote')}</p>
          </form>
        ) : (
          <form onSubmit={submitOtp}>
            <h1
              style={{
                fontFamily: "'DM Sans',sans-serif",
                fontSize: '1.35rem',
                fontWeight: 700,
                marginBottom: 8,
                textAlign: 'center',
                color: '#fff',
              }}
            >
              {t('auth.otpTitle')}
            </h1>
            <p className="muted" style={{ textAlign: 'center', marginBottom: 20 }}>
              {t('auth.otpHint', { email })}
            </p>
            <div className="form-group">
              <label>{t('auth.otpLabel')}</label>
              <input
                className="auth-otp"
                style={{ width: '100%', letterSpacing: '0.3em', textAlign: 'center', fontSize: 22 }}
                inputMode="numeric"
                autoComplete="one-time-code"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="••••••"
                required
              />
            </div>
            {err && (
              <div className="auth-error-alert" role="alert">
                <i className="fa-solid fa-circle-exclamation auth-error-icon" aria-hidden />
                <span>{err}</span>
              </div>
            )}
            <button type="submit" className="btn-auth-primary" disabled={loading}>
              <span className="btn-auth-shimmer" />
              {loading ? <i className="fa-solid fa-spinner fa-spin" /> : null} {t('auth.verify')}
            </button>
            <div style={{ display: 'flex', gap: 8, marginTop: 16, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setStep('cred')}>
                {t('auth.back')}
              </button>
              {!hideOtpResend && !accountNeedsVerification && (
                <button type="button" className="btn btn-outline btn-sm" onClick={() => resend('LOGIN')}>
                  {t('auth.resend')}
                </button>
              )}
            </div>
            {hideOtpResend && (
              <p className="muted" style={{ textAlign: 'center', fontSize: 12, marginTop: 10 }}>
                {t('auth.otpResendHiddenHint')}
              </p>
            )}
            <p className="auth-footer-note" style={{ marginTop: 20 }}>
              {t('auth.footerNote')}
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
