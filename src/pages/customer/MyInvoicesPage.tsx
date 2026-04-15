import { useCallback, useEffect, useState } from 'react';
import { customerInvoices, customerOrders } from '@/api/api';
import type { OrderResponse } from '@/api/types';
import * as invApi from '@/api/invoiceActionsApi';
import type { InvoiceRequestResponse } from '@/api/invoiceActionsApi';
import { apiErrorMessage } from '@/api/client';
import type { InvoiceResponse } from '@/api/types';
import { CustomerEmptyState } from '@/components/customer/CustomerEmptyState';
import { useI18n } from '@/i18n/I18nContext';
import { formatCurrencyAmount, formatDateLocale } from '@/i18n/formatLocale';

function paymentBadgeClass(status: string | undefined | null): string {
  const s = (status || '').toUpperCase();
  if (s === 'PAID' || s === 'COMPLETED') return 'badge badge-green';
  if (s === 'OVERDUE' || s === 'UNPAID') return 'badge badge-red';
  if (s === 'PARTIAL' || s === 'PARTIALLY_PAID') return 'badge badge-yellow';
  return 'badge badge-blue';
}

function reqStatusBadge(s: InvoiceRequestResponse['status']): string {
  if (s === 'FULFILLED') return 'badge badge-green';
  if (s === 'REJECTED') return 'badge badge-red';
  return 'badge badge-yellow';
}

/* ─── Request Invoice modal ─── */
function RequestInvoiceModal({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const { t, locale } = useI18n();
  const [ref, setRef] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);

  useEffect(() => {
    customerOrders()
      .then(setOrders)
      .catch(() => setOrders([]))
      .finally(() => setOrdersLoading(false));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!message.trim()) { setErr(t('invoicesPage.myRequestMessage')); return; }
    setLoading(true);
    setErr('');
    try {
      await invApi.createInvoiceRequest({ orderReference: ref || undefined, message: message.trim() });
      onSuccess(t('invoicesPage.myRequestSuccess'));
      onClose();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    } finally {
      setLoading(false);
    }
  }

  const noOrderLabel = locale === 'fr' ? '— Aucune commande sélectionnée —' : '— No order selected —';

  return (
    <div className="da-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="da-modal">
        <div className="da-modal-header">
          <h3>
            <i className="fa-solid fa-file-invoice" style={{ marginRight: 8, color: 'var(--green-400)' }} />
            {t('invoicesPage.myRequestTitle')}
          </h3>
          <button className="da-modal-close" onClick={onClose}><i className="fa-solid fa-xmark" /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="da-modal-body">
            {err && <p className="err" style={{ margin: 0, marginBottom: 10 }}>{err}</p>}
            <div className="da-form-group">
              <label>{t('invoicesPage.myRequestRef')}</label>
              {ordersLoading ? (
                <p className="muted" style={{ margin: '6px 0' }}>{t('common.loading')}</p>
              ) : (
                <select
                  value={ref}
                  onChange={(e) => setRef(e.target.value)}
                  style={{ width: '100%' }}
                >
                  <option value="">{noOrderLabel}</option>
                  {orders.map((o) => (
                    <option key={o.id} value={o.orderNumber ?? String(o.id)}>
                      {o.orderNumber}
                      {o.totalAmount != null ? ` — RF ${Number(o.totalAmount).toLocaleString('fr-FR')}` : ''}
                      {o.status ? ` (${o.status})` : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="da-form-group">
              <label>{t('invoicesPage.myRequestMessage')}</label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={4}
                required
                placeholder={t('invoicesPage.myRequestMessage')}
              />
            </div>
          </div>
          <div className="da-modal-footer">
            <button type="button" className="da-btn-cancel" onClick={onClose}>
              {t('customer.debtActions.cancel')}
            </button>
            <button type="submit" className="da-btn-submit" disabled={loading}>
              {loading ? '…' : t('customer.debtActions.send')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function MyInvoicesPage() {
  const { t, locale } = useI18n();
  const [rows, setRows] = useState<InvoiceResponse[]>([]);
  const [requests, setRequests] = useState<InvoiceRequestResponse[]>([]);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [showRequests, setShowRequests] = useState(false);

  function statusLabel(s: string | undefined | null) {
    if (!s) return '—';
    const key = `orders.paymentStatus.${s}`;
    const v = t(key);
    return v === key ? s.replace(/_/g, ' ') : v;
  }

  function reqStatusLabel(s: InvoiceRequestResponse['status']) {
    if (s === 'FULFILLED') return t('invoicesPage.requestStatusFulfilled');
    if (s === 'REJECTED') return t('invoicesPage.requestStatusRejected');
    return t('invoicesPage.requestStatusPending');
  }

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      customerInvoices(),
      invApi.getMyInvoiceRequests().catch(() => [] as InvoiceRequestResponse[]),
    ])
      .then(([invs, reqs]) => { setRows(invs); setRequests(reqs); })
      .catch((e) => setErr(apiErrorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  }

  async function downloadPdf(inv: InvoiceResponse) {
    try {
      const blob = await invApi.downloadCustomerInvoicePdf(inv.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${inv.invoiceNumber || 'invoice'}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  async function downloadPdfById(id: number, filename: string) {
    try {
      const blob = await invApi.downloadCustomerInvoicePdf(id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filename}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  return (
    <>
      {/* Modals */}
      {showRequestModal && (
        <RequestInvoiceModal
          onClose={() => setShowRequestModal(false)}
          onSuccess={(msg) => { showToast(msg); load(); }}
        />
      )}

      <div className="page-header customer-portal-page-header">
        <div className="page-title">
          <h1>{t('customer.myInvoices')}</h1>
        </div>
        <button
          type="button"
          className="da-action-btn claim"
          style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8 }}
          onClick={() => setShowRequestModal(true)}
        >
          <i className="fa-solid fa-plus" />
          {t('invoicesPage.myRequestBtn')}
        </button>
      </div>

      {toast && <p style={{ color: '#166534', fontWeight: 600, padding: '0 0 8px' }}>{toast}</p>}
      {err && <p className="err">{err}</p>}

      {/* Invoice table */}
      <div className="customer-table-card">
        {loading ? (
          <p className="muted" style={{ padding: 24 }}>{t('common.loading')}</p>
        ) : rows.length === 0 ? (
          <CustomerEmptyState titleKey="customer.emptyInvoicesTitle" hintKey="customer.emptyInvoicesHint" iconClass="fa-file-invoice-dollar" />
        ) : (
          <div className="table-wrap">
            <table className="customer-table">
              <thead>
                <tr>
                  <th>{t('customer.invoiceNumber')}</th>
                  <th>{t('customer.orderRef')}</th>
                  <th>{t('customer.invoiceStatus')}</th>
                  <th>{t('customer.invoiceNet')}</th>
                  <th>{t('customer.paid')}</th>
                  <th>{t('customer.remaining')}</th>
                  <th>{t('customer.invoiceIssued')}</th>
                  <th>{t('customer.invoiceDue')}</th>
                  <th>{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((inv) => (
                  <tr key={inv.id}>
                    <td className="cell-strong">
                      {inv.invoiceNumber}
                      {inv.sentToCustomerAt && (
                        <span className="badge badge-green" style={{ marginLeft: 6, fontSize: 10 }}>
                          <i className="fa-solid fa-paper-plane" style={{ marginRight: 3 }} />
                          {t('invoicesPage.sentBadge')}
                        </span>
                      )}
                    </td>
                    <td>{inv.orderNumber ?? '—'}</td>
                    <td>
                      <span className={paymentBadgeClass(inv.status)}>{statusLabel(inv.status)}</span>
                    </td>
                    <td className="cell-mono">{formatCurrencyAmount(locale, inv.netAmount ?? inv.totalAmount)}</td>
                    <td className="cell-mono">{formatCurrencyAmount(locale, inv.paidAmount)}</td>
                    <td className="cell-mono">{formatCurrencyAmount(locale, inv.remainingAmount)}</td>
                    <td className="cell-mono">{inv.issuedDate ? formatDateLocale(locale, inv.issuedDate) : '—'}</td>
                    <td className="cell-mono">{inv.dueDate ? formatDateLocale(locale, inv.dueDate) : '—'}</td>
                    <td>
                      <button
                        type="button"
                        className="da-action-btn claim"
                        style={{ padding: '5px 10px', borderRadius: 6, fontSize: 12 }}
                        onClick={() => void downloadPdf(inv)}
                      >
                        <i className="fa-solid fa-file-pdf" />
                        PDF
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* My invoice requests section */}
      <div className="customer-table-card" style={{ marginTop: 20 }}>
        <div style={{ padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
          onClick={() => setShowRequests((v) => !v)}>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>
            <i className="fa-solid fa-inbox" style={{ marginRight: 8, color: 'var(--green-400)' }} />
            {t('invoicesPage.myRequestHistory')}
            {requests.filter((r) => r.status === 'PENDING').length > 0 && (
              <span style={{
                marginLeft: 8, background: 'rgba(251,191,36,0.15)', color: '#d97706',
                borderRadius: 99, fontSize: 12, fontWeight: 700, padding: '2px 8px',
              }}>
                {requests.filter((r) => r.status === 'PENDING').length}
              </span>
            )}
          </h3>
          <i className={`fa-solid fa-chevron-${showRequests ? 'up' : 'down'}`} style={{ color: 'var(--text3)' }} />
        </div>

        {showRequests && (
          loading ? (
            <p className="muted" style={{ padding: '0 20px 16px' }}>{t('common.loading')}</p>
          ) : requests.length === 0 ? (
            <p className="muted" style={{ padding: '0 20px 16px' }}>{t('invoicesPage.myRequestEmpty')}</p>
          ) : (
            <div className="table-wrap" style={{ padding: '0 0 8px' }}>
              <table className="customer-table">
                <thead>
                  <tr>
                    <th>{t('invoicesPage.requestRef')}</th>
                    <th>{t('invoicesPage.requestMessage')}</th>
                    <th>{t('invoicesPage.requestStatus')}</th>
                    <th>{t('invoicesPage.myRequestAdminNote')}</th>
                    <th>{t('invoicesPage.requestDate')}</th>
                    <th>{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((r) => (
                    <tr key={r.id}>
                      <td>{r.orderReference ?? '—'}</td>
                      <td style={{ maxWidth: 200, fontSize: 13 }}>
                        {r.message.length > 80 ? r.message.slice(0, 80) + '…' : r.message}
                      </td>
                      <td>
                        <span className={reqStatusBadge(r.status)}>{reqStatusLabel(r.status)}</span>
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--text2)' }}>{r.adminNote ?? '—'}</td>
                      <td style={{ fontSize: 12 }}>
                        {r.createdAt ? new Date(r.createdAt).toLocaleDateString('fr-FR') : '—'}
                      </td>
                      <td>
                        {r.status === 'FULFILLED' && r.fulfilledInvoiceId != null && (
                          <button
                            type="button"
                            className="da-action-btn claim"
                            style={{ padding: '5px 10px', borderRadius: 6, fontSize: 12 }}
                            onClick={() => void downloadPdfById(
                              r.fulfilledInvoiceId!,
                              r.fulfilledInvoiceNumber || `invoice-${r.fulfilledInvoiceId}`,
                            )}
                          >
                            <i className="fa-solid fa-file-pdf" />
                            {t('invoicesPage.downloadPdf')}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>
    </>
  );
}
