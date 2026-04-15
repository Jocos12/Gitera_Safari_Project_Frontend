import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import * as api from '@/api/api';
import type { CreditLimitHistoryEntry, CustomerCreditLimitView } from '@/api/types';
import { apiErrorMessage } from '@/api/client';
import { ModalAlertBanner } from '@/components/modal/ModalAlertBanner';
import { useI18n } from '@/i18n/I18nContext';
import { formatCurrencyAmount, formatDateLocale, toNumber } from '@/i18n/formatLocale';
import '@/styles/suppliers.css';

function num(v: unknown): number {
  if (v === null || v === undefined) return 0;
  return toNumber(v as string | number);
}

export function CustomerAdminCreditPage() {
  const { t, locale } = useI18n();
  const nav = useNavigate();
  const { customerProfileId } = useParams<{ customerProfileId: string }>();
  const id = Number(customerProfileId);

  const [view, setView] = useState<CustomerCreditLimitView | null>(null);
  const [history, setHistory] = useState<CreditLimitHistoryEntry[]>([]);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalLimit, setModalLimit] = useState('');
  const [modalReason, setModalReason] = useState('');
  const [modalErr, setModalErr] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!Number.isFinite(id) || id <= 0) {
      setErr(t('creditLimitAdmin.loadErr'));
      setLoading(false);
      return;
    }
    setLoading(true);
    setErr('');
    try {
      const [v, h] = await Promise.all([
        api.adminGetCustomerCreditLimit(id),
        api.adminGetCustomerCreditLimitHistory(id),
      ]);
      setView(v);
      setHistory(h);
    } catch (e) {
      setErr(apiErrorMessage(e));
      setView(null);
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const limitNum = view ? num(view.creditLimit) : 0;
  const debtNum = view ? num(view.openDebtSum) : 0;
  const activeCap = view?.status === 'ACTIVE' && limitNum > 0;
  const utilPct = activeCap ? Math.min(100, Math.round((debtNum / limitNum) * 1000) / 10) : 0;

  const previewLimit = useMemo(() => {
    const raw = modalLimit.trim();
    if (raw === '' || raw === '0') return null;
    const x = Number(raw.replace(/,/g, ''));
    if (!Number.isFinite(x) || x < 0) return undefined;
    return x;
  }, [modalLimit]);

  function openModal() {
    setModalErr('');
    setModalReason('');
    setModalLimit(activeCap ? String(Math.round(limitNum)) : '');
    setModalOpen(true);
  }

  async function submitModal(e: React.FormEvent) {
    e.preventDefault();
    setModalErr('');
    let creditLimit: number | null;
    const raw = modalLimit.trim();
    if (raw === '' || raw === '0') {
      creditLimit = null;
    } else {
      const x = Number(raw.replace(/,/g, ''));
      if (Number.isNaN(x) || x < 0) {
        setModalErr(t('creditLimitAdmin.invalidAmount'));
        return;
      }
      creditLimit = x;
    }
    if (!modalReason.trim()) {
      setModalErr(t('creditLimitAdmin.reasonRequired'));
      return;
    }
    setSaving(true);
    try {
      const updated = await api.adminUpdateCustomerCreditLimit(id, {
        creditLimit,
        reason: modalReason.trim(),
      });
      setView(updated);
      setModalOpen(false);
      const h = await api.adminGetCustomerCreditLimitHistory(id);
      setHistory(h);
    } catch (ex) {
      setModalErr(apiErrorMessage(ex));
    } finally {
      setSaving(false);
    }
  }

  function formatLimitDisplay(v: unknown): string {
    if (v == null || v === '') return t('creditLimitAdmin.notSet');
    const n0 = num(v);
    if (n0 <= 0) return t('creditLimitAdmin.notSet');
    return formatCurrencyAmount(locale, n0);
  }

  if (!Number.isFinite(id) || id <= 0) {
    return (
      <div className="card">
        <p className="err">{t('creditLimitAdmin.loadErr')}</p>
        <Link to="/app/users" className="btn btn-outline">
          {t('creditLimitAdmin.back')}
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="page-header suppliers-page-header">
        <div className="page-title">
          <h1>{t('creditLimitAdmin.title')}</h1>
          <p>{t('creditLimitAdmin.subtitle')}</p>
        </div>
        <div className="suppliers-header-actions">
          <button type="button" className="btn btn-outline btn-sm" onClick={() => nav('/app/users')}>
            {t('creditLimitAdmin.back')}
          </button>
        </div>
      </div>

      {err && <p className="err">{err}</p>}

      {loading ? (
        <p className="muted">{t('users.loading')}</p>
      ) : view ? (
        <>
          <div className="card" style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
              <div>
                <p className="muted" style={{ marginBottom: 4 }}>
                  {view.companyName || view.tinNumber || `ID ${view.customerProfileId}`}
                </p>
                {view.userEmail && <p className="muted">{view.userEmail}</p>}
              </div>
              <span className={activeCap ? 'badge badge-green' : 'badge badge-gray'}>
                {activeCap ? t('creditLimitAdmin.statusActive') : t('creditLimitAdmin.statusNotSet')}
              </span>
            </div>

            <div className="suppliers-form-grid" style={{ marginTop: 16 }}>
              <div className="form-group">
                <label>{t('creditLimitAdmin.currentLimit')}</label>
                <p style={{ fontSize: 18, fontWeight: 600 }}>{formatLimitDisplay(view.creditLimit)}</p>
              </div>
              <div className="form-group">
                <label>{t('creditLimitAdmin.openDebt')}</label>
                <p style={{ fontSize: 18, fontWeight: 600 }}>{formatCurrencyAmount(locale, debtNum)}</p>
              </div>
            </div>

            {activeCap && (
              <div style={{ marginTop: 16 }}>
                <label>{t('creditLimitAdmin.utilization')}</label>
                <div
                  style={{
                    height: 10,
                    borderRadius: 6,
                    background: 'var(--surface-2)',
                    overflow: 'hidden',
                    marginTop: 6,
                  }}
                >
                  <div
                    style={{
                      width: `${utilPct}%`,
                      height: '100%',
                      background: utilPct > 90 ? 'var(--danger, #b91c1c)' : 'var(--accent, #16a34a)',
                      transition: 'width 0.2s ease',
                    }}
                  />
                </div>
                <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                  {utilPct}%
                </p>
              </div>
            )}

            <div style={{ marginTop: 20 }}>
              <button type="button" className="btn btn-primary" onClick={openModal}>
                {t('creditLimitAdmin.edit')}
              </button>
            </div>
          </div>

          <div className="card">
            <h2 style={{ fontSize: 18, marginBottom: 12 }}>{t('creditLimitAdmin.history')}</h2>
            {history.length === 0 ? (
              <p className="muted">{t('creditLimitAdmin.historyEmpty')}</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>{t('creditLimitAdmin.colDate')}</th>
                      <th>{t('creditLimitAdmin.colOld')}</th>
                      <th>{t('creditLimitAdmin.colNew')}</th>
                      <th>{t('creditLimitAdmin.colBy')}</th>
                      <th>{t('creditLimitAdmin.colReason')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((row) => (
                      <tr key={row.id}>
                        <td>{row.changedAt ? formatDateLocale(locale, row.changedAt) : '—'}</td>
                        <td>{formatLimitDisplay(row.oldLimit)}</td>
                        <td>{formatLimitDisplay(row.newLimit)}</td>
                        <td>{row.changedByName ?? '—'}</td>
                        <td style={{ maxWidth: 280, whiteSpace: 'pre-wrap' }}>{row.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}

      {modalOpen && view && (
        <div className="modal-overlay open" style={{ zIndex: 400 }} onClick={() => !saving && setModalOpen(false)}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head">
              <h2>{t('creditLimitAdmin.modalTitle')}</h2>
              <p className="muted">{view.userEmail}</p>
            </div>
            <form onSubmit={submitModal} className="inventory-modal__body">
              <ModalAlertBanner error={modalErr} />
              <p className="muted" style={{ fontSize: 13 }}>
                {t('creditLimitAdmin.modalOld')}: <b>{formatLimitDisplay(view.creditLimit)}</b>
                {' · '}
                {t('creditLimitAdmin.openDebt')}: <b>{formatCurrencyAmount(locale, debtNum)}</b>
              </p>
              <div className="form-group">
                <label>{t('creditLimitAdmin.modalNew')}</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={modalLimit}
                  onChange={(e) => setModalLimit(e.target.value)}
                  placeholder="0"
                />
                <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                  {t('creditLimitAdmin.modalNewHint')}
                </p>
              </div>
              <div className="form-group">
                <label>{t('creditLimitAdmin.modalReason')}</label>
                <textarea rows={3} value={modalReason} onChange={(e) => setModalReason(e.target.value)} required />
              </div>
              <p className="muted" style={{ fontSize: 13 }}>
                {t('creditLimitAdmin.modalPreview')}:{' '}
                <b>
                  {previewLimit === undefined
                    ? '—'
                    : previewLimit === null
                      ? t('creditLimitAdmin.notSet')
                      : formatCurrencyAmount(locale, previewLimit)}
                </b>
              </p>
              <div className="inventory-modal__footer" style={{ border: 'none', marginTop: 0, paddingTop: 0 }}>
                <button type="button" className="btn btn-outline" disabled={saving} onClick={() => setModalOpen(false)}>
                  {t('creditLimitAdmin.cancel')}
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? <i className="fa-solid fa-spinner fa-spin" aria-hidden /> : null} {t('creditLimitAdmin.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
