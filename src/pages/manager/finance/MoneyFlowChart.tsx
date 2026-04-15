import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, LineChart, Line, CartesianGrid, XAxis, YAxis, Legend } from 'recharts';
import { useI18n } from '@/i18n/I18nContext';
import { rwf, toNum, type FinanceOverview } from './types';

export function MoneyFlowChart({ data }: { data: FinanceOverview | null }) {
  const { t } = useI18n();
  const timeline = (data?.monthlyTimeline ?? []).map((r) => ({
    month: r.yearMonth,
    revenue: toNum(r.revenue),
    expenses: toNum(r.expenses),
    cashIn: toNum(r.cashIn),
  }));
  const donut = [
    { name: t('finance.sections.collected'), value: toNum(data?.cashCollected), color: '#2563eb' },
    { name: t('finance.kpi.outstanding'), value: toNum(data?.totalOutstanding), color: '#dc2626' },
    { name: t('finance.kpi.expenses'), value: toNum(data?.totalExpenses), color: '#f59e0b' },
    { name: t('finance.kpi.netProfit'), value: Math.max(0, toNum(data?.netProfit)), color: '#16a34a' },
  ];
  return (
    <div className="finance-grid-60-40">
      <section className="card finance-card">
        <div className="finance-section-head">
          <h3>{t('finance.sections.moneyFlow')}</h3>
        </div>
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={timeline}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="month" />
            <YAxis />
            <Tooltip formatter={(v) => rwf(v as number)} />
            <Legend />
            <Line dataKey="revenue" stroke="#16a34a" strokeWidth={2} />
            <Line dataKey="expenses" stroke="#dc2626" strokeWidth={2} />
            <Line dataKey="cashIn" stroke="#2563eb" strokeWidth={2} />
          </LineChart>
        </ResponsiveContainer>
      </section>
      <section className="card finance-card">
        <div className="finance-section-head">
          <h3>{t('finance.sections.allocation')}</h3>
        </div>
        <ResponsiveContainer width="100%" height={280}>
          <PieChart>
            <Pie data={donut} dataKey="value" nameKey="name" innerRadius={64} outerRadius={96}>
              {donut.map((d) => (
                <Cell key={d.name} fill={d.color} />
              ))}
            </Pie>
            <Tooltip formatter={(v) => rwf(v as number)} />
          </PieChart>
        </ResponsiveContainer>
        <p className="muted finance-net-center">Net: {rwf(data?.netProfit)}</p>
      </section>
    </div>
  );
}
