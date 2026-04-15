import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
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
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import * as api from '@/api/api';
import type {
  CustomerDebtSummary,
  DebtAnalyticsResponse,
  DebtDashboardSummaryResponse,
  MonthlyDebtPaymentSummary,
  DebtPaymentHistoryEntry,
  DebtResponse,
  DebtReminderPreviewResponse,
  PaymentMethod,
  PaymentStatus,
} from '@/api/types';
import { apiErrorMessage } from '@/api/client';
import { ModalAlertBanner } from '@/components/modal/ModalAlertBanner';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/i18n/I18nContext';
import { ManagerPerm } from '@/components/permissions/ManagerPerm';
import '@/styles/suppliers.css';

export type DebtViewTab = 'OPEN' | 'UNPAID' | 'PARTIALLY_PAID' | 'OVERDUE' | 'PAID' | 'ALL';

export type DebtListSort =
  | ''
  | 'REMAINING_DESC'
  | 'REMAINING_ASC'
  | 'DUE_ASC'
  | 'DUE_DESC'
  | 'CREATED_ASC'
  | 'CREATED_DESC';

const SETTLE_METHODS: PaymentMethod[] = ['CASH', 'MOBILE_MONEY', 'BANK_TRANSFER', 'CHEQUE'];

const CHART_COLORS = ['#15803d', '#0d9488', '#2563eb', '#7c3aed', '#c026d3', '#ea580c'];

function num(v: string | number | null | undefined): number {
  if (v == null || v === '') return 0;
  const n = typeof v === 'number' ? v : Number(String(v).replace(/,/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function formatRwf(n: number): string {
  return `${n.toLocaleString('fr-FR')} RWF`;
}

function debtStatusClass(s: PaymentStatus | string | null | undefined): string {
  switch (s) {
    case 'PAID':
      return 'badge badge-green';
    case 'PARTIALLY_PAID':
      return 'badge badge-blue';
    case 'UNPAID':
      return 'badge badge-gray';
    case 'OVERDUE':
      return 'badge order-debt-overdue';
    default:
      return 'badge';
  }
}

function agingLabel(translate: (key: string) => string, code: string): string {
  const key = `debtsManager.aging_${code}`;
  const v = translate(key);
  return v === key ? code : v;
}

export function DebtsManagerPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [listSort, setListSort] = useState<DebtListSort>('');
  const [debtView, setDebtView] = useState<DebtViewTab>('OPEN');
  const [customerSearch, setCustomerSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [dueFrom, setDueFrom] = useState('');
  const [dueTo, setDueTo] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);

  const [groupedRows, setGroupedRows] = useState<CustomerDebtSummary[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [listErr, setListErr] = useState('');
  const [bulkErr, setBulkErr] = useState('');
  const [bulkReminderModalOpen, setBulkReminderModalOpen] = useState(false);
  const [bulkReminderLangByCustomer, setBulkReminderLangByCustomer] = useState<Record<number, 'en' | 'fr' | 'rw'>>({});
  const [bulkReminderDateByCustomer, setBulkReminderDateByCustomer] = useState<Record<number, string>>({});
  const [bulkReminderSending, setBulkReminderSending] = useState<Set<number>>(new Set());
  const [bulkDeadlineSaving, setBulkDeadlineSaving] = useState<Set<number>>(new Set());
  const [deadlinePickerCustomer, setDeadlinePickerCustomer] = useState<CustomerDebtSummary | null>(null);
  const [fixedDeadlinesOpen, setFixedDeadlinesOpen] = useState(false);
  const [bulkPreviewCustomer, setBulkPreviewCustomer] = useState<CustomerDebtSummary | null>(null);
  const [bulkPreviewSubject, setBulkPreviewSubject] = useState('');
  const [bulkPreviewHtml, setBulkPreviewHtml] = useState('');
  const [bulkPreviewOpen, setBulkPreviewOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [loading, setLoading] = useState(true);

  const [analytics, setAnalytics] = useState<DebtAnalyticsResponse | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsErr, setAnalyticsErr] = useState('');
  const [dashboard, setDashboard] = useState<DebtDashboardSummaryResponse | null>(null);

  const [summary, setSummary] = useState({
    totalDebt: 0,
    totalPaid: 0,
    totalRemaining: 0,
    overdueCount: 0,
  });

  const [remind, setRemind] = useState<DebtResponse | null>(null);
  const [remindMsg, setRemindMsg] = useState('');
  const [remindLang, setRemindLang] = useState<'en' | 'fr' | 'rw'>('en');
  const [remindErr, setRemindErr] = useState('');
  const [previewReminder, setPreviewReminder] = useState(false);
  const [previewPayload, setPreviewPayload] = useState<DebtReminderPreviewResponse | null>(null);
  const [originalPreviewHtml, setOriginalPreviewHtml] = useState('');
  const [editedPreviewSubject, setEditedPreviewSubject] = useState('');
  const [originalPreviewSubject, setOriginalPreviewSubject] = useState('');
  const previewEditableRef = useRef<HTMLDivElement | null>(null);

  const [settle, setSettle] = useState<DebtResponse | null>(null);
  const [settleAmount, setSettleAmount] = useState('');
  const [settleMethod, setSettleMethod] = useState<PaymentMethod>('CASH');
  const [settleRef, setSettleRef] = useState('');
  const [settleNotes, setSettleNotes] = useState('');
  const [settleErr, setSettleErr] = useState('');
  const [details, setDetails] = useState<CustomerDebtSummary | null>(null);
  const [historyByDebt, setHistoryByDebt] = useState<Record<number, DebtPaymentHistoryEntry[]>>({});
  const [monthlyByCustomer, setMonthlyByCustomer] = useState<Record<number, MonthlyDebtPaymentSummary[]>>({});
  const [monthDetails, setMonthDetails] = useState<{
    month: string;
    debtAmount: number;
    debtCount: number;
    paymentAmount: number;
    paymentCount: number;
  } | null>(null);
  const [selectedArchiveMonth, setSelectedArchiveMonth] = useState('');

  const [fadingIds, setFadingIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedSearch(customerSearch.trim()), 300);
    return () => window.clearTimeout(id);
  }, [customerSearch]);

  const loadSummary = useCallback(async () => {
    try {
      const k = await api.getDebtKpis();
      setSummary({
        totalDebt: num(k.totalOriginal),
        totalPaid: num(k.totalPaid),
        totalRemaining: num(k.totalRemainingOpen),
        overdueCount: k.overdueCount ?? 0,
      });
    } catch {
      /* ignore */
    }
  }, []);

  const loadAnalytics = useCallback(() => {
    setAnalyticsLoading(true);
    setAnalyticsErr('');
    api
      .getDebtAnalytics()
      .then(setAnalytics)
      .catch((e) => setAnalyticsErr(apiErrorMessage(e) || t('debtsManager.analyticsLoadError')))
      .finally(() => setAnalyticsLoading(false));
  }, [t]);

  const loadDashboard = useCallback(() => {
    api
      .getDebtDashboardSummary()
      .then(setDashboard)
      .catch(() => setDashboard(null));
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    setListErr('');
    api
      .getGroupedDebts({
        view: debtView,
        customerSearch: debouncedSearch || undefined,
        dueFrom: dueFrom || undefined,
        dueTo: dueTo || undefined,
        overdueOnly: overdueOnly || undefined,
        sort: listSort || undefined,
      })
      .then((p) => {
        setGroupedRows(p);
        setTotalPages(1);
      })
      .catch((e) => setListErr(apiErrorMessage(e)))
      .finally(() => setLoading(false));
  }, [debtView, debouncedSearch, dueFrom, dueTo, overdueOnly, listSort]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(''), 4000);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    setPage(0);
  }, [debtView, debouncedSearch, dueFrom, dueTo, overdueOnly, pageSize, listSort]);

  async function openDetails(row: CustomerDebtSummary) {
    setDetails(row);
    const next: Record<number, DebtPaymentHistoryEntry[]> = {};
    for (const d of row.debts) {
      try {
        const res = await api.getDebtPaymentHistory(d.id);
        next[d.id] = res.entries ?? [];
      } catch {
        next[d.id] = d.paymentHistory ?? [];
      }
    }
    setHistoryByDebt(next);
    try {
      const m = await api.getCustomerMonthlyDebtPayments(row.customerId);
      setMonthlyByCustomer((prev) => ({ ...prev, [row.customerId]: m }));
    } catch {
      setMonthlyByCustomer((prev) => ({ ...prev, [row.customerId]: [] }));
    }
  }

  async function loadReminderPreview() {
    if (!remind) return;
    const payload = await api.getDebtReminderPreview(remind.id, remindLang, remindMsg.trim() || undefined);
    setPreviewPayload(payload);
    const fullHtml = payload.html ?? '';
    setOriginalPreviewHtml(fullHtml);
    setOriginalPreviewSubject(payload.subject ?? '');
    setEditedPreviewSubject(payload.subject ?? '');
  }

  async function openReminderPreview(e: React.FormEvent) {
    e.preventDefault();
    await loadReminderPreview();
    setPreviewReminder(true);
  }

  async function sendReminderNow() {
    if (!remind) return;
    setRemindErr('');
    setToast('');
    try {
      await api.sendDebtReminder({
        debtId: remind.id,
        emailLanguage: remindLang,
        customMessage: remindMsg.trim() || undefined,
        customEmailSubject: editedPreviewSubject.trim() || undefined,
        customEmailHtml: `${previewEditableRef.current?.innerHTML ?? ''}`.trim() || undefined,
      });
      setToast(t('debtsManager.reminderSent'));
      setRemind(null);
      setPreviewReminder(false);
      setRemindMsg('');
      setPreviewPayload(null);
      setOriginalPreviewHtml('');
      setOriginalPreviewSubject('');
      setEditedPreviewSubject('');
      if (previewEditableRef.current) previewEditableRef.current.innerHTML = '';
      load();
      void loadSummary();
      loadAnalytics();
      loadDashboard();
    } catch (ex) {
      setRemindErr(apiErrorMessage(ex));
    }
  }

  useEffect(() => {
    if (!previewReminder) return;
    if (previewEditableRef.current) {
      previewEditableRef.current.innerHTML = originalPreviewHtml;
    }
  }, [previewReminder, originalPreviewHtml, remind?.id]);

  function openSettleModal(d: DebtResponse) {
    setSettleErr('');
    setSettle(d);
    setSettleAmount(String(num(d.remainingAmount)));
    setSettleMethod((d.paymentMethod as PaymentMethod) ?? 'CASH');
    setSettleRef(`REF-${Date.now()}`);
    setSettleNotes('');
  }

  async function submitSettle(e: React.FormEvent) {
    e.preventDefault();
    if (!settle) return;
    const amt = parseFloat(settleAmount.replace(',', '.'));
    const max = num(settle.remainingAmount);
    if (!Number.isFinite(amt) || amt <= 0 || amt > max + 1e-9) {
      setSettleErr(t('debtsManager.invalidSettle'));
      return;
    }
    setSettleErr('');
    try {
      const res = await api.settleDebt(settle.id, {
        amount: amt,
        paymentMethod: settleMethod,
        transactionReference: settleRef.trim() || undefined,
        notes: settleNotes.trim() || undefined,
      });
      if (res.fullyPaid) {
        setToast(t('debtsManager.settleFullToast'));
        if (debtView === 'OPEN') {
          setFadingIds((prev) => new Set(prev).add(settle.id));
          window.setTimeout(() => {
            setGroupedRows((prev) =>
              prev
                .map((g) => ({ ...g, debts: g.debts.filter((r) => r.id !== settle.id) }))
                .filter((g) => g.debts.length > 0),
            );
            setFadingIds((prev) => {
              const n = new Set(prev);
              n.delete(settle.id);
              return n;
            });
            load();
          }, 2000);
        } else {
          load();
        }
      } else {
        setToast(
          `${t('debtsManager.settlePartialToast')} ${num(res.remainingAmount).toLocaleString('fr-FR')} RWF.`,
        );
        load();
      }
      setSettle(null);
      void loadSummary();
      loadAnalytics();
      loadDashboard();
    } catch (ex) {
      setSettleErr(apiErrorMessage(ex));
    }
  }

  async function bulkReminders() {
    setBulkErr('');
    try {
      await api.sendDebtReminders();
      setToast(t('debtsManager.bulkRemindersSent'));
      load();
      loadDashboard();
    } catch (ex) {
      setBulkErr(apiErrorMessage(ex));
    }
  }

  function openBulkReminderModal() {
    const langInit: Record<number, 'en' | 'fr' | 'rw'> = {};
    const dateInit: Record<number, string> = {};
    const today = new Date();
    const next7 = new Date(today);
    next7.setDate(today.getDate() + 7);
    const defaultDate = next7.toISOString().slice(0, 10);
    for (const g of groupedRows) {
      langInit[g.customerId] = 'fr';
      dateInit[g.customerId] = defaultDate;
    }
    setBulkReminderLangByCustomer(langInit);
    setBulkReminderDateByCustomer(dateInit);
    setBulkErr('');
    setBulkReminderModalOpen(true);
  }

  function buildBulkReminderMessage(
    customerName: string,
    totalRemaining: number,
    dueDate: string,
    lang: 'en' | 'fr' | 'rw',
  ) {
    const amountText = `${totalRemaining.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} RWF`;
    if (lang === 'rw') {
      return `Muraho ${customerName}, turabibutsa ko mufite amafaranga asigaye angana na ${amountText}. Nyamuneka mutegure kwishyura mbere ya ${dueDate}.`;
    }
    if (lang === 'en') {
      return `Hello ${customerName}, your total outstanding balance is ${amountText}. Please arrange payment before ${dueDate}.`;
    }
    return `Bonjour ${customerName}, le montant total restant est de ${amountText}. Merci de planifier le paiement avant le ${dueDate}.`;
  }

  function escapeHtml(value: string) {
    return value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  function buildBulkReminderSubject(lang: 'en' | 'fr' | 'rw') {
    if (lang === 'rw') return "Ubutumwa bw'ishyura — amafaranga yose asigaye";
    if (lang === 'en') return 'Payment reminder — total outstanding balance';
    return 'Rappel de paiement — montant total restant';
  }

  function buildBulkReminderHtml(g: CustomerDebtSummary, lang: 'en' | 'fr' | 'rw', dueDate: string) {
    const total = formatRwf(num(g.totalRemaining));
    const customer = escapeHtml(g.customerName ?? '');
    const orders = g.orderCount;
    const greeting = lang === 'rw' ? `Muraho ${customer},` : lang === 'en' ? `Hello ${customer},` : `Bonjour ${customer},`;
    const intro =
      lang === 'rw'
        ? `Tubibutsa ko umwenda wose usigaye ku ma komande yawe ungana na <b>${total}</b>.`
        : lang === 'en'
          ? `This is a reminder that your total unpaid balance across your open orders is <b>${total}</b>.`
          : `Ceci est un rappel: le montant total impaye pour vos commandes ouvertes est de <b>${total}</b>.`;
    const ordersLabel = lang === 'rw' ? 'Umubare wa commandes' : lang === 'en' ? 'Open orders count' : 'Nombre de commandes ouvertes';
    const totalLabel = lang === 'rw' ? 'Amafaranga yose asigaye' : lang === 'en' ? 'Total outstanding amount' : 'Montant total restant';
    const dueLabel = lang === 'rw' ? 'Itariki ntarengwa yo kwishyura' : lang === 'en' ? 'Payment deadline date' : 'Date limite de paiement';
    const closingLine =
      lang === 'rw'
        ? t('debtsManager.bulkEmailClosingRw')
        : lang === 'en'
          ? t('debtsManager.bulkEmailClosingEn')
          : t('debtsManager.bulkEmailClosingFr');
    const brandLine = t('debtsManager.bulkEmailBrandLine');
    const outro =
      lang === 'rw'
        ? "Nyamuneka teganya kwishyura mbere y'itariki yashyizweho. Murakoze."
        : lang === 'en'
          ? 'Please arrange payment before the selected deadline. Thank you.'
          : 'Merci de planifier le paiement avant la date limite choisie.';

    return `
      <div style="font-family:Arial,sans-serif;background:#f3f4f6;padding:24px;">
        <div style="max-width:620px;margin:0 auto;background:#fff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
          <div style="background:#14532d;color:#fff;padding:20px 24px;text-align:center;font-size:22px;font-weight:700;">Gitera Safari Ltd</div>
          <div style="padding:24px;">
            <p style="margin:0 0 10px;color:#111827;font-size:16px;">${greeting}</p>
            <p style="margin:0 0 18px;color:#374151;line-height:1.6;">${intro}</p>
            <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:10px;padding:16px;">
              <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;">
                <tr>
                  <td style="color:#374151;padding:0 0 10px 0;font-weight:600;">${ordersLabel} :</td>
                  <td style="text-align:right;padding:0 0 10px 16px;"><b>${orders}</b></td>
                </tr>
                <tr>
                  <td style="color:#374151;padding:0 0 10px 0;font-weight:600;">${totalLabel} :</td>
                  <td style="text-align:right;padding:0 0 10px 16px;"><b style="color:#14532d;">${total}</b></td>
                </tr>
                <tr>
                  <td style="color:#374151;font-weight:600;">${dueLabel} :</td>
                  <td style="text-align:right;padding-left:16px;"><b>${escapeHtml(dueDate)}</b></td>
                </tr>
              </table>
            </div>
            <p style="margin:16px 0 0;color:#374151;line-height:1.6;">${outro}</p>
          </div>
          <div style="text-align:center;padding:18px;background:#f9fafb;border-top:1px solid #e5e7eb;color:#374151;font-size:13px;line-height:1.5;">
            ${closingLine}<br/><b style="color:#111827;">Gitera Safari Ltd</b><br/>${brandLine}
          </div>
        </div>
      </div>
    `.trim();
  }

  async function fixDeadlineForCustomer(g: CustomerDebtSummary) {
    const date = bulkReminderDateByCustomer[g.customerId];
    if (!date) {
      setBulkErr(`Select payment date for ${g.customerName}`);
      return;
    }
    const openDebts = g.debts.filter((d) => num(d.remainingAmount) > 0);
    if (openDebts.length === 0) {
      setBulkErr(`No open debt found for ${g.customerName}`);
      return;
    }
    setBulkDeadlineSaving((prev) => new Set(prev).add(g.customerId));
    setBulkErr('');
    try {
      await Promise.all(openDebts.map((d) => api.updateDebtDueDate(d.id, date)));
      setToast(`Deadline fixed for ${g.customerName} (${openDebts.length} debts)`);
      load();
      void loadSummary();
      loadDashboard();
    } catch (ex) {
      setBulkErr(apiErrorMessage(ex) || `Failed to fix deadline for ${g.customerName}`);
    } finally {
      setBulkDeadlineSaving((prev) => {
        const n = new Set(prev);
        n.delete(g.customerId);
        return n;
      });
    }
  }

  const fixedDeadlineRows = groupedRows.flatMap((g) =>
    g.debts
      .filter((d) => !!d.dueDate && num(d.remainingAmount) > 0)
      .map((d) => ({
        customerName: g.customerName,
        debtNumber: d.debtNumber,
        orderRef: d.orderNumber || '—',
        dueDate: d.dueDate || '—',
        remainingAmount: num(d.remainingAmount),
      })),
  );

  function openBulkReminderPreview(g: CustomerDebtSummary) {
    const lang = bulkReminderLangByCustomer[g.customerId] ?? 'fr';
    const date = bulkReminderDateByCustomer[g.customerId];
    if (!date) {
      setBulkErr(`Select payment date for ${g.customerName}`);
      return;
    }
    setBulkPreviewCustomer(g);
    setBulkPreviewSubject(buildBulkReminderSubject(lang));
    setBulkPreviewHtml(buildBulkReminderHtml(g, lang, date));
    setBulkPreviewOpen(true);
    setBulkErr('');
  }

  async function sendBulkReminderForCustomer(g: CustomerDebtSummary) {
    const targetDebt =
      g.debts
        .filter((d) => num(d.remainingAmount) > 0)
        .sort((a, b) => String(a.dueDate ?? '').localeCompare(String(b.dueDate ?? '')))[0] ?? g.debts[0];
    if (!targetDebt) {
      setBulkErr(`No debt found for ${g.customerName}`);
      return;
    }
    const lang = bulkReminderLangByCustomer[g.customerId] ?? 'fr';
    const date = bulkReminderDateByCustomer[g.customerId];
    if (!date) {
      setBulkErr(`Select payment date for ${g.customerName}`);
      return;
    }
    const message = buildBulkReminderMessage(g.customerName ?? '', num(g.totalRemaining), date, lang);
    const customHtml = buildBulkReminderHtml(g, lang, date);
    const customSubject = buildBulkReminderSubject(lang);
    const finalHtml =
      bulkPreviewCustomer?.customerId === g.customerId && bulkPreviewOpen ? bulkPreviewHtml : customHtml;
    const finalSubject =
      bulkPreviewCustomer?.customerId === g.customerId && bulkPreviewOpen ? bulkPreviewSubject : customSubject;
    setBulkReminderSending((prev) => new Set(prev).add(g.customerId));
    setBulkErr('');
    try {
      await api.sendDebtReminder({
        debtId: targetDebt.id,
        emailLanguage: lang,
        customMessage: message,
        customEmailSubject: finalSubject,
        customEmailHtml: finalHtml,
      });
      setToast(`Reminder sent to ${g.customerName}`);
      if (bulkPreviewCustomer?.customerId === g.customerId) {
        setBulkPreviewOpen(false);
      }
    } catch (ex) {
      setBulkErr(apiErrorMessage(ex) || `Failed to send reminder for ${g.customerName}`);
    } finally {
      setBulkReminderSending((prev) => {
        const n = new Set(prev);
        n.delete(g.customerId);
        return n;
      });
    }
  }

  const overdueRowStyle = useCallback((d: DebtResponse) => {
    if (d.status === 'OVERDUE' || d.isOverdue) {
      return { background: 'rgba(254, 226, 226, 0.35)' };
    }
    if (d.status === 'PAID') {
      return { background: 'rgba(220, 252, 231, 0.5)', transition: 'opacity 0.5s ease' };
    }
    return undefined;
  }, []);

  const tabBtn = (key: DebtViewTab, label: string) => (
    <button
      key={key}
      type="button"
      className={debtView === key ? 'btn btn-primary btn-sm' : 'btn btn-outline btn-sm'}
      onClick={() => setDebtView(key)}
    >
      {label}
    </button>
  );

  const agingChartData =
    analytics?.openAgingByDaysPastDue.map((b) => ({
      name: agingLabel(t, b.label),
      remaining: num(b.remainingTotal),
      count: b.debtCount,
    })) ?? [];

  const topDebtorsChart =
    analytics?.topDebtorsByRemaining.slice(0, 12).map((r) => ({
      name: (r.customerName ?? `#${r.customerId}`).slice(0, 22),
      remaining: num(r.totalRemaining),
    })) ?? [];

  const payerSpeedData =
    analytics?.fastestSettlingCustomers.map((r) => ({
      name: (r.customerName ?? `#${r.customerId}`).slice(0, 20),
      days: r.avgDaysToSettle != null ? Math.round(r.avgDaysToSettle * 10) / 10 : 0,
      count: r.settledDebtCount,
    })) ?? [];

  const monthlyCreated =
    analytics?.debtsCreatedByMonth.map((m) => ({
      month: m.month,
      amount: num(m.amount),
      count: m.count,
    })) ?? [];

  const dueMonthData =
    analytics?.openRemainingByDueMonth.map((m) => ({
      month: m.month,
      amount: num(m.amount),
    })) ?? [];

  const pieAging =
    analytics?.openAgingByDaysPastDue
      .filter((b) => num(b.remainingTotal) > 0)
      .map((b, i) => ({
        name: agingLabel(t, b.label),
        value: num(b.remainingTotal),
        color: CHART_COLORS[i % CHART_COLORS.length],
      })) ?? [];

  const paymentsByMonthMap = new Map((dashboard?.paymentsReceivedByMonth ?? []).map((x) => [x.month, x]));
  const allMonthsSet = new Set<string>();
  for (const d of analytics?.debtsCreatedByMonth ?? []) allMonthsSet.add(d.month);
  for (const p of dashboard?.paymentsReceivedByMonth ?? []) allMonthsSet.add(p.month);
  const allMonthsDesc = Array.from(allMonthsSet).sort((a, b) => b.localeCompare(a));
  const debtsByMonthRows = allMonthsDesc.map((month) => {
    const debt = (analytics?.debtsCreatedByMonth ?? []).find((d) => d.month === month);
    const pay = paymentsByMonthMap.get(month);
    return {
      month,
      debtAmount: num(debt?.amount),
      debtCount: debt?.count ?? 0,
      paymentAmount: num(pay?.totalAmount),
      paymentCount: pay?.paymentCount ?? 0,
    };
  });
  const latestFiveMonths = debtsByMonthRows.slice(0, 5);
  const archiveMonthOptions = allMonthsDesc.slice(5);
  const selectedMonthRow = selectedArchiveMonth
    ? debtsByMonthRows.find((r) => r.month === selectedArchiveMonth) ?? null
    : null;
  const displayedMonthRows = selectedMonthRow ? [selectedMonthRow] : latestFiveMonths;

  return (
    <>
      <div className="page-header suppliers-page-header">
        <div className="page-title">
          <h1>{t('debtsManager.title')}</h1>
          <p>{t('debtsManager.subtitle')}</p>
        </div>
        {isAdmin && (
          <button type="button" className="btn btn-primary btn-sm" onClick={openBulkReminderModal}>
            {t('debtsManager.sendBulkReminders')}
          </button>
        )}
      </div>

      <style>{`
        .order-debt-overdue {
          background: #7f1d1d;
          color: #fff;
          animation: debt-pulse 1.5s ease-in-out infinite;
        }
        @keyframes debt-pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.8; }
        }
        .debt-row-fade-out {
          opacity: 0.35;
          transition: opacity 1.5s ease;
        }
        .debts-chart-card {
          min-height: 260px;
          margin-bottom: 16px;
        }
        .debts-chart-title {
          font-size: 14px;
          font-weight: 600;
          margin: 0 0 8px;
        }
        .month-summary-head {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
          margin-bottom: 10px;
        }
        .month-summary-filter {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          padding: 6px 10px;
        }
        .month-summary-filter select {
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          padding: 4px 8px;
          background: #fff;
          min-width: 140px;
        }
        .month-metric {
          font-weight: 600;
          display: inline-block;
          padding: 3px 8px;
          border-radius: 999px;
          font-size: 12px;
        }
        .month-metric--debt {
          background: #fff7ed;
          color: #9a3412;
        }
        .month-metric--pay {
          background: #ecfdf3;
          color: #166534;
        }
        .month-metric--count {
          background: #eff6ff;
          color: #1d4ed8;
        }
        .btn-month-action {
          border-radius: 999px;
          padding: 6px 12px;
          font-weight: 600;
        }
        .bulk-reminder-table thead th {
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: .04em;
          color: #15803d;
        }
        .bulk-reminder-table tbody td {
          vertical-align: middle;
        }
        .bulk-actions {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
        }
        .bulk-chip {
          display: inline-block;
          padding: 4px 10px;
          border-radius: 999px;
          background: #ecfdf3;
          color: #166534;
          font-size: 12px;
          font-weight: 700;
        }
      `}</style>

      {toast && (
        <p style={{ color: '#166534', fontWeight: 600 }} role="status">
          {toast}
        </p>
      )}
      {bulkErr && <p className="err">{bulkErr}</p>}

      {bulkReminderModalOpen && (
        <div className="modal-overlay open" style={{ zIndex: 450 }} onClick={() => setBulkReminderModalOpen(false)}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 980 }}>
            <div className="inventory-modal__head">
              <h2>{t('debtsManager.bulkReminderTitle')}</h2>
              <p className="muted">{t('debtsManager.bulkReminderSubtitle')}</p>
              <div style={{ marginTop: 8 }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setFixedDeadlinesOpen(true)}>
                  {t('debtsManager.bulkViewFixedDeadlines')}
                </button>
              </div>
            </div>
            <div className="inventory-modal__body">
              <div style={{ overflowX: 'auto' }}>
                <table className="table bulk-reminder-table">
                  <thead>
                    <tr>
                      <th>{t('debtsManager.bulkColCustomer')}</th>
                      <th>{t('debtsManager.bulkColOrders')}</th>
                      <th>{t('debtsManager.bulkColTotalRemaining')}</th>
                      <th>{t('debtsManager.bulkColLanguage')}</th>
                      <th>{t('debtsManager.bulkColAction')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groupedRows.map((g) => (
                      <tr key={g.customerId}>
                        <td>
                          <div style={{ fontWeight: 700 }}>{g.customerName}</div>
                          <div className="muted" style={{ fontSize: 12 }}>
                            ID #{g.customerId}
                          </div>
                        </td>
                        <td>
                          <span className="bulk-chip">{t('debtsManager.bulkOrdersCount', { count: g.orderCount })}</span>
                        </td>
                        <td style={{ fontWeight: 700, color: '#111827' }}>{formatRwf(num(g.totalRemaining))}</td>
                        <td>
                          <select
                            value={bulkReminderLangByCustomer[g.customerId] ?? 'fr'}
                            onChange={(e) =>
                              setBulkReminderLangByCustomer((prev) => ({
                                ...prev,
                                [g.customerId]: e.target.value as 'en' | 'fr' | 'rw',
                              }))
                            }
                          >
                            <option value="fr">{t('debtsManager.langFrench')}</option>
                            <option value="rw">{t('debtsManager.langKinyarwanda')}</option>
                            <option value="en">{t('debtsManager.langEnglish')}</option>
                          </select>
                        </td>
                        <td>
                          <div className="bulk-actions">
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              disabled={bulkDeadlineSaving.has(g.customerId)}
                              onClick={() => setDeadlinePickerCustomer(g)}
                            >
                              {bulkDeadlineSaving.has(g.customerId) ? t('debtsManager.bulkSaving') : t('debtsManager.bulkFixDeadline')}
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              disabled={bulkReminderSending.has(g.customerId)}
                              onClick={() => openBulkReminderPreview(g)}
                            >
                              {t('debtsManager.bulkViewMessage')}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {groupedRows.length === 0 && (
                      <tr>
                        <td colSpan={5} className="muted">
                          {t('debtsManager.bulkNoCustomers')}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
                <button type="button" className="btn btn-outline" onClick={() => setBulkReminderModalOpen(false)}>
                  {t('debtsManager.bulkClose')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {deadlinePickerCustomer && (
        <div className="modal-overlay open" style={{ zIndex: 452 }} onClick={() => setDeadlinePickerCustomer(null)}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }}>
            <div className="inventory-modal__head">
              <h2>{t('debtsManager.bulkFixDeadlineTitle')}</h2>
              <p className="muted">{deadlinePickerCustomer.customerName}</p>
            </div>
            <div className="inventory-modal__body">
              <div className="form-group">
                <label>{t('debtsManager.bulkChooseDeadlineDate')}</label>
                <input
                  type="date"
                  value={bulkReminderDateByCustomer[deadlinePickerCustomer.customerId] ?? ''}
                  onChange={(e) =>
                    setBulkReminderDateByCustomer((prev) => ({
                      ...prev,
                      [deadlinePickerCustomer.customerId]: e.target.value,
                    }))
                  }
                />
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-outline" onClick={() => setDeadlinePickerCustomer(null)}>
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={bulkDeadlineSaving.has(deadlinePickerCustomer.customerId)}
                  onClick={async () => {
                    await fixDeadlineForCustomer(deadlinePickerCustomer);
                    setDeadlinePickerCustomer(null);
                  }}
                >
                  {bulkDeadlineSaving.has(deadlinePickerCustomer.customerId)
                    ? t('debtsManager.bulkSaving')
                    : t('debtsManager.bulkSaveDeadline')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {fixedDeadlinesOpen && (
        <div className="modal-overlay open" style={{ zIndex: 453 }} onClick={() => setFixedDeadlinesOpen(false)}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 900 }}>
            <div className="inventory-modal__head">
              <h2>{t('debtsManager.fixedDeadlinesTitle')}</h2>
              <p className="muted">{t('debtsManager.fixedDeadlinesSubtitle')}</p>
            </div>
            <div className="inventory-modal__body">
              <div style={{ overflowX: 'auto' }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>{t('debtsManager.bulkColCustomer')}</th>
                      <th>{t('debtsManager.bulkColDebt')}</th>
                      <th>{t('debtsManager.bulkColOrder')}</th>
                      <th>{t('debtsManager.bulkColDeadline')}</th>
                      <th>{t('debtsManager.bulkColTotalRemaining')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fixedDeadlineRows.map((r, i) => (
                      <tr key={`${r.debtNumber}-${i}`}>
                        <td>{r.customerName}</td>
                        <td>{r.debtNumber}</td>
                        <td>{r.orderRef}</td>
                        <td>{r.dueDate}</td>
                        <td>{formatRwf(r.remainingAmount)}</td>
                      </tr>
                    ))}
                    {fixedDeadlineRows.length === 0 && (
                      <tr>
                        <td colSpan={5} className="muted">
                          {t('debtsManager.bulkNoFixedDeadlines')}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
                <button type="button" className="btn btn-outline" onClick={() => setFixedDeadlinesOpen(false)}>
                  {t('debtsManager.bulkClose')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {bulkPreviewOpen && bulkPreviewCustomer && (
        <div className="modal-overlay open" style={{ zIndex: 451 }} onClick={() => setBulkPreviewOpen(false)}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 760 }}>
            <div className="inventory-modal__head">
              <h2>{t('debtsManager.bulkPreviewTitle', { name: bulkPreviewCustomer.customerName ?? '' })}</h2>
              <p className="muted">
                {t('debtsManager.bulkPreviewTotalRemaining', {
                  amount: formatRwf(num(bulkPreviewCustomer.totalRemaining)),
                })}
              </p>
            </div>
            <div className="inventory-modal__body">
              <div className="form-group">
                <label>{t('debtsManager.bulkSubject')}</label>
                <input value={bulkPreviewSubject} onChange={(e) => setBulkPreviewSubject(e.target.value)} />
              </div>
              <div className="form-group">
                <label>{t('debtsManager.bulkEmailPreview')}</label>
                <div
                  style={{
                    maxHeight: 380,
                    overflow: 'auto',
                    border: '1px solid #dbe2ea',
                    borderRadius: 10,
                    background: '#fff',
                    padding: 8,
                  }}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={(e) => setBulkPreviewHtml((e.currentTarget as HTMLDivElement).innerHTML)}
                  dangerouslySetInnerHTML={{ __html: bulkPreviewHtml }}
                />
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-outline" onClick={() => setBulkPreviewOpen(false)}>
                  {t('debtsManager.bulkBack')}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={bulkReminderSending.has(bulkPreviewCustomer.customerId)}
                  onClick={() => void sendBulkReminderForCustomer(bulkPreviewCustomer)}
                >
                  {bulkReminderSending.has(bulkPreviewCustomer.customerId)
                    ? t('debtsManager.bulkSending')
                    : t('debtsManager.bulkSendEmail')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {listErr && <p className="err">{listErr}</p>}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 12,
          marginBottom: 16,
          alignItems: 'stretch',
        }}
      >
        <div className="card" style={{ margin: 0 }}>
          <div className="muted">{t('debtsManager.cardTotalDebt')}</div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>{formatRwf(summary.totalDebt)}</div>
        </div>
        <div className="card" style={{ margin: 0 }}>
          <div className="muted">{t('debtsManager.cardTotalPaid')}</div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>{formatRwf(summary.totalPaid)}</div>
        </div>
        <div className="card" style={{ margin: 0 }}>
          <div className="muted">{t('debtsManager.cardRemaining')}</div>
          <div style={{ fontSize: 20, fontWeight: 700 }}>{formatRwf(summary.totalRemaining)}</div>
        </div>
        <div className="card" style={{ margin: 0, borderColor: summary.overdueCount > 0 ? '#fca5a5' : undefined }}>
          <div className="muted">{t('debtsManager.cardOverdue')}</div>
          <div style={{ fontSize: 20, fontWeight: 700, color: summary.overdueCount > 0 ? '#b91c1c' : undefined }}>
            {summary.overdueCount}
          </div>
        </div>
      </div>

      {dashboard && (
        <div className="card" style={{ marginBottom: 16 }}>
          <h2 className="debts-chart-title" style={{ marginBottom: 12 }}>
            {t('debtsManager.sectionDashboard')}
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
            <div className="card" style={{ margin: 0 }}>
              <div className="debts-chart-title">{t('debtsManager.dashboardAmounts')}</div>
              <div className="suppliers-table-wrap table-wrap">
                <table>
                  <tbody>
                    <tr>
                      <td>{t('debtsManager.dashboardOpenRemaining')}</td>
                      <td style={{ fontWeight: 700 }}>{formatRwf(num(dashboard.totalOpenRemaining))}</td>
                    </tr>
                    <tr>
                      <td>{t('debtsManager.dashboardPaidLifetime')}</td>
                      <td style={{ fontWeight: 700, color: '#166534' }}>{formatRwf(num(dashboard.totalPaidOnDebtsLifetime))}</td>
                    </tr>
                    <tr>
                      <td>{t('debtsManager.dashboardOriginalAll')}</td>
                      <td>{formatRwf(num(dashboard.totalOriginalAllDebts))}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
            <div className="card" style={{ margin: 0 }}>
              <div className="debts-chart-title">{t('debtsManager.dashboardCounts')}</div>
              <div className="suppliers-table-wrap table-wrap">
                <table>
                  <tbody>
                    <tr>
                      <td>{t('debtsManager.dashboardOpenRows')}</td>
                      <td style={{ fontWeight: 700 }}>{dashboard.openDebtRowCount}</td>
                    </tr>
                    <tr>
                      <td>{t('debtsManager.dashboardPaidRows')}</td>
                      <td style={{ fontWeight: 700 }}>{dashboard.fullyPaidDebtRowCount}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
            <div className="card" style={{ margin: 0, gridColumn: '1 / -1' }}>
              <div className="debts-chart-title">{t('debtsManager.dashboardPaymentsByMonth')}</div>
              {dashboard.paymentsReceivedByMonth.length === 0 ? (
                <p className="muted">{t('debtsManager.dashboardNoMonthly')}</p>
              ) : (
                <div className="suppliers-table-wrap table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>{t('debtsManager.dashboardMonth')}</th>
                        <th>{t('debtsManager.dashboardReceived')}</th>
                        <th>{t('debtsManager.count')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboard.paymentsReceivedByMonth.map((row) => (
                        <tr key={row.month}>
                          <td>{row.month}</td>
                          <td>{formatRwf(num(row.totalAmount))}</td>
                          <td>{row.paymentCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="card" style={{ margin: 0, gridColumn: '1 / -1' }}>
              <div className="debts-chart-title">{t('debtsManager.dashboardRecentPaid')}</div>
              {dashboard.recentPaidPayments.length === 0 ? (
                <p className="muted">{t('debtsManager.dashboardNoRecent')}</p>
              ) : (
                <div className="suppliers-table-wrap table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>{t('debtsManager.colCustomer')}</th>
                        <th>{t('debtsManager.dashboardColAmount')}</th>
                        <th>{t('debtsManager.method')}</th>
                        <th>{t('debtsManager.dashboardPaidOn')}</th>
                        <th>{t('debtsManager.colOrder')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dashboard.recentPaidPayments.map((r) => (
                        <tr key={r.paymentId}>
                          <td>{r.customerName ?? '—'}</td>
                          <td>{formatRwf(num(r.amount))}</td>
                          <td>{r.paymentMethod ?? '—'}</td>
                          <td>{r.paymentDate ? String(r.paymentDate).slice(0, 16).replace('T', ' ') : '—'}</td>
                          <td>
                            {r.salesOrderId != null ? (
                              <Link to={`/app/orders/${r.salesOrderId}`}>{r.orderNumber ?? `#${r.salesOrderId}`}</Link>
                            ) : (
                              r.orderNumber ?? '—'
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="card" style={{ margin: 0, gridColumn: '1 / -1' }}>
              <div className="month-summary-head">
                <div className="debts-chart-title" style={{ margin: 0 }}>Debts and payments by month</div>
                <div className="month-summary-filter">
                  <label className="muted" style={{ margin: 0 }}>Other month</label>
                  <select
                    value={selectedArchiveMonth}
                    onChange={(e) => setSelectedArchiveMonth(e.target.value)}
                  >
                    <option value="">Last 5 months</option>
                    {archiveMonthOptions.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="suppliers-table-wrap table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Debt amount</th>
                      <th>Debt records</th>
                      <th>Payments amount</th>
                      <th>Payments count</th>
                      <th>{t('orders.actions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayedMonthRows.map((r) => (
                      <tr key={r.month}>
                        <td>{r.month}</td>
                        <td>
                          <span className="month-metric month-metric--debt">{formatRwf(r.debtAmount)}</span>
                        </td>
                        <td>
                          <span className="month-metric month-metric--count">{r.debtCount}</span>
                        </td>
                        <td>
                          <span className="month-metric month-metric--pay">{formatRwf(r.paymentAmount)}</span>
                        </td>
                        <td>
                          <span className="month-metric month-metric--count">{r.paymentCount}</span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm btn-month-action"
                            onClick={() => setMonthDetails(r)}
                          >
                            Details
                          </button>
                        </td>
                      </tr>
                    ))}
                    {displayedMonthRows.length === 0 && (
                      <tr>
                        <td colSpan={6} className="muted">
                          No monthly debt/payment data.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="card" style={{ marginBottom: 16 }}>
        <h2 className="debts-chart-title" style={{ marginBottom: 12 }}>
          {t('debtsManager.sectionAnalytics')}
        </h2>
        {analyticsLoading && <p className="muted">{t('common.loading')}</p>}
        {analyticsErr && <p className="err">{analyticsErr}</p>}
        {analytics && !analyticsLoading && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
            <div className="card debts-chart-card" style={{ margin: 0 }}>
              <div className="debts-chart-title">{t('debtsManager.chartNewDebtsByMonth')}</div>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={monthlyCreated}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => formatRwf(Number(v ?? 0))} />
                  <Bar dataKey="amount" fill="#15803d" name={t('debtsManager.amountThousands')} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="card debts-chart-card" style={{ margin: 0 }}>
              <div className="debts-chart-title">{t('debtsManager.chartAging')}</div>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart layout="vertical" data={agingChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(v) => formatRwf(Number(v ?? 0))} />
                  <Bar dataKey="remaining" fill="#b91c1c" name={t('debtsManager.amountThousands')} radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="card debts-chart-card" style={{ margin: 0 }}>
              <div className="debts-chart-title">{t('debtsManager.chartDueMonth')}</div>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={dueMonthData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => formatRwf(Number(v ?? 0))} />
                  <Line type="monotone" dataKey="amount" stroke="#2563eb" strokeWidth={2} dot />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="card debts-chart-card" style={{ margin: 0 }}>
              <div className="debts-chart-title">{t('debtsManager.chartTopDebtors')}</div>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={topDebtorsChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} angle={-25} textAnchor="end" height={70} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => formatRwf(Number(v ?? 0))} />
                  <Bar dataKey="remaining" fill="#7c3aed" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {pieAging.length > 0 && (
              <div className="card debts-chart-card" style={{ margin: 0 }}>
                <div className="debts-chart-title">{t('debtsManager.chartAging')} (mix)</div>
                <ResponsiveContainer width="100%" height={240}>
                  <PieChart>
                    <Pie data={pieAging} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                      {pieAging.map((entry, i) => (
                        <Cell key={entry.name} fill={entry.color ?? CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => formatRwf(Number(v ?? 0))} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}

            {payerSpeedData.length > 0 && (
              <div className="card debts-chart-card" style={{ margin: 0 }}>
                <div className="debts-chart-title">{t('debtsManager.chartPaymentSpeed')}</div>
                <ResponsiveContainer width="100%" height={260}>
                  <RadarChart data={payerSpeedData.slice(0, 8)}>
                    <PolarGrid />
                    <PolarAngleAxis dataKey="name" tick={{ fontSize: 9 }} />
                    <Radar name={t('debtsManager.colAvgDays')} dataKey="days" stroke="#0d9488" fill="#0d9488" fillOpacity={0.35} />
                    <Tooltip />
                    <Legend />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        )}

        {analytics && analytics.longestOpenDebts.length > 0 && (
          <div className="card" style={{ marginTop: 16 }}>
            <div className="debts-chart-title">{t('debtsManager.tableLongestOpen')}</div>
            <div className="suppliers-table-wrap table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{t('debtsManager.colDebt')}</th>
                    <th>{t('debtsManager.colCustomer')}</th>
                    <th>{t('debtsManager.colRemaining')}</th>
                    <th>{t('debtsManager.colDue')}</th>
                    <th>{t('debtsManager.daysOverdue')}</th>
                    <th>{t('debtsManager.colAge')}</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.longestOpenDebts.map((r) => (
                    <tr key={r.debtId}>
                      <td>
                        {r.salesOrderId != null ? (
                          <Link to={`/app/orders/${r.salesOrderId}`}>{r.debtNumber}</Link>
                        ) : (
                          r.debtNumber
                        )}
                      </td>
                      <td>{r.customerName ?? '—'}</td>
                      <td>{formatRwf(num(r.remainingAmount))}</td>
                      <td>{r.dueDate ?? '—'}</td>
                      <td>{r.daysOverdue}</td>
                      <td>{r.daysSinceCreated}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12, alignItems: 'center' }}>
          {tabBtn('OPEN', t('debtsManager.tabOpen'))}
          {tabBtn('UNPAID', t('debtsManager.tabUnpaid'))}
          {tabBtn('PARTIALLY_PAID', t('debtsManager.tabPartial'))}
          {tabBtn('OVERDUE', t('debtsManager.tabOverdue'))}
          {tabBtn('PAID', t('debtsManager.tabPaid'))}
          {tabBtn('ALL', t('debtsManager.tabAll'))}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
          <div className="form-group" style={{ minWidth: 200, flex: 1 }}>
            <label>{t('debtsManager.filterCustomer')}</label>
            <input value={customerSearch} onChange={(e) => setCustomerSearch(e.target.value)} />
          </div>
          <div className="form-group" style={{ minWidth: 130 }}>
            <label>{t('debtsManager.dueFrom')}</label>
            <input type="date" value={dueFrom} onChange={(e) => setDueFrom(e.target.value)} />
          </div>
          <div className="form-group" style={{ minWidth: 130 }}>
            <label>{t('debtsManager.dueTo')}</label>
            <input type="date" value={dueTo} onChange={(e) => setDueTo(e.target.value)} />
          </div>
          <div className="form-group" style={{ minWidth: 140 }}>
            <label>{t('debtsManager.sortLabel')}</label>
            <select value={listSort} onChange={(e) => setListSort(e.target.value as DebtListSort)}>
              <option value="">{t('debtsManager.sortDefault')}</option>
              <option value="REMAINING_DESC">{t('debtsManager.sortRemainingDesc')}</option>
              <option value="REMAINING_ASC">{t('debtsManager.sortRemainingAsc')}</option>
              <option value="DUE_ASC">{t('debtsManager.sortDueAsc')}</option>
              <option value="DUE_DESC">{t('debtsManager.sortDueDesc')}</option>
              <option value="CREATED_ASC">{t('debtsManager.sortCreatedAsc')}</option>
              <option value="CREATED_DESC">{t('debtsManager.sortCreatedDesc')}</option>
            </select>
          </div>
          <div className="form-group" style={{ minWidth: 120 }}>
            <label>{t('debtsManager.pageSize')}</label>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(0);
              }}
            >
              {[25, 50, 100, 200].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <input type="checkbox" checked={overdueOnly} onChange={(e) => setOverdueOnly(e.target.checked)} />
            {t('debtsManager.overdueOnly')}
          </label>
        </div>
      </div>

      <div className="card">
        {loading && <p className="muted">{t('common.loading')}</p>}
        {!loading && groupedRows.length === 0 && <p className="muted">{t('debtsManager.empty')}</p>}
        {!loading && groupedRows.length > 0 && (
          <div className="suppliers-table-wrap table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t('debtsManager.colCustomer')}</th>
                  <th>Orders</th>
                  <th>{t('debtsManager.colOriginal')}</th>
                  <th>{t('debtsManager.colPaid')}</th>
                  <th>{t('debtsManager.colRemaining')}</th>
                  <th>{t('debtsManager.colStatus')}</th>
                  <th>{t('orders.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {groupedRows.map((g) => (
                  <tr key={g.customerId} className="suppliers-row">
                    <td>
                      {g.customerName ?? `#${g.customerId}`}{' '}
                      <span
                        className="badge"
                        style={{
                          marginLeft: 6,
                          background:
                            (g.overdueCount ?? 0) > 0 ? '#7f1d1d' : (g.dueSoonCount ?? 0) > 0 ? '#92400e' : '#166534',
                          color: '#fff',
                        }}
                      >
                        {(g.overdueCount ?? 0) > 0 ? 'OVERDUE' : (g.dueSoonCount ?? 0) > 0 ? 'DUE_SOON' : 'ON_TRACK'}
                      </span>
                      <div className="muted" style={{ fontSize: 12 }}>
                        Next: {g.nextDueOrderRef ?? '—'} · {g.nextDueDate ?? '—'} · {formatRwf(num(g.nextDueAmount))}
                      </div>
                    </td>
                    <td>{g.orderCount}</td>
                    <td>{formatRwf(num(g.totalOriginal))}</td>
                    <td>{formatRwf(num(g.totalPaid))}</td>
                    <td>{formatRwf(num(g.totalRemaining))}</td>
                    <td>
                      <span className={debtStatusClass(g.worstStatus)}>{g.worstStatus}</span>
                    </td>
                    <td>
                      <button type="button" className="btn btn-outline btn-sm" onClick={() => void openDetails(g)}>
                        View Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {details && (
        <div
          className="modal-overlay open"
          style={{ zIndex: 399 }}
          onClick={() => {
            setDetails(null);
            setHistoryByDebt({});
          }}
        >
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 960 }}>
            <div className="inventory-modal__head">
              <h2>{details.customerName}</h2>
              <p className="muted">
                Total original: {formatRwf(num(details.totalOriginal))} · Total paid: {formatRwf(num(details.totalPaid))}
                {' · '}Remaining: {formatRwf(num(details.totalRemaining))}
              </p>
            </div>
            <div className="inventory-modal__body">
              <div className="suppliers-table-wrap table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>{t('debtsManager.colDebt')}</th>
                      <th>{t('debtsManager.colOrder')}</th>
                      <th>{t('debtsManager.colOriginal')}</th>
                      <th>{t('debtsManager.colPaid')}</th>
                      <th>{t('debtsManager.colRemaining')}</th>
                      <th>{t('debtsManager.colDue')}</th>
                      <th>{t('debtsManager.colStatus')}</th>
                      <th>{t('orders.actions')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {details.debts.map((d) => (
                      <tr key={d.id}>
                        <td>{d.debtNumber}</td>
                        <td>{d.orderNumber ?? '—'}</td>
                        <td>{formatRwf(num(d.originalAmount))}</td>
                        <td>{formatRwf(num(d.paidAmount))}</td>
                        <td>{formatRwf(num(d.remainingAmount))}</td>
                        <td>{d.dueDate ?? '—'}</td>
                        <td>
                          <span className={debtStatusClass(d.status)}>{d.status}</span>
                        </td>
                        <td>
                          <ManagerPerm module="DEBTS_MANAGER" action="edit">
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => {
                                setRemindErr('');
                                setRemindMsg('');
                                setRemindLang('en');
                                setRemind(d);
                              }}
                            >
                              {t('debtsManager.remind')}
                            </button>
                          </ManagerPerm>
                          {num(d.remainingAmount) > 0 && d.status !== 'PAID' && (
                            <ManagerPerm module="DEBTS_MANAGER" action="edit">
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                style={{ marginLeft: 6 }}
                                onClick={() => openSettleModal(d)}
                              >
                                {t('debtsManager.settle')}
                              </button>
                            </ManagerPerm>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {details.debts.map((d) => (
                <div key={`hist-${d.id}`} style={{ marginTop: 12 }}>
                  <div className="muted" style={{ marginBottom: 4 }}>
                    Payment history — {d.debtNumber}
                  </div>
                  <div className="suppliers-table-wrap table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Amount</th>
                          <th>Method</th>
                          <th>Recorded by</th>
                          <th>Notes</th>
                          <th>Remaining after</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(historyByDebt[d.id] ?? []).map((h, i) => (
                          <tr key={`${d.id}-${i}`}>
                            <td>{h.paymentDate ? String(h.paymentDate).slice(0, 16).replace('T', ' ') : '—'}</td>
                            <td>{formatRwf(num(h.amount))}</td>
                            <td>{h.paymentMethod ?? '—'}</td>
                            <td>{h.recordedBy ?? '—'}</td>
                            <td>{h.notes ?? '—'}</td>
                            <td>{formatRwf(num(h.remainingAfterPayment))}</td>
                          </tr>
                        ))}
                        {(historyByDebt[d.id] ?? []).length === 0 && (
                          <tr>
                            <td colSpan={6} className="muted">
                              No payment history.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
              <div style={{ marginTop: 16 }}>
                <div className="debts-chart-title">Payment history by month</div>
                <div className="suppliers-table-wrap table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Month</th>
                        <th>Paid</th>
                        <th>Transactions</th>
                        <th>Orders affected</th>
                        <th>Remaining after</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(monthlyByCustomer[details.customerId] ?? []).map((m) => (
                        <tr key={m.yearMonth}>
                          <td>{m.yearMonth}</td>
                          <td>{formatRwf(num(m.totalPaidThisMonth))}</td>
                          <td>{m.paymentCount}</td>
                          <td>{(m.ordersAffected ?? []).join(', ') || '—'}</td>
                          <td>{formatRwf(num(m.remainingAfterMonth))}</td>
                        </tr>
                      ))}
                      {(monthlyByCustomer[details.customerId] ?? []).length === 0 && (
                        <tr>
                          <td colSpan={5} className="muted">
                            No monthly payment history.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {monthDetails && (
        <div className="modal-overlay open" style={{ zIndex: 398 }} onClick={() => setMonthDetails(null)}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 560 }}>
            <div className="inventory-modal__head">
              <h2>Month details — {monthDetails.month}</h2>
            </div>
            <div className="inventory-modal__body">
              <div className="suppliers-table-wrap table-wrap">
                <table>
                  <tbody>
                    <tr>
                      <td>Debt amount</td>
                      <td style={{ fontWeight: 700 }}>{formatRwf(monthDetails.debtAmount)}</td>
                    </tr>
                    <tr>
                      <td>Debt records created</td>
                      <td>{monthDetails.debtCount}</td>
                    </tr>
                    <tr>
                      <td>Payments received</td>
                      <td style={{ color: '#166534', fontWeight: 700 }}>{formatRwf(monthDetails.paymentAmount)}</td>
                    </tr>
                    <tr>
                      <td>Payments transactions</td>
                      <td>{monthDetails.paymentCount}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {remind && (
        <div
          className="modal-overlay open"
          style={{ zIndex: 400 }}
          onClick={() => {
            setRemind(null);
            setRemindErr('');
            setPreviewPayload(null);
          }}
        >
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head">
              <h2>{t('debtsManager.remindTitle')}</h2>
              <p className="muted">
                {remind.debtNumber} · {remind.customerName}
              </p>
            </div>
            <form onSubmit={openReminderPreview} className="inventory-modal__body">
              <ModalAlertBanner error={remindErr} success={toast} />
              <div className="form-group">
                <label>{t('debtsManager.reminderEmailLanguage')}</label>
                <select value={remindLang} onChange={(e) => setRemindLang(e.target.value as 'en' | 'fr' | 'rw')}>
                  <option value="en">{t('debtsManager.langEnglish')}</option>
                  <option value="fr">{t('debtsManager.langFrench')}</option>
                  <option value="rw">{t('debtsManager.langKinyarwanda')}</option>
                </select>
                <p className="muted" style={{ fontSize: 12, marginTop: 6 }}>
                  {t('debtsManager.reminderTemplateHint')}
                </p>
              </div>
              <div className="form-group">
                <label>Message to personalize (optional)</label>
                <textarea
                  rows={4}
                  value={remindMsg}
                  onChange={(e) => setRemindMsg(e.target.value)}
                  placeholder={t('debtsManager.messagePlaceholder')}
                />
              </div>
              <div className="inventory-modal__footer" style={{ border: 'none', marginTop: 0, paddingTop: 0 }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    setRemind(null);
                    setRemindErr('');
                    setPreviewPayload(null);
                    setOriginalPreviewHtml('');
                  }}
                >
                  {t('common.cancel')}
                </button>
                <button type="submit" className="btn btn-primary">
                  View
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {previewReminder && remind && (
        <div
          className="modal-overlay open"
          style={{ zIndex: 402 }}
          onClick={() => {
            setPreviewReminder(false);
            setPreviewPayload(null);
            setOriginalPreviewHtml('');
            setOriginalPreviewSubject('');
            setEditedPreviewSubject('');
            if (previewEditableRef.current) previewEditableRef.current.innerHTML = '';
          }}
        >
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 620 }}>
            <div className="inventory-modal__head">
              <h2>Preview reminder message</h2>
              <p className="muted">
                {remind.debtNumber} · {remind.customerName}
              </p>
            </div>
            <div className="inventory-modal__body">
              <ModalAlertBanner error={remindErr} success={toast} />
              <div className="form-group">
                <label>Subject</label>
                <input value={editedPreviewSubject} onChange={(e) => setEditedPreviewSubject(e.target.value)} />
              </div>
              <div className="form-group">
                <label>Email preview (editable body — will be sent)</label>
                <div
                  ref={previewEditableRef}
                  style={{
                    maxHeight: 360,
                    overflow: 'auto',
                    border: '1px solid #dbe2ea',
                    borderRadius: 10,
                    background: '#fff',
                    padding: 8,
                  }}
                  contentEditable
                  suppressContentEditableWarning
                />
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    setPreviewReminder(false);
                    setPreviewPayload(null);
                    setOriginalPreviewHtml('');
                    setOriginalPreviewSubject('');
                    setEditedPreviewSubject('');
                    if (previewEditableRef.current) previewEditableRef.current.innerHTML = '';
                  }}
                >
                  Back
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    setEditedPreviewSubject(originalPreviewSubject);
                    if (previewEditableRef.current) previewEditableRef.current.innerHTML = originalPreviewHtml;
                  }}
                >
                  Refresh preview
                </button>
                <ManagerPerm module="DEBTS_MANAGER" action="edit">
                  <button type="button" className="btn btn-primary" onClick={() => void sendReminderNow()}>
                    {t('debtsManager.send')}
                  </button>
                </ManagerPerm>
              </div>
            </div>
          </div>
        </div>
      )}

      {settle && (
        <div
          className="modal-overlay open"
          style={{ zIndex: 401 }}
          onClick={() => {
            setSettle(null);
            setSettleErr('');
          }}
        >
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="inventory-modal__head">
              <h2>
                {t('debtsManager.settleTitle')} — {settle.debtNumber}
              </h2>
              <p className="muted">{settle.customerName}</p>
              <p>
                {t('debtsManager.colOriginal')}: <b>{formatRwf(num(settle.originalAmount))}</b>
              </p>
              <p>
                {t('debtsManager.colPaid')}: <b>{formatRwf(num(settle.paidAmount))}</b>
              </p>
              <p>
                {t('debtsManager.colRemaining')}: <b>{formatRwf(num(settle.remainingAmount))}</b>
              </p>
            </div>
            <form onSubmit={submitSettle} className="inventory-modal__body">
              <ModalAlertBanner error={settleErr} success={toast} />
              <div className="form-group">
                <label>{t('debtsManager.settleAmount')} (RWF)</label>
                <input
                  type="number"
                  step="0.01"
                  min={0.01}
                  max={num(settle.remainingAmount)}
                  value={settleAmount}
                  onChange={(e) => setSettleAmount(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label>{t('debtsManager.method')}</label>
                <select value={settleMethod} onChange={(e) => setSettleMethod(e.target.value as PaymentMethod)} required>
                  {SETTLE_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>{t('debtsManager.settleReference')}</label>
                <input value={settleRef} onChange={(e) => setSettleRef(e.target.value)} />
              </div>
              <div className="form-group">
                <label>{t('debtsManager.notes')}</label>
                <textarea rows={2} value={settleNotes} onChange={(e) => setSettleNotes(e.target.value)} />
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <ManagerPerm module="DEBTS_MANAGER" action="edit">
                  <button type="submit" className="btn btn-primary">
                    {t('debtsManager.settle')}
                  </button>
                </ManagerPerm>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    setSettle(null);
                    setSettleErr('');
                  }}
                >
                  {t('common.cancel')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
