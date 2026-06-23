import { useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import { useI18n } from '@/i18n/I18nContext';
import { AuthAmbient } from '@/components/AuthAmbient';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { LOGO_GITERA_URL } from '@/assets/logo';
import type { PaymentMethod } from '@/api/types';
import { AuthSignInButton } from '@/components/auth/AuthSignInButton';
import { PasswordRequirements } from '@/components/auth/PasswordRequirements';
import { isPasswordStrong } from '@/lib/passwordValidation';

export function RegisterPage() {
  const { t } = useI18n();
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    companyName: '',
    tinNumber: '',
    preferredPaymentMethod: 'CASH' as PaymentMethod,
  });
  const [step, setStep] = useState<'form' | 'otp' | 'pending'>('form');
  const [otp, setOtp] = useState('');
  const [err, setErr] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  function validateFields(): boolean {
    const errs: Record<string, string> = {};
    if (!form.firstName.trim()) errs.firstName = t('validation.required');
    if (!form.lastName.trim()) errs.lastName = t('validation.required');
    if (!form.email.trim()) errs.email = t('validation.required');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = t('validation.invalidEmail');
    if (!form.phone.trim()) errs.phone = t('validation.required');
    if (!isPasswordStrong(form.password)) errs.password = t('auth.passwordPolicy');
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function submitForm(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    if (!validateFields()) return;
    setLoading(true);
    try {
      await api.register({ ...form });
      setStep('otp');
    } catch (ex) {
      const msg = apiErrorMessage(ex);
      // Highlight email field if address is already registered
      const lower = msg.toLowerCase();
      if (lower.includes('email') && (lower.includes('exist') || lower.includes('already in use'))) {
        setFieldErrors((prev) => ({ ...prev, email: msg }));
      } else {
        setErr(msg);
      }
    } finally {
      setLoading(false);
    }
  }

  async function submitOtp(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setLoading(true);
    try {
      await api.verifyOtp(form.email.trim(), otp.trim());
      setStep('pending');
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    } finally {
      setLoading(false);
    }
  }

  async function resendOtp() {
    setErr('');
    try {
      await api.resendOtp(form.email.trim(), 'EMAIL_VERIFY');
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  return (
    <div className="auth-wrap">
      <AuthAmbient />
      <div className="auth-card auth-card--premium" style={{ maxWidth: 520 }}>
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

        {step === 'form' ? (
          <form onSubmit={submitForm}>
            <h1 style={{ fontFamily: "'Syne',sans-serif", fontSize: 22, fontWeight: 800, marginBottom: 16 }}>
              {t('auth.registerTitle')}
            </h1>
            <div className="form-grid">
              <div className="form-group">
                <label>{t('profile.firstName')}</label>
                <input
                  value={form.firstName}
                  onChange={(e) => { setForm((f) => ({ ...f, firstName: e.target.value })); setFieldErrors((fe) => ({ ...fe, firstName: '' })); }}
                  required
                />
                {fieldErrors.firstName && <span className="field-err">{fieldErrors.firstName}</span>}
              </div>
              <div className="form-group">
                <label>{t('profile.lastName')}</label>
                <input
                  value={form.lastName}
                  onChange={(e) => { setForm((f) => ({ ...f, lastName: e.target.value })); setFieldErrors((fe) => ({ ...fe, lastName: '' })); }}
                  required
                />
                {fieldErrors.lastName && <span className="field-err">{fieldErrors.lastName}</span>}
              </div>
              <div className="form-group">
                <label>{t('auth.email')}</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => { setForm((f) => ({ ...f, email: e.target.value })); setFieldErrors((fe) => ({ ...fe, email: '' })); }}
                  required
                />
                {fieldErrors.email && <span className="field-err">{fieldErrors.email}</span>}
              </div>
              <div className="form-group">
                <label>{t('profile.phone')}</label>
                <input
                  value={form.phone}
                  onChange={(e) => { setForm((f) => ({ ...f, phone: e.target.value })); setFieldErrors((fe) => ({ ...fe, phone: '' })); }}
                  required
                />
                {fieldErrors.phone && <span className="field-err">{fieldErrors.phone}</span>}
              </div>
              <div className="form-group">
                <label>{t('auth.passwordMin')}</label>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => { setForm((f) => ({ ...f, password: e.target.value })); setFieldErrors((fe) => ({ ...fe, password: '' })); }}
                  minLength={8}
                  maxLength={200}
                  required
                  autoComplete="new-password"
                  aria-describedby="register-pw-requirements"
                />
                {fieldErrors.password && <span className="field-err">{fieldErrors.password}</span>}
                <div id="register-pw-requirements">
                  <PasswordRequirements password={form.password} idPrefix="reg-pw" />
                </div>
              </div>
              <div className="form-group">
                <label>{t('auth.preferredPayment')}</label>
                <select
                  value={form.preferredPaymentMethod}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      preferredPaymentMethod: e.target.value as typeof form.preferredPaymentMethod,
                    }))
                  }
                >
                  <option value="CASH">Cash</option>
                  <option value="MOBILE_MONEY">Mobile Money</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="CREDIT">Credit</option>
                </select>
              </div>
              <div className="form-group">
                <label>
                  {t('auth.companyName')}{' '}
                  <span className="muted" style={{ fontWeight: 400, fontSize: 11 }}>({t('common.optional')})</span>
                </label>
                <input
                  value={form.companyName}
                  onChange={(e) => setForm((f) => ({ ...f, companyName: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label>
                  {t('auth.tinNumber')}{' '}
                  <span className="muted" style={{ fontWeight: 400, fontSize: 11 }}>({t('common.optional')})</span>
                </label>
                <input
                  value={form.tinNumber}
                  onChange={(e) => setForm((f) => ({ ...f, tinNumber: e.target.value }))}
                />
              </div>
            </div>
            {err && (
              <div className="auth-error-alert" role="alert">
                <i className="fa-solid fa-circle-exclamation auth-error-icon" aria-hidden />
                <span>{err}</span>
              </div>
            )}
            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', marginTop: 16 }}
              disabled={loading}
            >
              {loading ? <i className="fa-solid fa-spinner fa-spin" /> : null} {t('auth.registerSubmit')}
            </button>
            <p className="muted" style={{ marginTop: 14, textAlign: 'center', fontSize: 12 }}>
              {t('auth.registerHaveAccount')}
            </p>
            <AuthSignInButton />
          </form>
        ) : step === 'otp' ? (
          <form onSubmit={submitOtp}>
            <h1 style={{ fontFamily: "'Syne',sans-serif", fontSize: 22, fontWeight: 800, marginBottom: 12 }}>
              {t('auth.otpTitle')}
            </h1>
            <p className="muted" style={{ marginBottom: 18, lineHeight: 1.7 }}>
              {t('auth.otpHint', { email: form.email })}
            </p>
            <div className="form-group">
              <label>{t('auth.otpLabel')}</label>
              <input
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 10))}
                inputMode="numeric"
                autoComplete="one-time-code"
                required
              />
            </div>
            {err && (
              <div className="auth-error-alert" role="alert">
                <i className="fa-solid fa-circle-exclamation auth-error-icon" aria-hidden />
                <span>{err}</span>
              </div>
            )}
            <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: 16 }} disabled={loading}>
              {loading ? <i className="fa-solid fa-spinner fa-spin" /> : null} {t('auth.validate')}
            </button>
            <button type="button" className="btn btn-outline" style={{ width: '100%', marginTop: 10 }} onClick={resendOtp}>
              {t('auth.resendOtp')}
            </button>
          </form>
        ) : (
          <div style={{ textAlign: 'center', padding: '8px 0' }}>
            <div style={{ fontSize: 52, marginBottom: 14 }}>&#9989;</div>
            <h1 style={{ fontFamily: "'Syne',sans-serif", fontSize: 22, fontWeight: 800, marginBottom: 12 }}>
              {t('auth.pendingApprovalTitle')}
            </h1>
            <p className="muted" style={{ marginBottom: 24, lineHeight: 1.7 }}>
              {t('auth.pendingApprovalMessage', { email: form.email })}
            </p>
            <Link to="/login" className="btn btn-primary" style={{ display: 'inline-block' }}>
              {t('auth.goLogin')}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
