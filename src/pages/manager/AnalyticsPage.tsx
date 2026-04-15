import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  Treemap,
  XAxis,
  YAxis,
} from 'recharts';
import * as api from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import type { AnalyticsResponse, LabelValueRow } from '@/api/types';
import { useI18n } from '@/i18n/I18nContext';
import {
  formatCurrencyAmount,
  formatMonthKey,
  formatTrendPercent,
  toNumber,
} from '@/i18n/formatLocale';
import '@/styles/analytics.css';
import {
  applyQuickRange,
  defaultRangeLastDays,
  exportAnalyticsCsv,
  exportAnalyticsPdf,
  type QuickRange,
} from '@/pages/manager/analyticsUtils';

const C = {
  primary: '#2d8c42',
  secondary: '#4caf50',
  a1: '#81c784',
  a2: '#a5d6a7',
  warning: '#ff9800',
  danger: '#f44336',
  neutral: '#9e9e9e',
  barExp: '#a5d6a7',
};

const WOOD_COLORS = ['#14532d', '#2d8c42', '#4caf50', '#81c784', '#a5d6a7', '#c8e6c9'];

function useAnimatedNumber(target: number, active: boolean) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const duration = 900;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const ease = 1 - Math.pow(1 - p, 3);
      setV(Math.round(target * ease));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, active]);
  return v;
}

function ChartShell({
  title,
  subtitle,
  children,
  empty,
  delayClass,
  emptyMessage,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  empty: boolean;
  delayClass: number;
  emptyMessage: string;
}) {
  return (
    <div
      className="analytics-chart-card"
      style={{ animationDelay: `${Math.min(delayClass, 24) * 0.06}s` }}
    >
      <h3 className="analytics-chart-card__title">{title}</h3>
      <p className="analytics-chart-card__subtitle">{subtitle}</p>
      <div className="analytics-chart-card__body">
        {empty ? (
          <div className="analytics-chart-card__empty">
            <span className="fa-solid fa-chart-simple" style={{ fontSize: 28, opacity: 0.35 }} />
            <span>{emptyMessage}</span>
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

function invoiceLabelKey(k: string): string {
  const m: Record<string, string> = {
    paid: 'analytics.invoice_paid',
    pending: 'analytics.invoice_pending',
    overdue: 'analytics.invoice_overdue',
    cancelled: 'analytics.invoice_cancelled',
  };
  return m[k] ?? k;
}

function deliveryLabelKey(k: string): string {
  const m: Record<string, string> = {
    pending: 'analytics.delivery_pending',
    in_transit: 'analytics.delivery_in_transit',
    delivered: 'analytics.delivery_delivered',
    failed: 'analytics.delivery_failed',
  };
  return m[k] ?? k;
}

function orderStatusLabelKey(k: string): string {
  const m: Record<string, string> = {
    pending: 'dashboard.legendPending',
    confirmed: 'dashboard.legendConfirmed',
    delivered: 'dashboard.legendDelivered',
    cancelled: 'dashboard.legendCancelled',
  };
  return m[k] ?? k;
}

function roleLabelKey(k: string): string {
  const m: Record<string, string> = {
    ADMIN: 'analytics.role_admin',
    MANAGER: 'analytics.role_manager',
    CUSTOMER: 'analytics.role_customer',
  };
  return m[k] ?? k;
}

export function AnalyticsPage() {
  const { t, locale } = useI18n();
  const [quick, setQuick] = useState<QuickRange>('30d');
  const [from, setFrom] = useState(() => defaultRangeLastDays(30).from);
  const [to, setTo] = useState(() => defaultRangeLastDays(30).to);
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [loaded, setLoaded] = useState(false);

  const [customerSort, setCustomerSort] = useState<'amount' | 'name'>('amount');
  const [customerDesc, setCustomerDesc] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    setErr('');
    api
      .managerAnalytics(from, to)
      .then((d) => {
        setData(d);
        setLoaded(true);
      })
      .catch((e) => setErr(apiErrorMessage(e)))
      .finally(() => setLoading(false));
  }, [from, to]);

  useEffect(() => {
    load();
  }, [load]);

  const onQuickChange = (k: QuickRange) => {
    setQuick(k);
    if (k !== 'custom') {
      const r = applyQuickRange(k);
      setFrom(r.from);
      setTo(r.to);
    }
  };

  const kpis = data?.kpis;

  const sortedCustomers = useMemo(() => {
    const rows = [...(data?.topCustomersByRevenue ?? [])];
    rows.sort((a, b) => {
      const va = toNumber(a.amount);
      const vb = toNumber(b.amount);
      if (customerSort === 'amount') {
        return customerDesc ? vb - va : va - vb;
      }
      const cmp = (a.name || '').localeCompare(b.name || '', locale);
      return customerDesc ? -cmp : cmp;
    });
    return rows;
  }, [data?.topCustomersByRevenue, customerSort, customerDesc, locale]);

  const revenueExpData = useMemo(() => {
    return (data?.revenueVsExpenses ?? []).map((r) => ({
      name: formatMonthKey(locale, r.monthKey),
      revenue: toNumber(r.revenue),
      expenses: toNumber(r.expenses),
      profit: toNumber(r.profit),
    }));
  }, [data?.revenueVsExpenses, locale]);

  const woodStackKeys = useMemo(() => {
    const keys = new Set<string>();
    (data?.revenueByWoodTypeStacked ?? []).forEach((m) => {
      Object.keys(m.byWoodType ?? {}).forEach((k) => keys.add(k));
    });
    return Array.from(keys);
  }, [data?.revenueByWoodTypeStacked]);

  const woodStackData = useMemo(() => {
    return (data?.revenueByWoodTypeStacked ?? []).map((m) => {
      const row: Record<string, string | number> = { name: formatMonthKey(locale, m.monthKey) };
      woodStackKeys.forEach((k) => {
        row[k] = toNumber(m.byWoodType?.[k]);
      });
      return row;
    });
  }, [data?.revenueByWoodTypeStacked, woodStackKeys, locale]);

  const radarRows = useMemo(() => {
    const a = data?.salesRadarWoodTypes;
    if (!a) return [];
    const keys = new Set([
      ...Object.keys(a.thisMonthByWood ?? {}),
      ...Object.keys(a.lastMonthByWood ?? {}),
    ]);
    return Array.from(keys).map((wood) => ({
      wood,
      thisM: toNumber(a.thisMonthByWood?.[wood]),
      lastM: toNumber(a.lastMonthByWood?.[wood]),
    }));
  }, [data?.salesRadarWoodTypes]);

  const consumptionLines = useMemo(() => {
    const rows = data?.stockConsumptionByWood ?? [];
    const woodKeys = new Set<string>();
    rows.forEach((r) => Object.keys(r.quantityOutByWoodType ?? {}).forEach((k) => woodKeys.add(k)));
    const keys = Array.from(woodKeys);
    return rows.map((r) => {
      const o: Record<string, string | number> = { name: r.weekLabel };
      keys.forEach((k) => {
        o[k] = toNumber(r.quantityOutByWoodType?.[k]);
      });
      return o;
    });
  }, [data?.stockConsumptionByWood]);

  const consWoodKeys = useMemo(() => {
    const keys = new Set<string>();
    (data?.stockConsumptionByWood ?? []).forEach((r) =>
      Object.keys(r.quantityOutByWoodType ?? {}).forEach((k) => keys.add(k)),
    );
    return Array.from(keys);
  }, [data?.stockConsumptionByWood]);

  const supplierSpendKeys = useMemo(() => {
    const keys = new Set<string>();
    (data?.supplierPurchaseCostLines ?? []).forEach((r) =>
      Object.keys(r.supplierSpend ?? {}).forEach((k) => keys.add(k)),
    );
    return Array.from(keys);
  }, [data?.supplierPurchaseCostLines]);

  const supplierLineData = useMemo(() => {
    return (data?.supplierPurchaseCostLines ?? []).map((r) => {
      const row: Record<string, string | number> = { name: formatMonthKey(locale, r.monthKey) };
      supplierSpendKeys.forEach((k) => {
        row[k] = toNumber(r.supplierSpend?.[k]);
      });
      return row;
    });
  }, [data?.supplierPurchaseCostLines, supplierSpendKeys, locale]);

  const heatmapMax = useMemo(() => {
    let m = 1;
    (data?.userActivityHeatmap ?? []).forEach((c) => {
      if (c.count > m) m = c.count;
    });
    return m;
  }, [data?.userActivityHeatmap]);

  const heatmapByDate = useMemo(() => {
    const map = new Map<string, number>();
    (data?.userActivityHeatmap ?? []).forEach((c) => map.set(c.date, c.count));
    return map;
  }, [data?.userActivityHeatmap]);

  const heatWeeks = useMemo(() => {
    const cells = data?.userActivityHeatmap ?? [];
    if (!cells.length) return 0;
    return Math.max(...cells.map((c) => c.weekIndex)) + 1;
  }, [data?.userActivityHeatmap]);

  const ordersWeekAvg = toNumber(data?.ordersWeeklyAverage);

  const treemapRoot = useMemo(() => {
    const items = data?.inventoryTreemap ?? [];
    return [
      {
        name: 'root',
        children: items.map((i, idx) => ({
          name: i.name,
          size: Math.max(1, toNumber(i.value)),
          health: i.health,
          fill: WOOD_COLORS[idx % WOOD_COLORS.length],
        })),
      },
    ];
  }, [data?.inventoryTreemap]);

  const invTotal = useMemo(() => {
    return (data?.invoiceStatusDistribution ?? []).reduce((s, x) => s + toNumber(x.value), 0);
  }, [data?.invoiceStatusDistribution]);

  const orderStatusTotal = useMemo(() => {
    return (data?.ordersByStatus ?? []).reduce((s, x) => s + toNumber(x.value), 0);
  }, [data?.ordersByStatus]);

  const revSpark = kpis?.revenueSparkline6Months ?? [];
  const sparkData = revSpark.map((m) => ({
    m: formatMonthKey(locale, m.monthKey),
    v: toNumber(m.value),
  }));

  const nRev = useAnimatedNumber(toNumber(kpis?.totalRevenuePaid), loaded && !!kpis);
  const nOrd = useAnimatedNumber(kpis?.totalOrders ?? 0, loaded && !!kpis);
  const nDebt = useAnimatedNumber(toNumber(kpis?.totalDebtOutstanding), loaded && !!kpis);
  const nAct = useAnimatedNumber(kpis?.activeCustomersLast90Days ?? 0, loaded && !!kpis);
  const nStock = useAnimatedNumber(toNumber(kpis?.totalStockValue), loaded && !!kpis);
  const nDel = useAnimatedNumber(kpis?.pendingDeliveries ?? 0, loaded && !!kpis);

  if (err) return <p className="err">{err}</p>;

  return (
    <div className="analytics-page">
      <div className="page-header">
        <div className="page-title">
          <h1>{t('analytics.title')}</h1>
          <p>{t('analytics.subtitle')}</p>
        </div>
      </div>

      <div className="analytics-toolbar">
        <div className="analytics-toolbar__filters">
          <label>
            {t('analytics.dateRange')}
            <select
              value={quick}
              onChange={(e) => onQuickChange(e.target.value as QuickRange)}
            >
              <option value="7d">{t('analytics.quick7')}</option>
              <option value="30d">{t('analytics.quick30')}</option>
              <option value="3m">{t('analytics.quick3m')}</option>
              <option value="6m">{t('analytics.quick6m')}</option>
              <option value="12m">{t('analytics.quick12m')}</option>
              <option value="custom">{t('analytics.customRange')}</option>
            </select>
          </label>
          <label>
            {t('analytics.from')}
            <input
              type="date"
              value={from}
              onChange={(e) => {
                setQuick('custom');
                setFrom(e.target.value);
              }}
            />
          </label>
          <label>
            {t('analytics.to')}
            <input
              type="date"
              value={to}
              onChange={(e) => {
                setQuick('custom');
                setTo(e.target.value);
              }}
            />
          </label>
        </div>
        <div className="analytics-export">
          <button
            type="button"
            className="secondary"
            disabled={!data}
            onClick={() => data && exportAnalyticsCsv(data)}
          >
            {t('analytics.exportCsv')}
          </button>
          <button
            type="button"
            disabled={!data}
            onClick={() => data && exportAnalyticsPdf(data, t)}
          >
            {t('analytics.exportPdf')}
          </button>
        </div>
      </div>

      {loading && <div className="analytics-skeleton" />}

      {!loading && data && (
        <>
          <div className="analytics-kpi-grid">
            <KpiCard
              label={t('analytics.kpi_total_revenue')}
              value={formatCurrencyAmount(locale, nRev)}
              rawForTrend={kpis?.revenueChangeVsPrevMonthPercent}
              t={t}
              spark={sparkData}
              delay={0}
            />
            <KpiCard
              label={t('analytics.kpi_total_orders')}
              value={String(nOrd)}
              rawForTrend={kpis?.ordersChangeVsPrevMonthPercent}
              t={t}
              delay={1}
            />
            <KpiCard
              label={t('analytics.kpi_total_debt')}
              value={formatCurrencyAmount(locale, nDebt)}
              valueClass={
                toNumber(kpis?.totalDebtOutstanding) > 0
                  ? 'analytics-kpi-card__value--danger'
                  : 'analytics-kpi-card__value--ok'
              }
              t={t}
              delay={2}
            />
            <KpiCard
              label={t('analytics.kpi_active_customers')}
              value={String(nAct)}
              rawForTrend={kpis?.activeCustomersChangeVsPrev90DaysPercent}
              trendKey="analytics.trend_vs_prev_90"
              t={t}
              delay={3}
            />
            <KpiCard
              label={t('analytics.kpi_stock_value')}
              value={formatCurrencyAmount(locale, nStock)}
              rawForTrend={kpis?.stockValueChangeVsPrevMonthPercent}
              t={t}
              delay={4}
            />
            <KpiCard label={t('analytics.kpi_pending_deliveries')} value={String(nDel)} t={t} delay={5} />
          </div>

          <div className="analytics-section-title">Financial</div>
          <div className="analytics-charts-grid">
            <ChartShell
              emptyMessage={t('common.noData')}
              title={t('analytics.chart_a_title')}
              subtitle={t('analytics.chart_a_subtitle')}
              empty={!revenueExpData.length}
              delayClass={0}
            >
              <ResponsiveContainer width="100%" height={280}>
                <ComposedChart data={revenueExpData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(v) => formatCurrencyAmount(locale, v as string | number)}
                    contentStyle={{ borderRadius: 12 }}
                  />
                  <Legend />
                  <Bar dataKey="expenses" name={t('analytics.legend_expenses')} fill={C.barExp} radius={[4, 4, 0, 0]} />
                  <Line
                    type="monotone"
                    dataKey="revenue"
                    name={t('analytics.legend_revenue')}
                    stroke={C.primary}
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="profit"
                    name={t('analytics.legend_profit')}
                    stroke="#1b5e20"
                    strokeDasharray="5 5"
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </ChartShell>

            <ChartShell
              emptyMessage={t('common.noData')}
              title={t('analytics.chart_b_title')}
              subtitle={t('analytics.chart_b_subtitle')}
              empty={!woodStackData.length}
              delayClass={1}
            >
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={woodStackData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => formatCurrencyAmount(locale, v as string | number)} />
                  <Legend />
                  {woodStackKeys.map((k, i) => (
                    <Bar
                      key={k}
                      dataKey={k}
                      stackId="a"
                      fill={WOOD_COLORS[i % WOOD_COLORS.length]}
                      name={k}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </ChartShell>

            <ChartShell
              emptyMessage={t('common.noData')}
              title={t('analytics.chart_c_title')}
              subtitle={t('analytics.chart_c_subtitle')}
              empty={invTotal === 0}
              delayClass={2}
            >
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie
                      data={data.invoiceStatusDistribution as LabelValueRow[]}
                      dataKey="value"
                      nameKey="key"
                      cx="50%"
                      cy="45%"
                      innerRadius={68}
                      outerRadius={100}
                      paddingAngle={2}
                    >
                      {(data.invoiceStatusDistribution ?? []).map((entry, index) => (
                        <Cell
                          key={entry.key}
                          fill={
                            ['#4caf50', '#ff9800', '#f44336', '#9e9e9e'][index % 4]
                          }
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v, _n, p) => [
                        String(v ?? ''),
                        t(invoiceLabelKey(String((p as { payload?: { key?: string } })?.payload?.key ?? ''))),
                      ]}
                    />
                    <Legend
                      layout="horizontal"
                      verticalAlign="bottom"
                      formatter={(v) => t(invoiceLabelKey(String(v)))}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div style={{ marginTop: -16, fontWeight: 800, color: '#14532d' }}>
                  {invTotal} {t('analytics.invoices_total')}
                </div>
              </div>
            </ChartShell>

            <ChartShell
              emptyMessage={t('common.noData')}
              title={t('analytics.chart_d_title')}
              subtitle={t('analytics.chart_d_subtitle')}
              empty={!(data.monthlyDebt ?? []).length}
              delayClass={3}
            >
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart
                  data={(data.monthlyDebt ?? []).map((m) => ({
                    name: formatMonthKey(locale, m.monthKey),
                    debt: toNumber(m.value),
                  }))}
                >
                  <defs>
                    <linearGradient id="debtGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#f44336" stopOpacity={0.85} />
                      <stop offset="100%" stopColor="#f44336" stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => formatCurrencyAmount(locale, v as string | number)} />
                  <ReferenceLine y={0} stroke="#333" />
                  <Area
                    type="monotone"
                    dataKey="debt"
                    stroke={C.danger}
                    fillOpacity={1}
                    fill="url(#debtGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </ChartShell>
          </div>

          <div className="analytics-section-title">Orders & sales</div>
          <div className="analytics-charts-grid">
            <ChartShell
              emptyMessage={t('common.noData')}
              title={t('analytics.chart_e_title')}
              subtitle={t('analytics.chart_e_subtitle')}
              empty={orderStatusTotal === 0}
              delayClass={4}
            >
              <div style={{ textAlign: 'center' }}>
                <ResponsiveContainer width="100%" height={240}>
                  <PieChart>
                    <Pie
                      data={data.ordersByStatus as LabelValueRow[]}
                      dataKey="value"
                      nameKey="key"
                      cx="50%"
                      cy="60%"
                      startAngle={180}
                      endAngle={0}
                      innerRadius={70}
                      outerRadius={110}
                      paddingAngle={2}
                    >
                      {(data.ordersByStatus ?? []).map((_, i) => (
                        <Cell key={i} fill={WOOD_COLORS[i % WOOD_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v, _n, p) => [
                        String(v ?? ''),
                        t(orderStatusLabelKey(String((p as { payload?: { key?: string } })?.payload?.key ?? ''))),
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div style={{ fontWeight: 800, fontSize: 20, color: '#14532d' }}>{orderStatusTotal}</div>
              </div>
            </ChartShell>

            <ChartShell
              emptyMessage={t('common.noData')}
              title={t('analytics.chart_f_title')}
              subtitle={t('analytics.chart_f_subtitle')}
              empty={!(data.ordersVolumeByWeek ?? []).length}
              delayClass={5}
            >
              <ResponsiveContainer width="100%" height={280}>
                <ComposedChart
                  data={(data.ordersVolumeByWeek ?? []).map((w) => ({
                    ...w,
                    avg: ordersWeekAvg,
                  }))}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                  <XAxis dataKey="weekLabel" tick={{ fontSize: 9 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="orders" name={t('dashboard.totalOrdersCenter')} fill={C.secondary} radius={[4, 4, 0, 0]} />
                  <Line
                    type="monotone"
                    dataKey="avg"
                    stroke={C.warning}
                    strokeDasharray="6 4"
                    dot={false}
                    name={t('analytics.avg_line')}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </ChartShell>

            <ChartShell
              emptyMessage={t('common.noData')}
              title={t('analytics.chart_g_title')}
              subtitle={t('analytics.chart_g_subtitle')}
              empty={!sortedCustomers.length}
              delayClass={6}
            >
              <div className="analytics-sort-row">
                <button
                  type="button"
                  className={customerSort === 'amount' ? 'active' : ''}
                  onClick={() => {
                    if (customerSort === 'amount') setCustomerDesc(!customerDesc);
                    else {
                      setCustomerSort('amount');
                      setCustomerDesc(true);
                    }
                  }}
                >
                  {t('analytics.sortByAmount')}
                </button>
                <button
                  type="button"
                  className={customerSort === 'name' ? 'active' : ''}
                  onClick={() => {
                    if (customerSort === 'name') setCustomerDesc(!customerDesc);
                    else {
                      setCustomerSort('name');
                      setCustomerDesc(false);
                    }
                  }}
                >
                  {t('analytics.sortByName')}
                </button>
              </div>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart
                  layout="vertical"
                  data={sortedCustomers.map((c) => ({
                    name: c.name,
                    amount: toNumber(c.amount),
                  }))}
                  margin={{ left: 16, right: 28 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(v) => formatCurrencyAmount(locale, v as string | number)} />
                  <Bar dataKey="amount" radius={[0, 6, 6, 0]}>
                    {sortedCustomers.map((_, i) => (
                      <Cell key={i} fill={WOOD_COLORS[i % WOOD_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartShell>

            <ChartShell
              emptyMessage={t('common.noData')}
              title={t('analytics.chart_h_title')}
              subtitle={t('analytics.chart_h_subtitle')}
              empty={!radarRows.length}
              delayClass={7}
            >
              <ResponsiveContainer width="100%" height={280}>
                <RadarChart data={radarRows}>
                  <PolarGrid />
                  <PolarAngleAxis dataKey="wood" tick={{ fontSize: 10 }} />
                  <Radar
                    name={t('analytics.wood_legend_this')}
                    dataKey="thisM"
                    stroke={C.primary}
                    fill={C.primary}
                    fillOpacity={0.35}
                  />
                  <Radar
                    name={t('analytics.wood_legend_last')}
                    dataKey="lastM"
                    stroke={C.a1}
                    fill={C.a1}
                    fillOpacity={0.22}
                  />
                  <Legend />
                  <Tooltip formatter={(v) => formatCurrencyAmount(locale, v as string | number)} />
                </RadarChart>
              </ResponsiveContainer>
            </ChartShell>
          </div>

          <div className="analytics-section-title">Inventory</div>
          <div className="analytics-charts-grid">
            <ChartShell
              emptyMessage={t('common.noData')}
              title={t('analytics.chart_i_title')}
              subtitle={t('analytics.chart_i_subtitle')}
              empty={!(data.stockByWoodType ?? []).length}
              delayClass={8}
            >
              <ResponsiveContainer width="100%" height={280}>
                <BarChart
                  data={(data.stockByWoodType ?? []).map((s) => ({
                    name: s.woodType,
                    q: toNumber(s.quantity),
                    thr: toNumber(data.stockLowThreshold),
                  }))}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <ReferenceLine
                    y={toNumber(data.stockLowThreshold)}
                    stroke={C.warning}
                    strokeDasharray="4 4"
                  />
                  <Bar dataKey="q" radius={[4, 4, 0, 0]}>
                    {(data.stockByWoodType ?? []).map((s) => (
                      <Cell
                        key={s.woodType}
                        fill={
                          s.health === 'high'
                            ? '#14532d'
                            : s.health === 'medium'
                              ? C.warning
                              : C.danger
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartShell>

            <ChartShell
              emptyMessage={t('common.noData')}
              title={t('analytics.chart_j_title')}
              subtitle={t('analytics.chart_j_subtitle')}
              empty={!consumptionLines.length}
              delayClass={9}
            >
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={consumptionLines}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                  <XAxis dataKey="name" tick={{ fontSize: 9 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  {consWoodKeys.map((k, i) => (
                    <Line
                      key={k}
                      type="monotone"
                      dataKey={k}
                      stroke={WOOD_COLORS[i % WOOD_COLORS.length]}
                      dot={false}
                      strokeWidth={2}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </ChartShell>

            <ChartShell
              emptyMessage={t('common.noData')}
              title={t('analytics.chart_k_title')}
              subtitle={t('analytics.chart_k_subtitle')}
              empty={!treemapRoot[0].children?.length}
              delayClass={10}
            >
              <ResponsiveContainer width="100%" height={280}>
                <Treemap
                  data={treemapRoot}
                  dataKey="size"
                  aspectRatio={4 / 3}
                  stroke="#fff"
                  content={(props: unknown) => {
                    const p = props as {
                      x?: number;
                      y?: number;
                      width?: number;
                      height?: number;
                      name?: string;
                      value?: number;
                    };
                    if (!p || p.name === 'root' || (p.width ?? 0) < 6) return <g />;
                    return (
                      <g>
                        <text
                          x={(p.x ?? 0) + 4}
                          y={(p.y ?? 0) + 16}
                          fill="#fff"
                          fontSize={11}
                          fontWeight={700}
                        >
                          {p.name}
                        </text>
                        <text x={(p.x ?? 0) + 4} y={(p.y ?? 0) + 30} fill="#fff" fontSize={10}>
                          {formatCurrencyAmount(locale, p.value ?? 0)}
                        </text>
                      </g>
                    );
                  }}
                />
              </ResponsiveContainer>
            </ChartShell>

            <ChartShell
              emptyMessage={t('common.noData')}
              title={t('analytics.chart_l_title')}
              subtitle={t('analytics.chart_l_subtitle')}
              empty={!(data.stockInVsOut ?? []).length}
              delayClass={11}
            >
              <ResponsiveContainer width="100%" height={280}>
                <BarChart
                  data={(data.stockInVsOut ?? []).map((m) => ({
                    name: formatMonthKey(locale, m.monthKey),
                    in: toNumber(m.stockIn),
                    out: toNumber(m.stockOut),
                  }))}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="in" name={t('analytics.legend_stock_in')} fill={C.secondary} radius={[4, 4, 0, 0]} />
                  <Bar dataKey="out" name={t('analytics.legend_stock_out')} fill={C.warning} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartShell>
          </div>

          <div className="analytics-section-title">Suppliers</div>
          <div className="analytics-charts-grid">
            <ChartShell
              emptyMessage={t('common.noData')}
              title={t('analytics.chart_m_title')}
              subtitle={t('analytics.chart_m_subtitle')}
              empty={!(data.topSuppliersByVolume ?? []).length}
              delayClass={12}
            >
              <ResponsiveContainer width="100%" height={280}>
                <BarChart
                  layout="vertical"
                  data={[...(data.topSuppliersByVolume ?? [])]
                    .sort((a, b) => toNumber(b.quantity) - toNumber(a.quantity))
                    .map((s) => ({ name: s.name, q: toNumber(s.quantity) }))}
                  margin={{ left: 8, right: 16 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                  <XAxis type="number" />
                  <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="q" fill={C.primary} radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartShell>

            <ChartShell
              emptyMessage={t('common.noData')}
              title={t('analytics.chart_n_title')}
              subtitle={t('analytics.chart_n_subtitle')}
              empty={!(data.supplierReliabilityTop5 ?? []).length}
              delayClass={13}
            >
              <div className="analytics-gauge-row">
                {(data.supplierReliabilityTop5 ?? []).map((s) => (
                  <GaugeRing
                    key={s.supplierName}
                    label={s.supplierName}
                    percent={toNumber(s.onTimePercent)}
                  />
                ))}
              </div>
            </ChartShell>

            <ChartShell
              emptyMessage={t('common.noData')}
              title={t('analytics.chart_o_title')}
              subtitle={t('analytics.chart_o_subtitle')}
              empty={!supplierLineData.length}
              delayClass={14}
            >
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={supplierLineData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                  <XAxis dataKey="name" tick={{ fontSize: 9 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => formatCurrencyAmount(locale, v as string | number)} />
                  <Legend />
                  {supplierSpendKeys.map((k, i) => (
                    <Line
                      key={k}
                      type="monotone"
                      dataKey={k}
                      name={k}
                      stroke={WOOD_COLORS[i % WOOD_COLORS.length]}
                      dot={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </ChartShell>
          </div>

          <div className="analytics-section-title">Deliveries</div>
          <div className="analytics-charts-grid">
            <ChartShell
              emptyMessage={t('common.noData')}
              title={t('analytics.chart_p_title')}
              subtitle={t('analytics.chart_p_subtitle')}
              empty={!(data.deliveriesByStatus ?? []).length}
              delayClass={15}
            >
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={data.deliveriesByStatus as LabelValueRow[]}
                    dataKey="value"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={2}
                    label
                  >
                    {(data.deliveriesByStatus ?? []).map((_, i) => (
                      <Cell key={i} fill={WOOD_COLORS[i % WOOD_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v, _n, p) => [
                      String(v ?? ''),
                      t(deliveryLabelKey(String((p as { payload?: { key?: string } })?.payload?.key ?? ''))),
                    ]}
                  />
                  <Legend formatter={(v) => t(deliveryLabelKey(String(v)))} />
                </PieChart>
              </ResponsiveContainer>
            </ChartShell>

            <ChartShell
              emptyMessage={t('common.noData')}
              title={t('analytics.chart_q_title')}
              subtitle={t('analytics.chart_q_subtitle')}
              empty={!(data.deliveriesOverTime ?? []).length}
              delayClass={16}
            >
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={data.deliveriesOverTime ?? []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                  <XAxis dataKey="weekLabel" tick={{ fontSize: 9 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="completed"
                    stackId="1"
                    name={t('analytics.legend_completed')}
                    fill={C.secondary}
                    stroke={C.primary}
                  />
                  <Area
                    type="monotone"
                    dataKey="pendingOrInTransit"
                    stackId="1"
                    name={t('analytics.legend_pending_del')}
                    fill={C.a2}
                    stroke={C.a1}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </ChartShell>
          </div>

          <div className="analytics-section-title">Users & activity</div>
          <div className="analytics-charts-grid">
            <ChartShell
              emptyMessage={t('common.noData')}
              title={t('analytics.chart_r_title')}
              subtitle={t('analytics.chart_r_subtitle')}
              empty={!data.userActivityHeatmap?.length}
              delayClass={17}
            >
              <div style={{ overflowX: 'auto' }}>
                <div
                  className="analytics-heatmap"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(7, minmax(12px, 1fr))',
                    gridTemplateRows: `repeat(${Math.max(1, heatWeeks)}, minmax(12px, 1fr))`,
                    gap: 4,
                    maxWidth: 560,
                  }}
                >
                  {Array.from({ length: Math.max(1, heatWeeks) }).flatMap((_, week) =>
                    Array.from({ length: 7 }).map((__, dow) => {
                      const cell = (data.userActivityHeatmap ?? []).find(
                        (c) => c.weekIndex === week && c.dayOfWeek === dow,
                      );
                      const cnt = cell?.count ?? 0;
                      const intensity = heatmapMax ? cnt / heatmapMax : 0;
                      const bg = `rgba(45, 140, 66, ${0.12 + intensity * 0.85})`;
                      return (
                        <div
                          key={`${week}-${dow}`}
                          className="analytics-heatmap__cell"
                          style={{ background: bg }}
                          title={`${cell?.date ?? ''}: ${cnt}`}
                        />
                      );
                    }),
                  )}
                </div>
              </div>
            </ChartShell>

            <ChartShell
              emptyMessage={t('common.noData')}
              title={t('analytics.chart_s_title')}
              subtitle={t('analytics.chart_s_subtitle')}
              empty={!(data.actionsByRole ?? []).length}
              delayClass={18}
            >
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={data.actionsByRole as LabelValueRow[]}
                    dataKey="value"
                    nameKey="key"
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    label
                  >
                    {(data.actionsByRole ?? []).map((_, i) => (
                      <Cell key={i} fill={WOOD_COLORS[i % WOOD_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v, _n, p) => [
                      String(v ?? ''),
                      t(roleLabelKey(String((p as { payload?: { key?: string } })?.payload?.key ?? ''))),
                    ]}
                  />
                  <Legend formatter={(v) => t(roleLabelKey(String(v)))} />
                </PieChart>
              </ResponsiveContainer>
            </ChartShell>
          </div>
        </>
      )}

      {!loading && !data && !err && <p className="muted">{t('common.loading')}</p>}
    </div>
  );
}

function KpiCard({
  label,
  value,
  valueClass,
  rawForTrend,
  trendKey,
  t,
  spark,
  delay,
}: {
  label: string;
  value: string;
  valueClass?: string;
  rawForTrend?: string | number | null;
  trendKey?: string;
  t?: (k: string, p?: Record<string, string | number>) => string;
  spark?: { m: string; v: number }[];
  delay?: number;
}) {
  const formatted = formatTrendPercent(rawForTrend);
  const up = formatted !== null && parseFloat(formatted) >= 0;
  return (
    <div className="analytics-kpi-card" style={{ animationDelay: `${(delay ?? 0) * 0.08}s` }}>
      <div className="analytics-kpi-card__label">{label}</div>
      <div className={`analytics-kpi-card__value ${valueClass ?? ''}`}>{value}</div>
      {formatted !== null && t && (
        <div
          className={`analytics-kpi-card__trend ${up ? 'analytics-kpi-card__trend--up' : 'analytics-kpi-card__trend--down'}`}
        >
          <span className={`fa-solid ${up ? 'fa-arrow-up' : 'fa-arrow-down'}`} />
          {t(trendKey ?? 'analytics.trend_vs_prev_month', { value: formatted })}
        </div>
      )}
      {spark && spark.length > 0 && (
        <div className="analytics-kpi-card__spark">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={spark}>
              <Area type="monotone" dataKey="v" stroke={C.primary} fill={C.a2} fillOpacity={0.4} strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

function GaugeRing({ label, percent }: { label: string; percent: number }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const pct = Math.min(100, Math.max(0, percent));
  const dash = (pct / 100) * c;
  const color = pct >= 80 ? C.primary : pct >= 50 ? C.warning : C.danger;
  return (
    <div className="analytics-gauge">
      <svg width={110} height={110} viewBox="0 0 110 110">
        <circle cx="55" cy="55" r={r} fill="none" stroke="#eee" strokeWidth="10" />
        <circle
          cx="55"
          cy="55"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="10"
          strokeDasharray={`${dash} ${c}`}
          strokeLinecap="round"
          transform="rotate(-90 55 55)"
        />
        <text x="55" y="58" textAnchor="middle" fontSize="15" fontWeight={800} fill="#14532d">
          {pct.toFixed(0)}%
        </text>
      </svg>
      <div className="analytics-gauge__label">{label}</div>
    </div>
  );
}
