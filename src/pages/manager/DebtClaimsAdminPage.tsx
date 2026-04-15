import { useCallback, useEffect, useRef, useState } from 'react';
import * as debtApi from '@/api/debtActionsApi';
import * as api from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import type { DebtExplanationResponse, PaymentClaimResponse } from '@/api/debtActionsTypes';
import type { UserResponse } from '@/api/types';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/i18n/I18nContext';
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

/* ─── Reject Modal ─── */
function RejectModal({
  claim,
  onClose,
  onDone,
}: {
  claim: PaymentClaimResponse;
  onClose: () => void;
  onDone: (msg: string) => void;
}) {
  const { t } = useI18n();
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reason.trim()) { setErr(t('debtClaims.rejectReasonLabel')); return; }
    setLoading(true);
    setErr('');
    try {
      await debtApi.rejectPaymentClaim(claim.id, reason.trim());
      onDone(t('debtClaims.rejectedMsg', { id: String(claim.id) }));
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
            <i className="fa-solid fa-ban" style={{ marginRight: 8, color: '#f87171' }} />
            {t('debtClaims.rejectModalTitle')}
          </h3>
          <button className="da-modal-close" onClick={onClose}><i className="fa-solid fa-xmark" /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="da-modal-body">
            {err && <p className="err" style={{ margin: '0 0 10px' }}>{err}</p>}
            <div className="da-modal-debt-summary">
              <strong>{claim.debtNumber}</strong> — {claim.customerName}<br />
              {t('debtClaims.rejectAmountLabel')} : <strong>RF {Number(claim.claimedAmount).toLocaleString('fr-FR')}</strong>
            </div>
            <div className="da-form-group">
              <label>{t('debtClaims.rejectReasonLabel')}</label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                required
                placeholder={t('debtClaims.rejectPlaceholder')}
              />
            </div>
          </div>
          <div className="da-modal-footer">
            <button type="button" className="da-btn-cancel" onClick={onClose}>
              {t('customer.debtActions.cancel')}
            </button>
            <button type="submit" className="da-btn-submit da-btn-danger" disabled={loading}>
              {loading ? t('customer.debtActions.sending') : t('debtClaims.confirmRejectBtn')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ─── Answer Modal ─── */
function AnswerModal({
  request,
  onClose,
  onDone,
}: {
  request: DebtExplanationResponse;
  onClose: () => void;
  onDone: (msg: string) => void;
}) {
  const { t } = useI18n();
  const [response, setResponse] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!response.trim()) { setErr(t('debtClaims.answerLabel')); return; }
    setLoading(true);
    setErr('');
    try {
      await debtApi.answerExplanation(request.id, response.trim());
      onDone(t('debtClaims.answeredMsg'));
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
            <i className="fa-solid fa-reply" style={{ marginRight: 8, color: 'var(--green-400)' }} />
            {t('debtClaims.answerModalTitle')}
          </h3>
          <button className="da-modal-close" onClick={onClose}><i className="fa-solid fa-xmark" /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="da-modal-body">
            {err && <p className="err" style={{ margin: '0 0 10px' }}>{err}</p>}
            <div className="da-modal-debt-summary">
              <strong>{request.debtNumber}</strong> — {request.customerName}<br />
              {t('debtClaims.answerReasonLabel')} : <strong>{request.reasonType}</strong><br />
              <span style={{ color: 'var(--text2)' }}>{request.explanation}</span>
            </div>
            <div className="da-form-group">
              <label>{t('debtClaims.answerLabel')}</label>
              <textarea
                value={response}
                onChange={(e) => setResponse(e.target.value)}
                rows={4}
                required
                placeholder={t('debtClaims.replyPlaceholder')}
              />
            </div>
          </div>
          <div className="da-modal-footer">
            <button type="button" className="da-btn-cancel" onClick={onClose}>
              {t('customer.debtActions.cancel')}
            </button>
            <button type="submit" className="da-btn-submit" disabled={loading}>
              {loading ? t('customer.debtActions.sending') : t('debtClaims.sendAnswerBtn')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ─── Assign Select ─── */
function AssignSelect({
  managers,
  currentId,
  onAssign,
  placeholder,
}: {
  managers: UserResponse[];
  currentId?: number | null;
  onAssign: (managerId: number) => void;
  placeholder: string;
}) {
  return (
    <div className="da-assign-row">
      <select
        className="da-assign-select"
        value={currentId ?? ''}
        onChange={(e) => { if (e.target.value) onAssign(Number(e.target.value)); }}
      >
        <option value="">{placeholder}</option>
        {managers.map((m) => (
          <option key={m.id} value={m.id}>{m.firstName} {m.lastName}</option>
        ))}
      </select>
    </div>
  );
}

/* ─── Payment Claims Section ─── */
function PaymentClaimsSection({
  claims,
  managers,
  onRefresh,
  pushToast,
}: {
  claims: PaymentClaimResponse[];
  managers: UserResponse[];
  onRefresh: () => void;
  pushToast: (msg: string, type?: 'success' | 'error') => void;
}) {
  const { t } = useI18n();
  const [rejectTarget, setRejectTarget] = useState<PaymentClaimResponse | null>(null);
  const [approving, setApproving] = useState<number | null>(null);

  async function handleApprove(claim: PaymentClaimResponse) {
    const amtStr = Number(claim.claimedAmount).toLocaleString('fr-FR');
    if (!confirm(t('debtClaims.approveConfirmMsg', { amount: amtStr, debtNumber: claim.debtNumber }))) return;
    setApproving(claim.id);
    try {
      await debtApi.approvePaymentClaim(claim.id);
      pushToast(t('debtClaims.approvedMsg', { amount: amtStr, debtNumber: claim.debtNumber }), 'success');
      onRefresh();
    } catch (e) {
      pushToast(apiErrorMessage(e), 'error');
    } finally {
      setApproving(null);
    }
  }

  async function handleAssign(claimId: number, managerId: number) {
    try {
      await debtApi.assignPaymentClaim(claimId, managerId);
      pushToast(t('debtClaims.assignedMsg'), 'success');
      onRefresh();
    } catch (e) {
      pushToast(apiErrorMessage(e), 'error');
    }
  }

  if (claims.length === 0) {
    return (
      <div className="da-empty">
        <i className="fa-solid fa-circle-check" />
        {t('debtClaims.noPendingClaims')}
      </div>
    );
  }

  return (
    <>
      {rejectTarget && (
        <RejectModal
          claim={rejectTarget}
          onClose={() => setRejectTarget(null)}
          onDone={(msg) => { pushToast(msg, 'success'); onRefresh(); }}
        />
      )}
      <div className="table-wrap">
        <table className="customer-table">
          <thead>
            <tr>
              <th>{t('debtClaims.customerCol')}</th>
              <th>{t('debtClaims.debtCol')}</th>
              <th>{t('debtClaims.orderCol')}</th>
              <th>{t('debtClaims.amountCol')}</th>
              <th>{t('debtClaims.methodCol')}</th>
              <th>{t('debtClaims.referenceCol')}</th>
              <th>{t('debtClaims.dateCol')}</th>
              <th>{t('debtClaims.assignedCol')}</th>
              <th>{t('debtClaims.actionsCol')}</th>
            </tr>
          </thead>
          <tbody>
            {claims.map((c) => (
              <tr key={c.id}>
                <td>
                  <div style={{ fontWeight: 600 }}>{c.customerName}</div>
                  <div style={{ fontSize: 12, color: 'var(--text3)' }}>{c.customerEmail}</div>
                </td>
                <td className="cell-strong">{c.debtNumber}</td>
                <td>{c.orderNumber ?? '—'}</td>
                <td className="cell-mono" style={{ color: 'var(--green-400)', fontWeight: 700 }}>
                  RF {Number(c.claimedAmount).toLocaleString('fr-FR')}
                </td>
                <td>
                  <span className="badge badge-blue">{c.paymentMethod}</span>
                </td>
                <td style={{ fontSize: 13 }}>{c.reference ?? '—'}</td>
                <td style={{ fontSize: 13 }}>{c.paymentDate ?? '—'}</td>
                <td>
                  <AssignSelect
                    managers={managers}
                    currentId={c.assignedToId}
                    onAssign={(mid) => handleAssign(c.id, mid)}
                    placeholder={t('debtClaims.assignTo')}
                  />
                  {c.assignedToName && (
                    <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>{c.assignedToName}</div>
                  )}
                </td>
                <td>
                  <div className="da-actions-cell">
                    <button
                      className="da-action-btn approve"
                      disabled={approving === c.id}
                      onClick={() => handleApprove(c)}
                    >
                      <i className="fa-solid fa-check" />
                      {t('debtClaims.approveBtn')}
                    </button>
                    <button
                      className="da-action-btn reject"
                      onClick={() => setRejectTarget(c)}
                    >
                      <i className="fa-solid fa-ban" />
                      {t('debtClaims.rejectBtn')}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/* ─── Explanation Requests Section ─── */
function ExplanationsSection({
  requests,
  managers,
  onRefresh,
  pushToast,
}: {
  requests: DebtExplanationResponse[];
  managers: UserResponse[];
  onRefresh: () => void;
  pushToast: (msg: string, type?: 'success' | 'error') => void;
}) {
  const { t } = useI18n();
  const [answerTarget, setAnswerTarget] = useState<DebtExplanationResponse | null>(null);

  async function handleAssign(reqId: number, managerId: number) {
    try {
      await debtApi.assignExplanation(reqId, managerId);
      pushToast(t('debtClaims.assignedMsg'), 'success');
      onRefresh();
    } catch (e) {
      pushToast(apiErrorMessage(e), 'error');
    }
  }

  if (requests.length === 0) {
    return (
      <div className="da-empty">
        <i className="fa-solid fa-circle-check" />
        {t('debtClaims.noPendingExplanations')}
      </div>
    );
  }

  return (
    <>
      {answerTarget && (
        <AnswerModal
          request={answerTarget}
          onClose={() => setAnswerTarget(null)}
          onDone={(msg) => { pushToast(msg, 'success'); onRefresh(); }}
        />
      )}
      <div className="table-wrap">
        <table className="customer-table">
          <thead>
            <tr>
              <th>{t('debtClaims.customerCol')}</th>
              <th>{t('debtClaims.debtCol')}</th>
              <th>{t('debtClaims.reasonCol')}</th>
              <th>{t('debtClaims.explanationCol')}</th>
              <th>{t('debtClaims.dateSubmittedCol')}</th>
              <th>{t('debtClaims.assignedCol')}</th>
              <th>{t('debtClaims.actionsCol')}</th>
            </tr>
          </thead>
          <tbody>
            {requests.map((r) => (
              <tr key={r.id}>
                <td>
                  <div style={{ fontWeight: 600 }}>{r.customerName}</div>
                  <div style={{ fontSize: 12, color: 'var(--text3)' }}>{r.customerEmail}</div>
                </td>
                <td className="cell-strong">{r.debtNumber}</td>
                <td>
                  <span className="badge badge-yellow"
                    style={{ whiteSpace: 'normal', textAlign: 'left', display: 'inline-block' }}>
                    {r.reasonType}
                  </span>
                </td>
                <td style={{ fontSize: 13, maxWidth: 240 }}>
                  <span title={r.explanation}>
                    {r.explanation.length > 100 ? r.explanation.slice(0, 100) + '…' : r.explanation}
                  </span>
                </td>
                <td style={{ fontSize: 13 }}>
                  {r.createdAt ? new Date(r.createdAt).toLocaleDateString('fr-FR') : '—'}
                </td>
                <td>
                  <AssignSelect
                    managers={managers}
                    currentId={r.assignedToId}
                    onAssign={(mid) => handleAssign(r.id, mid)}
                    placeholder={t('debtClaims.assignTo')}
                  />
                  {r.assignedToName && (
                    <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 2 }}>{r.assignedToName}</div>
                  )}
                </td>
                <td>
                  <button
                    className="da-action-btn answer"
                    onClick={() => setAnswerTarget(r)}
                  >
                    <i className="fa-solid fa-reply" />
                    {t('debtClaims.answerBtn')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/* ─── Main Admin Page ─── */
type Tab = 'claims' | 'explanations';

export function DebtClaimsAdminPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>('claims');
  const [claims, setClaims] = useState<PaymentClaimResponse[]>([]);
  const [explanations, setExplanations] = useState<DebtExplanationResponse[]>([]);
  const [managers, setManagers] = useState<UserResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const { toasts, push: pushToast } = useToast();

  const isAdmin = user?.role === 'ADMIN';
  const isManager = user?.role === 'MANAGER';

  const load = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const [cls, expls] = await Promise.all(
        isAdmin
          ? [
              debtApi.listPendingPaymentClaims(),
              debtApi.listPendingExplanations(),
            ]
          : [
              debtApi.listClaimsAssignedToMe(),
              debtApi.listExplanationsAssignedToMe(),
            ],
      );
      setClaims(cls);
      setExplanations(expls);

      if (isAdmin) {
        try {
          const mgrs = await api.listUsers({ role: 'MANAGER', size: 200 });
          setManagers(mgrs.content ?? []);
        } catch {
          setManagers([]);
        }
      }
    } catch (e) {
      setErr(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [isAdmin, isManager]);

  useEffect(() => { load(); }, [load]);

  return (
    <div>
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

      <div className="page-header">
        <div className="page-title">
          <h1>
            <i className="fa-solid fa-inbox" style={{ marginRight: 10, color: 'var(--green-400)' }} />
            {t('debtClaims.pageTitle')}
          </h1>
        </div>
      </div>

      {err && <p className="err">{err}</p>}

      <div className="customer-table-card">
        <div style={{ padding: '16px 20px 0' }}>
          <div className="da-tab-bar">
            <button
              className={`da-tab${tab === 'claims' ? ' active' : ''}`}
              onClick={() => setTab('claims')}
            >
              <i className="fa-solid fa-money-bill-wave" style={{ marginRight: 6 }} />
              {t('debtClaims.tabClaims')}
              {claims.length > 0 && (
                <span style={{
                  marginLeft: 8,
                  background: 'rgba(250,204,21,0.15)',
                  color: '#fbbf24',
                  borderRadius: 99,
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 8px',
                }}>
                  {claims.length}
                </span>
              )}
            </button>
            <button
              className={`da-tab${tab === 'explanations' ? ' active' : ''}`}
              onClick={() => setTab('explanations')}
            >
              <i className="fa-solid fa-circle-question" style={{ marginRight: 6 }} />
              {t('debtClaims.tabExplanations')}
              {explanations.length > 0 && (
                <span style={{
                  marginLeft: 8,
                  background: 'rgba(59,130,246,0.15)',
                  color: '#60a5fa',
                  borderRadius: 99,
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 8px',
                }}>
                  {explanations.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {loading ? (
          <p className="muted" style={{ padding: 24 }}>{t('debtClaims.loading')}</p>
        ) : tab === 'claims' ? (
          <PaymentClaimsSection
            claims={claims}
            managers={managers}
            onRefresh={load}
            pushToast={pushToast}
          />
        ) : (
          <ExplanationsSection
            requests={explanations}
            managers={managers}
            onRefresh={load}
            pushToast={pushToast}
          />
        )}
      </div>
    </div>
  );
}
