import { useCallback, useEffect, useState } from 'react';
import * as api from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import type { NotificationPreferencesResponse, UserResponse } from '@/api/types';
import { PasswordRequirements } from '@/components/auth/PasswordRequirements';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/i18n/I18nContext';
import { isPasswordStrong } from '@/lib/passwordValidation';

function profileEmailVerified(u: UserResponse | null): boolean {
  if (!u) return false;
  if (typeof u.emailVerified === 'boolean') return u.emailVerified;
  if (typeof u.isEmailVerified === 'boolean') return u.isEmailVerified;
  return false;
}

const PREF_ICONS: Record<string, string> = {
  orderAlerts: 'fa-cart-shopping',
  paymentAlerts: 'fa-money-bill-wave',
  inventoryAlerts: 'fa-boxes-stacked',
  deliveryAlerts: 'fa-truck',
  invoiceAlerts: 'fa-file-invoice-dollar',
  supplierAlerts: 'fa-warehouse',
  userAlerts: 'fa-user-shield',
  systemAlerts: 'fa-server',
  emailNotifications: 'fa-envelope',
};

export function SettingsPage() {
  const { t, setLocale } = useI18n();
  const { user, refreshProfile } = useAuth();

  const [profile, setProfile] = useState<UserResponse | null>(null);
  const [profileForm, setProfileForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    address: '',
    localePref: 'en' as 'en' | 'fr',
  });
  const [profileErr, setProfileErr] = useState('');
  const [profileMsg, setProfileMsg] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [prefs, setPrefs] = useState<NotificationPreferencesResponse | null>(null);
  const [prefsErr, setPrefsErr] = useState('');
  const [prefsMsg, setPrefsMsg] = useState('');

  const loadProfile = useCallback(() => {
    api
      .getMyProfile()
      .then((u) => {
        setProfile(u);
        setProfileForm({
          firstName: u.firstName ?? '',
          lastName: u.lastName ?? '',
          phone: u.phone ?? '',
          address: u.customerProfile?.address ?? '',
          localePref: u.locale === 'fr' ? 'fr' : 'en',
        });
      })
      .catch((e) => setProfileErr(apiErrorMessage(e)));
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    api
      .getNotificationPreferences()
      .then(setPrefs)
      .catch(() => setPrefs(null));
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileErr('');
    setProfileMsg('');
    setProfileSaving(true);
    const isCustomer = Boolean(profile?.customerProfile);
    try {
      await api.updateMyProfile({
        firstName: profileForm.firstName.trim(),
        lastName: profileForm.lastName.trim(),
        phone: profileForm.phone.trim(),
        address: isCustomer ? profileForm.address.trim() : '—',
        locale: profileForm.localePref,
      });
      await refreshProfile();
      setLocale(profileForm.localePref);
      loadProfile();
      setProfileMsg(t('profile.updated'));
    } catch (ex) {
      setProfileErr(apiErrorMessage(ex));
    } finally {
      setProfileSaving(false);
    }
  }

  async function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setProfileErr('');
    try {
      await api.uploadProfilePhoto(f);
      await refreshProfile();
      loadProfile();
      setProfileMsg(t('profile.photoUpdated'));
    } catch (ex) {
      setProfileErr(apiErrorMessage(ex));
    }
    e.target.value = '';
  }

  async function changePw(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (newPassword !== confirmNewPassword) {
      setErr(t('auth.passwordsMustMatch'));
      return;
    }
    if (!isPasswordStrong(newPassword)) {
      setErr(t('auth.passwordPolicy'));
      return;
    }
    try {
      const r = await api.changePassword(currentPassword, newPassword, confirmNewPassword);
      setMsg(r.message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  async function toggle(key: keyof NotificationPreferencesResponse) {
    if (!prefs) return;
    const v = prefs[key];
    if (typeof v !== 'boolean') return;
    const nextVal = !v;
    setPrefsErr('');
    setPrefsMsg('');
    try {
      await api.updateNotificationPreferences({ [key]: nextVal } as Record<string, boolean>);
      setPrefs({ ...prefs, [key]: nextVal });
      setPrefsMsg(t('settings.prefsSaved'));
    } catch (ex) {
      setPrefsErr(apiErrorMessage(ex));
    }
  }

  const photoSrc = user?.profilePhotoUrl ? api.filePublicUrl(user.profilePhotoUrl) : null;
  const initials =
    `${user?.firstName?.[0] ?? ''}${user?.lastName?.[0] ?? ''}`.toUpperCase() || '?';
  const isCustomer = Boolean(profile?.customerProfile);

  return (
    <>
      <div className="page-header">
        <div className="page-title">
          <h1 style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <i className="fa-solid fa-gear" style={{ opacity: 0.85 }} aria-hidden />
            {t('nav.settings')}
          </h1>
          <p>{t('settings.pageSubtitle')}</p>
        </div>
      </div>

      {profileErr && <p className="err">{profileErr}</p>}
      {profileMsg && (
        <p className="badge badge-green" style={{ marginBottom: 16, display: 'inline-block', padding: '8px 12px' }}>
          {profileMsg}
        </p>
      )}

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <i className="fa-solid fa-user" aria-hidden />
          {t('settings.profileSection')}
        </div>
        <p className="muted" style={{ marginBottom: 16, fontSize: 13 }}>
          {t('settings.profileHint')}
        </p>
        <div style={{ display: 'flex', gap: 20, alignItems: 'center', marginBottom: 24, flexWrap: 'wrap' }}>
          {photoSrc ? (
            <img
              src={photoSrc}
              alt=""
              width={96}
              height={96}
              style={{ borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--border, #e2e8f0)' }}
            />
          ) : (
            <div
              className="users-name-avatar"
              style={{ width: 96, height: 96, fontSize: 28, borderRadius: '50%' }}
            >
              {initials}
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label className="btn btn-outline btn-sm" style={{ width: 'fit-content' }}>
              <i className="fa-solid fa-camera" style={{ marginRight: 8 }} aria-hidden />
              <input type="file" accept="image/*" hidden onChange={onPhoto} />
              {t('profile.changePhoto')}
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="muted" style={{ fontSize: 13 }}>
                <i className="fa-solid fa-at" style={{ marginRight: 6, opacity: 0.7 }} aria-hidden />
                {profile?.email ?? user?.email ?? '—'}
              </span>
              <span
                className={profileEmailVerified(profile ?? user) ? 'badge badge-green' : 'badge badge-gray'}
                style={{ fontSize: 11 }}
              >
                <i
                  className={
                    profileEmailVerified(profile ?? user) ? 'fa-solid fa-circle-check' : 'fa-solid fa-circle-xmark'
                  }
                  style={{ marginRight: 4 }}
                  aria-hidden
                />
                {profileEmailVerified(profile ?? user)
                  ? t('settings.emailVerifiedBadge')
                  : t('settings.emailNotVerifiedBadge')}
              </span>
            </div>
          </div>
        </div>

        <form onSubmit={saveProfile} className="form-grid">
          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <i className="fa-solid fa-signature muted" aria-hidden />
              {t('profile.firstName')}
            </label>
            <input
              value={profileForm.firstName}
              onChange={(e) => setProfileForm((f) => ({ ...f, firstName: e.target.value }))}
              required
            />
          </div>
          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <i className="fa-solid fa-signature muted" aria-hidden />
              {t('profile.lastName')}
            </label>
            <input
              value={profileForm.lastName}
              onChange={(e) => setProfileForm((f) => ({ ...f, lastName: e.target.value }))}
              required
            />
          </div>
          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <i className="fa-solid fa-phone muted" aria-hidden />
              {t('profile.phone')}
            </label>
            <input
              value={profileForm.phone}
              onChange={(e) => setProfileForm((f) => ({ ...f, phone: e.target.value }))}
              required
            />
          </div>
          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <i className="fa-solid fa-language muted" aria-hidden />
              {t('settings.localeLabel')}
            </label>
            <select
              value={profileForm.localePref}
              onChange={(e) =>
                setProfileForm((f) => ({ ...f, localePref: e.target.value === 'fr' ? 'fr' : 'en' }))
              }
            >
              <option value="en">English</option>
              <option value="fr">Français</option>
            </select>
            <p className="muted" style={{ fontSize: 12, marginTop: 6 }}>
              {t('settings.localeHint')}
            </p>
          </div>
          {isCustomer && (
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <i className="fa-solid fa-location-dot muted" aria-hidden />
                {t('profile.address')}
              </label>
              <input
                value={profileForm.address}
                onChange={(e) => setProfileForm((f) => ({ ...f, address: e.target.value }))}
                required={isCustomer}
              />
            </div>
          )}
          <div style={{ gridColumn: '1 / -1' }}>
            <button type="submit" className="btn btn-primary" disabled={profileSaving}>
              {profileSaving ? (
                <i className="fa-solid fa-spinner fa-spin" aria-hidden />
              ) : (
                <i className="fa-solid fa-floppy-disk" aria-hidden />
              )}{' '}
              {t('settings.saveProfile')}
            </button>
          </div>
        </form>
      </div>

      {prefs && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <i className="fa-solid fa-bell" aria-hidden />
            {t('settings.notificationPrefs')}
          </div>
          <p className="muted" style={{ marginBottom: 16, fontSize: 13 }}>
            {t('settings.notificationPrefsHint')}
          </p>
          {prefsErr && <p className="err">{prefsErr}</p>}
          {prefsMsg && <p style={{ color: 'var(--green-400)' }}>{prefsMsg}</p>}
          <div className="form-group" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {(
              [
                ['orderAlerts', t('settings.prefOrder')],
                ['paymentAlerts', t('settings.prefPayment')],
                ['inventoryAlerts', t('settings.prefInventory')],
                ['deliveryAlerts', t('settings.prefDelivery')],
                ['invoiceAlerts', t('settings.prefInvoice')],
                ['supplierAlerts', t('settings.prefSupplier')],
                ['userAlerts', t('settings.prefUser')],
                ['systemAlerts', t('settings.prefSystem')],
                ['emailNotifications', t('settings.prefEmail')],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}
              >
                <input type="checkbox" checked={prefs[key] as boolean} onChange={() => toggle(key)} />
                <i
                  className={`fa-solid ${PREF_ICONS[key] ?? 'fa-bell'} muted`}
                  style={{ width: 22, textAlign: 'center' }}
                  aria-hidden
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <i className="fa-solid fa-lock" aria-hidden />
          {t('settings.changePassword')}
        </div>
        <p className="muted" style={{ marginBottom: 16, fontSize: 13 }}>
          {t('auth.passwordPolicy')}
        </p>
        <form onSubmit={changePw} style={{ maxWidth: 440 }}>
          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <i className="fa-solid fa-key muted" aria-hidden />
              {t('settings.currentPassword')}
            </label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
          </div>
          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <i className="fa-solid fa-lock muted" aria-hidden />
              {t('settings.newPassword')}
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              maxLength={200}
              autoComplete="new-password"
              aria-describedby="settings-pw-requirements"
            />
            <div id="settings-pw-requirements">
              <PasswordRequirements password={newPassword} idPrefix="settings-pw" />
            </div>
          </div>
          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <i className="fa-solid fa-lock muted" aria-hidden />
              {t('auth.confirmPassword')}
            </label>
            <input
              type="password"
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              required
              maxLength={200}
              autoComplete="new-password"
            />
          </div>
          {err && <p className="err">{err}</p>}
          {msg && <p style={{ color: 'var(--green-400)' }}>{msg}</p>}
          <button type="submit" className="btn btn-primary" style={{ marginTop: 12 }}>
            <i className="fa-solid fa-shield-halved" style={{ marginRight: 8 }} aria-hidden />
            {t('settings.save')}
          </button>
        </form>
      </div>
    </>
  );
}
