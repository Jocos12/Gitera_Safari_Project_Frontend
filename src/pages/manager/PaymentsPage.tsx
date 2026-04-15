import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { isAxiosError } from 'axios';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import * as api from '@/api/api';
import type {
  CreatePaymentRequest,
  OrderResponse,
  PaymentAnalyticsResponse,
  PaymentEditContextResponse,
  PaymentEditLogResponse,
  PaymentEditRequestResponse,
  PaymentMethod,
  PaymentMethodStatusRow,
  PaymentResponse,
  PaymentStatus,
} from '@/api/types';
import { apiErrorMessage } from '@/api/client';
import { BankNameField } from '@/components/payments/BankNameField';
import { ModalAlertBanner } from '@/components/modal/ModalAlertBanner';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/i18n/I18nContext';
import { ManagerPerm } from '@/components/permissions/ManagerPerm';
import '@/styles/suppliers.css';
import '@/styles/inventory.css';

const PAGE_SIZE = 25;
const ALL_TX_PAGE_SIZE = 500;

function orderRemainingBalance(o: OrderResponse): number {
  const total = Number(o.totalAmount ?? 0);
  const paid = Number(o.paidAmount ?? 0);
  return Math.max(0, total - paid);
}

function transactionRowVisual(p: PaymentResponse): { rowBg: string; accent: string } {
  const status = p.paymentStatus ?? '';
  const rem = numLike(p.orderRemainingAmount);
  if (status === 'OVERDUE') return { rowBg: 'rgba(239, 68, 68, 0.09)', accent: '#dc2626' };
  if (status === 'PENDING') return { rowBg: 'rgba(37, 99, 235, 0.08)', accent: '#2563eb' };
  if (status === 'UNPAID' || status === 'PARTIALLY_PAID') return { rowBg: 'rgba(245, 158, 11, 0.12)', accent: '#ea580c' };
  if (rem <= 1e-6) return { rowBg: 'rgba(34, 197, 94, 0.1)', accent: '#16a34a' };
  return { rowBg: 'rgba(148, 163, 184, 0.1)', accent: '#64748b' };
}

function formatRwf(n: string | number | null | undefined): string {
  if (n == null || n === '') return '—';
  const v = typeof n === 'number' ? n : Number(String(n).replace(/,/g, ''));
  if (!Number.isFinite(v)) return String(n);
  return `${v.toLocaleString('fr-FR')} RWF`;
}

function generateTransactionRef(method: PaymentMethod): string {
  const date = new Date();
  const ymd = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
  const rand = Math.floor(10000 + Math.random() * 90000);
  const prefix: Partial<Record<PaymentMethod, string>> = {
    CASH: 'CSH',
    BANK_TRANSFER: 'TRF',
    MOBILE_MONEY: 'MOM',
    CHEQUE: 'CHQ',
    CREDIT: 'CRD',
  };
  return `${(method && prefix[method]) || 'PAY'}-${ymd}-${rand}`;
}

function parseAmountInput(s: string): number | null {
  const v = parseFloat(s.replace(',', '.'));
  return Number.isFinite(v) ? v : null;
}

function numLike(v: string | number | null | undefined): number {
  if (v == null || v === '') return 0;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/,/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function tooltipRwf(v: unknown): string {
  const raw = Array.isArray(v) ? v[0] : v;
  return formatRwf(numLike(raw as string | number | null | undefined));
}

function formatAuditDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const PAYMENT_EDIT_SNAPSHOT_KEYS = [
  'transactionReference',
  'mobileNumber',
  'bankName',
  'bankTransactionId',
  'notes',
] as const;

function paymentEditFieldLabel(t: (key: string) => string, key: string): string {
  const map: Record<string, string> = {
    transactionReference: 'orderDetail.referenceLabel',
    mobileNumber: 'orderDetail.phoneLabel',
    bankName: 'orderDetail.bankNameLabel',
    bankTransactionId: 'payments.bankTxnId',
    notes: 'orderDetail.notesLabel',
  };
  const i18nKey = map[key];
  return i18nKey ? t(i18nKey) : key;
}

function tryParsePaymentEditSnapshot(raw: string | null | undefined): { ok: true; data: Record<string, string> } | { ok: false } {
  if (!raw?.trim()) {
    const empty: Record<string, string> = {};
    for (const k of PAYMENT_EDIT_SNAPSHOT_KEYS) empty[k] = '';
    return { ok: true, data: empty };
  }
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    if (!o || typeof o !== 'object') return { ok: false };
    const data: Record<string, string> = {};
    for (const k of PAYMENT_EDIT_SNAPSHOT_KEYS) {
      const v = o[k];
      data[k] = v == null ? '' : String(v);
    }
    return { ok: true, data };
  } catch {
    return { ok: false };
  }
}

function displayEditFieldValue(v: string): string {
  return v === '' ? '—' : v;
}

/** Human-readable before/after for payment edit audit JSON. */
function PaymentEditDiffVisual({
  oldValuesJson,
  newValuesJson,
  t,
}: {
  oldValuesJson: string | null | undefined;
  newValuesJson: string | null | undefined;
  t: (key: string) => string;
}) {
  const po = tryParsePaymentEditSnapshot(oldValuesJson);
  const pn = tryParsePaymentEditSnapshot(newValuesJson);
  if (!po.ok || !pn.ok) {
    return (
      <pre
        style={{
          margin: '10px 0 0',
          fontSize: 11,
          lineHeight: 1.45,
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
          maxHeight: 140,
          overflow: 'auto',
          background: 'rgba(255,255,255,0.85)',
          padding: 12,
          borderRadius: 10,
          border: '1px solid rgba(148, 163, 184, 0.45)',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          color: '#334155',
        }}
      >
        <span style={{ fontSize: 10, fontWeight: 700, color: '#64748b', display: 'block', marginBottom: 6 }}>
          {t('payments.editDiffRawFallback')}
        </span>
        {oldValuesJson ?? '{}'}
        {'\n\n→\n\n'}
        {newValuesJson ?? '{}'}
      </pre>
    );
  }

  const rows = PAYMENT_EDIT_SNAPSHOT_KEYS.map((key) => {
    const before = po.data[key] ?? '';
    const after = pn.data[key] ?? '';
    return { key, before, after, changed: before !== after };
  });

  return (
    <div
      style={{
        marginTop: 12,
        borderRadius: 12,
        border: '1px solid rgba(148, 163, 184, 0.35)',
        overflow: 'hidden',
        background: 'rgba(255, 255, 255, 0.92)',
        boxShadow: '0 1px 2px rgba(15, 23, 42, 0.04)',
      }}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(120px, 1.1fr) minmax(0, 1fr) minmax(0, 1fr)',
          gap: 0,
          fontSize: 11,
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
          color: '#64748b',
          background: 'linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%)',
          borderBottom: '1px solid rgba(148, 163, 184, 0.35)',
        }}
      >
        <div style={{ padding: '10px 12px' }}>{t('payments.editDiffField')}</div>
        <div style={{ padding: '10px 12px', borderLeft: '1px solid rgba(148, 163, 184, 0.25)' }}>
          {t('payments.editDiffBefore')}
        </div>
        <div style={{ padding: '10px 12px', borderLeft: '1px solid rgba(148, 163, 184, 0.25)' }}>
          {t('payments.editDiffAfter')}
        </div>
      </div>
      {rows.map(({ key, before, after, changed }, idx) => (
        <div
          key={key}
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(120px, 1.1fr) minmax(0, 1fr) minmax(0, 1fr)',
            gap: 0,
            alignItems: 'stretch',
            fontSize: 13,
            lineHeight: 1.45,
            borderBottom: idx < rows.length - 1 ? '1px solid rgba(241, 245, 249, 0.9)' : undefined,
            background: changed ? 'linear-gradient(90deg, rgba(251, 191, 36, 0.12) 0%, rgba(254, 243, 199, 0.35) 55%, rgba(255,255,255,0.5) 100%)' : 'transparent',
            boxShadow: changed ? 'inset 3px 0 0 0 #d97706' : 'none',
          }}
        >
          <div
            style={{
              padding: '11px 12px',
              fontWeight: changed ? 700 : 600,
              color: changed ? '#92400e' : '#334155',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <span>{paymentEditFieldLabel(t, key)}</span>
            {changed ? (
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  color: '#b45309',
                  width: 'fit-content',
                  padding: '2px 8px',
                  borderRadius: 999,
                  background: 'rgba(251, 191, 36, 0.35)',
                }}
              >
                {t('payments.editDiffChanged')}
              </span>
            ) : null}
          </div>
          <div
            style={{
              padding: '11px 12px',
              borderLeft: '1px solid rgba(241, 245, 249, 0.95)',
              wordBreak: 'break-word',
              color: changed ? '#78350f' : '#64748b',
              fontFamily: changed
                ? 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
                : 'inherit',
              fontSize: changed ? 12.5 : 13,
              textDecoration: changed ? 'line-through' : undefined,
              opacity: changed ? 0.92 : 1,
            }}
          >
            {displayEditFieldValue(before)}
          </div>
          <div
            style={{
              padding: '11px 12px',
              borderLeft: '1px solid rgba(241, 245, 249, 0.95)',
              wordBreak: 'break-word',
              color: changed ? '#166534' : '#64748b',
              fontWeight: changed ? 600 : 400,
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
              fontSize: changed ? 12.5 : 13,
              background: changed ? 'rgba(34, 197, 94, 0.08)' : 'transparent',
            }}
          >
            {displayEditFieldValue(after)}
          </div>
        </div>
      ))}
    </div>
  );
}

function normalizeRwMobileDigits(raw: string): string {
  let s = raw.trim().replace(/\s+/g, '');
  if (s.startsWith('+250')) s = s.slice(4);
  else if (s.startsWith('250') && s.length >= 12) s = s.slice(3);
  return s.replace(/\D/g, '');
}

function payStatusBadgeClass(s: PaymentStatus | string | undefined): string {
  switch (s) {
    case 'PAID':
      return 'badge badge-green';
    case 'PARTIALLY_PAID':
      return 'badge badge-blue';
    case 'UNPAID':
      return 'badge badge-gray';
    case 'OVERDUE':
      return 'badge badge-red';
    case 'CANCELLED':
      return 'badge';
    case 'REFUNDED':
      return 'badge';
    case 'PENDING':
    default:
      return 'badge badge-yellow';
  }
}

/** Stored / API values only — no aliases (MOBILE_NUMBER / BANK) to avoid filter param errors. */
const CANONICAL_PAYMENT_METHODS: PaymentMethod[] = ['CASH', 'MOBILE_MONEY', 'BANK_TRANSFER', 'CHEQUE', 'CREDIT'];

const METHOD_COLOR: Record<string, string> = {
  CASH: '#15803d',
  MOBILE_MONEY: '#2563eb',
  BANK_TRANSFER: '#7c3aed',
  CHEQUE: '#ea580c',
  CREDIT: '#64748b',
};

function paymentMethodDisplay(t: (key: string) => string, method: string | null | undefined): string {
  if (!method) return '—';
  const key = `payments.methodLabels.${method}`;
  const s = t(key);
  return s !== key ? s : method;
}

const STATUS_STACK_COLORS = ['#166534', '#ca8a04', '#2563eb', '#b91c1c', '#64748b', '#7c3aed', '#0d9488'];

function methodFill(method: string): string {
  return METHOD_COLOR[method] ?? '#94a3b8';
}

function buildMethodStatusStack(rows: PaymentMethodStatusRow[]): { data: Record<string, string | number>[]; statuses: string[] } {
  const methodSet = new Set<string>();
  const statusSet = new Set<string>();
  rows.forEach((r) => {
    methodSet.add(r.paymentMethod);
    statusSet.add(r.paymentStatus);
  });
  const methods = [...methodSet].sort();
  const statuses = [...statusSet].sort();
  const map = new Map<string, number>();
  rows.forEach((r) => {
    map.set(`${r.paymentMethod}|${r.paymentStatus}`, numLike(r.totalAmount));
  });
  const data = methods.map((m) => {
    const row: Record<string, string | number> = { name: m };
    statuses.forEach((s) => {
      row[s] = map.get(`${m}|${s}`) ?? 0;
    });
    return row;
  });
  return { data, statuses };
}
const STATUSES: PaymentStatus[] = [
  'PENDING',
  'UNPAID',
  'PARTIALLY_PAID',
  'PAID',
  'OVERDUE',
  'REFUNDED',
  'CANCELLED',
];

export function PaymentsPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const isManager = user?.role === 'MANAGER';
  const [searchParams, setSearchParams] = useSearchParams();
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState<PaymentMethod | ''>('');
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | ''>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [rows, setRows] = useState<PaymentResponse[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [err, setErr] = useState('');
  const [toast, setToast] = useState('');
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderPick, setOrderPick] = useState<OrderResponse | null>(null);
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [createModalError, setCreateModalError] = useState('');
  const [createSuccess, setCreateSuccess] = useState<PaymentResponse | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [editPay, setEditPay] = useState<PaymentResponse | null>(null);
  const [editModalError, setEditModalError] = useState('');
  const [editContext, setEditContext] = useState<PaymentEditContextResponse | null>(null);
  const [editContextLoading, setEditContextLoading] = useState(false);
  const [editReason, setEditReason] = useState('');
  const [managerRequestReason, setManagerRequestReason] = useState('');
  const [pendingEditRequests, setPendingEditRequests] = useState<PaymentEditRequestResponse[]>([]);
  const [pendingEditLoading, setPendingEditLoading] = useState(false);
  const [processingEditRequestId, setProcessingEditRequestId] = useState<number | null>(null);
  const [viewEditLogs, setViewEditLogs] = useState<PaymentEditLogResponse[]>([]);
  const [viewEditLogsLoading, setViewEditLogsLoading] = useState(false);
  const [viewEditLogsErr, setViewEditLogsErr] = useState('');
  const clientIdempotencyKeyRef = useRef('');
  const [editForm, setEditForm] = useState({
    transactionReference: '',
    mobileNumber: '',
    bankName: '',
    bankTransactionId: '',
    notes: '',
  });
  const [payForm, setPayForm] = useState({
    amount: '',
    paymentMethod: 'CASH' as PaymentMethod,
    transactionReference: '',
    mobileNumber: '',
    bankName: '',
    bankTransactionId: '',
    notes: '',
  });
  const [bankNameFieldResetKey, setBankNameFieldResetKey] = useState(0);

  const [view, setView] = useState<PaymentResponse | null>(null);

  const [includeSettledOrdersInPicker, setIncludeSettledOrdersInPicker] = useState(false);
  const [allTransactionsOpen, setAllTransactionsOpen] = useState(false);
  const [allTxRows, setAllTxRows] = useState<PaymentResponse[]>([]);
  const [allTxLoading, setAllTxLoading] = useState(false);
  const [allTxErr, setAllTxErr] = useState('');
  const [allTxSearch, setAllTxSearch] = useState('');
  const paymentSubmitInFlightRef = useRef(false);

  const [analytics, setAnalytics] = useState<PaymentAnalyticsResponse | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsErr, setAnalyticsErr] = useState('');
  const mainTableRef = useRef<HTMLDivElement>(null);

  function newClientIdempotencyKey() {
    clientIdempotencyKeyRef.current =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  }

  const loadAnalytics = useCallback(() => {
    setAnalyticsLoading(true);
    setAnalyticsErr('');
    api
      .getPaymentAnalytics()
      .then(setAnalytics)
      .catch((e) => setAnalyticsErr(apiErrorMessage(e)))
      .finally(() => setAnalyticsLoading(false));
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(id);
  }, [search]);

  const load = useCallback(() => {
    setLoading(true);
    setErr('');
    const from = dateFrom ? `${dateFrom}T00:00:00` : undefined;
    const to = dateTo ? `${dateTo}T23:59:59` : undefined;
    const apiMethod: PaymentMethod | undefined = methodFilter || undefined;

    api
      .getAllPayments({
        page,
        size: PAGE_SIZE,
        search: debouncedSearch || undefined,
        paymentMethod: apiMethod,
        paymentStatus: statusFilter || undefined,
        from,
        to,
      })
      .then((p) => {
        setRows(p.content);
        setTotalPages(p.totalPages);
      })
      .catch((e) => setErr(apiErrorMessage(e)))
      .finally(() => setLoading(false));
  }, [page, debouncedSearch, methodFilter, statusFilter, dateFrom, dateTo]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(''), 4000);
    return () => window.clearTimeout(id);
  }, [toast]);

  const reloadEditContext = useCallback(async (paymentId: number) => {
    setEditContextLoading(true);
    try {
      const ctx = await api.getPaymentEditContext(paymentId);
      setEditContext(ctx);
    } catch (e) {
      setEditModalError(apiErrorMessage(e));
      setEditContext(null);
    } finally {
      setEditContextLoading(false);
    }
  }, []);

  const openEditPayment = useCallback(
    (p: PaymentResponse) => {
      setView(null);
      setEditModalError('');
      setEditPay(p);
      setEditReason('');
      setManagerRequestReason('');
      setEditForm({
        transactionReference: p.transactionReference ?? '',
        mobileNumber: p.mobileNumber ?? '',
        bankName: p.bankName ?? '',
        bankTransactionId: p.bankTransactionId ?? '',
        notes: p.notes ?? '',
      });
      setEditContext(null);
      void reloadEditContext(p.id);
    },
    [reloadEditContext],
  );

  useEffect(() => {
    const raw = searchParams.get('paymentId');
    if (!raw) return;
    const id = Number(raw);
    if (!Number.isFinite(id)) return;
    const next = new URLSearchParams(searchParams);
    next.delete('paymentId');
    setSearchParams(next, { replace: true });
    void (async () => {
      try {
        const p = await api.getPayment(id);
        openEditPayment(p);
      } catch (e) {
        setErr(apiErrorMessage(e));
      }
    })();
  }, [searchParams, setSearchParams, openEditPayment]);

  const loadPendingEditRequests = useCallback((): Promise<void> => {
    if (!isAdmin) {
      setPendingEditRequests([]);
      return Promise.resolve();
    }
    setPendingEditLoading(true);
    return api
      .listPendingPaymentEditRequests()
      .then(setPendingEditRequests)
      .catch(() => setPendingEditRequests([]))
      .finally(() => setPendingEditLoading(false))
      .then(() => undefined);
  }, [isAdmin]);

  useEffect(() => {
    loadPendingEditRequests();
  }, [loadPendingEditRequests]);

  useEffect(() => {
    if (!view || !isAdmin) {
      setViewEditLogs([]);
      setViewEditLogsErr('');
      return;
    }
    setViewEditLogsLoading(true);
    setViewEditLogsErr('');
    api
      .getPaymentEditLogs(view.id)
      .then(setViewEditLogs)
      .catch((e) => setViewEditLogsErr(apiErrorMessage(e)))
      .finally(() => setViewEditLogsLoading(false));
  }, [view?.id, isAdmin]);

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
    if (!createOpen) return;
    void loadOrders(orderSearch);
  }, [createOpen, orderSearch, loadOrders]);

  const ordersForPicker = useMemo(() => {
    if (includeSettledOrdersInPicker) return orders;
    return orders.filter((o) => orderRemainingBalance(o) > 1e-9);
  }, [orders, includeSettledOrdersInPicker]);

  const allTxFiltered = useMemo(() => {
    const q = allTxSearch.trim().toLowerCase();
    if (!q) return allTxRows;
    return allTxRows.filter((r) => {
      const hay = [
        r.orderNumber,
        r.customerName,
        r.paymentNumber,
        r.transactionReference,
        String(r.amount),
        r.paymentMethod,
        r.paymentStatus,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [allTxRows, allTxSearch]);

  const remainingOnOrder = useMemo(() => {
    if (!orderPick) return 0;
    const total = Number(orderPick.totalAmount ?? 0);
    const paid = Number(orderPick.paidAmount ?? 0);
    return Math.max(0, total - paid);
  }, [orderPick]);

  const amountParsed = parseAmountInput(payForm.amount);
  const paymentScenario = useMemo(() => {
    if (!orderPick || amountParsed == null || amountParsed <= 0) return null;
    const rem = remainingOnOrder;
    if (amountParsed < rem - 1e-9) return 'partial' as const;
    if (Math.abs(amountParsed - rem) <= 1e-6 || rem <= 1e-9) return 'full' as const;
    return 'over' as const;
  }, [orderPick, amountParsed, remainingOnOrder]);

  function openCreateModal() {
    newClientIdempotencyKey();
    paymentSubmitInFlightRef.current = false;
    setIncludeSettledOrdersInPicker(false);
    setCreateModalError('');
    setCreateSuccess(null);
    setFieldErrors({});
    setIsSubmitting(false);
    setOrderPick(null);
    setOrderSearch('');
    setPayForm({
      amount: '',
      paymentMethod: 'CASH',
      transactionReference: generateTransactionRef('CASH'),
      mobileNumber: '',
      bankName: '',
      bankTransactionId: '',
      notes: '',
    });
    setBankNameFieldResetKey((k) => k + 1);
    setCreateOpen(true);
  }

  async function selectOrderForPayment(o: OrderResponse) {
    setCreateModalError('');
    setFieldErrors({});
    if (o.status === 'PENDING' || o.status === 'CANCELLED' || o.status === 'REFUNDED') {
      setCreateModalError(t('payments.orderNotPayable'));
      return;
    }
    try {
      const detail = await api.managerGetOrder(o.id);
      const total = Number(detail.totalAmount ?? 0);
      const paid = Number(detail.paidAmount ?? 0);
      const rem = Math.max(0, total - paid);
      if (rem <= 0) {
        setCreateModalError(t('payments.validationOrderNoBalance'));
        return;
      }
      setOrderPick(detail);
      newClientIdempotencyKey();
      setPayForm((f) => ({ ...f, amount: rem > 0 ? String(rem) : '' }));
    } catch {
      const total = Number(o.totalAmount ?? 0);
      const paid = Number(o.paidAmount ?? 0);
      const rem = Math.max(0, total - paid);
      if (rem <= 0) {
        setCreateModalError(t('payments.validationOrderNoBalance'));
        return;
      }
      setOrderPick(o);
      newClientIdempotencyKey();
      setPayForm((f) => ({ ...f, amount: rem > 0 ? String(rem) : '' }));
    }
  }

  function validatePaymentForm(): Record<string, string> {
    const errs: Record<string, string> = {};
    if (!orderPick) {
      errs.order = t('payments.validationSelectOrder');
      return errs;
    }
    if (remainingOnOrder <= 0) {
      errs.order = t('payments.validationOrderNoBalance');
      return errs;
    }
    const amount = parseAmountInput(payForm.amount);
    if (amount == null || Number.isNaN(amount)) {
      errs.amount = t('payments.validationAmountInvalid');
      return errs;
    }
    if (amount <= 0) {
      errs.amount = t('payments.validationAmountPositive');
      return errs;
    }
    const m = payForm.paymentMethod;
    if (m === 'MOBILE_MONEY') {
      const norm = normalizeRwMobileDigits(payForm.mobileNumber);
      if (!/^(07|25)\d{8}$/.test(norm)) {
        errs.mobile = t('payments.validationMobileRw');
      }
      if (!payForm.transactionReference.trim()) {
        errs.reference = t('payments.validationRefRequired');
      }
    }
    if (m === 'BANK_TRANSFER') {
      if (payForm.transactionReference.trim().length < 5) {
        errs.reference = t('payments.validationBankRef');
      }
      if (!payForm.bankName.trim()) {
        errs.bankName = t('payments.validationBankName');
      }
    }
    if (m === 'CHEQUE') {
      if (!payForm.transactionReference.trim()) {
        errs.reference = t('payments.validationChequeRef');
      }
      if (!payForm.bankName.trim()) {
        errs.bankName = t('payments.validationBankName');
      }
    }
    return errs;
  }

  function openAllTransactionsPanel() {
    setIncludeSettledOrdersInPicker(true);
    setAllTransactionsOpen(true);
    setAllTxSearch('');
    setAllTxErr('');
    setAllTxLoading(true);
    api
      .getAllPayments({ page: 0, size: ALL_TX_PAGE_SIZE })
      .then((p) => setAllTxRows(p.content))
      .catch((e) => setAllTxErr(apiErrorMessage(e)))
      .finally(() => setAllTxLoading(false));
  }

  async function submitCreate(e: React.FormEvent) {
    e.preventDefault();
    if (paymentSubmitInFlightRef.current) {
      setToast(t('payments.duplicateSubmitWait'));
      return;
    }
    setCreateModalError('');
    const errs = validatePaymentForm();
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) {
      return;
    }
    if (!orderPick || !payForm.paymentMethod) {
      return;
    }
    const amount = parseAmountInput(payForm.amount);
    if (amount == null) return;
    if (amount > remainingOnOrder + 1e-9) {
      const over = amount - remainingOnOrder;
      const ok = window.confirm(
        t('payments.overpaymentConfirm', {
          excess: formatRwf(over),
          remaining: formatRwf(remainingOnOrder),
        }),
      );
      if (!ok) return;
    }

    paymentSubmitInFlightRef.current = true;
    setIsSubmitting(true);
    try {
      const body: CreatePaymentRequest = {
        salesOrderId: orderPick.id,
        ...(orderPick.customerId != null ? { customerId: orderPick.customerId } : {}),
        amount,
        paymentMethod: payForm.paymentMethod,
        transactionReference: payForm.transactionReference.trim() || undefined,
        mobileNumber: payForm.mobileNumber.trim() || undefined,
        bankName: payForm.bankName.trim() || undefined,
        bankTransactionId: payForm.bankTransactionId.trim() || undefined,
        notes: payForm.notes.trim() || undefined,
        clientIdempotencyKey: clientIdempotencyKeyRef.current,
      };
      const res = await api.createPayment(body);
      newClientIdempotencyKey();
      setCreateSuccess(res);
      load();
      loadAnalytics();
    } catch (ex) {
      if (isAxiosError(ex) && ex.response?.status === 409) {
        const remBefore = remainingOnOrder;
        try {
          const fresh = await api.managerGetOrder(orderPick.id);
          const remAfter = Math.max(0, Number(fresh.totalAmount ?? 0) - Number(fresh.paidAmount ?? 0));
          if (remAfter < remBefore - 0.01) {
            newClientIdempotencyKey();
            setOrderPick(fresh);
            setPayForm((f) => ({
              ...f,
              amount: remAfter > 1e-9 ? String(remAfter) : '',
              transactionReference: generateTransactionRef(f.paymentMethod),
            }));
            setToast(t('payments.conflict409PaymentMayHaveSucceeded'));
            load();
            loadAnalytics();
          } else {
            newClientIdempotencyKey();
            setPayForm((f) => ({
              ...f,
              transactionReference: generateTransactionRef(f.paymentMethod),
            }));
            setToast(t('payments.conflictRetryFreshKey'));
          }
        } catch {
          newClientIdempotencyKey();
          setPayForm((f) => ({
            ...f,
            transactionReference: generateTransactionRef(f.paymentMethod),
          }));
          setToast(t('payments.conflictRetryFreshKey'));
        }
      } else {
        setCreateModalError(apiErrorMessage(ex));
      }
    } finally {
      paymentSubmitInFlightRef.current = false;
      setIsSubmitting(false);
    }
  }

  function recordAnotherPayment() {
    newClientIdempotencyKey();
    setIncludeSettledOrdersInPicker(false);
    setCreateSuccess(null);
    setOrderPick(null);
    setCreateModalError('');
    setFieldErrors({});
    setPayForm({
      amount: '',
      paymentMethod: 'CASH',
      transactionReference: generateTransactionRef('CASH'),
      mobileNumber: '',
      bankName: '',
      bankTransactionId: '',
      notes: '',
    });
    setBankNameFieldResetKey((k) => k + 1);
  }

  function closeCreateModal() {
    paymentSubmitInFlightRef.current = false;
    setCreateOpen(false);
    setCreateSuccess(null);
    setCreateModalError('');
    setFieldErrors({});
    setIsSubmitting(false);
  }

  async function onConfirm(id: number) {
    setErr('');
    try {
      await api.confirmPayment(id);
      setToast(t('payments.confirmSuccess'));
      load();
      loadAnalytics();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  async function onCancel(id: number) {
    const reason = window.prompt(t('payments.cancelReason'));
    if (reason == null) return;
    setErr('');
    try {
      await api.cancelPayment(id, reason || 'Cancelled');
      setToast(t('payments.cancelSuccess'));
      load();
      loadAnalytics();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  async function submitEditPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!editPay || !editContext) return;
    const maySave =
      (isAdmin && editContext.adminMayEditDirectly) ||
      (isManager && editContext.managerUiState === 'CAN_EDIT_UNTIL');
    if (!maySave) {
      setEditModalError(t('payments.editNotAllowed'));
      return;
    }
    const reason = editReason.trim();
    if (!reason) {
      setEditModalError(t('payments.editReasonRequired'));
      return;
    }
    setEditModalError('');
    setErr('');
    try {
      await api.updatePayment(editPay.id, {
        editReason: reason,
        transactionReference: editForm.transactionReference.trim() || undefined,
        mobileNumber: editForm.mobileNumber.trim() || undefined,
        bankName: editForm.bankName.trim() || undefined,
        bankTransactionId: editForm.bankTransactionId.trim() || undefined,
        notes: editForm.notes.trim() || undefined,
      });
      setToast(t('payments.editSuccess'));
      setEditPay(null);
      setEditContext(null);
      load();
      loadAnalytics();
      loadPendingEditRequests();
    } catch (ex) {
      setEditModalError(apiErrorMessage(ex));
    }
  }

  async function submitManagerEditRequest() {
    if (!editPay || !isManager) return;
    const reason = managerRequestReason.trim();
    if (!reason) {
      setEditModalError(t('payments.requestReasonRequired'));
      return;
    }
    setEditModalError('');
    try {
      await api.createPaymentEditRequest(editPay.id, { reason });
      setToast(t('payments.requestEditSent'));
      setManagerRequestReason('');
      await reloadEditContext(editPay.id);
      loadPendingEditRequests();
    } catch (ex) {
      setEditModalError(apiErrorMessage(ex));
    }
  }

  async function onApprovePaymentEditRequest(requestId: number) {
    setProcessingEditRequestId(requestId);
    try {
      await api.approvePaymentEditRequest(requestId);
      setToast(t('payments.requestApproved'));
      await loadPendingEditRequests();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    } finally {
      setProcessingEditRequestId(null);
    }
  }

  async function onRejectPaymentEditRequest(requestId: number) {
    setProcessingEditRequestId(requestId);
    try {
      await api.rejectPaymentEditRequest(requestId);
      setToast(t('payments.requestRejectedToast'));
      await loadPendingEditRequests();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    } finally {
      setProcessingEditRequestId(null);
    }
  }

  async function confirmDeletePayment(id: number) {
    if (!window.confirm(t('payments.deleteConfirm'))) return;
    setErr('');
    try {
      await api.deletePayment(id, 'Suppression depuis le gestionnaire');
      setToast(t('payments.deleteSuccess'));
      setView(null);
      load();
      loadAnalytics();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  const pieByMethod = useMemo(() => {
    if (!analytics?.totalsByMethodPaid?.length) return [];
    return analytics.totalsByMethodPaid.map((r) => ({
      name: r.paymentMethod,
      value: numLike(r.totalAmount),
      fill: methodFill(r.paymentMethod),
    }));
  }, [analytics]);

  const stackFromAnalytics = useMemo(() => {
    if (!analytics?.totalsByMethodAndStatus?.length) {
      return { data: [] as Record<string, string | number>[], statuses: [] as string[] };
    }
    return buildMethodStatusStack(analytics.totalsByMethodAndStatus);
  }, [analytics]);

  const monthlyLine = useMemo(() => {
    if (!analytics?.paidAmountByMonth?.length) return [];
    return analytics.paidAmountByMonth.map((m) => ({
      month: m.month,
      amount: numLike(m.totalAmount),
      count: m.count,
    }));
  }, [analytics]);

  const customerBarRows = useMemo(() => {
    if (!analytics?.customerTotalsByMethod?.length) return [];
    return [...analytics.customerTotalsByMethod]
      .sort((a, b) => numLike(b.totalAmount) - numLike(a.totalAmount))
      .slice(0, 25)
      .map((r) => ({
        label: `${r.customerName ?? `#${r.customerId}`} (${r.paymentMethod})`,
        amount: numLike(r.totalAmount),
        method: r.paymentMethod,
      }));
  }, [analytics]);

  const applyMethodFilter = useCallback((m: PaymentMethod) => {
    setMethodFilter(m);
    setPage(0);
    window.setTimeout(() => mainTableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
  }, []);

  const grandOnPick = orderPick ? Number(orderPick.totalAmount ?? 0) : 0;
  const paidOnPick = orderPick ? Number(orderPick.paidAmount ?? 0) : 0;

  const canSavePaymentFields =
    !!editContext &&
    !editContextLoading &&
    ((isAdmin && editContext.adminMayEditDirectly) ||
      (isManager && editContext.managerUiState === 'CAN_EDIT_UNTIL'));

  const showManagerRequestPanel =
    isManager &&
    !!editContext &&
    !editContextLoading &&
    ['NO_REQUEST', 'REJECTED', 'EXPIRED'].includes(editContext.managerUiState);

  const anyPaymentModal = createOpen || !!view || !!editPay || allTransactionsOpen;
  const toastIsWarning = toast ? /⚠|déjà|déja|already|patienter|wait/i.test(toast) : false;

  return (
    <>
      {anyPaymentModal &&
        (toast || err || createModalError || editModalError) && (
        <div
          style={{
            position: 'fixed',
            top: 68,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 11000,
            width: 'min(520px, calc(100% - 24px))',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            pointerEvents: 'none',
          }}
        >
          {toast && (
            <div
              role="status"
              style={{
                pointerEvents: 'auto',
                padding: '12px 16px',
                borderRadius: 12,
                fontWeight: 600,
                fontSize: 14,
                boxShadow: '0 10px 40px rgba(0,0,0,.12)',
                ...(toastIsWarning
                  ? { background: '#fff7ed', color: '#9a3412', border: '1px solid #fdba74' }
                  : { background: '#ecfdf5', color: '#166534', border: '1px solid #6ee7b7' }),
              }}
            >
              {toast}
            </div>
          )}
          {err && (
            <div
              role="alert"
              style={{
                pointerEvents: 'auto',
                padding: '12px 16px',
                borderRadius: 12,
                fontWeight: 600,
                fontSize: 14,
                background: '#fef2f2',
                color: '#b91c1c',
                border: '1px solid #fecaca',
                boxShadow: '0 10px 40px rgba(0,0,0,.12)',
              }}
            >
              {err}
            </div>
          )}
          {createModalError && createOpen && (
            <div
              role="alert"
              style={{
                pointerEvents: 'auto',
                padding: '12px 16px',
                borderRadius: 12,
                fontWeight: 600,
                fontSize: 14,
                background: '#fef2f2',
                color: '#b91c1c',
                border: '1px solid #fecaca',
                boxShadow: '0 10px 40px rgba(0,0,0,.12)',
              }}
            >
              {t('payments.modalErrorPrefix')}: {createModalError}
            </div>
          )}
          {editModalError && editPay && (
            <div
              role="alert"
              style={{
                pointerEvents: 'auto',
                padding: '12px 16px',
                borderRadius: 12,
                fontWeight: 600,
                fontSize: 14,
                background: '#fef2f2',
                color: '#b91c1c',
                border: '1px solid #fecaca',
                boxShadow: '0 10px 40px rgba(0,0,0,.12)',
              }}
            >
              {editModalError}
            </div>
          )}
        </div>
      )}

      <div className="page-header suppliers-page-header">
        <div className="page-title">
          <h1>{t('payments.title')}</h1>
          <p>{t('payments.subtitle')}</p>
        </div>
        <ManagerPerm module="PAYMENTS" action="add">
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
            {t('payments.create')}
          </button>
        </ManagerPerm>
      </div>

      {isAdmin && (
        <div className="card" style={{ marginBottom: 16 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 8px' }}>{t('payments.pendingEditRequestsTitle')}</h2>
          {pendingEditLoading && <p className="muted">{t('common.loading')}</p>}
          {!pendingEditLoading && pendingEditRequests.length === 0 && (
            <p className="muted" style={{ margin: 0 }}>
              {t('payments.pendingEditRequestsEmpty')}
            </p>
          )}
          {!pendingEditLoading &&
            pendingEditRequests.map((r) => (
              <div
                key={r.id}
                style={{
                  padding: '12px 14px',
                  borderRadius: 10,
                  border: '1px solid var(--border, #e2e8f0)',
                  marginBottom: 10,
                  background: 'var(--card-inner, #f8fafc)',
                }}
              >
                <div style={{ fontWeight: 700 }}>
                  {r.paymentNumber ?? `#${r.paymentId}`} · {formatRwf(r.paymentAmount)}
                </div>
                <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                  {r.requestedByName ?? '—'} — {r.reason ?? '—'}
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={processingEditRequestId === r.id}
                    onClick={() => void onApprovePaymentEditRequest(r.id)}
                  >
                    {t('payments.pendingEditApprove')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ borderColor: '#b91c1c', color: '#b91c1c' }}
                    disabled={processingEditRequestId === r.id}
                    onClick={() => void onRejectPaymentEditRequest(r.id)}
                  >
                    {t('payments.pendingEditReject')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={r.paymentId == null}
                    onClick={() => {
                      if (r.paymentId == null) return;
                      void api.getPayment(r.paymentId).then((p) => openEditPayment(p));
                    }}
                  >
                    {t('payments.actionEdit')}
                  </button>
                </div>
              </div>
            ))}
        </div>
      )}

      {toast && !anyPaymentModal && (
        <p style={{ color: '#166534', fontWeight: 600, marginBottom: 8 }} role="status">
          {toast}
        </p>
      )}
      {err && !anyPaymentModal && <p className="err">{err}</p>}

      <div className="card" style={{ marginBottom: 16 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 12px' }}>{t('payments.sectionAnalytics')}</h2>
        <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
          {t('payments.analyticsHint')}
        </p>
        {analyticsLoading && <p className="muted">{t('common.loading')}</p>}
        {analyticsErr && <p className="err">{analyticsErr || t('payments.analyticsLoadError')}</p>}
        {analytics && !analyticsLoading && (
          <>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
                gap: 12,
                marginBottom: 16,
              }}
            >
              <div className="card" style={{ margin: 0 }}>
                <div className="muted">{t('payments.grandTotalAll')}</div>
                <div style={{ fontSize: 20, fontWeight: 700 }}>{formatRwf(analytics.grandTotalAllPayments)}</div>
              </div>
              <div className="card" style={{ margin: 0 }}>
                <div className="muted">{t('payments.grandTotalPaid')}</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: '#166534' }}>{formatRwf(analytics.grandTotalPaidStatus)}</div>
              </div>
              <div className="card" style={{ margin: 0 }}>
                <div className="muted">{t('payments.grandTotalOutstanding')}</div>
                <div style={{ fontSize: 20, fontWeight: 700, color: '#ca8a04' }}>
                  {formatRwf(analytics.grandTotalOutstandingOrderBalance ?? analytics.grandTotalPendingStatus)}
                </div>
                <p className="muted" style={{ fontSize: 11, margin: '8px 0 0', lineHeight: 1.35 }}>
                  {t('payments.grandTotalOutstandingHint')}
                </p>
                {numLike(analytics.grandTotalPendingStatus) > 0 && (
                  <p className="muted" style={{ fontSize: 11, margin: '6px 0 0' }}>
                    {t('payments.pendingPaymentRowsHint', { amount: formatRwf(analytics.grandTotalPendingStatus) })}
                  </p>
                )}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16, marginBottom: 16 }}>
              {pieByMethod.length > 0 && (
                <div className="card" style={{ margin: 0, minHeight: 300 }}>
                  <div style={{ fontWeight: 600, marginBottom: 8 }}>{t('payments.chartByMethodPie')}</div>
                  <ResponsiveContainer width="100%" height={260}>
                    <PieChart>
                      <Pie data={pieByMethod} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={88} label>
                        {pieByMethod.map((entry) => (
                          <Cell key={entry.name} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => tooltipRwf(v)} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}

              {stackFromAnalytics.data.length > 0 && stackFromAnalytics.statuses.length > 0 && (
                <div className="card" style={{ margin: 0, minHeight: 300 }}>
                  <div style={{ fontWeight: 600, marginBottom: 8 }}>{t('payments.chartByMethodStatus')}</div>
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={stackFromAnalytics.data}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} />
                      <Tooltip formatter={(v) => tooltipRwf(v)} />
                      <Legend />
                      {stackFromAnalytics.statuses.map((s, i) => (
                        <Bar
                          key={s}
                          dataKey={s}
                          stackId="st"
                          fill={STATUS_STACK_COLORS[i % STATUS_STACK_COLORS.length]}
                          name={s}
                        />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {monthlyLine.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16, marginBottom: 16 }}>
                <div className="card" style={{ margin: 0, minHeight: 280 }}>
                  <div style={{ fontWeight: 600, marginBottom: 8 }}>{t('payments.chartMonthlyLine')}</div>
                  <ResponsiveContainer width="100%" height={260}>
                    <LineChart data={monthlyLine}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                      <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} />
                      <Tooltip formatter={(v) => tooltipRwf(v)} />
                      <Line type="monotone" dataKey="amount" stroke="#15803d" strokeWidth={2} dot name="RWF" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div className="card" style={{ margin: 0, minHeight: 280 }}>
                  <div style={{ fontWeight: 600, marginBottom: 8 }}>{t('payments.chartMonthlyHistogram')}</div>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={monthlyLine}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                      <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#2563eb" name={t('payments.colPayments')} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {customerBarRows.length > 0 && (
              <div className="card" style={{ margin: 0, marginBottom: 16, minHeight: 320 }}>
                <div style={{ fontWeight: 600, marginBottom: 8 }}>{t('payments.chartTopCustomers')}</div>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart layout="vertical" data={customerBarRows} margin={{ left: 8, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis type="number" tick={{ fontSize: 10 }} />
                    <YAxis type="category" dataKey="label" width={200} tick={{ fontSize: 9 }} />
                    <Tooltip formatter={(v) => tooltipRwf(v)} />
                    <Bar dataKey="amount" radius={[0, 4, 4, 0]}>
                      {customerBarRows.map((r) => (
                        <Cell key={r.label} fill={methodFill(r.method)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
              <div className="card" style={{ margin: 0 }}>
                <div style={{ fontWeight: 600, marginBottom: 8 }}>{t('payments.tableMethodTotals')}</div>
                <div className="suppliers-table-wrap table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>{t('payments.legendMethod')}</th>
                        <th>{t('payments.colAmount')}</th>
                        <th>{t('payments.rowCount')}</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.totalsByMethodPaid.map((r) => (
                        <tr key={r.paymentMethod}>
                          <td>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                              <span
                                style={{
                                  width: 10,
                                  height: 10,
                                  borderRadius: 2,
                                  background: methodFill(r.paymentMethod),
                                }}
                              />
                              {r.paymentMethod}
                            </span>
                          </td>
                          <td>{formatRwf(r.totalAmount)}</td>
                          <td>{r.count}</td>
                          <td>
                            <button type="button" className="btn btn-outline btn-sm" onClick={() => applyMethodFilter(r.paymentMethod as PaymentMethod)}>
                              {t('payments.applyMethodFilter')}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="card" style={{ margin: 0 }}>
                <div style={{ fontWeight: 600, marginBottom: 8 }}>{t('payments.tableMethodStatus')}</div>
                <div className="suppliers-table-wrap table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>{t('payments.legendMethod')}</th>
                        <th>{t('payments.colStatus')}</th>
                        <th>{t('payments.colAmount')}</th>
                        <th>{t('payments.rowCount')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.totalsByMethodAndStatus.map((r, idx) => (
                        <tr key={`${r.paymentMethod}-${r.paymentStatus}-${idx}`}>
                          <td>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                              <span
                                style={{
                                  width: 10,
                                  height: 10,
                                  borderRadius: 2,
                                  background: methodFill(r.paymentMethod),
                                }}
                              />
                              {r.paymentMethod}
                            </span>
                          </td>
                          <td>{r.paymentStatus}</td>
                          <td>{formatRwf(r.totalAmount)}</td>
                          <td>{r.count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {analytics.customerTotalsByMethod.length > 0 && (
              <div className="card" style={{ marginTop: 16 }}>
                <div style={{ fontWeight: 600, marginBottom: 8 }}>{t('payments.tableCustomerByMethod')}</div>
                <div className="suppliers-table-wrap table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>{t('payments.colCustomer')}</th>
                        <th>{t('payments.legendMethod')}</th>
                        <th>{t('payments.colAmount')}</th>
                        <th>{t('payments.colPayments')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.customerTotalsByMethod.map((r) => (
                        <tr key={`${r.customerId}-${r.paymentMethod}`}>
                          <td>{r.customerName ?? `#${r.customerId}`}</td>
                          <td>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                              <span
                                style={{
                                  width: 10,
                                  height: 10,
                                  borderRadius: 2,
                                  background: methodFill(r.paymentMethod),
                                }}
                              />
                              {r.paymentMethod}
                            </span>
                          </td>
                          <td>{formatRwf(r.totalAmount)}</td>
                          <td>{r.paymentCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {methodFilter && (
              <p style={{ marginTop: 12 }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => { setMethodFilter(''); setPage(0); }}>
                  {t('payments.clearMethodDrill')} ({methodFilter})
                </button>
              </p>
            )}
          </>
        )}
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
          <div className="form-group" style={{ minWidth: 180, flex: '1 1 160px' }}>
            <label>{t('payments.filterSearch')}</label>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('payments.filterSearchPh')} />
          </div>
          <div className="form-group" style={{ minWidth: 140 }}>
            <label>{t('payments.colMethod')}</label>
            <select value={methodFilter} onChange={(e) => setMethodFilter((e.target.value || '') as PaymentMethod | '')}>
              <option value="">{t('payments.all')}</option>
              {CANONICAL_PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {paymentMethodDisplay(t, m)}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ minWidth: 140 }}>
            <label>{t('payments.colStatus')}</label>
            <select value={statusFilter} onChange={(e) => setStatusFilter((e.target.value || '') as PaymentStatus | '')}>
              <option value="">{t('payments.all')}</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ minWidth: 130 }}>
            <label>{t('payments.dateFrom')}</label>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </div>
          <div className="form-group" style={{ minWidth: 130 }}>
            <label>{t('payments.dateTo')}</label>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => { setPage(0); load(); }}>
            {t('payments.applyFilters')}
          </button>
        </div>
      </div>

      <div className="card" ref={mainTableRef}>
        {loading && <p className="muted">{t('common.loading')}</p>}
        {!loading && rows.length === 0 && <p className="muted">{t('payments.empty')}</p>}
        {!loading && rows.length > 0 && (
          <div className="suppliers-table-wrap table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t('payments.colNumber')}</th>
                  <th>{t('payments.colCustomer')}</th>
                  <th>{t('payments.colOrder')}</th>
                  <th>{t('payments.colAmount')}</th>
                  <th>{t('payments.colMethod')}</th>
                  <th>{t('payments.colStatus')}</th>
                  <th>{t('payments.colDate')}</th>
                  <th>{t('payments.colCreatedBy')}</th>
                  <th>{t('payments.colUpdatedBy')}</th>
                  <th>{t('orders.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} className="suppliers-row">
                    <td>
                      <button
                        type="button"
                        className="btn btn-link btn-sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setView(p);
                        }}
                        style={{ padding: 0 }}
                      >
                        {p.paymentNumber}
                      </button>
                    </td>
                    <td>{p.customerName ?? '—'}</td>
                    <td>
                      {(p.orderId ?? p.salesOrderId) != null ? (
                        <Link to={`/app/orders/${p.orderId ?? p.salesOrderId}`}>{p.orderNumber ?? `#${p.orderId}`}</Link>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>{formatRwf(p.amount)}</td>
                    <td>{paymentMethodDisplay(t, p.paymentMethod)}</td>
                    <td>
                      <span className={payStatusBadgeClass(p.paymentStatus)}>{p.paymentStatus ?? '—'}</span>
                    </td>
                    <td>{p.paymentDate ? String(p.paymentDate).slice(0, 16).replace('T', ' ') : '—'}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{p.createdBy ?? p.receivedByName ?? '—'}</div>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {formatAuditDate(p.createdAt)}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{p.updatedBy ?? '—'}</div>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {p.updatedBy ? formatAuditDate(p.updatedAt) : '—'}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{ borderColor: '#2563eb', color: '#2563eb' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setView(p);
                          }}
                        >
                          {t('payments.actionView')}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{ borderColor: '#ea580c', color: '#c2410c' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditPayment(p);
                          }}
                        >
                          {t('payments.actionEdit')}
                        </button>
                        <span
                          title={!isAdmin ? t('payments.deleteOnlyAdmin') : undefined}
                          style={{ display: 'inline-block' }}
                        >
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ borderColor: '#b91c1c', color: '#b91c1c' }}
                            disabled={!isAdmin}
                            onClick={() => void confirmDeletePayment(p.id)}
                          >
                            {t('payments.actionDelete')}
                          </button>
                        </span>
                        {p.paymentStatus === 'PENDING' && (
                          <>
                            <button type="button" className="btn btn-primary btn-sm" onClick={() => void onConfirm(p.id)}>
                              {t('payments.confirm')}
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              style={{ borderColor: '#b91c1c', color: '#b91c1c' }}
                              onClick={() => void onCancel(p.id)}
                            >
                              {t('payments.cancel')}
                            </button>
                          </>
                        )}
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
            <button type="button" disabled={page <= 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
              «
            </button>
            <span className="muted" style={{ margin: '0 12px' }}>
              {page + 1} / {totalPages}
            </span>
            <button type="button" disabled={page >= totalPages - 1} onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}>
              »
            </button>
          </div>
        )}
      </div>

      {createOpen && (
        <div
          className="modal-overlay open"
          style={{ zIndex: 10400 }}
          onClick={() => {
            if (isSubmitting) return;
            if (!createSuccess) closeCreateModal();
          }}
        >
          <div
            className="modal inventory-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 520, position: 'relative' }}
          >
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head inventory-modal__head--closable">
              <h2>{t('payments.create')}</h2>
              <p className="muted">{t('payments.recordSubtitle')}</p>
              <button
                type="button"
                className="inventory-modal__close"
                aria-label={t('payments.modalCloseAria')}
                disabled={isSubmitting}
                onClick={() => {
                  if (!isSubmitting) closeCreateModal();
                }}
              >
                ×
              </button>
            </div>
            {createSuccess ? (
              <>
                <div className="inventory-modal__scroll">
                  <div
                    style={{
                      padding: 16,
                      borderRadius: 10,
                      background: 'rgba(34, 197, 94, 0.12)',
                      border: '1px solid #22c55e',
                      marginBottom: 16,
                    }}
                  >
                    <p style={{ fontWeight: 700, color: '#166534', marginBottom: 12 }}>{t('payments.successTitle')}</p>
                    {createSuccess.message && (
                      <p style={{ marginBottom: 12, color: '#14532d' }}>{createSuccess.message}</p>
                    )}
                    <p>
                      <b>{t('payments.successRef')}:</b> {createSuccess.transactionReference ?? createSuccess.paymentNumber}
                    </p>
                    <p>
                      <b>{t('payments.successAmount')}:</b> {formatRwf(createSuccess.amountPaid ?? createSuccess.amount)}
                    </p>
                    <p>
                      <b>{t('payments.successMethod')}:</b> {createSuccess.paymentMethod ?? '—'}
                    </p>
                    <p>
                      <b>{t('payments.successRemaining')}:</b>{' '}
                      {formatRwf(createSuccess.remainingBalance ?? createSuccess.orderRemainingAmount)}
                    </p>
                    <p>
                      <b>{t('payments.successStatus')}:</b>{' '}
                      {numLike(createSuccess.overpayment) > 0
                        ? t('payments.statusOver')
                        : createSuccess.newPaymentStatus === 'PAID'
                          ? t('payments.statusPaid')
                          : t('payments.statusPartial')}
                    </p>
                  </div>
                </div>
                <div className="inventory-modal__footer--sticky">
                  <button type="button" className="btn btn-outline" onClick={closeCreateModal}>
                    {t('payments.successClose')}
                  </button>
                  <button type="button" className="btn btn-primary" onClick={recordAnotherPayment}>
                    {t('payments.successAnother')}
                  </button>
                </div>
              </>
            ) : (
              <form onSubmit={submitCreate} className="inventory-modal__form-shell">
                <div className="inventory-modal__scroll" style={{ position: 'relative' }}>
                  <ModalAlertBanner error={createModalError} success={toast} />
                  {isSubmitting && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        zIndex: 10,
                        background: 'rgba(255,255,255,0.78)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: 4,
                      }}
                    >
                      <p style={{ fontWeight: 700, color: '#166534' }}>{t('payments.processing')}</p>
                    </div>
                  )}
                  <div className="form-group">
                    <label>{t('payments.selectOrder')}</label>
                    <input
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder={t('payments.orderSearchPh')}
                    />
                    {ordersLoading && <p className="muted">{t('common.loading')}</p>}
                    <div
                      style={{
                        maxHeight: 200,
                        overflow: 'auto',
                        marginTop: 8,
                        border: '1px solid var(--border, #e2e8f0)',
                        borderRadius: 8,
                        scrollbarGutter: 'stable',
                      }}
                    >
                      {ordersForPicker.map((o) => {
                        const rem = orderRemainingBalance(o);
                        const blockedStatus =
                          o.status === 'PENDING' || o.status === 'CANCELLED' || o.status === 'REFUNDED';
                        const paidOff = rem <= 1e-9;
                        const blocked = blockedStatus || paidOff;
                        let title: string | undefined;
                        if (blockedStatus) title = t('payments.orderNotPayable');
                        else if (paidOff) title = t('payments.validationOrderNoBalance');
                        return (
                          <button
                            key={o.id}
                            type="button"
                            disabled={blocked}
                            onClick={() => void selectOrderForPayment(o)}
                            title={title}
                            style={{
                              display: 'block',
                              width: '100%',
                              textAlign: 'left',
                              padding: '8px 10px',
                              border: 'none',
                              background: orderPick?.id === o.id ? 'rgba(34,197,94,0.12)' : 'transparent',
                              cursor: blocked ? 'not-allowed' : 'pointer',
                              opacity: blocked ? 0.55 : 1,
                            }}
                          >
                            <b>{o.orderNumber}</b>
                            {o.status ? <span className="muted"> ({o.status})</span> : null} · {o.customerName ?? '—'} ·{' '}
                            {t('payments.remainingHint')} {formatRwf(rem)}
                          </button>
                        );
                      })}
                    </div>
                    {fieldErrors.order && <p className="err" style={{ marginTop: 8 }}>{fieldErrors.order}</p>}
                  </div>

                  {orderPick && (
                    <>
                      <div
                        style={{
                          marginBottom: 14,
                          padding: 12,
                          borderRadius: 10,
                          border: '1px solid var(--border, #e2e8f0)',
                          background: 'var(--card-inner, #f8fafc)',
                          fontSize: 14,
                        }}
                      >
                        <div style={{ fontWeight: 700, marginBottom: 8 }}>
                          {t('payments.orderSummaryTitle')}: {orderPick.orderNumber}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span>{t('payments.grandTotalLabel')}</span>
                          <span>{formatRwf(grandOnPick)}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', color: '#166534' }}>
                          <span>{t('payments.alreadyPaidLabel')}</span>
                          <span>{formatRwf(paidOnPick)}</span>
                        </div>
                        <hr style={{ border: 0, borderTop: '1px solid var(--border, #e2e8f0)', margin: '8px 0' }} />
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: '#166534' }}>
                          <span>{t('payments.remainingDueLabel')}</span>
                          <span>{formatRwf(remainingOnOrder)}</span>
                        </div>
                      </div>

                      <div className="form-group">
                        <label>{t('payments.amount')} *</label>
                        <input
                          type="number"
                          step="0.01"
                          min={0.01}
                          value={payForm.amount}
                          onChange={(e) => {
                            setFieldErrors((fe) => {
                              const n = { ...fe };
                              delete n.amount;
                              return n;
                            });
                            setPayForm((f) => ({ ...f, amount: e.target.value }));
                          }}
                          required
                        />
                        {fieldErrors.amount && <p className="err" style={{ marginTop: 6 }}>{fieldErrors.amount}</p>}
                        {paymentScenario === 'partial' && amountParsed != null && remainingOnOrder > amountParsed && (
                          <p className="muted" style={{ fontSize: 13, marginTop: 6 }}>
                            {t('payments.afterPartial', { amount: formatRwf(remainingOnOrder - amountParsed) })}
                          </p>
                        )}
                        {paymentScenario === 'full' && (
                          <p style={{ fontSize: 13, marginTop: 6, color: '#166534' }}>{t('payments.afterFull')}</p>
                        )}
                        {paymentScenario === 'over' && amountParsed != null && (
                          <>
                            <p style={{ fontSize: 13, marginTop: 6, color: '#b45309' }}>
                              {t('payments.overpayLine1', { excess: formatRwf(amountParsed - remainingOnOrder) })}
                            </p>
                            <p style={{ fontSize: 13, color: '#1d4ed8' }}>
                              {t('payments.overpayLine2', { excess: formatRwf(amountParsed - remainingOnOrder) })}
                            </p>
                          </>
                        )}
                        {paymentScenario && (
                          <p style={{ marginTop: 8, fontWeight: 600 }}>
                            {paymentScenario === 'partial' && t('payments.badgePartial')}
                            {paymentScenario === 'full' && t('payments.badgeFull')}
                            {paymentScenario === 'over' && t('payments.badgeOver')}
                          </p>
                        )}
                      </div>
                      <div className="form-group">
                        <label>{t('payments.colMethod')} *</label>
                        <select
                          value={payForm.paymentMethod}
                          onChange={(e) => {
                            const m = e.target.value as PaymentMethod;
                            setFieldErrors({});
                            setPayForm((f) => ({
                              ...f,
                              paymentMethod: m,
                              transactionReference: generateTransactionRef(m),
                            }));
                          }}
                        >
                          {CANONICAL_PAYMENT_METHODS.map((m) => (
                            <option key={m} value={m}>
                              {paymentMethodDisplay(t, m)}
                            </option>
                          ))}
                        </select>
                      </div>
                      {payForm.paymentMethod === 'MOBILE_MONEY' && (
                        <div className="form-group">
                          <label>{t('orderDetail.phoneLabel')} *</label>
                          <input
                            value={payForm.mobileNumber}
                            onChange={(e) => {
                              setFieldErrors((fe) => {
                                const n = { ...fe };
                                delete n.mobile;
                                return n;
                              });
                              setPayForm((f) => ({ ...f, mobileNumber: e.target.value }));
                            }}
                            required
                          />
                          {fieldErrors.mobile && <p className="err" style={{ marginTop: 6 }}>{fieldErrors.mobile}</p>}
                        </div>
                      )}
                      {(payForm.paymentMethod === 'BANK_TRANSFER' || payForm.paymentMethod === 'CHEQUE') && (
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
                          error={fieldErrors.bankName}
                          onClearError={() =>
                            setFieldErrors((fe) => {
                              const n = { ...fe };
                              delete n.bankName;
                              return n;
                            })
                          }
                        />
                      )}
                      <div className="form-group">
                        <label>{t('orderDetail.referenceLabel')}</label>
                        <input
                          value={payForm.transactionReference}
                          onChange={(e) => {
                            setFieldErrors((fe) => {
                              const n = { ...fe };
                              delete n.reference;
                              return n;
                            });
                            setPayForm((f) => ({ ...f, transactionReference: e.target.value }));
                          }}
                        />
                        {fieldErrors.reference && <p className="err" style={{ marginTop: 6 }}>{fieldErrors.reference}</p>}
                        <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                          {t('payments.refAutoHint')}
                        </p>
                      </div>
                      <div className="form-group">
                        <label>{t('orderDetail.notesLabel')}</label>
                        <textarea
                          rows={2}
                          value={payForm.notes}
                          onChange={(e) => setPayForm((f) => ({ ...f, notes: e.target.value }))}
                        />
                      </div>
                    </>
                  )}
                </div>
                <div className="inventory-modal__footer--sticky" style={{ justifyContent: 'flex-start' }}>
                  <button type="submit" className="btn btn-primary" disabled={!orderPick || isSubmitting}>
                    {isSubmitting ? t('payments.processing') : t('payments.submit')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={isSubmitting}
                    onClick={openAllTransactionsPanel}
                  >
                    {t('payments.viewAllTransactions')}
                  </button>
                  <button type="button" className="btn btn-outline" disabled={isSubmitting} onClick={closeCreateModal}>
                    {t('common.cancel')}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {view && (
        <div
          className="modal-overlay open"
          style={{ zIndex: 10401, backdropFilter: 'blur(5px)' }}
          onClick={() => setView(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-detail-heading"
            className="modal inventory-modal inventory-modal--view"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 600, position: 'relative' }}
          >
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head inventory-modal__head--closable">
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, paddingRight: 8 }}>
                <div style={{ minWidth: 0 }}>
                  <h2 id="payment-detail-heading" style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800 }}>
                    {view.paymentNumber}
                  </h2>
                  <p className="muted" style={{ margin: '6px 0 0' }}>
                    {t('payments.viewSubtitle')}
                    {view.paymentDate ? ` · ${String(view.paymentDate).slice(0, 16).replace('T', ' ')}` : ''}
                  </p>
                </div>
                <span className={payStatusBadgeClass(view.paymentStatus)} style={{ flexShrink: 0 }}>
                  {view.paymentStatus}
                </span>
              </div>
              <button
                type="button"
                className="inventory-modal__close"
                aria-label={t('payments.modalCloseAria')}
                onClick={() => setView(null)}
              >
                ×
              </button>
            </div>

            <div className="inventory-modal__scroll" id="payment-detail-print">
              <div
                style={{
                  textAlign: 'center',
                  padding: '20px 16px',
                  borderRadius: 14,
                  background: 'var(--card-inner, #f0fdf4)',
                  border: '1px solid rgba(34, 197, 94, 0.28)',
                  marginBottom: 22,
                }}
              >
                <div
                  className="muted"
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                  }}
                >
                  {t('payments.colAmount')}
                </div>
                <div
                  style={{
                    fontSize: 34,
                    fontWeight: 800,
                    color: '#166534',
                    marginTop: 8,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {formatRwf(view.amount)}
                </div>
                <div style={{ marginTop: 10, fontSize: 15, fontWeight: 600, color: 'var(--text2, #475569)' }}>
                  {paymentMethodDisplay(t, view.paymentMethod)}
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(228px, 1fr))',
                  gap: 12,
                }}
              >
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 12,
                    background: 'var(--card-inner, #f8fafc)',
                    border: '1px solid var(--border, #e2e8f0)',
                  }}
                >
                  <div
                    className="muted"
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      marginBottom: 6,
                    }}
                  >
                    {t('payments.colOrder')}
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>{view.orderNumber ?? '—'}</div>
                </div>
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 12,
                    background: 'var(--card-inner, #f8fafc)',
                    border: '1px solid var(--border, #e2e8f0)',
                  }}
                >
                  <div
                    className="muted"
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      marginBottom: 6,
                    }}
                  >
                    {t('payments.colCustomer')}
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 600 }}>{view.customerName ?? '—'}</div>
                </div>
                <div
                  style={{
                    padding: '12px 14px',
                    borderRadius: 12,
                    background: 'var(--card-inner, #f8fafc)',
                    border: '1px solid var(--border, #e2e8f0)',
                  }}
                >
                  <div
                    className="muted"
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      marginBottom: 6,
                    }}
                  >
                    {t('orderDetail.referenceLabel')}
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 600, wordBreak: 'break-word' }}>
                    {view.transactionReference ?? '—'}
                  </div>
                </div>
                {view.mobileNumber ? (
                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 12,
                      background: 'var(--card-inner, #f8fafc)',
                      border: '1px solid var(--border, #e2e8f0)',
                    }}
                  >
                    <div
                      className="muted"
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        marginBottom: 6,
                      }}
                    >
                      {t('orderDetail.phoneLabel')}
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 600 }}>{view.mobileNumber}</div>
                  </div>
                ) : null}
                {view.bankName ? (
                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 12,
                      background: 'var(--card-inner, #f8fafc)',
                      border: '1px solid var(--border, #e2e8f0)',
                    }}
                  >
                    <div
                      className="muted"
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        marginBottom: 6,
                      }}
                    >
                      {t('orderDetail.bankNameLabel')}
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 600 }}>{view.bankName}</div>
                  </div>
                ) : null}
                {view.bankTransactionId ? (
                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 12,
                      background: 'var(--card-inner, #f8fafc)',
                      border: '1px solid var(--border, #e2e8f0)',
                    }}
                  >
                    <div
                      className="muted"
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        marginBottom: 6,
                      }}
                    >
                      {t('payments.bankTxnId')}
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 600, wordBreak: 'break-word' }}>{view.bankTransactionId}</div>
                  </div>
                ) : null}
              </div>

              {view.notes ? (
                <div
                  style={{
                    marginTop: 14,
                    padding: '14px 16px',
                    borderRadius: 12,
                    background: 'var(--card-inner, #fffbeb)',
                    border: '1px solid rgba(234, 179, 8, 0.35)',
                  }}
                >
                  <div
                    className="muted"
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      marginBottom: 6,
                    }}
                  >
                    {t('orderDetail.notesLabel')}
                  </div>
                  <div style={{ fontSize: 14, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{view.notes}</div>
                </div>
              ) : null}

              <div
                style={{
                  marginTop: 20,
                  padding: '14px 16px',
                  borderRadius: 12,
                  border: '1px solid var(--border, #e2e8f0)',
                  background: 'var(--card-inner, #f8fafc)',
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 10, color: 'var(--text2, #64748b)' }}>
                  {t('payments.auditCreated')} / {t('payments.auditUpdated')}
                </div>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{view.createdBy ?? view.receivedByName ?? '—'}</div>
                <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                  {formatAuditDate(view.createdAt)}
                </div>
                <div style={{ fontSize: 14, fontWeight: 600, marginTop: 10 }}>{view.updatedBy ?? '—'}</div>
                {view.updatedBy ? (
                  <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                    {formatAuditDate(view.updatedAt)}
                  </div>
                ) : null}
                {(view.lastEditedByName || view.lastEditedAt) && (
                  <>
                    <div style={{ fontSize: 12, fontWeight: 700, marginTop: 12, color: 'var(--text2, #64748b)' }}>
                      {t('payments.lastEditedMeta')}
                    </div>
                    <div style={{ fontSize: 14, fontWeight: 600, marginTop: 4 }}>{view.lastEditedByName ?? '—'}</div>
                    <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                      {formatAuditDate(view.lastEditedAt)}
                    </div>
                  </>
                )}
              </div>

              {isAdmin && (
                <div
                  style={{
                    marginTop: 16,
                    padding: '14px 16px',
                    borderRadius: 12,
                    border: '1px solid var(--border, #e2e8f0)',
                    background: 'var(--card-inner, #fffbeb)',
                  }}
                >
                  <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>{t('payments.editHistoryTitle')}</div>
                  {viewEditLogsLoading && <p className="muted">{t('common.loading')}</p>}
                  {viewEditLogsErr && <p className="err">{viewEditLogsErr || t('payments.editHistoryLoadError')}</p>}
                  {!viewEditLogsLoading && !viewEditLogsErr && viewEditLogs.length === 0 && (
                    <p className="muted" style={{ margin: 0 }}>
                      {t('payments.editHistoryEmpty')}
                    </p>
                  )}
                  {!viewEditLogsLoading &&
                    viewEditLogs.map((log) => (
                      <div
                        key={log.id}
                        style={{
                          marginTop: 10,
                          paddingTop: 10,
                          borderTop: '1px dashed var(--border, #e2e8f0)',
                          fontSize: 13,
                        }}
                      >
                        <div style={{ fontWeight: 600 }}>
                          {log.editedByName ?? '—'} · {formatAuditDate(log.editedAt)}
                        </div>
                        {log.reason ? (
                          <div
                            style={{
                              marginTop: 8,
                              padding: '10px 12px',
                              borderRadius: 10,
                              background: 'rgba(255,255,255,0.65)',
                              border: '1px solid rgba(234, 179, 8, 0.35)',
                              fontSize: 13,
                              color: '#713f12',
                              lineHeight: 1.5,
                            }}
                          >
                            <span style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', color: '#a16207' }}>
                              {t('payments.editReasonLabel')}
                            </span>
                            <div style={{ marginTop: 4 }}>{log.reason}</div>
                          </div>
                        ) : null}
                        <PaymentEditDiffVisual oldValuesJson={log.oldValuesJson} newValuesJson={log.newValuesJson} t={t} />
                      </div>
                    ))}
                </div>
              )}

              <div
                style={{
                  marginTop: 18,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                  gap: 10,
                }}
              >
                <div
                  style={{
                    padding: '12px 10px',
                    borderRadius: 10,
                    textAlign: 'center',
                    background: 'var(--card-inner, #f1f5f9)',
                    border: '1px solid var(--border, #e2e8f0)',
                  }}
                >
                  <div className="muted" style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase' }}>
                    {t('payments.orderTotals')}
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 800, marginTop: 6 }}>{formatRwf(view.orderTotal)}</div>
                </div>
                <div
                  style={{
                    padding: '12px 10px',
                    borderRadius: 10,
                    textAlign: 'center',
                    background: 'rgba(34, 197, 94, 0.1)',
                    border: '1px solid rgba(34, 197, 94, 0.25)',
                  }}
                >
                  <div className="muted" style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase' }}>
                    {t('payments.paid')}
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 800, marginTop: 6, color: '#166534' }}>
                    {formatRwf(view.orderPaidAmount)}
                  </div>
                </div>
                <div
                  style={{
                    padding: '12px 10px',
                    borderRadius: 10,
                    textAlign: 'center',
                    background: 'var(--card-inner, #fef3c7)',
                    border: '1px solid rgba(245, 158, 11, 0.3)',
                  }}
                >
                  <div className="muted" style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase' }}>
                    {t('payments.remaining')}
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 800, marginTop: 6, color: '#b45309' }}>
                    {formatRwf(view.orderRemainingAmount)}
                  </div>
                </div>
              </div>
            </div>
            <div className="inventory-modal__footer--sticky">
              <button type="button" className="btn btn-outline" onClick={() => setView(null)}>
                {t('common.cancel')}
              </button>
              <button type="button" className="btn btn-primary" onClick={() => window.print()}>
                {t('payments.printReceipt')}
              </button>
            </div>
          </div>
        </div>
      )}

      {allTransactionsOpen && (
        <div
          className="modal-overlay open"
          style={{ zIndex: 10403, backdropFilter: 'blur(4px)' }}
          onClick={() => setAllTransactionsOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="modal inventory-modal inventory-modal--wide"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 1100, position: 'relative' }}
          >
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head inventory-modal__head--closable">
              <h2>{t('payments.allTransactionsTitle')}</h2>
              <p className="muted">{t('payments.allTransactionsSubtitle')}</p>
              <button
                type="button"
                className="inventory-modal__close"
                aria-label={t('payments.modalCloseAria')}
                onClick={() => setAllTransactionsOpen(false)}
              >
                ×
              </button>
            </div>
            <div className="inventory-modal__scroll" style={{ paddingTop: 12 }}>
              <div className="form-group" style={{ marginBottom: 12 }}>
                <input
                  value={allTxSearch}
                  onChange={(e) => setAllTxSearch(e.target.value)}
                  placeholder={t('payments.allTransactionsSearchPh')}
                  style={{ width: '100%' }}
                />
              </div>
              {allTxErr && <p className="err">{allTxErr}</p>}
              {allTxLoading && <p className="muted">{t('payments.allTxLoading')}</p>}
              {!allTxLoading && !allTxErr && allTxFiltered.length === 0 && (
                <p className="muted">{t('payments.allTxEmpty')}</p>
              )}
              {!allTxLoading && allTxFiltered.length > 0 && (
                <div style={{ overflowX: 'auto', border: '1px solid var(--border, #e2e8f0)', borderRadius: 12 }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, minWidth: 720 }}>
                    <thead>
                      <tr style={{ background: 'var(--card-inner, #f8fafc)', textAlign: 'left' }}>
                        <th style={{ padding: '10px 8px' }}>{t('payments.colOrder')}</th>
                        <th style={{ padding: '10px 8px' }}>{t('payments.colCustomer')}</th>
                        <th style={{ padding: '10px 8px' }}>{t('payments.allTxColOriginal')}</th>
                        <th style={{ padding: '10px 8px' }}>{t('payments.allTxColPaidTxn')}</th>
                        <th style={{ padding: '10px 8px' }}>{t('payments.allTxColRemaining')}</th>
                        <th style={{ padding: '10px 8px' }}>{t('payments.colMethod')}</th>
                        <th style={{ padding: '10px 8px' }}>{t('payments.colStatus')}</th>
                        <th style={{ padding: '10px 8px' }}>{t('payments.colDate')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allTxFiltered.map((row) => {
                        const vis = transactionRowVisual(row);
                        return (
                          <tr
                            key={row.id}
                            style={{
                              borderBottom: '1px solid var(--border, #e2e8f0)',
                              background: vis.rowBg,
                              borderLeft: `4px solid ${vis.accent}`,
                            }}
                          >
                            <td style={{ padding: '10px 8px', fontWeight: 600 }}>{row.orderNumber ?? '—'}</td>
                            <td style={{ padding: '10px 8px' }}>{row.customerName ?? '—'}</td>
                            <td style={{ padding: '10px 8px' }}>{formatRwf(row.orderTotal)}</td>
                            <td style={{ padding: '10px 8px' }}>{formatRwf(row.amountPaid ?? row.amount)}</td>
                            <td style={{ padding: '10px 8px' }}>{formatRwf(row.orderRemainingAmount)}</td>
                            <td style={{ padding: '10px 8px' }}>{paymentMethodDisplay(t, row.paymentMethod)}</td>
                            <td style={{ padding: '10px 8px' }}>
                              <span className={payStatusBadgeClass(row.paymentStatus)}>{row.paymentStatus ?? '—'}</span>
                            </td>
                            <td style={{ padding: '10px 8px', whiteSpace: 'nowrap' }}>
                              {row.paymentDate ? String(row.paymentDate).slice(0, 16).replace('T', ' ') : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="inventory-modal__footer--sticky">
              <button type="button" className="btn btn-outline" onClick={() => setAllTransactionsOpen(false)}>
                {t('common.close')}
              </button>
            </div>
          </div>
        </div>
      )}

      {editPay && (
        <div
          className="modal-overlay open"
          style={{ zIndex: 10402 }}
          onClick={() => {
            setEditPay(null);
            setEditContext(null);
          }}
        >
          <div
            className="modal inventory-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 520, position: 'relative' }}
          >
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head inventory-modal__head--closable">
              <h2>
                {t('payments.editTitle')} — {editPay.paymentNumber}
              </h2>
              <p className="muted">{t('payments.editModalSubtitle')}</p>
              <button
                type="button"
                className="inventory-modal__close"
                aria-label={t('payments.modalCloseAria')}
                onClick={() => {
                  setEditPay(null);
                  setEditContext(null);
                }}
              >
                ×
              </button>
            </div>
            <form onSubmit={submitEditPayment} className="inventory-modal__form-shell">
              <div className="inventory-modal__scroll">
                <ModalAlertBanner error={editModalError} success={toast} />
                {editContextLoading && <p className="muted">{t('common.loading')}</p>}

                {!editContextLoading && editContext && isManager && editContext.managerUiState === 'CAN_EDIT_UNTIL' && editContext.approvedUntil && (
                  <div
                    role="status"
                    style={{
                      padding: '12px 14px',
                      borderRadius: 10,
                      marginBottom: 16,
                      fontWeight: 600,
                      fontSize: 14,
                      background: 'rgba(34, 197, 94, 0.12)',
                      color: '#166534',
                      border: '1px solid rgba(34, 197, 94, 0.35)',
                    }}
                  >
                    {t('payments.badgeEditUntil', { time: formatAuditDate(editContext.approvedUntil) })}
                  </div>
                )}

                {!editContextLoading && editContext && isManager && editContext.managerUiState === 'PENDING' && (
                  <div
                    role="status"
                    style={{
                      padding: '12px 14px',
                      borderRadius: 10,
                      marginBottom: 16,
                      fontWeight: 600,
                      fontSize: 14,
                      background: 'rgba(59, 130, 246, 0.1)',
                      color: '#1d4ed8',
                      border: '1px solid rgba(59, 130, 246, 0.35)',
                    }}
                  >
                    {t('payments.managerPendingReview')}
                  </div>
                )}

                {!editContextLoading && editContext && isManager && editContext.managerUiState === 'PENDING_OTHER' && (
                  <div
                    role="status"
                    style={{
                      padding: '12px 14px',
                      borderRadius: 10,
                      marginBottom: 16,
                      fontWeight: 600,
                      fontSize: 14,
                      background: 'rgba(234, 179, 8, 0.14)',
                      color: '#92400e',
                      border: '1px solid rgba(245, 158, 11, 0.45)',
                    }}
                  >
                    {t('payments.managerPendingOther')}
                  </div>
                )}

                {!editContextLoading && editContext && isManager && editContext.managerUiState === 'REJECTED' && (
                  <div
                    role="status"
                    style={{
                      padding: '12px 14px',
                      borderRadius: 10,
                      marginBottom: 16,
                      fontWeight: 600,
                      fontSize: 14,
                      background: 'rgba(239, 68, 68, 0.1)',
                      color: '#b91c1c',
                      border: '1px solid rgba(248, 113, 113, 0.45)',
                    }}
                  >
                    {t('payments.managerRejected', { name: editContext.lastReviewerName ?? '—' })}
                  </div>
                )}

                {!editContextLoading && editContext && isManager && editContext.managerUiState === 'EXPIRED' && (
                  <div
                    role="status"
                    style={{
                      padding: '12px 14px',
                      borderRadius: 10,
                      marginBottom: 16,
                      fontWeight: 600,
                      fontSize: 14,
                      background: 'rgba(234, 179, 8, 0.14)',
                      color: '#92400e',
                      border: '1px solid rgba(245, 158, 11, 0.45)',
                    }}
                  >
                    {t('payments.managerExpired')}
                  </div>
                )}

                {!editContextLoading && editContext && isManager && editContext.managerUiState === 'USED_AFTER_APPROVAL' && (
                  <div
                    role="status"
                    style={{
                      padding: '12px 14px',
                      borderRadius: 10,
                      marginBottom: 16,
                      fontWeight: 600,
                      fontSize: 14,
                      background: 'var(--card-inner, #f1f5f9)',
                      color: '#475569',
                      border: '1px solid var(--border, #e2e8f0)',
                    }}
                  >
                    {t('payments.managerUsedSlot')}
                  </div>
                )}

                {showManagerRequestPanel && (
                  <div className="form-group" style={{ marginBottom: 16 }}>
                    <label>{t('payments.requestEditReasonLabel')}</label>
                    <textarea
                      rows={3}
                      value={managerRequestReason}
                      onChange={(e) => setManagerRequestReason(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ marginTop: 10 }}
                      onClick={() => void submitManagerEditRequest()}
                    >
                      {t('payments.requestEditButton')}
                    </button>
                  </div>
                )}

                <div className="form-group">
                  <label>{t('orderDetail.referenceLabel')}</label>
                  <input
                    value={editForm.transactionReference}
                    disabled={!canSavePaymentFields}
                    onChange={(e) => setEditForm((f) => ({ ...f, transactionReference: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label>{t('orderDetail.phoneLabel')}</label>
                  <input
                    value={editForm.mobileNumber}
                    disabled={!canSavePaymentFields}
                    onChange={(e) => setEditForm((f) => ({ ...f, mobileNumber: e.target.value }))}
                  />
                </div>
                <BankNameField
                  resetKey={editPay?.id ?? 0}
                  label={t('orderDetail.bankNameLabel')}
                  value={editForm.bankName}
                  onChange={(v) => setEditForm((f) => ({ ...f, bankName: v }))}
                  disabled={!canSavePaymentFields}
                />
                <div className="form-group">
                  <label>{t('payments.bankTxnId')}</label>
                  <input
                    value={editForm.bankTransactionId}
                    disabled={!canSavePaymentFields}
                    onChange={(e) => setEditForm((f) => ({ ...f, bankTransactionId: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label>{t('orderDetail.notesLabel')}</label>
                  <textarea
                    rows={3}
                    value={editForm.notes}
                    disabled={!canSavePaymentFields}
                    onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))}
                  />
                </div>

                {canSavePaymentFields && (
                  <div className="form-group">
                    <label>{t('payments.editReasonLabel')}</label>
                    <textarea rows={3} value={editReason} onChange={(e) => setEditReason(e.target.value)} />
                  </div>
                )}
              </div>
              <div className="inventory-modal__footer--sticky">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    setEditPay(null);
                    setEditContext(null);
                  }}
                >
                  {t('common.cancel')}
                </button>
                <button type="submit" className="btn btn-primary" disabled={!canSavePaymentFields}>
                  {t('payments.saveEdit')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
