import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DashboardResponse, OrderResponse } from '@/api/types';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/i18n/I18nContext';
import {
  formatCurrencyAmount,
  formatDateLocale,
  formatMonthKey,
  formatTrendPercent,
  toNumber,
  truncateMiddle,
} from '@/i18n/formatLocale';

const PIE_COLORS = ['#eab308', '#3b82f6', '#22c55e', '#ef4444'];
const CHART_GREEN = '#2a9d47';

type Props = { data: DashboardResponse };

function greetingKey(hour: number): 'greetingMorning' | 'greetingAfternoon' | 'greetingEvening' | 'greetingNight' {
  if (hour >= 5 && hour < 12) return 'greetingMorning';
  if (hour >= 12 && hour < 18) return 'greetingAfternoon';
  if (hour >= 18 && hour < 22) return 'greetingEvening';
  return 'greetingNight';
}

function orderStatusBadgeClass(status: string): string {
  switch (status) {
    case 'PENDING':
    case 'PRE_ORDER':
    case 'AWAITING_STOCK':
      return 'badge badge-yellow';
    case 'DELIVERED':
      return 'badge badge-green';
    case 'CANCELLED':
      return 'badge badge-red';
    default:
      return 'badge badge-blue';
  }
}

function orderStatusLabel(t: (k: string) => string, status: string): string {
  const key = `orders.status.${status}`;
  const label = t(key);
  return label === key ? status : label;
}

function StatTrend({
  value,
  t,
}: {
  value: string | number | null | undefined;
  t: (k: string, params?: Record<string, string | number>) => string;
}) {
  const formatted = formatTrendPercent(value);
  if (formatted === null) {
    return <div className="stat-trend muted">{t('common.trendNone')}</div>;
  }
  const n = toNumber(formatted.replace('+', ''));
  const up = n >= 0;
  return (
    <div className={`stat-trend ${up ? 'stat-trend--up' : 'stat-trend--down'}`}>
      {t('dashboard.trendVsMonth', { value: formatted })}
    </div>
  );
}

export function ManagerDashboard({ data: m }: Props) {
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const navigate = useNavigate();

  const firstName = user?.firstName?.trim() || t('common.name');
  const hour = new Date().getHours();
  const greetKey = greetingKey(hour);
  const greeting = t(`dashboard.${greetKey}`, { name: firstName });

  const revenueLineData = useMemo(() => {
    const rows = m.revenueByMonthLast6 ?? [];
    return rows.map((r) => ({
      label: formatMonthKey(locale, r.monthKey),
      revenue: toNumber(r.revenue),
      monthKey: r.monthKey,
    }));
  }, [m.revenueByMonthLast6, locale]);

  const pieData = useMemo(() => {
    const b = m.ordersByStatus;
    if (!b) return [];
    return [
      { key: 'pending', name: t('dashboard.legendPending'), value: b.pending },
      { key: 'confirmed', name: t('dashboard.legendConfirmed'), value: b.confirmed },
      { key: 'delivered', name: t('dashboard.legendDelivered'), value: b.delivered },
      { key: 'cancelled', name: t('dashboard.legendCancelled'), value: b.cancelled },
    ].filter((d) => d.value > 0);
  }, [m.ordersByStatus, t]);

  const stockBarData = useMemo(() => {
    return (m.stockByWoodType ?? []).map((w) => ({
      name: String(w.woodType),
      qty: toNumber(w.quantity),
    }));
  }, [m.stockByWoodType]);

  const topCustomersData = useMemo(() => {
    return (m.topCustomersByRevenue ?? []).slice(0, 5).map((c) => ({
      fullName: c.customerName,
      name: truncateMiddle(c.customerName, 14),
      amount: toNumber(c.totalRevenue),
    }));
  }, [m.topCustomersByRevenue]);

  const lowStockRows = m.lowStockItems ?? [];
  const legacyAlerts = m.lowStockAlerts ?? [];
  const trends = m.trends;

  const tooltipStyles = {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    color: 'var(--text)',
    fontSize: 12,
  };

  return (
    <>
      <div className="page-header">
        <div className="page-title">
          <h1>{t('dashboard.title')}</h1>
          <p className="dashboard-greeting">{greeting}</p>
        </div>
      </div>

      <div className="stats-grid">
        {(
          [
            {
              i: 0,
              label: t('dashboard.totalRevenue'),
              value: formatCurrencyAmount(locale, m.totalRevenue),
              trend: trends?.revenueChangePercent,
            },
            {
              i: 1,
              label: t('dashboard.orders'),
              value: String(m.totalOrders),
              trend: trends?.ordersChangePercent,
            },
            {
              i: 2,
              label: t('dashboard.pending'),
              value: String(m.pendingOrders),
              trend: trends?.pendingChangePercent,
            },
            {
              i: 3,
              label: t('dashboard.customers'),
              value: String(m.totalCustomers),
              trend: trends?.customersChangePercent,
            },
          ] as const
        ).map(({ i, label, value, trend }) => (
          <div
            key={label}
            className="stat-card stat-card--enter"
            style={{ animationDelay: `${i * 75}ms` }}
          >
            <div className="stat-label">{label}</div>
            <div className="stat-value">{value}</div>
            <StatTrend value={trend} t={t} />
          </div>
        ))}
      </div>

      <div className="dashboard-grid-2" style={{ marginTop: 24 }}>
        <div className="dashboard-chart-card">
          <div className="dashboard-chart-title">{t('dashboard.chartRevenue')}</div>
          <div style={{ width: '100%', height: 280 }}>
            {revenueLineData.length === 0 ? (
              <p className="muted" style={{ padding: 24 }}>
                {t('dashboard.none')}
              </p>
            ) : (
              <ResponsiveContainer>
                <AreaChart data={revenueLineData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={CHART_GREEN} stopOpacity={0.35} />
                      <stop offset="100%" stopColor={CHART_GREEN} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.5} />
                  <XAxis dataKey="label" tick={{ fill: 'var(--text2)', fontSize: 11 }} />
                  <YAxis tick={{ fill: 'var(--text2)', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={tooltipStyles}
                    formatter={(val) => [
                      formatCurrencyAmount(locale, val == null ? null : typeof val === 'number' ? val : String(val)),
                      t('dashboard.tooltipRevenue'),
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke={CHART_GREEN}
                    strokeWidth={2}
                    fill="url(#revFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="dashboard-chart-card">
          <div className="dashboard-chart-title">{t('dashboard.chartOrdersStatus')}</div>
          <div style={{ width: '100%', height: 280, position: 'relative' }}>
            {pieData.length === 0 ? (
              <p className="muted" style={{ padding: 24 }}>
                {t('dashboard.none')}
              </p>
            ) : (
              <>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={62}
                      outerRadius={88}
                      paddingAngle={2}
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={entry.key} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyles} />
                    <Legend
                      verticalAlign="bottom"
                      formatter={(value) => <span style={{ color: 'var(--text)' }}>{value}</span>}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="dashboard-pie-center">
                  <div className="dashboard-pie-center-value">{m.totalOrders}</div>
                  <div className="dashboard-pie-center-label">{t('dashboard.totalOrdersCenter')}</div>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="dashboard-chart-card">
          <div className="dashboard-chart-title">{t('dashboard.chartStockWood')}</div>
          <div style={{ width: '100%', height: 280 }}>
            {stockBarData.length === 0 ? (
              <p className="muted" style={{ padding: 24 }}>
                {t('dashboard.none')}
              </p>
            ) : (
              <ResponsiveContainer>
                <BarChart layout="vertical" data={stockBarData} margin={{ top: 4, right: 24, left: 8, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} opacity={0.5} />
                  <XAxis type="number" tick={{ fill: 'var(--text2)', fontSize: 11 }} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={100}
                    tick={{ fill: 'var(--text2)', fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={tooltipStyles}
                    formatter={(val) => [val == null ? '' : String(val), t('dashboard.qty')]}
                  />
                  <Bar dataKey="qty" fill={CHART_GREEN} radius={[0, 8, 8, 0]} label={{ position: 'right', fill: 'var(--text2)', fontSize: 11 }} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="dashboard-chart-card">
          <div className="dashboard-chart-title">{t('dashboard.chartTopCustomers')}</div>
          <div style={{ width: '100%', height: 280 }}>
            {topCustomersData.length === 0 ? (
              <p className="muted" style={{ padding: 24 }}>
                {t('dashboard.none')}
              </p>
            ) : (
              <ResponsiveContainer>
                <BarChart data={topCustomersData} margin={{ top: 8, right: 8, left: 0, bottom: 32 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.5} />
                  <XAxis dataKey="name" tick={{ fill: 'var(--text2)', fontSize: 10 }} interval={0} angle={-18} textAnchor="end" height={48} />
                  <YAxis tick={{ fill: 'var(--text2)', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={tooltipStyles}
                    formatter={(val) => [
                      formatCurrencyAmount(locale, val == null ? null : typeof val === 'number' ? val : String(val)),
                      t('common.amount'),
                    ]}
                    labelFormatter={(_, payload) => {
                      const row = payload?.[0]?.payload as { fullName?: string } | undefined;
                      return row?.fullName ?? '';
                    }}
                  />
                  <Bar dataKey="amount" fill={CHART_GREEN} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 24 }}>
        <div className="card-header">
          <div className="card-title">{t('dashboard.lowStock')}</div>
        </div>
        {lowStockRows.length > 0 ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t('common.name')}</th>
                  <th>{t('dashboard.currentQty')}</th>
                  <th>{t('dashboard.minQty')}</th>
                  <th>{t('common.status')}</th>
                </tr>
              </thead>
              <tbody>
                {lowStockRows.map((row, i) => (
                  <tr key={`${row.productName}-${i}`}>
                    <td>{row.productName}</td>
                    <td>{String(row.currentQuantity ?? '')}</td>
                    <td>{String(row.minimumQuantity ?? '')}</td>
                    <td>
                      <span className="badge badge-red">{t('dashboard.lowStockBadge')}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : legacyAlerts.length > 0 ? (
          <ul style={{ paddingLeft: 18, color: 'var(--text2)', fontSize: 14 }}>
            {legacyAlerts.map((a, i) => (
              <li key={i} style={{ marginBottom: 8 }}>
                {a}
              </li>
            ))}
          </ul>
        ) : (
          <p style={{ padding: '12px 20px', color: 'var(--text2)' }}>{t('dashboard.lowStockHealthy')}</p>
        )}
      </div>

      <div className="card" style={{ marginTop: 24 }}>
        <div className="card-header">
          <div className="card-title">{t('dashboard.recentOrders')}</div>
          <Link to="/app/orders" className="btn btn-outline btn-sm">
            {t('dashboard.allOrders')}
          </Link>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t('dashboard.ref')}</th>
                <th>{t('dashboard.customer')}</th>
                <th>{t('dashboard.date')}</th>
                <th>{t('common.status')}</th>
                <th>{t('common.amount')}</th>
              </tr>
            </thead>
            <tbody>
              {(m.recentOrders ?? []).slice(0, 10).map((o: OrderResponse) => (
                <tr
                  key={o.id}
                  className="dash-row-click"
                  onClick={() => navigate(`/app/orders/${o.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate(`/app/orders/${o.id}`);
                    }
                  }}
                  tabIndex={0}
                  role="button"
                >
                  <td>{o.orderNumber}</td>
                  <td>{o.customerName ?? '—'}</td>
                  <td>{formatDateLocale(locale, o.orderDate ?? undefined)}</td>
                  <td>
                    <span className={orderStatusBadgeClass(o.status)}>{orderStatusLabel(t, o.status)}</span>
                  </td>
                  <td>{formatCurrencyAmount(locale, o.totalAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
