import { useI18n } from '@/i18n/I18nContext';
import { rwf, toNum, type FinanceOverview } from './types';

export function FinancialKpiBar({ data }: { data: FinanceOverview | null }) {
  const { t } = useI18n();
  const cards = [
    { k: 'finance.kpi.revenue', v: data?.totalRevenue, trend: data?.revenueTrend },
    { k: 'finance.kpi.expenses', v: data?.totalExpenses, trend: data?.expensesTrend },
    { k: 'finance.kpi.netProfit', v: data?.netProfit, trend: data?.profitTrend, special: true },
    { k: 'finance.kpi.outstanding', v: data?.totalOutstanding, trend: undefined },
    { k: 'finance.kpi.cashCollected', v: data?.cashCollected, trend: undefined },
  ];
  return (
    <div className="finance-kpis">
      {cards.map((c) => {
        const trend = toNum(c.trend);
        const positive = trend >= 0;
        const isProfit = c.special === true;
        const profitPositive = toNum(data?.netProfit) >= 0;
        return (
          <article key={c.k} className={`finance-kpi-card ${isProfit ? (profitPositive ? 'profit-up' : 'profit-down') : ''}`}>
            <p className="muted">{t(c.k)}</p>
            <h3>{rwf(c.v)}</h3>
            {c.trend !== undefined && (
              <span className={`finance-trend ${positive ? 'up' : 'down'}`}>{positive ? '↑' : '↓'} {Math.abs(trend).toFixed(1)}%</span>
            )}
          </article>
        );
      })}
    </div>
  );
}
