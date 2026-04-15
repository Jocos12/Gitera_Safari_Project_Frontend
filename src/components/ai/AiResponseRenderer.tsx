import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '@/api/api';
import type {
  CustomerResolveResponse,
  OrderResolveResponse,
  SupplierResolveResponse,
} from '@/api/types';
import { apiErrorMessage } from '@/api/client';

const CODE_RE =
  /\b(Client [A-Z]|Commande #\d+|CUSTOMER_\d{3}|SUPPLIER_\d{3}|ORDER_\d{3})\b/g;

function formatBoldSegments(line: string): React.ReactNode {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    return <span key={i}>{part}</span>;
  });
}

function renderLine(line: string, idx: number) {
  const alert =
    /^(ALERT:|⚠|URGENT|Overdue|CRITICAL)/i.test(line.trim()) || /\boverdue\b/i.test(line);
  const rec = /^(RECOMMENDATION:|✓|RECOMMEND)/i.test(line.trim());
  const body = formatBoldSegments(line);
  return (
    <p
      key={idx}
      className={alert ? 'ai-line ai-line-alert' : rec ? 'ai-line ai-line-rec' : 'ai-line'}
    >
      {body}
    </p>
  );
}

function renderTextBlock(text: string) {
  const lines = text.split('\n');
  return lines.map((line, idx) => renderLine(line, idx));
}

type CodeKind = 'CUSTOMER' | 'SUPPLIER' | 'ORDER';

function kindFromCode(code: string): CodeKind {
  if (code.startsWith('Client')) return 'CUSTOMER';
  if (code.startsWith('CUSTOMER')) return 'CUSTOMER';
  if (code.startsWith('SUPPLIER')) return 'SUPPLIER';
  if (code.startsWith('Commande')) return 'ORDER';
  return 'ORDER';
}

type PopupState =
  | {
      kind: CodeKind;
      code: string;
      loading: true;
    }
  | {
      kind: CodeKind;
      code: string;
      loading: false;
      error?: string;
      customer?: CustomerResolveResponse;
      supplier?: SupplierResolveResponse;
      order?: OrderResolveResponse;
    };

export function AiResponseRenderer({ text, sessionId }: { text: string; sessionId: string | null }) {
  const [popup, setPopup] = useState<PopupState | null>(null);

  const openResolve = useCallback(
    async (kind: CodeKind, code: string) => {
      if (!sessionId) return;
      setPopup({ kind, code, loading: true });
      try {
        if (kind === 'CUSTOMER') {
          const customer = await api.resolveAiCustomer(code, sessionId);
          setPopup({ kind, code, loading: false, customer });
        } else if (kind === 'SUPPLIER') {
          const supplier = await api.resolveAiSupplier(code, sessionId);
          setPopup({ kind, code, loading: false, supplier });
        } else {
          const order = await api.resolveAiOrder(code, sessionId);
          setPopup({ kind, code, loading: false, order });
        }
      } catch (e) {
        setPopup({
          kind,
          code,
          loading: false,
          error: apiErrorMessage(e),
        });
      }
    },
    [sessionId],
  );

  if (!sessionId) {
    return <div className="ai-formatted-response">{renderTextBlock(text)}</div>;
  }

  const parts: React.ReactNode[] = [];
  let last = 0;
  const re = new RegExp(CODE_RE.source, 'g');
  let m: RegExpExecArray | null;
  let key = 0;
  let any = false;
  while ((m = re.exec(text)) !== null) {
    any = true;
    if (m.index > last) {
      parts.push(
        <div key={`t-${key++}`} className="ai-fragment">
          {renderTextBlock(text.slice(last, m.index))}
        </div>,
      );
    }
    const code = m[1];
    const kind = kindFromCode(code);
    const chipClass =
      kind === 'CUSTOMER' ? 'code-chip--customer' : kind === 'SUPPLIER' ? 'code-chip--supplier' : 'code-chip--order';
    parts.push(
      <button
        key={`c-${key++}`}
        type="button"
        className={`code-chip ${chipClass}`}
        title="Local details (not sent to AI)"
        onClick={() => void openResolve(kind, code)}
      >
        {kind === 'CUSTOMER' && <span aria-hidden>👤 </span>}
        {kind === 'SUPPLIER' && <span aria-hidden>🏭 </span>}
        {kind === 'ORDER' && <span aria-hidden>📦 </span>}
        {code}
        <span className="code-chip__arrow" aria-hidden>
          →
        </span>
      </button>,
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) {
    parts.push(
      <div key={`t-${key++}`} className="ai-fragment">
        {renderTextBlock(text.slice(last))}
      </div>,
    );
  }

  if (!any) {
    return <div className="ai-formatted-response">{renderTextBlock(text)}</div>;
  }

  return (
    <div className="ai-response ai-response--codes">
      <div className="ai-formatted-response ai-response__text ai-response__mixed">{parts}</div>
      {popup && (
        <div className="resolve-overlay" role="presentation" onClick={() => setPopup(null)}>
          <div
            className="resolve-popup"
            role="dialog"
            aria-modal="true"
            aria-labelledby="resolve-popup-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="resolve-popup__header">
              <span className="resolve-popup__icon" aria-hidden>
                {popup.kind === 'CUSTOMER' && '👤'}
                {popup.kind === 'SUPPLIER' && '🏭'}
                {popup.kind === 'ORDER' && '📦'}
              </span>
              <div>
                <h3 id="resolve-popup-title" className="resolve-popup__title">
                  {popup.kind === 'CUSTOMER' && 'Customer'}
                  {popup.kind === 'SUPPLIER' && 'Supplier'}
                  {popup.kind === 'ORDER' && 'Order'}
                </h3>
                <span className="resolve-popup__code">{popup.code}</span>
              </div>
              <span className="resolve-popup__privacy">🔒 Local only</span>
              <button type="button" className="resolve-popup__close" onClick={() => setPopup(null)} aria-label="Close">
                ✕
              </button>
            </div>
            <div className="resolve-popup__body">
              {popup.loading && <p className="muted">Loading…</p>}
              {!popup.loading && popup.error && <p className="err">{popup.error}</p>}
              {!popup.loading && !popup.error && popup.kind === 'CUSTOMER' && popup.customer && (
                <CustomerBlock c={popup.customer} />
              )}
              {!popup.loading && !popup.error && popup.kind === 'SUPPLIER' && popup.supplier && (
                <SupplierBlock s={popup.supplier} />
              )}
              {!popup.loading && !popup.error && popup.kind === 'ORDER' && popup.order && <OrderBlock o={popup.order} />}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function money(v: string | number | null | undefined) {
  if (v == null) return '—';
  const n = typeof v === 'number' ? v : Number(v);
  if (Number.isFinite(n)) return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return String(v);
}

function CustomerBlock({ c }: { c: CustomerResolveResponse }) {
  return (
    <div className="resolve-details">
      <div className="resolve-details__name">{c.fullName}</div>
      <div className="resolve-details__grid">
        <div className="resolve-detail-row">
          <span>Email</span> {c.email ?? '—'}
        </div>
        <div className="resolve-detail-row">
          <span>Phone</span> {c.phone ?? '—'}
        </div>
        <div className="resolve-detail-row">
          <span>TIN</span> {c.tinNumber ?? '—'}
        </div>
        <div className="resolve-detail-row">
          <span>Address</span> {c.address ?? '—'}
        </div>
      </div>
      <div className="resolve-details__stats">
        <div className="resolve-stat">
          <span>Orders</span> <b>{c.totalOrders}</b>
        </div>
        <div className="resolve-stat">
          <span>Spent</span> <b>{money(c.totalSpent)} RWF</b>
        </div>
        <div className="resolve-stat">
          <span>Debt</span> <b>{money(c.totalDebt)} RWF</b>
        </div>
      </div>
      <p className="muted" style={{ marginTop: 8 }}>
        Status: {c.status ?? '—'}
        {c.lastOrderDate ? ` · Last order: ${new Date(c.lastOrderDate).toLocaleString()}` : ''}
      </p>
      {c.profileUrl && (
        <Link to={c.profileUrl} className="btn-view-profile">
          Open in app →
        </Link>
      )}
    </div>
  );
}

function SupplierBlock({ s }: { s: SupplierResolveResponse }) {
  return (
    <div className="resolve-details">
      <div className="resolve-details__name">{s.name}</div>
      <div className="resolve-details__grid">
        <div className="resolve-detail-row">
          <span>Contact</span> {s.contactPerson ?? '—'}
        </div>
        <div className="resolve-detail-row">
          <span>Email</span> {s.email ?? '—'}
        </div>
        <div className="resolve-detail-row">
          <span>Phone</span> {s.phone ?? '—'}
        </div>
        <div className="resolve-detail-row">
          <span>Region</span> {s.region ?? '—'}
        </div>
        <div className="resolve-detail-row">
          <span>Certification</span> {s.certificationStatus ?? '—'}
        </div>
      </div>
      <div className="resolve-details__stats">
        <div className="resolve-stat">
          <span>Batches</span> <b>{s.totalBatchesSupplied}</b>
        </div>
        <div className="resolve-stat">
          <span>Volume</span> <b>{money(s.totalVolumeSupplied)}</b>
        </div>
        <div className="resolve-stat">
          <span>On-time</span> <b>{s.onTimeDeliveryRate != null ? `${s.onTimeDeliveryRate}%` : '—'}</b>
        </div>
      </div>
      {s.rating != null && (
        <p className="muted">
          Rating: {String(s.rating)} / 5
        </p>
      )}
      {s.profileUrl && (
        <Link to={s.profileUrl} className="btn-view-profile">
          Open suppliers →
        </Link>
      )}
    </div>
  );
}

function OrderBlock({ o }: { o: OrderResolveResponse }) {
  return (
    <div className="resolve-details">
      <div className="resolve-details__name">
        {o.realRef}{' '}
        <span className="badge badge-gray">{o.status ?? '—'}</span>
      </div>
      <div className="resolve-detail-row">
        <span>Customer</span> {o.customerName ?? '—'}
      </div>
      <div className="resolve-details__amounts">
        <div>
          Total <strong>{money(o.grandTotal)} RWF</strong>
        </div>
        <div>
          Paid <strong>{money(o.paidAmount)} RWF</strong>
        </div>
        <div>
          Remaining <strong>{money(o.remainingAmount)} RWF</strong>
        </div>
      </div>
      {o.createdAt && <p className="muted">{new Date(o.createdAt).toLocaleString()}</p>}
      {o.profileUrl && (
        <Link to={o.profileUrl} className="btn-view-profile">
          View order →
        </Link>
      )}
    </div>
  );
}
