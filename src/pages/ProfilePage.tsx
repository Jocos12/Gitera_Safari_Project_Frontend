import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import * as api from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import { filePublicUrl } from '@/api/api';
import { useI18n } from '@/i18n/I18nContext';

export function ProfilePage() {
  const { t } = useI18n();
  const { user, refreshProfile } = useAuth();
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    address: '',
  });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api
      .getMyProfile()
      .then((u) =>
        setForm({
          firstName: u.firstName,
          lastName: u.lastName,
          phone: u.phone,
          address: u.customerProfile?.address ?? '',
        }),
      )
      .catch((e) => setErr(apiErrorMessage(e)));
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      await api.updateMyProfile(form);
      await refreshProfile();
      setMsg(t('profile.updated'));
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  async function onPhoto(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setErr('');
    try {
      await api.uploadProfilePhoto(f);
      await refreshProfile();
      setMsg(t('profile.photoUpdated'));
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  const photo = user?.profilePhotoUrl ? filePublicUrl(user.profilePhotoUrl) : null;

  return (
    <>
      <div className="page-header">
        <div className="page-title">
          <h1>{t('profile.title')}</h1>
        </div>
      </div>
      {err && <p className="err">{err}</p>}
      {msg && <p style={{ color: 'var(--green-400)' }}>{msg}</p>}
      <div className="card">
        <div style={{ display: 'flex', gap: 24, alignItems: 'center', marginBottom: 24, flexWrap: 'wrap' }}>
          {photo ? (
            <img src={photo} alt="" width={100} height={100} style={{ borderRadius: '50%', objectFit: 'cover' }} />
          ) : (
            <div className="profile-avatar" style={{ width: 100, height: 100, fontSize: 32 }}>
              {user?.firstName?.[0]}
              {user?.lastName?.[0]}
            </div>
          )}
          <div>
            <label className="btn btn-outline btn-sm">
              <input type="file" accept="image/*" hidden onChange={onPhoto} />
              {t('profile.changePhoto')}
            </label>
          </div>
        </div>
        <form onSubmit={save} className="form-grid">
          <div className="form-group">
            <label>{t('profile.firstName')}</label>
            <input value={form.firstName} onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))} required />
          </div>
          <div className="form-group">
            <label>{t('profile.lastName')}</label>
            <input value={form.lastName} onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))} required />
          </div>
          <div className="form-group">
            <label>{t('profile.phone')}</label>
            <input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} required />
          </div>
          <div className="form-group">
            <label>{t('profile.address')}</label>
            <input value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} required />
          </div>
          <button type="submit" className="btn btn-primary">
            {t('common.save')}
          </button>
        </form>
      </div>
    </>
  );
}
