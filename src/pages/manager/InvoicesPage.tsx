import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '@/api/api';
import * as invApi from '@/api/invoiceActionsApi';
import type { InvoiceResponse, OrderResponse, PaymentStatus, UserResponse } from '@/api/types';
import type { InvoiceRequestResponse } from '@/api/invoiceActionsApi';
import { apiErrorMessage } from '@/api/client';
import { ModalAlertBanner } from '@/components/modal/ModalAlertBanner';
import { ManagerPerm } from '@/components/permissions/ManagerPerm';
import { useI18n } from '@/i18n/I18nContext';
import { useAuth } from '@/context/AuthContext';
import '@/styles/suppliers.css';

const PAGE_SIZE = 25;

function num(v: string | number | null | undefined): number {
  if (v == null || v === '') return 0;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/,/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function formatRwf(n: number): string {
  return `${n.toLocaleString('fr-FR')} RWF`;
}

function invStatusClass(s: PaymentStatus | string | undefined): string {
  switch (s) {
    case 'PAID': return 'badge badge-green';
    case 'PARTIALLY_PAID': return 'badge badge-blue';
    case 'UNPAID': return 'badge badge-gray';
    case 'OVERDUE': return 'badge badge-red';
    default: return 'badge';
  }
}

function reqStatusBadge(s: InvoiceRequestResponse['status']): string {
  if (s === 'FULFILLED') return 'badge badge-green';
  if (s === 'REJECTED') return 'badge badge-red';
  return 'badge badge-yellow';
}

/* ─── Send invoice modal ─── */
function SendModal({
  invoice,
  onClose,
  onDone,
}: {
  invoice: InvoiceResponse;
  onClose: () => void;
  onDone: (msg: string) => void;
}) {
  const { t } = useI18n();
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErr('');
    try {
      await invApi.sendInvoiceToCustomer(invoice.id, note || undefined);
      onDone(t('invoicesPage.sendSuccess'));
      onClose();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-overlay open" style={{ zIndex: 500 }} onClick={() => onClose()}>
      <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
        <div className="inventory-modal__head">
          <h2><i className="fa-solid fa-paper-plane" style={{ marginRight: 8, color: 'var(--green-400)' }} />
            {t('invoicesPage.sendTitle')}</h2>
        </div>
        <form onSubmit={handleSend} className="inventory-modal__body">
          {err && <p className="err">{err}</p>}
          <div style={{ background: 'var(--surface2, #f0fdf4)', borderRadius: 8, padding: '10px 14px', marginBottom: 14 }}>
            <strong>{invoice.invoiceNumber}</strong> — {invoice.customerName ?? '—'}<br />
            <span style={{ fontSize: 13, color: 'var(--text2)' }}>{invoice.customerEmail}</span>
          </div>
          <div className="form-group">
            <label>{t('invoicesPage.sendNote')}</label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder={t('invoicesPage.sendNote')}
            />
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? '…' : t('invoicesPage.sendBtn')}
            </button>
            <button type="button" className="btn btn-outline" onClick={onClose}>
              {t('common.cancel')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ─── Assign manager modal ─── */
function AssignManagerModal({
  invoice,
  managers,
  onClose,
  onDone,
}: {
  invoice: InvoiceResponse;
  managers: UserResponse[];
  onClose: () => void;
  onDone: (msg: string) => void;
}) {
  const { t } = useI18n();
  const [selectedId, setSelectedId] = useState<number | null>(invoice.assignedManagerId ?? null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    setLoading(true);
    setErr('');
    try {
      await invApi.assignManagerToInvoice(invoice.id, selectedId);
      onDone(t('invoicesPage.assignSuccess'));
      onClose();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-overlay open" style={{ zIndex: 500 }} onClick={() => onClose()}>
      <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
        <div className="inventory-modal__head">
          <h2><i className="fa-solid fa-user-tie" style={{ marginRight: 8 }} />
            {t('invoicesPage.assignTitle')}</h2>
        </div>
        <form onSubmit={handleAssign} className="inventory-modal__body">
          {err && <p className="err">{err}</p>}
          <p style={{ marginBottom: 12, color: 'var(--text2)' }}>{invoice.invoiceNumber}</p>
          <div className="form-group">
            <select value={selectedId ?? ''} onChange={(e) => setSelectedId(e.target.value ? Number(e.target.value) : null)} required>
              <option value="">{t('invoicesPage.assignPlaceholder')}</option>
              {managers.map((m) => (
                <option key={m.id} value={m.id}>{m.firstName} {m.lastName}</option>
              ))}
            </select>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" className="btn btn-primary" disabled={loading || !selectedId}>
              {loading ? '…' : t('invoicesPage.assignBtn')}
            </button>
            <button type="button" className="btn btn-outline" onClick={onClose}>
              {t('common.cancel')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ─── Invoice Requests panel ─── */
function InvoiceRequestsPanel({ onToast }: { onToast: (msg: string, ok?: boolean) => void }) {
  const { t } = useI18n();
  const [requests, setRequests] = useState<InvoiceRequestResponse[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [loading, setLoading] = useState(true);
  const [fulfillTarget, setFulfillTarget] = useState<InvoiceRequestResponse | null>(null);
  const [rejectTarget, setRejectTarget] = useState<InvoiceRequestResponse | null>(null);
  const [fulfillNote, setFulfillNote] = useState('');
  const [fulfillOrderId, setFulfillOrderId] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [actLoading, setActLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = showAll
        ? await invApi.listAllInvoiceRequests()
        : await invApi.listPendingInvoiceRequests();
      setRequests(data);
    } catch {
      setRequests([]);
    } finally {
      setLoading(false);
    }
  }, [showAll]);

  useEffect(() => { void load(); }, [load]);

  async function handleFulfill() {
    if (!fulfillTarget) return;
    setActLoading(true);
    try {
      await invApi.fulfillInvoiceRequest(fulfillTarget.id, {
        orderId: fulfillOrderId ? Number(fulfillOrderId) : undefined,
        note: fulfillNote || undefined,
      });
      onToast(t('invoicesPage.requestFulfillSuccess'), true);
      setFulfillTarget(null);
      void load();
    } catch (ex) {
      onToast(apiErrorMessage(ex), false);
    } finally {
      setActLoading(false);
    }
  }

  async function handleReject() {
    if (!rejectTarget || !rejectReason.trim()) return;
    setActLoading(true);
    try {
      await invApi.rejectInvoiceRequest(rejectTarget.id, rejectReason.trim());
      onToast(t('invoicesPage.requestRejectSuccess'), true);
      setRejectTarget(null);
      void load();
    } catch (ex) {
      onToast(apiErrorMessage(ex), false);
    } finally {
      setActLoading(false);
    }
  }

  function statusLabel(s: InvoiceRequestResponse['status']) {
    if (s === 'FULFILLED') return t('invoicesPage.requestStatusFulfilled');
    if (s === 'REJECTED') return t('invoicesPage.requestStatusRejected');
    return t('invoicesPage.requestStatusPending');
  }

  return (
    <div className="card" style={{ marginTop: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
          <i className="fa-solid fa-inbox" style={{ marginRight: 8, color: 'var(--green-400)' }} />
          {t('invoicesPage.requestsTab')}
          {requests.filter((r) => r.status === 'PENDING').length > 0 && (
            <span style={{
              marginLeft: 8, background: 'rgba(251,191,36,0.15)', color: '#d97706',
              borderRadius: 99, fontSize: 12, fontWeight: 700, padding: '2px 8px',
            }}>
              {requests.filter((r) => r.status === 'PENDING').length}
            </span>
          )}
        </h3>
        <button
          type="button"
          className="btn btn-outline btn-sm"
          onClick={() => setShowAll((v) => !v)}
        >
          {showAll ? t('invoicesPage.requestsTab') : t('invoicesPage.requestsAll')}
        </button>
      </div>

      {loading ? (
        <p className="muted">{t('common.loading')}</p>
      ) : requests.length === 0 ? (
        <p className="muted">{t('invoicesPage.requestsEmpty')}</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t('invoicesPage.requestCustomer')}</th>
                <th>{t('invoicesPage.requestRef')}</th>
                <th>{t('invoicesPage.requestMessage')}</th>
                <th>{t('invoicesPage.requestDate')}</th>
                <th>{t('invoicesPage.requestStatus')}</th>
                <th>{t('orders.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{r.customerName ?? '—'}</div>
                    <div style={{ fontSize: 12, color: 'var(--text3)' }}>{r.customerEmail}</div>
                  </td>
                  <td>{r.orderReference ?? '—'}</td>
                  <td style={{ maxWidth: 200, fontSize: 13 }}>
                    <span title={r.message}>
                      {r.message.length > 80 ? r.message.slice(0, 80) + '…' : r.message}
                    </span>
                  </td>
                  <td style={{ fontSize: 13 }}>
                    {r.createdAt ? new Date(r.createdAt).toLocaleDateString('fr-FR') : '—'}
                  </td>
                  <td>
                    <span className={reqStatusBadge(r.status)}>{statusLabel(r.status)}</span>
                    {r.adminNote && (
                      <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }} title={r.adminNote}>
                        {r.adminNote.length > 40 ? r.adminNote.slice(0, 40) + '…' : r.adminNote}
                      </div>
                    )}
                  </td>
                  <td>
                    {r.status === 'PENDING' && (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => { setFulfillTarget(r); setFulfillNote(''); setFulfillOrderId(''); }}
                        >
                          {t('invoicesPage.requestFulfill')}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{ color: '#b91c1c', borderColor: '#b91c1c' }}
                          onClick={() => { setRejectTarget(r); setRejectReason(''); }}
                        >
                          {t('invoicesPage.requestReject')}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Fulfill modal */}
      {fulfillTarget && (
        <div className="modal-overlay open" style={{ zIndex: 600 }} onClick={() => setFulfillTarget(null)}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <div className="inventory-modal__head">
              <h2>{t('invoicesPage.requestFulfillTitle')}</h2>
            </div>
            <div className="inventory-modal__body">
              <p style={{ marginBottom: 12 }}>
                <strong>{fulfillTarget.customerName}</strong> — {fulfillTarget.orderReference || '—'}<br />
                <span style={{ fontSize: 13, color: 'var(--text2)' }}>{fulfillTarget.message}</span>
              </p>
              <div className="form-group">
                <label>{t('invoicesPage.requestFulfillOrderId')}</label>
                <input
                  type="number"
                  value={fulfillOrderId}
                  onChange={(e) => setFulfillOrderId(e.target.value)}
                  placeholder="e.g. 42"
                />
              </div>
              <div className="form-group">
                <label>{t('invoicesPage.requestFulfillNote')}</label>
                <textarea
                  value={fulfillNote}
                  onChange={(e) => setFulfillNote(e.target.value)}
                  rows={2}
                />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-primary" disabled={actLoading} onClick={() => void handleFulfill()}>
                  {actLoading ? '…' : t('invoicesPage.requestFulfill')}
                </button>
                <button type="button" className="btn btn-outline" onClick={() => setFulfillTarget(null)}>
                  {t('common.cancel')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reject modal */}
      {rejectTarget && (
        <div className="modal-overlay open" style={{ zIndex: 600 }} onClick={() => setRejectTarget(null)}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="inventory-modal__head">
              <h2>{t('invoicesPage.requestRejectTitle')}</h2>
            </div>
            <div className="inventory-modal__body">
              <p style={{ marginBottom: 12 }}>
                <strong>{rejectTarget.customerName}</strong>
              </p>
              <div className="form-group">
                <label>{t('invoicesPage.requestRejectReason')}</label>
                <textarea
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  rows={3}
                  required
                />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ background: '#b91c1c', border: 'none' }}
                  disabled={actLoading || !rejectReason.trim()}
                  onClick={() => void handleReject()}
                >
                  {actLoading ? '…' : t('invoicesPage.requestReject')}
                </button>
                <button type="button" className="btn btn-outline" onClick={() => setRejectTarget(null)}>
                  {t('common.cancel')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Main page ─── */
export function InvoicesPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [page, setPage] = useState(0);
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [debouncedInv, setDebouncedInv] = useState('');
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | ''>('');
  const [customerId, setCustomerId] = useState('');
  const [issuedFrom, setIssuedFrom] = useState('');
  const [issuedTo, setIssuedTo] = useState('');

  const [rows, setRows] = useState<InvoiceResponse[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [err, setErr] = useState('');
  const [toast, setToast] = useState('');
  const [loading, setLoading] = useState(true);

  const [genOpen, setGenOpen] = useState(false);
  const [orderSearch, setOrderSearch] = useState('');
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [genOrderId, setGenOrderId] = useState<number | null>(null);

  const [detail, setDetail] = useState<InvoiceResponse | null>(null);
  const [sendTarget, setSendTarget] = useState<InvoiceResponse | null>(null);
  const [assignTarget, setAssignTarget] = useState<InvoiceResponse | null>(null);
  const [managers, setManagers] = useState<UserResponse[]>([]);

  const toastRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedInv(invoiceNumber.trim()), 300);
    return () => window.clearTimeout(id);
  }, [invoiceNumber]);

  const load = useCallback(() => {
    setLoading(true);
    setErr('');
    api
      .getAllInvoices({
        page,
        size: PAGE_SIZE,
        invoiceNumber: debouncedInv || undefined,
        status: statusFilter || undefined,
        customerId: customerId ? Number(customerId) : undefined,
        issuedFrom: issuedFrom || undefined,
        issuedTo: issuedTo || undefined,
      })
      .then((p) => {
        setRows(p.content);
        setTotalPages(p.totalPages);
      })
      .catch((e) => setErr(apiErrorMessage(e)))
      .finally(() => setLoading(false));
  }, [page, debouncedInv, statusFilter, customerId, issuedFrom, issuedTo]);

  useEffect(() => { load(); }, [load]);

  function showToast(msg: string) {
    setToast(msg);
    clearTimeout(toastRef.current);
    toastRef.current = setTimeout(() => setToast(''), 4000);
  }

  // Load managers for assign modal
  useEffect(() => {
    if (!isAdmin) return;
    api.listUsers({ role: 'MANAGER', size: 200 })
      .then((p) => setManagers(p.content ?? []))
      .catch(() => setManagers([]));
  }, [isAdmin]);

  const loadOrders = useCallback(async (q: string) => {
    setOrdersLoading(true);
    try {
      const res = await api.managerListOrders({ page: 0, size: 200 });
      const qq = q.trim().toLowerCase();
      setOrders(
        res.content.filter(
          (o) =>
            !qq ||
            o.orderNumber?.toLowerCase().includes(qq) ||
            (o.customerName ?? '').toLowerCase().includes(qq),
        ),
      );
    } catch {
      setOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!genOpen) return;
    void loadOrders(orderSearch);
  }, [genOpen, orderSearch, loadOrders]);

  async function submitGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (genOrderId == null) return;
    setErr('');
    try {
      await api.generateInvoice(genOrderId);
      showToast(t('invoicesPage.generateSuccess'));
      setGenOpen(false);
      setGenOrderId(null);
      load();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  async function downloadPdf(inv: InvoiceResponse) {
    setErr('');
    try {
      const blob = await api.downloadInvoicePdf(inv.id);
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

  async function regenPdf(id: number) {
    setErr('');
    try {
      await api.regenerateInvoicePdf(id);
      showToast(t('invoicesPage.regenSuccess'));
      load();
      if (detail?.id === id) {
        const fresh = await api.getInvoice(id);
        setDetail(fresh);
      }
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  return (
    <>
      <div className="page-header suppliers-page-header">
        <div className="page-title">
          <h1>{t('nav.invoices')}</h1>
          <p>{t('invoicesPage.subtitle')}</p>
        </div>
        <ManagerPerm module="INVOICES" action="add">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => { setErr(''); setGenOpen(true); }}
          >
            {t('invoicesPage.generate')}
          </button>
        </ManagerPerm>
      </div>

      {toast && (
        <p style={{ color: '#166534', fontWeight: 600 }} role="status">{toast}</p>
      )}
      {err && <p className="err">{err}</p>}

      {/* Filters */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
          <div className="form-group" style={{ minWidth: 160 }}>
            <label>{t('invoicesPage.colNumber')}</label>
            <input value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} />
          </div>
          <div className="form-group" style={{ minWidth: 130 }}>
            <label>{t('invoicesPage.colStatus')}</label>
            <select value={statusFilter} onChange={(e) => setStatusFilter((e.target.value || '') as PaymentStatus | '')}>
              <option value="">{t('payments.all')}</option>
              {(['UNPAID', 'PARTIALLY_PAID', 'PAID', 'OVERDUE'] as const).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ minWidth: 100 }}>
            <label>{t('invoicesPage.customerId')}</label>
            <input value={customerId} onChange={(e) => setCustomerId(e.target.value)} placeholder="ID" />
          </div>
          <div className="form-group" style={{ minWidth: 130 }}>
            <label>{t('invoicesPage.issuedFrom')}</label>
            <input type="date" value={issuedFrom} onChange={(e) => setIssuedFrom(e.target.value)} />
          </div>
          <div className="form-group" style={{ minWidth: 130 }}>
            <label>{t('invoicesPage.issuedTo')}</label>
            <input type="date" value={issuedTo} onChange={(e) => setIssuedTo(e.target.value)} />
          </div>
        </div>
      </div>

      {/* Invoice table */}
      <div className="card">
        {loading && <p className="muted">{t('common.loading')}</p>}
        {!loading && rows.length === 0 && <p className="muted">{t('invoicesPage.empty')}</p>}
        {!loading && rows.length > 0 && (
          <div className="suppliers-table-wrap table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t('invoicesPage.colNumber')}</th>
                  <th>{t('invoicesPage.colCustomer')}</th>
                  <th>{t('invoicesPage.colOrder')}</th>
                  <th>{t('invoicesPage.colIssued')}</th>
                  <th>{t('invoicesPage.colDue')}</th>
                  <th>{t('invoicesPage.colNet')}</th>
                  <th>{t('invoicesPage.colPaid')}</th>
                  <th>{t('invoicesPage.colRemaining')}</th>
                  <th>{t('invoicesPage.colStatus')}</th>
                  <th>{t('orders.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((i) => (
                  <tr key={i.id} className="suppliers-row">
                    <td>
                      <button
                        type="button"
                        className="btn btn-link btn-sm"
                        style={{ padding: 0 }}
                        onClick={() => { void api.getInvoice(i.id).then(setDetail).catch(() => setDetail(i)); }}
                      >
                        <b>{i.invoiceNumber}</b>
                      </button>
                      {i.sentToCustomerAt && (
                        <span className="badge badge-green" style={{ marginLeft: 6, fontSize: 10 }}>
                          <i className="fa-solid fa-paper-plane" style={{ marginRight: 3 }} />
                          {t('invoicesPage.sentBadge')}
                        </span>
                      )}
                    </td>
                    <td>
                      <div>{i.customerName ?? '—'}</div>
                      {i.assignedManagerName && (
                        <div style={{ fontSize: 11, color: 'var(--text3)' }}>
                          <i className="fa-solid fa-user-tie" style={{ marginRight: 3 }} />
                          {i.assignedManagerName}
                        </div>
                      )}
                    </td>
                    <td>
                      {(i.orderId ?? i.salesOrderId) != null ? (
                        <Link to={`/app/orders/${i.orderId ?? i.salesOrderId}`}>{i.orderNumber ?? `#${i.orderId}`}</Link>
                      ) : '—'}
                    </td>
                    <td>{i.issuedDate ?? '—'}</td>
                    <td>{i.dueDate ?? '—'}</td>
                    <td>{formatRwf(num(i.netAmount))}</td>
                    <td>{formatRwf(num(i.paidAmount))}</td>
                    <td style={{ color: num(i.remainingAmount) > 0 ? '#b91c1c' : '#166534' }}>
                      {formatRwf(num(i.remainingAmount))}
                    </td>
                    <td><span className={invStatusClass(i.status)}>{i.status}</span></td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        <ManagerPerm module="INVOICES" action="view">
                          <>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => { void api.getInvoice(i.id).then(setDetail).catch(() => setDetail(i)); }}
                            >
                              {t('payments.view')}
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => void downloadPdf(i)}
                            >
                              PDF
                            </button>
                          </>
                        </ManagerPerm>
                        <ManagerPerm module="INVOICES" action="edit">
                          <>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => void regenPdf(i.id)}
                            >
                              {t('invoicesPage.regenerate')}
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              style={{ color: 'var(--green-400)', borderColor: 'var(--green-400)' }}
                              onClick={() => setSendTarget(i)}
                            >
                              <i className="fa-solid fa-paper-plane" style={{ marginRight: 4 }} />
                              {t('invoicesPage.sendBtn')}
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => setAssignTarget(i)}
                            >
                              <i className="fa-solid fa-user-tie" style={{ marginRight: 4 }} />
                              {t('invoicesPage.assignBtn')}
                            </button>
                          </>
                        </ManagerPerm>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {totalPages > 1 && (
          <div className="suppliers-pagination" style={{ marginTop: 16 }}>
            <button type="button" disabled={page <= 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>«</button>
            <span className="muted" style={{ margin: '0 12px' }}>{page + 1} / {totalPages}</span>
            <button type="button" disabled={page >= totalPages - 1} onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}>»</button>
          </div>
        )}
      </div>

      {/* Invoice Requests panel */}
      <InvoiceRequestsPanel onToast={(msg, ok = true) => { if (ok) showToast(msg); else setErr(msg); }} />

      {/* Generate modal */}
      {genOpen && (
        <div className="modal-overlay open" style={{ zIndex: 400 }} onClick={() => setGenOpen(false)}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }}>
            <div className="inventory-modal__head"><h2>{t('invoicesPage.generate')}</h2></div>
            <form onSubmit={submitGenerate} className="inventory-modal__body">
              <ModalAlertBanner error={err} success={toast} />
              <div className="form-group">
                <label>{t('payments.selectOrder')}</label>
                <input value={orderSearch} onChange={(e) => setOrderSearch(e.target.value)} />
                {ordersLoading && <p className="muted">{t('common.loading')}</p>}
                <div style={{ maxHeight: 160, overflow: 'auto', marginTop: 8, border: '1px solid var(--border, #e2e8f0)', borderRadius: 8 }}>
                  {orders.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setGenOrderId(o.id)}
                      style={{
                        display: 'block', width: '100%', textAlign: 'left',
                        padding: '8px 10px', border: 'none',
                        background: genOrderId === o.id ? 'rgba(34,197,94,0.12)' : 'transparent',
                        cursor: 'pointer',
                      }}
                    >
                      <b>{o.orderNumber}</b> · {o.customerName}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <ManagerPerm module="INVOICES" action="add">
                  <button type="submit" className="btn btn-primary" disabled={genOrderId == null}>
                    {t('invoicesPage.generate')}
                  </button>
                </ManagerPerm>
                <button type="button" className="btn btn-outline" onClick={() => setGenOpen(false)}>
                  {t('common.cancel')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invoice detail modal */}
      {detail && (
        <div className="modal-overlay open" style={{ zIndex: 401 }} onClick={() => setDetail(null)}>
          <div
            className="modal inventory-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 720, maxHeight: '90vh', overflow: 'auto' }}
          >
            <div className="inventory-modal__head">
              <h2>
                {detail.invoiceNumber}{' '}
                <span className={invStatusClass(detail.status)}>{detail.status}</span>
                {detail.sentToCustomerAt && (
                  <span className="badge badge-green" style={{ marginLeft: 8 }}>
                    <i className="fa-solid fa-paper-plane" style={{ marginRight: 4 }} />
                    {t('invoicesPage.sentBadge')}
                  </span>
                )}
              </h2>
              <p className="muted">{detail.issuedDate} → {detail.dueDate}</p>
            </div>
            <div className="inventory-modal__body">
              <div className="card" style={{ marginBottom: 12 }}>
                <p><b>{detail.customerName}</b></p>
                <p className="muted">{detail.customerEmail}</p>
                <p className="muted">{detail.customerPhone}</p>
                {detail.assignedManagerName && (
                  <p className="muted">
                    <i className="fa-solid fa-user-tie" style={{ marginRight: 4 }} />
                    {detail.assignedManagerName}
                  </p>
                )}
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>{t('inventory.columns.name')}</th>
                      <th>Essence</th>
                      <th>Qté</th>
                      <th>Prix</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(detail.lineItems ?? []).map((li) => (
                      <tr key={li.lineNumber}>
                        <td>{li.lineNumber}</td>
                        <td>{li.productName}</td>
                        <td>{li.woodType}</td>
                        <td>{li.quantity}</td>
                        <td>{formatRwf(li.unitPrice)}</td>
                        <td>{formatRwf(li.subtotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div style={{ marginTop: 16, textAlign: 'right' }}>
                <p>{t('invoicesPage.colNet')}: <b>{formatRwf(num(detail.netAmount))}</b></p>
                <p>{t('invoicesPage.tax')}: {formatRwf(num(detail.taxAmount))}</p>
                <p>{t('invoicesPage.colPaid')}: {formatRwf(num(detail.paidAmount))}</p>
                <p style={{ color: num(detail.remainingAmount) > 0 ? '#b91c1c' : '#166534' }}>
                  {t('invoicesPage.colRemaining')}: {formatRwf(num(detail.remainingAmount))}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                <ManagerPerm module="INVOICES" action="view">
                  <button type="button" className="btn btn-primary" onClick={() => void downloadPdf(detail)}>
                    {t('invoicesPage.downloadPdf')}
                  </button>
                </ManagerPerm>
                <ManagerPerm module="INVOICES" action="edit">
                  <>
                    <button type="button" className="btn btn-outline" onClick={() => void regenPdf(detail.id)}>
                      {t('invoicesPage.regenerate')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      style={{ color: 'var(--green-400)', borderColor: 'var(--green-400)' }}
                      onClick={() => setSendTarget(detail)}
                    >
                      <i className="fa-solid fa-paper-plane" style={{ marginRight: 4 }} />
                      {t('invoicesPage.sendBtn')}
                    </button>
                    <button type="button" className="btn btn-outline" onClick={() => setAssignTarget(detail)}>
                      <i className="fa-solid fa-user-tie" style={{ marginRight: 4 }} />
                      {t('invoicesPage.assignBtn')}
                    </button>
                  </>
                </ManagerPerm>
                <button type="button" className="btn btn-outline" onClick={() => setDetail(null)}>
                  {t('common.close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Send modal */}
      {sendTarget && (
        <SendModal
          invoice={sendTarget}
          onClose={() => setSendTarget(null)}
          onDone={(msg) => { showToast(msg); setSendTarget(null); load(); }}
        />
      )}

      {/* Assign manager modal */}
      {assignTarget && (
        <AssignManagerModal
          invoice={assignTarget}
          managers={managers}
          onClose={() => setAssignTarget(null)}
          onDone={(msg) => { showToast(msg); setAssignTarget(null); load(); }}
        />
      )}
    </>
  );
}
