import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as api from '@/api/api';
import * as debtApi from '@/api/debtActionsApi';
import { apiErrorMessage } from '@/api/client';
import type { DebtResponse } from '@/api/types';
import type {
  CustomerDebtActionsCount,
  DebtExplanationResponse,
  PaymentClaimResponse,
} from '@/api/debtActionsTypes';
import { CustomerEmptyState } from '@/components/customer/CustomerEmptyState';
import { useI18n } from '@/i18n/I18nContext';
import { formatCurrencyAmount, formatDateLocale, toNumber } from '@/i18n/formatLocale';
import '@/styles/debtActions.css';

/* ─── Toast ─── */
type Toast = { id: number; msg: string; type: 'success' | 'error' };

function useToast() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);
  const push = useCallback((msg: string, type: 'success' | 'error' = 'success') => {
    const id = ++counter.current;
    setToasts((prev) => [...prev, { id, msg, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000);
  }, []);
  return { toasts, push };
}

/* ─── Status helpers ─── */
function paymentBadgeClass(status: string | undefined | null, overdue: boolean | undefined): string {
  if (overdue) return 'badge badge-red';
  const s = (status || '').toUpperCase();
  if (s === 'PAID' || s === 'COMPLETED') return 'badge badge-green';
  if (s === 'OVERDUE' || s === 'UNPAID') return 'badge badge-red';
  if (s === 'PARTIAL' || s === 'PENDING') return 'badge badge-yellow';
  return 'badge badge-blue';
}

/* ─── Payment Claim Modal ─── */
function PaymentClaimModal({
  debt,
  onClose,
  onSuccess,
}: {
  debt: DebtResponse;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const { t, locale } = useI18n();
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'CASH' | 'BANK_TRANSFER' | 'MOBILE_MONEY'>('CASH');
  const [reference, setReference] = useState('');
  const [paymentDate, setPaymentDate] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const PAYMENT_METHODS: { value: 'CASH' | 'BANK_TRANSFER' | 'MOBILE_MONEY'; label: string }[] = [
    { value: 'CASH', label: 'Cash' },
    { value: 'BANK_TRANSFER', label: locale === 'fr' ? 'Virement bancaire' : 'Bank transfer' },
    { value: 'MOBILE_MONEY', label: 'Mobile Money' },
  ];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) {
      setErr(t('customer.debtActions.amountError'));
      return;
    }
    setLoading(true);
    setErr('');
    try {
      await debtApi.submitPaymentClaim({
        debtId: debt.id,
        claimedAmount: Number(amount),
        paymentMethod: method,
        reference: reference || undefined,
        paymentDate: paymentDate || undefined,
        note: note || undefined,
      });
      onSuccess(t('customer.debtActions.claimSuccess'));
      onClose();
    } catch (e) {
      setErr(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="da-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="da-modal">
        <div className="da-modal-header">
          <h3>
            <i className="fa-solid fa-money-bill-wave" style={{ marginRight: 8, color: 'var(--green-400)' }} />
            {t('customer.debtActions.paidModalTitle')}
          </h3>
          <button className="da-modal-close" onClick={onClose}><i className="fa-solid fa-xmark" /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="da-modal-body">
            {err && <p className="err" style={{ margin: '0 0 10px' }}>{err}</p>}
            <div className="da-modal-debt-summary">
              <strong>{debt.debtNumber}</strong> — {debt.orderNumber ?? '—'}<br />
              {t('customer.remaining')} : <strong>{formatCurrencyAmount(locale, debt.remainingAmount)}</strong>
            </div>

            <div className="da-form-group">
              <label>{t('customer.debtActions.paidAmountLabel')}</label>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Ex: 50000"
              />
            </div>

            <div className="da-form-group">
              <label>{t('customer.debtActions.paymentMethodLabel')}</label>
              <select value={method} onChange={(e) => setMethod(e.target.value as typeof method)} required>
                {PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>

            <div className="da-form-group">
              <label>{t('customer.debtActions.referenceLabel')}</label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder={locale === 'fr' ? 'Numéro de transaction, reçu…' : 'Transaction number, receipt…'}
              />
            </div>

            <div className="da-form-group">
              <label>{t('customer.debtActions.paymentDateLabel')}</label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
              />
            </div>

            <div className="da-form-group">
              <label>{t('customer.debtActions.noteLabel')}</label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t('customer.debtActions.notePlaceholder')}
                rows={3}
              />
            </div>
          </div>

          <div className="da-modal-footer">
            <button type="button" className="da-btn-cancel" onClick={onClose}>
              {t('customer.debtActions.cancel')}
            </button>
            <button type="submit" className="da-btn-submit" disabled={loading}>
              {loading ? t('customer.debtActions.sending') : t('customer.debtActions.sendRequest')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ─── Explanation Request Modal ─── */
function ExplanationModal({
  debt,
  onClose,
  onSuccess,
}: {
  debt: DebtResponse;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const { t, locale } = useI18n();
  const [reason, setReason] = useState('');
  const [explanation, setExplanation] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const REASONS = [
    t('customer.debtActions.reasonNone'),
    t('customer.debtActions.reasonAmount'),
    t('customer.debtActions.reasonPaid'),
    t('customer.debtActions.reasonOther'),
  ];

  const [selectedReason, setSelectedReason] = useState(REASONS[0]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!explanation.trim()) {
      setErr(locale === 'fr' ? "L'explication est obligatoire" : 'Explanation is required');
      return;
    }
    setLoading(true);
    setErr('');
    try {
      await debtApi.submitExplanationRequest({
        debtId: debt.id,
        reasonType: selectedReason,
        explanation: explanation.trim(),
      });
      onSuccess(t('customer.debtActions.explainSuccess'));
      onClose();
    } catch (e) {
      setErr(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="da-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="da-modal">
        <div className="da-modal-header">
          <h3>
            <i className="fa-solid fa-circle-question" style={{ marginRight: 8, color: 'var(--green-400)' }} />
            {t('customer.debtActions.explainModalTitle')}
          </h3>
          <button className="da-modal-close" onClick={onClose}><i className="fa-solid fa-xmark" /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="da-modal-body">
            {err && <p className="err" style={{ margin: '0 0 10px' }}>{err}</p>}
            <div className="da-modal-debt-summary">
              <strong>{debt.debtNumber}</strong> — {debt.orderNumber ?? '—'}<br />
              {t('customer.debtActions.originalLabel')} : <strong>{formatCurrencyAmount(locale, debt.originalAmount)}</strong>
              &nbsp;|&nbsp;
              {t('customer.debtActions.remainingLabel')} : <strong>{formatCurrencyAmount(locale, debt.remainingAmount)}</strong>
              &nbsp;|&nbsp;
              {t('customer.debtActions.statusLabel')} : <strong>{debt.status ?? '—'}</strong>
            </div>

            <div className="da-form-group">
              <label>{t('customer.debtActions.reasonLabel')}</label>
              <select value={selectedReason} onChange={(e) => setSelectedReason(e.target.value)} required>
                {REASONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>

            <div className="da-form-group">
              <label>{t('customer.debtActions.explanationLabel')}</label>
              <textarea
                value={explanation}
                onChange={(e) => setExplanation(e.target.value)}
                placeholder={t('customer.debtActions.explanationPlaceholder')}
                rows={4}
                required
              />
            </div>
          </div>

          <div className="da-modal-footer">
            <button type="button" className="da-btn-cancel" onClick={onClose}>
              {t('customer.debtActions.cancel')}
            </button>
            <button type="submit" className="da-btn-submit" disabled={loading}>
              {loading ? t('customer.debtActions.sending') : t('customer.debtActions.send')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ─── Main page ─── */
export function MyDebtsEnhancedPage() {
  const { t, locale } = useI18n();
  const [rows, setRows] = useState<DebtResponse[]>([]);
  const [claims, setClaims] = useState<PaymentClaimResponse[]>([]);
  const [explanations, setExplanations] = useState<DebtExplanationResponse[]>([]);
  const [actionsCount, setActionsCount] = useState<CustomerDebtActionsCount | null>(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  const [claimTargetDebt, setClaimTargetDebt] = useState<DebtResponse | null>(null);
  const [explainTargetDebt, setExplainTargetDebt] = useState<DebtResponse | null>(null);

  const { toasts, push: pushToast } = useToast();

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      api.customerDebts(),
      debtApi.getMyPaymentClaims(),
      debtApi.getMyExplanationRequests(),
      debtApi.getMyDebtActionsCount(),
    ])
      .then(([debts, cls, expls, count]) => {
        setRows(debts);
        setClaims(cls);
        setExplanations(expls);
        setActionsCount(count);
      })
      .catch((e) => setErr(apiErrorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const summary = useMemo(() => {
    let remaining = 0;
    let overdueCount = 0;
    for (const d of rows) {
      remaining += toNumber(d.remainingAmount);
      if (d.isOverdue) overdueCount++;
    }
    return { remaining, overdueCount, count: rows.length };
  }, [rows]);

  const pendingClaimsByDebt = useMemo(() => {
    const m = new Map<number, PaymentClaimResponse>();
    for (const c of claims) {
      if (c.status === 'PENDING') m.set(c.debtId, c);
    }
    return m;
  }, [claims]);

  const answeredExplByDebt = useMemo(() => {
    const m = new Map<number, DebtExplanationResponse>();
    for (const e of explanations) {
      if (e.status === 'ANSWERED') m.set(e.debtId, e);
    }
    return m;
  }, [explanations]);

  function statusLabel(s: string | undefined | null) {
    if (!s) return '—';
    const key = `orders.paymentStatus.${s}`;
    const v = t(key);
    return v === key ? s.replace(/_/g, ' ') : v;
  }

  return (
    <>
      {/* Toast container */}
      <div className="da-toast-wrap">
        {toasts.map((toast) => (
          <div key={toast.id} className={`da-toast ${toast.type}`}>
            <i className={`fa-solid ${toast.type === 'success' ? 'fa-circle-check' : 'fa-circle-xmark'}`}
              style={{ marginRight: 6 }} />
            {toast.msg}
          </div>
        ))}
      </div>

      {/* Modals */}
      {claimTargetDebt && (
        <PaymentClaimModal
          debt={claimTargetDebt}
          onClose={() => setClaimTargetDebt(null)}
          onSuccess={(msg) => { pushToast(msg, 'success'); load(); }}
        />
      )}
      {explainTargetDebt && (
        <ExplanationModal
          debt={explainTargetDebt}
          onClose={() => setExplainTargetDebt(null)}
          onSuccess={(msg) => { pushToast(msg, 'success'); load(); }}
        />
      )}

      <div className="page-header customer-portal-page-header">
        <div className="page-title">
          <h1>{t('customer.myDebts')}</h1>
        </div>
      </div>

      {err && <p className="err">{err}</p>}

      {!loading && rows.length > 0 && (
        <div className="customer-stat-strip">
          <div className="customer-stat-pill">
            <div className="customer-stat-pill__label">{t('customer.statDebtTotal')}</div>
            <div className="customer-stat-pill__value">{formatCurrencyAmount(locale, summary.remaining)}</div>
          </div>
          <div className="customer-stat-pill">
            <div className="customer-stat-pill__label">{t('customer.debtNumber')}</div>
            <div className="customer-stat-pill__value">{summary.count}</div>
          </div>
          <div className="customer-stat-pill">
            <div className="customer-stat-pill__label">{t('customer.overdueBadge')}</div>
            <div className="customer-stat-pill__value">{summary.overdueCount}</div>
          </div>
          {actionsCount !== null && actionsCount.pendingClaims > 0 && (
            <div className="customer-stat-pill da-stat-extra">
              <div className="customer-stat-pill__label">{t('customer.debtActions.pendingStatLabel')}</div>
              <div className="customer-stat-pill__value">{actionsCount.pendingClaims}</div>
            </div>
          )}
        </div>
      )}

      <div className="customer-table-card">
        {loading ? (
          <p className="muted" style={{ padding: 24 }}>{t('common.loading')}</p>
        ) : rows.length === 0 ? (
          <CustomerEmptyState
            titleKey="customer.emptyDebtsTitle"
            hintKey="customer.emptyDebtsHint"
            iconClass="fa-scale-balanced"
          />
        ) : (
          <div className="table-wrap">
            <table className="customer-table">
              <thead>
                <tr>
                  <th>{t('customer.debtNumber')}</th>
                  <th>{t('customer.orderRef')}</th>
                  <th>{t('customer.debtOriginal')}</th>
                  <th>{t('customer.paid')}</th>
                  <th>{t('customer.remaining')}</th>
                  <th>{t('customer.due')}</th>
                  <th>{t('customer.debtStatus')}</th>
                  <th>{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((d) => {
                  const hasPendingClaim = pendingClaimsByDebt.has(d.id);
                  const hasAnsweredExpl = answeredExplByDebt.has(d.id);
                  const isPaid = d.status === 'PAID';

                  return (
                    <tr key={d.id}>
                      <td className="cell-strong">{d.debtNumber}</td>
                      <td>{d.orderNumber ?? '—'}</td>
                      <td className="cell-mono">{formatCurrencyAmount(locale, d.originalAmount)}</td>
                      <td className="cell-mono">{formatCurrencyAmount(locale, d.paidAmount)}</td>
                      <td className="cell-mono">{formatCurrencyAmount(locale, d.remainingAmount)}</td>
                      <td className="cell-mono">{d.dueDate ? formatDateLocale(locale, d.dueDate) : '—'}</td>
                      <td>
                        {d.isOverdue && (
                          <span className="badge badge-red" style={{ marginRight: 6 }}>
                            {t('customer.overdueBadge')}
                          </span>
                        )}
                        <span className={paymentBadgeClass(d.status, d.isOverdue)}>
                          {statusLabel(d.status)}
                        </span>
                        {hasPendingClaim && (
                          <span
                            className="da-badge pending-claim"
                            title={t('customer.debtActions.pendingClaimTooltip')}
                          >
                            <i className="fa-solid fa-clock" style={{ fontSize: 10, marginRight: 3 }} />
                            {t('customer.debtActions.pendingClaimBadge')}
                          </span>
                        )}
                        {hasAnsweredExpl && (
                          <span
                            className="da-badge answered"
                            title={t('customer.debtActions.answeredBadge')}
                          >
                            <i className="fa-solid fa-circle-check" style={{ fontSize: 10, marginRight: 3 }} />
                            {t('customer.debtActions.answeredBadge')}
                          </span>
                        )}
                      </td>
                      <td>
                        <div className="da-actions-cell">
                          <button
                            className="da-action-btn claim"
                            disabled={isPaid || hasPendingClaim}
                            title={
                              hasPendingClaim
                                ? t('customer.debtActions.pendingClaimTooltip')
                                : isPaid
                                ? t('customer.debtActions.alreadyPaidTooltip')
                                : t('customer.debtActions.iHavePaid')
                            }
                            onClick={() => setClaimTargetDebt(d)}
                          >
                            <i className="fa-solid fa-money-bill-wave" />
                            {t('customer.debtActions.iHavePaid')}
                          </button>
                          <button
                            className="da-action-btn explain"
                            title={t('customer.debtActions.askExplanation')}
                            onClick={() => setExplainTargetDebt(d)}
                          >
                            <i className="fa-solid fa-circle-question" />
                            {t('customer.debtActions.askExplanation')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
