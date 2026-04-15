import {
  Bar,
  BarChart,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ReactNode } from 'react';
import type { CustomerDashboardResponse, OrderResponse } from '@/api/types';

const CHART_COLORS = ['#166534', '#22c55e', '#4ade80', '#84cc16', '#ca8a04', '#0ea5e9', '#64748b', '#dc2626'];

/** Recharts merges bar `entry` into DOM props; never use data key `ref` (React reserved). */
function ChartSizeBox({ height, children }: { height: number; children: ReactNode }) {
  return (
    <div className="customer-recharts-wrap" style={{ height }}>
      <ResponsiveContainer width="100%" height={height} minWidth={0}>
        {children}
      </ResponsiveContainer>
    </div>
  );
}

type TFn = (key: string) => string;

function orderStatusLabel(t: TFn, status: string): string {
  const key = `orders.status.${status}`;
  const v = t(key);
  return v === key ? status.replace(/_/g, ' ') : v;
}

export function aggregateOrderStatuses(orders: Pick<OrderResponse, 'status'>[]): { name: string; key: string; value: number }[] {
  const counts = new Map<string, number>();
  for (const o of orders) {
    const s = o.status || 'UNKNOWN';
    counts.set(s, (counts.get(s) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([key, value]) => ({ key, name: key, value }))
    .sort((a, b) => b.value - a.value);
}

type Props = {
  orders: OrderResponse[];
  t: TFn;
  titleOrders: string;
  subtitleOrders: string;
};

export function CustomerOrdersCharts({ orders, t, titleOrders, subtitleOrders }: Props) {
  const data = aggregateOrderStatuses(orders).map((row) => ({
    ...row,
    name: orderStatusLabel(t, row.key),
  }));

  if (data.length === 0) {
    return null;
  }

  return (
    <div className="customer-chart-card">
      <h3 className="customer-chart-card__title">
        <i className="fa-solid fa-chart-pie" style={{ opacity: 0.85 }} aria-hidden />
        {titleOrders}
      </h3>
      <p className="customer-chart-card__subtitle">{subtitleOrders}</p>
      <ChartSizeBox height={260}>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={58}
            outerRadius={88}
            paddingAngle={2}
          >
            {data.map((_, i) => (
              <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} stroke="rgba(255,255,255,0.9)" strokeWidth={1} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value) => {
              const n = typeof value === 'number' ? value : Number(value);
              const v = Number.isFinite(n) ? n : 0;
              return [v, t('customer.chartCount')];
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
        </PieChart>
      </ChartSizeBox>
    </div>
  );
}

type BarProps = {
  orders: OrderResponse[];
  t: TFn;
  title: string;
  subtitle: string;
};

export function CustomerOrdersVolumeBar({ orders, t, title, subtitle }: BarProps) {
  const byRef = orders
    .map((o) => ({
      orderLabel: o.orderNumber || `#${o.id}`,
      total: Number(o.totalAmount ?? 0) || 0,
    }))
    .filter((r) => r.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);

  if (byRef.length === 0) return null;

  return (
    <div className="customer-chart-card">
      <h3 className="customer-chart-card__title">
        <i className="fa-solid fa-chart-column" style={{ opacity: 0.85 }} aria-hidden />
        {title}
      </h3>
      <p className="customer-chart-card__subtitle">{subtitle}</p>
      <ChartSizeBox height={280}>
        <BarChart data={byRef} layout="vertical" margin={{ left: 8, right: 16 }}>
          <XAxis type="number" tick={{ fontSize: 11 }} />
          <YAxis type="category" dataKey="orderLabel" width={100} tick={{ fontSize: 10 }} />
          <Tooltip
            formatter={(value) => {
              const n = typeof value === 'number' ? value : Number(value);
              const v = Number.isFinite(n) ? n : 0;
              return [v.toLocaleString(undefined, { maximumFractionDigits: 0 }), t('customer.total')];
            }}
          />
          <Bar dataKey="total" radius={[0, 8, 8, 0]} fill="#22c55e" isAnimationActive={false} />
        </BarChart>
      </ChartSizeBox>
    </div>
  );
}

type ActivityProps = {
  dashboard: CustomerDashboardResponse;
  t: TFn;
  title: string;
  subtitle: string;
};

export function CustomerActivitySummaryBar({ dashboard, t, title, subtitle }: ActivityProps) {
  const overdueN = toNum(dashboard.overdueDebt);
  const totalDebtN = toNum(dashboard.totalDebt);
  const currentDebt = Math.max(0, totalDebtN - overdueN);
  const data = [
    { name: t('customer.chartDelivered'), value: dashboard.deliveredOrders },
    { name: t('customer.chartPending'), value: dashboard.pendingOrders },
    { name: t('customer.chartOtherOrders'), value: Math.max(0, dashboard.myTotalOrders - dashboard.pendingOrders - dashboard.deliveredOrders) },
  ].filter((d) => d.value > 0);

  const debtData: { name: string; value: number }[] = [];
  if (totalDebtN > 0) {
    if (overdueN > 0) {
      debtData.push({ name: t('customer.chartDebtCurrent'), value: Math.round(currentDebt * 100) / 100 });
      debtData.push({ name: t('customer.chartDebtOverdue'), value: Math.round(overdueN * 100) / 100 });
    } else {
      debtData.push({ name: t('dashboard.totalDebt'), value: Math.round(totalDebtN * 100) / 100 });
    }
  }

  if (data.length === 0 && debtData.length === 0) return null;

  return (
    <div className="customer-chart-card">
      <h3 className="customer-chart-card__title">
        <i className="fa-solid fa-bolt" style={{ opacity: 0.85 }} aria-hidden />
        {title}
      </h3>
      <p className="customer-chart-card__subtitle">{subtitle}</p>
      {data.length > 0 && (
        <ChartSizeBox height={260}>
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-14} textAnchor="end" height={72} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
            <Tooltip />
            <Bar dataKey="value" radius={[8, 8, 0, 0]} isAnimationActive={false}>
              {data.map((_, i) => (
                <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ChartSizeBox>
      )}
      {debtData.length > 0 && (
        <div style={{ marginTop: data.length > 0 ? 16 : 0 }}>
          <p className="customer-chart-card__subtitle" style={{ marginBottom: 8 }}>
            {t('customer.chartDebtSplit')}
          </p>
          <ChartSizeBox height={140}>
            <BarChart data={debtData} layout="vertical" margin={{ left: 8, right: 16 }}>
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11 }} />
              <Tooltip
                formatter={(value) => {
                  const n = typeof value === 'number' ? value : Number(value);
                  const v = Number.isFinite(n) ? n : 0;
                  return v.toLocaleString();
                }}
              />
              <Bar dataKey="value" radius={[0, 6, 6, 0]} isAnimationActive={false}>
                {debtData.map((_, i) => (
                  <Cell key={i} fill={debtData.length === 1 ? '#166534' : i === 0 ? '#22c55e' : '#dc2626'} />
                ))}
              </Bar>
            </BarChart>
          </ChartSizeBox>
        </div>
      )}
    </div>
  );
}

function toNum(v: string | number | null | undefined): number {
  if (v == null || v === '') return 0;
  const n = typeof v === 'number' ? v : parseFloat(String(v));
  return Number.isFinite(n) ? n : 0;
}
