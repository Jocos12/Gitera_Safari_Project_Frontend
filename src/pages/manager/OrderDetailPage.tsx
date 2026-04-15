import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import * as api from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import { BankNameField } from '@/components/payments/BankNameField';
import { ModalAlertBanner } from '@/components/modal/ModalAlertBanner';
import type { OrderActivityEntry, OrderResponse, OrderStatus, PaymentMethod, PaymentResponse } from '@/api/types';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/i18n/I18nContext';
import { downloadPaymentReceipt } from '@/utils/paymentReceiptPdf';
import '@/styles/inventory.css';
import '@/styles/suppliers.css';

type Transition = { to: string; labelKey: string };

const STATUS_TRANSITIONS: Record<string, string[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  /** CONFIRMED only via "Fulfill pre-order" when full stock exists; cancel uses Cancel order. */
  PRE_ORDER: [],
  AWAITING_STOCK: [],
  CONFIRMED: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['READY_FOR_DELIVERY', 'CANCELLED'],
  PROCESSING: ['READY_FOR_DELIVERY', 'CANCELLED'],
  READY_FOR_DELIVERY: ['DELIVERED'],
  DELIVERED: ['COMPLETED'],
  COMPLETED: ['REFUNDED'],
  CLOSED: ['REFUNDED'],
  CANCELLED: [],
  REFUNDED: [],
};

function num(s: string | null | undefined): number {
  if (s == null || s === '') return 0;
  const n = parseFloat(String(s));
  return Number.isFinite(n) ? n : 0;
}

function nextTransitions(status: string): Transition[] {
  const raw = STATUS_TRANSITIONS[status];
  if (!raw?.length) return [];
  return raw.map((to) => ({
    to,
    labelKey: `orders.status.${to}`,
  }));
}

function canCancelOrder(status: string): boolean {
  return (
    status === 'PENDING' ||
    status === 'PRE_ORDER' ||
    status === 'AWAITING_STOCK' ||
    status === 'CONFIRMED' ||
    status === 'IN_PROGRESS' ||
    status === 'PROCESSING'
  );
}

function statusBadgeClass(s: string): string {
  switch (s) {
    case 'DELIVERED':
    case 'COMPLETED':
      return 'badge badge-green';
    case 'CLOSED':
      return 'badge badge-gray';
    case 'CANCELLED':
    case 'REFUNDED':
      return 'badge badge-gray';
    case 'IN_PROGRESS':
    case 'PROCESSING':
      return 'badge badge-blue';
    case 'READY_FOR_DELIVERY':
      return 'badge badge-yellow';
    case 'PENDING':
    case 'PRE_ORDER':
    case 'AWAITING_STOCK':
    default:
      return 'badge badge-blue';
  }
}

function paymentStatusBadgeClass(s: string): string {
  switch (s) {
    case 'PAID':
      return 'badge badge-green';
    case 'PARTIALLY_PAID':
    case 'PARTIAL':
      return 'badge badge-yellow';
    case 'OVERDUE':
      return 'badge order-pay-badge-overdue';
    case 'UNPAID':
    case 'PENDING':
    default:
      return 'badge badge-red';
  }
}

const PAY_METHODS: PaymentMethod[] = [
  'CASH',
  'BANK_TRANSFER',
  'MOBILE_MONEY',
  'CHEQUE',
  'CREDIT',
];

export function OrderDetailPage() {
  const { id } = useParams();
  const { t } = useI18n();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const isManager = user?.role === 'MANAGER';
  const isStaff = user?.role === 'ADMIN' || user?.role === 'MANAGER';

  const [o, setO] = useState<OrderResponse | null>(null);
  const [activity, setActivity] = useState<OrderActivityEntry[]>([]);
  const [payments, setPayments] = useState<PaymentResponse[]>([]);
  const [err, setErr] = useState('');
  const [noteText, setNoteText] = useState('');

  const [payModalOpen, setPayModalOpen] = useState(false);
  const [paySubmitting, setPaySubmitting] = useState(false);
  const [payToast, setPayToast] = useState<string | null>(null);
  const [payForm, setPayForm] = useState({
    amount: '',
    paymentMethod: 'CASH' as PaymentMethod,
    paymentDate: new Date().toISOString().slice(0, 10),
    transactionReference: '',
    mobileNumber: '',
    bankName: '',
    bankTransactionId: '',
    creditDueDate: '',
    notes: '',
  });
  const [bankNameFieldResetKey, setBankNameFieldResetKey] = useState(0);

  const [deletePay, setDeletePay] = useState<PaymentResponse | null>(null);
  const [deleteReason, setDeleteReason] = useState('');

  const [ledgerWallet, setLedgerWallet] = useState<{ creditBalance: string; outstandingDebt: string } | null>(null);
  const [fulfilling, setFulfilling] = useState(false);
  const [confirmingPre, setConfirmingPre] = useState(false);

  const [statusModal, setStatusModal] = useState<{ to: string; deliveryAddress: string } | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const load = useCallback(async () => {
    if (!id) return;
    setErr('');
    try {
      const oid = Number(id);
      const [order, act, pays] = await Promise.all([
        api.managerGetOrder(oid),
        api.managerGetOrderActivity(oid),
        api.orderPayments(oid),
      ]);
      setO(order);
      setActivity(act);
      setPayments(pays);
      try {
        const [b, d] = await Promise.all([
          api.getCustomerWalletBalance(order.customerId),
          api.getCustomerLedgerDebtSummary(order.customerId),
        ]);
        setLedgerWallet({
          creditBalance: String(b.creditBalance ?? '0'),
          outstandingDebt: String(d.outstandingDebt ?? '0'),
        });
      } catch {
        setLedgerWallet(null);
      }
    } catch (e) {
      setErr(apiErrorMessage(e));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!payToast) return;
    const tmr = window.setTimeout(() => setPayToast(null), 5000);
    return () => window.clearTimeout(tmr);
  }, [payToast]);

  const transitions = useMemo(() => (o ? nextTransitions(o.status) : []), [o]);

  const totalN = num(o?.totalAmount ?? null);
  const paidN = num(o?.paidAmount ?? null);
  const remainingN = Math.max(0, totalN - paidN);
  const paidPct = totalN > 0 ? Math.min(100, Math.round((paidN / totalN) * 100)) : 0;

  const payAmountNum = useMemo(() => {
    const a = parseFloat(payForm.amount.replace(',', '.'));
    return Number.isFinite(a) ? a : 0;
  }, [payForm.amount]);

  const overpayPreview = useMemo(() => {
    if (!payForm.amount.trim() || payAmountNum <= 0) return 0;
    return Math.max(0, payAmountNum - remainingN);
  }, [payForm.amount, payAmountNum, remainingN]);

  const afterPaymentRemaining = useMemo(() => {
    if (!payForm.amount.trim()) return remainingN;
    return Math.max(0, remainingN - payAmountNum);
  }, [payForm.amount, payAmountNum, remainingN]);

  async function applyStatus() {
    if (!id || !statusModal) return;
    const to = statusModal.to;
    setErr('');
    try {
      const body: { status: OrderStatus; notes?: string; deliveryAddress?: string } = {
        status: to as OrderStatus,
      };
      if (to === 'READY_FOR_DELIVERY' || to === 'DELIVERED') {
        const addr = statusModal.deliveryAddress.trim();
        if (addr) body.deliveryAddress = addr;
      }
      await api.managerUpdateOrderStatus(Number(id), body);
      setStatusModal(null);
      if (to === 'DELIVERED') {
        setPayToast(t('orderDetail.invoiceAutoGenerated'));
      }
      await load();
    } catch (e) {
      setErr(apiErrorMessage(e));
    }
  }

  async function submitCancel() {
    if (!id) return;
    setErr('');
    try {
      await api.managerCancelOrder(Number(id), cancelReason.trim() || 'Cancelled');
      setCancelOpen(false);
      setCancelReason('');
      await load();
    } catch (e) {
      setErr(apiErrorMessage(e));
    }
  }

  function validatePayForm(): string | null {
    if (o?.status === 'CANCELLED' || o?.status === 'REFUNDED') return t('orderDetail.cancelledCannotPay');
    if (o?.status === 'PENDING' || o?.status === 'PRE_ORDER' || o?.status === 'AWAITING_STOCK') {
      return t('orderDetail.pendingCannotPay');
    }
    const amt = parseFloat(String(payForm.amount).replace(',', '.'));
    if (!Number.isFinite(amt) || amt <= 0) {
      return t('orderDetail.validationAmountPositive');
    }
    const pd = payForm.paymentDate;
    if (pd && pd > new Date().toISOString().slice(0, 10)) {
      return t('orderDetail.validationDate');
    }
    const m = payForm.paymentMethod;
    if (m === 'BANK_TRANSFER') {
      if (!payForm.transactionReference?.trim()) return t('orderDetail.validationRef');
      if (!payForm.bankName?.trim()) return t('orderDetail.validationBank');
    }
    if (m === 'MOBILE_MONEY') {
      if (!payForm.mobileNumber?.trim()) return t('orderDetail.validationPhone');
      if (!payForm.transactionReference?.trim()) return t('orderDetail.validationRef');
    }
    if (m === 'CHEQUE') {
      if (!payForm.transactionReference?.trim()) return t('orderDetail.validationRef');
      if (!payForm.bankName?.trim()) return t('orderDetail.validationBank');
    }
    if (m === 'CREDIT' && payForm.creditDueDate && payForm.creditDueDate < new Date().toISOString().slice(0, 10)) {
      return t('orderDetail.validationDate');
    }
    return null;
  }

  async function submitPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!id || !o) return;
    const v = validatePayForm();
    if (v) {
      setErr(v);
      return;
    }
    setErr('');
    setPaySubmitting(true);
    try {
      const amt = parseFloat(String(payForm.amount).replace(',', '.'));
      const created = await api.createPayment({
        salesOrderId: Number(id),
        customerId: o.customerId,
        amount: amt,
        paymentMethod: payForm.paymentMethod,
        transactionReference: payForm.transactionReference.trim() || undefined,
        mobileNumber: payForm.mobileNumber.trim() || undefined,
        bankName: payForm.bankName.trim() || undefined,
        bankTransactionId: payForm.bankTransactionId.trim() || undefined,
        notes: payForm.notes.trim() || undefined,
      });
      const recordedAmt = parseFloat(String(payForm.amount).replace(',', '.'));
      const over = created.overpayment != null ? Number(created.overpayment) : 0;
      const creditAfter = created.customerCreditBalance != null ? String(created.customerCreditBalance) : '';
      let toast = created.message
        ? String(created.message)
        : t('orderDetail.paymentSuccessToast', { amount: Number.isFinite(recordedAmt) ? recordedAmt.toFixed(2) : payForm.amount });
      if (!created.message && over > 0) {
        toast += ' ' + t('orderDetail.overpaymentWallet', { amount: over.toFixed(2) });
      }
      if (!created.message && creditAfter && over > 0) {
        toast += ' ' + t('orderDetail.walletBalanceNow', { amount: creditAfter });
      }
      setPayToast(toast);
      setPayModalOpen(false);
      const d = new Date();
      d.setDate(d.getDate() + 30);
      setPayForm({
        amount: '',
        paymentMethod: 'CASH',
        paymentDate: new Date().toISOString().slice(0, 10),
        transactionReference: '',
        mobileNumber: '',
        bankName: '',
        bankTransactionId: '',
        creditDueDate: d.toISOString().slice(0, 10),
        notes: '',
      });
      setBankNameFieldResetKey((k) => k + 1);
      await load();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    } finally {
      setPaySubmitting(false);
    }
  }

  async function confirmDeletePayment() {
    if (!deletePay || !deleteReason.trim()) return;
    setErr('');
    try {
      await api.deletePayment(deletePay.id, deleteReason.trim());
      setDeletePay(null);
      setDeleteReason('');
      await load();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  async function postNote(e: React.FormEvent) {
    e.preventDefault();
    if (!id || !noteText.trim()) return;
    setErr('');
    try {
      await api.managerAddOrderNote(Number(id), noteText.trim());
      setNoteText('');
      await load();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  if (!o && !err) {
    return <div className="muted">{t('common.loading')}</div>;
  }

  if (!o) {
    return (
      <>
        <p className="err">{err}</p>
        <Link to="/app/orders">{t('orders.title')}</Link>
      </>
    );
  }

  const statusLabel = (s: string) => {
    const key = `orders.status.${s}` as const;
    const v = t(key);
    return v === key ? s : v;
  };

  const paymentStatusLabel = (code: string) => {
    const k = `orderDetail.paymentStatus.${code}` as const;
    const v = t(k);
    return v === k ? code : v;
  };

  const methodLabel = (m: PaymentMethod) => {
    const k = `orderDetail.paymentMethod.${m}` as const;
    const v = t(k);
    return v === k ? m : v;
  };

  return (
    <>
      <style>{`
        .order-pay-badge-overdue {
          background: #7f1d1d;
          color: #fff;
          animation: order-pay-pulse 1.5s ease-in-out infinite;
        }
        @keyframes order-pay-pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.75; }
        }
        .order-pay-bar {
          height: 10px;
          background: #e2e8f0;
          border-radius: 6px;
          overflow: hidden;
          margin-top: 8px;
        }
        .order-pay-bar__fill {
          height: 100%;
          background: linear-gradient(90deg, #2d8c42, #22c55e);
          transition: width 0.3s ease;
        }
      `}</style>

      <div className="page-header suppliers-page-header">
        <div className="page-title">
          <h1>{o.orderNumber}</h1>
          <p>
            <span className={statusBadgeClass(o.status)}>{statusLabel(o.status)}</span>
            {' · '}
            {o.orderDate ? String(o.orderDate).slice(0, 16).replace('T', ' ') : '—'}
          </p>
        </div>
        <div className="suppliers-header-actions">
          <Link to="/app/invoices" className="btn btn-outline btn-sm">
            {t('orderDetail.invoicesLink')}
          </Link>
          <Link to="/app/orders" className="btn btn-outline btn-sm">
            {t('orders.title')}
          </Link>
        </div>
      </div>

      {payToast && (
        <div
          role="status"
          style={{
            marginBottom: 12,
            padding: '12px 16px',
            borderRadius: 10,
            background: 'rgba(34, 197, 94, 0.12)',
            border: '1px solid #22c55e',
            color: '#166534',
            fontWeight: 600,
          }}
        >
          {payToast} ✓
        </div>
      )}
      {err && <p className="err">{err}</p>}

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="card-title">{t('orderDetail.customerBlock')}</div>
          <p>
            <b>{o.customerName ?? '—'}</b>
          </p>
          <p className="muted">TIN: {o.customerTin ?? '—'}</p>
          <p className="muted">{o.customerEmail}</p>
          <p className="muted">{o.customerPhone}</p>
          {ledgerWallet && isStaff && (
            <div style={{ marginTop: 12, padding: 10, borderRadius: 8, background: 'rgba(45,140,66,0.08)', fontSize: 14 }}>
              <div>
                <b>{t('orderDetail.customerWallet')}:</b> {ledgerWallet.creditBalance} RWF
              </div>
              <div className="muted" style={{ marginTop: 4 }}>
                <b>{t('orderDetail.customerOpenDebt')}:</b> {ledgerWallet.outstandingDebt} RWF
              </div>
            </div>
          )}
        </div>
        <div className="card">
          <div className="card-title">{t('orderDetail.deliveryBlock')}</div>
          <p className="muted">{t('orderDetail.deliveryAddress')}</p>
          <p>{o.deliveryAddress ?? '—'}</p>
          <p className="muted" style={{ marginTop: 8 }}>
            {t('orders.date')}: {o.expectedDeliveryDate ?? '—'}
          </p>
          <p className="muted" style={{ marginTop: 8 }}>
            Created by: {o.createdByUsername ?? o.createdBy ?? 'SYSTEM'}
            {' · '}
            {o.createdAt ? String(o.createdAt).slice(0, 16).replace('T', ' ') : '—'}
          </p>
          <p className="muted">
            Updated by: {o.updatedByUsername ?? 'SYSTEM'}
            {' · '}
            {o.updatedAt ? String(o.updatedAt).slice(0, 16).replace('T', ' ') : '—'}
          </p>
        </div>
      </div>

      <div className="card">
        <div className="card-title">{t('orderDetail.detail')}</div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t('inventory.columns.name')}</th>
                <th>Qty</th>
                <th>Unit</th>
                <th>Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {(o.orderItems ?? []).map((it, i) => (
                <tr key={i}>
                  <td>{it.woodProductName ?? '—'}</td>
                  <td>{it.quantity}</td>
                  <td>{it.unitPrice}</td>
                  <td>{it.subtotal ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ marginTop: 16 }}>
          {num(String(o.debtCarriedOver ?? 0)) > 0 && (
            <p className="muted" style={{ marginBottom: 8 }}>
              {t('orderDetail.debtCarriedLabel')}: <b>{o.debtCarriedOver}</b> RWF ({t('orderDetail.debtCarriedHint')})
            </p>
          )}
          {o.preOrder && (
            <p style={{ marginBottom: 8, color: '#b45309', fontWeight: 600 }}>
              {t('orderDetail.preOrderBadge')}
              {o.stockAvailableAt ? ` · ${t('orderDetail.stockAvailableAt')}: ${String(o.stockAvailableAt).slice(0, 16)}` : ''}
            </p>
          )}
          {o.backOrder && (
            <p style={{ marginBottom: 8, color: '#1d4ed8', fontWeight: 600 }}>
              {t('orderDetail.backOrderBadge')}
            </p>
          )}
          {o.preOrder && o.preOrderCustomerConfirmed === false && (
            <p className="muted" style={{ marginBottom: 8 }}>
              {t('orderDetail.preOrderCommitPending')}
            </p>
          )}
          {o.preOrderNote && (
            <p className="muted" style={{ marginBottom: 8 }}>
              {t('orderDetail.preOrderNoteLabel')}: {o.preOrderNote}
            </p>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
            <span>
              <b>{t('orders.total')}:</b> {o.totalAmount ?? '—'}
            </span>
            <span>
              <b>{t('orderDetail.paid')}:</b> {o.paidAmount ?? '—'}
            </span>
            <span className={o.paymentStatus === 'OVERDUE' ? 'err' : 'muted'}>
              <b>{t('orderDetail.remaining')}:</b> {remainingN.toFixed(2)}
            </span>
            <span className={paymentStatusBadgeClass(o.paymentStatus || 'UNPAID')}>
              {paymentStatusLabel(o.paymentStatus || 'UNPAID')}
            </span>
          </div>
          <p className="muted" style={{ marginTop: 8 }}>
            {t('orderDetail.paidProgress', { paid: paidN.toFixed(2), total: totalN.toFixed(2) })}
          </p>
          <div className="order-pay-bar">
            <div className="order-pay-bar__fill" style={{ width: `${paidPct}%` }} />
          </div>
        </div>
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div className="card-title" style={{ margin: 0 }}>
            {t('orderDetail.paymentHistory')}
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={
              o.status === 'CANCELLED' ||
              o.status === 'REFUNDED' ||
              o.status === 'PENDING' ||
              o.status === 'PRE_ORDER' ||
              o.status === 'AWAITING_STOCK'
            }
            onClick={() => {
              setErr('');
              const d = new Date();
              d.setDate(d.getDate() + 30);
              setPayForm((f) => ({
                ...f,
                creditDueDate: d.toISOString().slice(0, 10),
                paymentDate: new Date().toISOString().slice(0, 10),
              }));
              setBankNameFieldResetKey((k) => k + 1);
              setPayModalOpen(true);
            }}
          >
            {t('orderDetail.recordPaymentBtn')}
          </button>
        </div>
        <div className="table-wrap" style={{ marginTop: 12 }}>
          <table>
            <thead>
              <tr>
                <th>{t('orderDetail.columnsDate')}</th>
                <th>{t('orderDetail.columnsMethod')}</th>
                <th>{t('orderDetail.columnsRef')}</th>
                <th>{t('orderDetail.columnsAmount')}</th>
                <th>{t('orderDetail.columnsRecordedBy')}</th>
                <th>{t('orderDetail.columnsActions')}</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td>{p.paymentDate ? String(p.paymentDate).slice(0, 16).replace('T', ' ') : '—'}</td>
                  <td>{methodLabel(p.paymentMethod)}</td>
                  <td className="muted" style={{ maxWidth: 180 }}>
                    {[p.transactionReference, p.bankTransactionId].filter(Boolean).join(' · ') || '—'}
                  </td>
                  <td>{p.amount}</td>
                  <td>{p.receivedByName ?? '—'}</td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() =>
                        downloadPaymentReceipt(p, o.orderNumber, {
                          title: t('orderDetail.recordPayment'),
                          order: t('orders.title'),
                          amount: t('orderDetail.amountLabel'),
                          method: t('orderDetail.methodLabel'),
                          ref: t('orderDetail.referenceLabel'),
                          date: t('orderDetail.paymentDateLabel'),
                          number: t('orderDetail.receiptNumber'),
                        })
                      }
                    >
                      {t('orderDetail.viewReceipt')}
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ marginLeft: 6, borderColor: '#b91c1c', color: '#b91c1c' }}
                        onClick={() => {
                          setErr('');
                          setDeletePay(p);
                          setDeleteReason('');
                        }}
                      >
                        {t('orderDetail.deletePayment')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {payments.length === 0 && <p className="muted">—</p>}
        </div>
      </div>

      <div className="card">
        <div className="card-title">{t('orderDetail.timeline')}</div>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {activity.map((a) => (
            <li
              key={`${a.kind}-${a.id}-${a.timestamp}`}
              style={{
                borderLeft: '3px solid #2d8c42',
                padding: '8px 12px',
                marginBottom: 8,
                background: 'rgba(45,140,66,0.06)',
              }}
            >
              <div style={{ fontSize: 13, color: '#64748b' }}>
                {a.timestamp ? String(a.timestamp).replace('T', ' ').slice(0, 19) : '—'} · {a.actorName ?? '—'}
              </div>
              <div className="muted" style={{ fontSize: 12 }}>
                {a.kind} {a.eventType ? `· ${a.eventType}` : ''}
                {a.previousStatus && a.newStatus ? ` (${a.previousStatus} → ${a.newStatus})` : ''}
              </div>
              {a.text && <div style={{ marginTop: 4 }}>{a.text}</div>}
            </li>
          ))}
        </ul>
        {activity.length === 0 && <p className="muted">—</p>}
      </div>

      <div className="card">
        <div className="card-title">{t('orderDetail.internalNotes')}</div>
        <form onSubmit={postNote} className="form-group">
          <textarea
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            rows={3}
            placeholder={t('orderDetail.notePlaceholder')}
          />
          <button type="submit" className="btn btn-primary btn-sm" style={{ marginTop: 8 }}>
            {t('orderDetail.postNote')}
          </button>
        </form>
      </div>

      <div className="card">
        <div className="card-title">{t('orderDetail.changeStatus')}</div>
        {(o.status === 'PRE_ORDER' || o.status === 'AWAITING_STOCK') && (
          <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
            {t('orderDetail.preOrderNoManualStatus')}
          </p>
        )}
        {isStaff && (o.status === 'PRE_ORDER' || o.status === 'AWAITING_STOCK') && (
          <div style={{ marginBottom: 12 }}>
            {o.preOrderCustomerConfirmed === false && (
              <>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={confirmingPre}
                  onClick={async () => {
                    if (!id) return;
                    setErr('');
                    setConfirmingPre(true);
                    try {
                      await api.managerConfirmPreOrderCommitment(Number(id));
                      setPayToast(t('orderDetail.preOrderCommitDone'));
                      await load();
                    } catch (e) {
                      setErr(apiErrorMessage(e));
                    } finally {
                      setConfirmingPre(false);
                    }
                  }}
                >
                  {confirmingPre ? '…' : t('orderDetail.confirmPreOrderCommitBtn')}
                </button>
                <p className="muted" style={{ fontSize: 13, marginTop: 6 }}>
                  {t('orderDetail.confirmPreOrderCommitHint')}
                </p>
              </>
            )}
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={fulfilling || (isManager && o.preOrderCustomerConfirmed === false)}
              onClick={async () => {
                if (!id) return;
                setErr('');
                setFulfilling(true);
                try {
                  await api.managerFulfillPreOrder(Number(id));
                  setPayToast(t('orderDetail.preOrderFulfilled'));
                  await load();
                } catch (e) {
                  setErr(apiErrorMessage(e));
                } finally {
                  setFulfilling(false);
                }
              }}
            >
              {fulfilling ? '…' : t('orderDetail.fulfillPreOrderBtn')}
            </button>
            <p className="muted" style={{ fontSize: 13, marginTop: 6 }}>
              {isManager && o.preOrderCustomerConfirmed === false
                ? t('orderDetail.fulfillPreOrderBlockedManager')
                : t('orderDetail.fulfillPreOrderHint')}
            </p>
          </div>
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {transitions.map((tr) => (
            <button
              key={tr.to}
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setErr('');
                setStatusModal({ to: tr.to, deliveryAddress: o.deliveryAddress ?? '' });
              }}
            >
              {t(tr.labelKey)}
            </button>
          ))}
          {canCancelOrder(o.status) && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              style={{ borderColor: '#b91c1c', color: '#b91c1c' }}
              onClick={() => {
                setErr('');
                setCancelOpen(true);
              }}
            >
              {t('orderDetail.cancelOrderBtn')}
            </button>
          )}
        </div>
      </div>

      {payModalOpen && o && (
        <div className="modal-overlay open" style={{ zIndex: 400 }} onClick={() => !paySubmitting && setPayModalOpen(false)}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }}>
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head">
              <h2>{t('orderDetail.paymentModalTitleWithRef', { ref: o.orderNumber })}</h2>
            </div>
            <form onSubmit={submitPayment} className="inventory-modal__body">
              <ModalAlertBanner error={err} />
              <div
                style={{
                  border: '1px solid var(--border, #e2e8f0)',
                  borderRadius: 12,
                  padding: 14,
                  marginBottom: 16,
                  background: 'var(--card-bg, #fff)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span className="muted">{t('orderDetail.grandTotal')}</span>
                  <b>{totalN.toFixed(2)} RWF</b>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span className="muted">{t('orderDetail.alreadyPaid')}</span>
                  <span>{paidN.toFixed(2)} RWF</span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    paddingTop: 8,
                    borderTop: '1px dashed var(--border, #e2e8f0)',
                    fontWeight: 700,
                    color: remainingN > 0 ? '#b45309' : '#166534',
                  }}
                >
                  <span>{t('orderDetail.remaining')}</span>
                  <span>{remainingN.toFixed(2)} RWF</span>
                </div>
              </div>

              <div className="form-group">
                <label>{t('orderDetail.amountLabel')} *</label>
                <input
                  type="number"
                  step="0.01"
                  min={0.01}
                  value={payForm.amount}
                  onChange={(e) => setPayForm((f) => ({ ...f, amount: e.target.value }))}
                  required
                />
                {payForm.amount.trim() !== '' && (
                  <p className="muted" style={{ marginTop: 6, fontSize: 13 }}>
                    {t('orderDetail.afterPaymentLeft', { amount: afterPaymentRemaining.toFixed(2) })}
                    {overpayPreview > 0 && (
                      <span style={{ display: 'block', marginTop: 4, color: '#166534' }}>
                        {t('orderDetail.overpaymentPreview', { amount: overpayPreview.toFixed(2) })}
                      </span>
                    )}
                  </p>
                )}
              </div>

              <div className="form-group">
                <label>{t('orderDetail.methodLabel')} *</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {PAY_METHODS.map((m) => {
                    const icons: Record<string, string> = {
                      CASH: '💵',
                      BANK_TRANSFER: '🏦',
                      MOBILE_MONEY: '📱',
                      CHEQUE: '📄',
                      CREDIT: '💳',
                    };
                    const sel = payForm.paymentMethod === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() =>
                          setPayForm((f) => {
                            const next: typeof payForm = { ...f, paymentMethod: m };
                            if (m === 'CREDIT' && !f.creditDueDate.trim()) {
                              const d = new Date();
                              d.setDate(d.getDate() + 30);
                              next.creditDueDate = d.toISOString().slice(0, 10);
                            }
                            return next;
                          })
                        }
                        style={{
                          flex: '1 1 140px',
                          padding: '10px 12px',
                          borderRadius: 10,
                          border: sel ? '2px solid #22c55e' : '1px solid var(--border, #cbd5e1)',
                          background: sel ? 'rgba(34, 197, 94, 0.08)' : 'transparent',
                          cursor: 'pointer',
                          textAlign: 'left',
                          fontWeight: sel ? 600 : 500,
                        }}
                      >
                        {icons[m] ?? ''} {methodLabel(m)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {(payForm.paymentMethod === 'BANK_TRANSFER' || payForm.paymentMethod === 'CHEQUE') && (
                <>
                  <BankNameField
                    resetKey={bankNameFieldResetKey}
                    label={
                      <>
                        {t('orderDetail.bankNameLabel')} *
                      </>
                    }
                    value={payForm.bankName}
                    onChange={(v) => setPayForm((f) => ({ ...f, bankName: v }))}
                    required
                  />
                  <div className="form-group">
                    <label>{t('orderDetail.referenceLabel')} *</label>
                    <input
                      value={payForm.transactionReference}
                      onChange={(e) => setPayForm((f) => ({ ...f, transactionReference: e.target.value }))}
                      required
                    />
                  </div>
                </>
              )}

              {payForm.paymentMethod === 'MOBILE_MONEY' && (
                <>
                  <div className="form-group">
                    <label>{t('orderDetail.phoneLabel')} *</label>
                    <input
                      value={payForm.mobileNumber}
                      onChange={(e) => setPayForm((f) => ({ ...f, mobileNumber: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>{t('orderDetail.referenceLabel')} *</label>
                    <input
                      value={payForm.transactionReference}
                      onChange={(e) => setPayForm((f) => ({ ...f, transactionReference: e.target.value }))}
                      required
                    />
                  </div>
                </>
              )}

              {payForm.paymentMethod === 'CREDIT' && (
                <>
                  <div
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      background: 'rgba(234, 179, 8, 0.12)',
                      border: '1px solid #eab308',
                      marginBottom: 12,
                      fontSize: 14,
                    }}
                  >
                    ⚠️ {t('orderDetail.creditWarning', { name: o.customerName ?? '—' })}
                  </div>
                  <div className="form-group">
                    <label>{t('orderDetail.creditDueLabel')} *</label>
                    <input
                      type="date"
                      value={payForm.creditDueDate}
                      min={new Date().toISOString().slice(0, 10)}
                      onChange={(e) => setPayForm((f) => ({ ...f, creditDueDate: e.target.value }))}
                      required
                    />
                  </div>
                </>
              )}

              <div className="form-group">
                <label>{t('orderDetail.paymentDateLabel')} *</label>
                <input
                  type="date"
                  value={payForm.paymentDate}
                  max={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => setPayForm((f) => ({ ...f, paymentDate: e.target.value }))}
                  required
                />
              </div>

              <div className="form-group">
                <label>{t('orderDetail.notesLabel')}</label>
                <textarea
                  rows={2}
                  value={payForm.notes}
                  onChange={(e) => setPayForm((f) => ({ ...f, notes: e.target.value }))}
                />
              </div>

              <div className="inventory-modal__footer" style={{ border: 'none', marginTop: 0, paddingTop: 0 }}>
                <button type="button" className="btn btn-outline" disabled={paySubmitting} onClick={() => setPayModalOpen(false)}>
                  {t('common.cancel')}
                </button>
                <button type="submit" className="btn btn-primary" disabled={paySubmitting}>
                  {paySubmitting ? (
                    <>
                      <i className="fa-solid fa-spinner fa-spin" aria-hidden style={{ marginRight: 8 }} />
                      …
                    </>
                  ) : (
                    t('orderDetail.recordPaymentSubmit')
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deletePay && (
        <div className="modal-overlay open" style={{ zIndex: 420 }} onClick={() => setDeletePay(null)}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head">
              <h2>{t('orderDetail.deletePaymentTitle')}</h2>
            </div>
            <div className="inventory-modal__body">
              <ModalAlertBanner error={err} />
              <p className="muted">
                {deletePay.paymentNumber} · {deletePay.amount}
              </p>
              <div className="form-group">
                <label>{t('orderDetail.deleteReason')}</label>
                <textarea value={deleteReason} onChange={(e) => setDeleteReason(e.target.value)} rows={3} required />
              </div>
              <div className="inventory-modal__footer" style={{ border: 'none', marginTop: 0, paddingTop: 0 }}>
                <button type="button" className="btn btn-outline" onClick={() => setDeletePay(null)}>
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ background: '#b91c1c', borderColor: '#b91c1c' }}
                  disabled={!deleteReason.trim()}
                  onClick={confirmDeletePayment}
                >
                  {t('orderDetail.deletePayment')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {statusModal && (
        <div className="modal-overlay open" style={{ zIndex: 400 }} onClick={() => setStatusModal(null)}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head">
              <h2>{t('orderDetail.confirmTransitionTitle')}</h2>
            </div>
            <div className="inventory-modal__body">
              <ModalAlertBanner error={err} />
              <p>{t('orderDetail.confirmTransitionBody', { status: statusLabel(statusModal.to) })}</p>
              {(statusModal.to === 'READY_FOR_DELIVERY' || statusModal.to === 'DELIVERED') && (
                <div className="form-group" style={{ marginTop: 12 }}>
                  <label>{t('orders.form_delivery_address')} *</label>
                  <textarea
                    rows={2}
                    value={statusModal.deliveryAddress}
                    onChange={(e) => setStatusModal((m) => (m ? { ...m, deliveryAddress: e.target.value } : m))}
                    placeholder={t('orderDetail.deliveryAddressRequiredHint')}
                  />
                </div>
              )}
              <div className="inventory-modal__footer" style={{ border: 'none', marginTop: 0, paddingTop: 0 }}>
                <button type="button" className="btn btn-outline" onClick={() => setStatusModal(null)}>
                  {t('common.cancel')}
                </button>
                <button type="button" className="btn btn-primary" onClick={() => void applyStatus()}>
                  {t('common.save')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {cancelOpen && (
        <div className="modal-overlay open" style={{ zIndex: 400 }} onClick={() => setCancelOpen(false)}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head">
              <h2>{t('orders.cancel_title')}</h2>
            </div>
            <div className="inventory-modal__body">
              <ModalAlertBanner error={err} />
              <p className="inventory-delete-hint">{t('orders.cancel_confirm', { ref: o.orderNumber })}</p>
              <div className="form-group">
                <label>{t('orders.cancel_reason')}</label>
                <textarea value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} rows={2} />
              </div>
              <div className="inventory-modal__footer" style={{ border: 'none', marginTop: 0, paddingTop: 0 }}>
                <button type="button" className="btn btn-outline" onClick={() => setCancelOpen(false)}>
                  {t('orders.close')}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ background: '#b91c1c', borderColor: '#b91c1c' }}
                  onClick={submitCancel}
                >
                  {t('orders.cancel')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
