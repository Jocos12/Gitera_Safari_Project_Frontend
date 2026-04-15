import { useEffect, useMemo, useState } from 'react';
import * as api from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import type { Role } from '@/api/types';

type BroadcastTarget = Role | 'ALL';
import {
  ADMIN_BROADCAST_GROUPS,
  type AdminBroadcastGroupId,
} from '@/constants/adminBroadcastNotificationTypes';
import { useI18n } from '@/i18n/I18nContext';

const ROLES: BroadcastTarget[] = ['ALL', 'ADMIN', 'MANAGER', 'CUSTOMER'];

const GROUP_I18N: Record<AdminBroadcastGroupId, string> = {
  announcements: 'broadcast.groupAnnouncements',
  orders: 'broadcast.groupOrders',
  payments: 'broadcast.groupPayments',
  inventory: 'broadcast.groupInventory',
  deliveries: 'broadcast.groupDeliveries',
  suppliers: 'broadcast.groupSuppliers',
  account: 'broadcast.groupAccount',
};

export function AdminBroadcastPage() {
  const { t } = useI18n();
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [form, setForm] = useState({
    role: 'MANAGER' as BroadcastTarget,
    type: 'BROADCAST',
    title: '',
    message: '',
    relatedEntityId: '',
    relatedEntityType: '',
  });

  const typeLabel = useMemo(() => t(`broadcast.nt.${form.type}`), [t, form.type]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(id);
  }, [toast]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setMsg('');
    const title = form.title.trim();
    const message = form.message.trim();

    const body: Record<string, unknown> = {
      targetRoles: form.role === 'ALL' ? ['ALL'] : [form.role],
      type: form.type,
      title,
      message,
    };

    const rid = form.relatedEntityId.trim();
    const rtype = form.relatedEntityType.trim();
    if (rid || rtype) {
      if (!rid || !rtype) {
        setErr(t('broadcast.relatedBothOrNeither'));
        return;
      }
      const idNum = Number(rid);
      if (!Number.isFinite(idNum) || idNum < 1) {
        setErr(t('broadcast.relatedEntityId'));
        return;
      }
      body.relatedEntityId = idNum;
      body.relatedEntityType = rtype;
    }

    setSubmitting(true);
    try {
      const r = await api.broadcastNotification(body);
      const n = typeof r.recipientCount === 'number' ? r.recipientCount : undefined;
      const line =
        n != null ? t('broadcast.toastSuccess', { count: n }) : (r.message ?? t('broadcast.toastSuccess', { count: 0 }));
      setMsg(r.message ?? '');
      setToast({ type: 'ok', text: line });
    } catch (ex) {
      const m = apiErrorMessage(ex);
      setErr(m);
      setToast({ type: 'err', text: t('broadcast.toastError') });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      {toast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            top: 72,
            right: 24,
            zIndex: 9999,
            padding: '12px 18px',
            borderRadius: 10,
            maxWidth: 380,
            boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
            background: toast.type === 'ok' ? '#e8f5e9' : '#ffebee',
            color: toast.type === 'ok' ? '#1b5e20' : '#b71c1c',
            fontWeight: 600,
            fontSize: 14,
          }}
        >
          {toast.text}
        </div>
      )}
      <div className="page-header">
        <div className="page-title">
          <h1>{t('broadcast.title')}</h1>
          <p>{t('broadcast.subtitle')}</p>
        </div>
      </div>

      {err && <p className="err">{err}</p>}
      {msg && (
        <p className="badge badge-green" style={{ marginBottom: 16, display: 'inline-block', padding: '8px 12px' }}>
          {msg}
        </p>
      )}

      <div className="card">
        <form onSubmit={submit} className="form-grid">
          <div className="form-group">
            <label>{t('broadcast.targetRole')}</label>
            <select
              value={form.role}
              onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as BroadcastTarget }))}
              disabled={submitting}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r === 'ALL' ? t('broadcast.targetAll') : t(`header.roles.${r}`)}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label>{t('broadcast.type')}</label>
            <select
              value={form.type}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
              disabled={submitting}
            >
              {ADMIN_BROADCAST_GROUPS.map((g) => (
                <optgroup key={g.id} label={t(GROUP_I18N[g.id])}>
                  {g.types.map((type) => (
                    <option key={type} value={type}>
                      {t(`broadcast.nt.${type}`)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <p className="muted" style={{ fontSize: 13, marginTop: 8, lineHeight: 1.45 }}>
              {t('broadcast.typeHelp')}
            </p>
            <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
              <strong>{typeLabel}</strong> · <code style={{ fontSize: 11 }}>{form.type}</code>
            </p>
          </div>

          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label>{t('broadcast.titleField')}</label>
            <input
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              required
              maxLength={500}
              disabled={submitting}
            />
            <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
              {t('broadcast.charCount', { count: form.title.length })}
            </p>
          </div>

          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label>{t('broadcast.body')}</label>
            <textarea
              value={form.message}
              onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
              required
              rows={6}
              maxLength={8000}
              disabled={submitting}
            />
            <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
              {t('broadcast.charCount', { count: form.message.length })}
            </p>
          </div>

          <p className="muted" style={{ gridColumn: '1 / -1', fontSize: 13, margin: 0 }}>
            {t('broadcast.previewHint')}
          </p>

          <div style={{ gridColumn: '1 / -1' }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setShowAdvanced((s) => !s)}
              disabled={submitting}
            >
              {t('broadcast.advanced')}
            </button>
          </div>

          {showAdvanced && (
            <>
              <div className="form-group">
                <label>{t('broadcast.relatedEntityId')}</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={form.relatedEntityId}
                  onChange={(e) => setForm((f) => ({ ...f, relatedEntityId: e.target.value }))}
                  disabled={submitting}
                  placeholder="123"
                />
              </div>
              <div className="form-group">
                <label>{t('broadcast.relatedEntityType')}</label>
                <input
                  value={form.relatedEntityType}
                  onChange={(e) => setForm((f) => ({ ...f, relatedEntityType: e.target.value }))}
                  disabled={submitting}
                  placeholder="ORDER"
                />
              </div>
            </>
          )}

          <div style={{ gridColumn: '1 / -1' }}>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? (
                <>
                  <i className="fa-solid fa-spinner fa-spin" aria-hidden /> {t('broadcast.sending')}
                </>
              ) : (
                t('broadcast.submit')
              )}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
