import { useMemo } from 'react';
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
import type { BatchLifecycleResponse } from '@/api/types';
import { useI18n } from '@/i18n/I18nContext';
import { formatTraceCurrency, formatTraceQty, toTraceNum } from './traceFormat';

const CHART_GREEN = '#1a5c38';
const CHART_COLORS = ['#1a5c38', '#34d399', '#f59e0b'];

function tooltipNum(v: unknown): number {
  if (v == null) return 0;
  if (Array.isArray(v)) return toTraceNum(v[0]);
  if (typeof v === 'number' || typeof v === 'string') return toTraceNum(v);
  return 0;
}

export function BatchAnalyticsCharts({ lifecycle }: { lifecycle: BatchLifecycleResponse }) {
  const { t } = useI18n();

  const quantityFlow = useMemo(
    () =>
      (lifecycle.charts?.quantityFlow ?? []).map((p) => ({
        name: p.label,
        value: toTraceNum(p.value),
      })),
    [lifecycle.charts?.quantityFlow],
  );

  const revenueBreakdown = useMemo(
    () =>
      (lifecycle.charts?.revenueBreakdown ?? []).map((s) => ({
        name: s.name,
        value: toTraceNum(s.value),
        percent: toTraceNum(s.percent),
      })),
    [lifecycle.charts?.revenueBreakdown],
  );

  const stockHistory = useMemo(
    () =>
      (lifecycle.charts?.stockHistory ?? []).map((p, i) => ({
        name: p.date && p.date !== '—' ? p.date : p.label || `Point ${i + 1}`,
        qty: toTraceNum(p.value),
      })),
    [lifecycle.charts?.stockHistory],
  );

  if (!quantityFlow.length && !revenueBreakdown.length && !stockHistory.length) {
    return null;
  }

  return (
    <section className="trace-analytics">
      <h2 className="trace-section-title">{t('traceability.batchAnalytics')}</h2>
      <div className="trace-charts-grid">
        <div className="card trace-chart-card">
          <h3>{t('traceability.chartQuantityFlow')}</h3>
          <div className="trace-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={quantityFlow} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: unknown) => formatTraceCurrency(tooltipNum(v)).replace(' RWF', '')} />
                <Bar dataKey="value" fill={CHART_GREEN} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card trace-chart-card">
          <h3>{t('traceability.chartRevenue')}</h3>
          <div className="trace-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={revenueBreakdown}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={2}
                >
                  {revenueBreakdown.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: unknown, _n, p) => {
                    const pct = (p?.payload as { percent?: number })?.percent ?? 0;
                    return [`${formatTraceCurrency(tooltipNum(v))} (${pct.toFixed(1)}%)`, p?.name];
                  }}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card trace-chart-card trace-chart-card--wide">
          <h3>{t('traceability.chartStockHistory')}</h3>
          <div className="trace-chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stockHistory} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-20} textAnchor="end" height={50} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: unknown) => formatTraceQty(tooltipNum(v))} />
                <Line type="monotone" dataKey="qty" stroke={CHART_GREEN} strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
}
