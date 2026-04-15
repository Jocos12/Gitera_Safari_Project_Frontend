import { useI18n } from '@/i18n/I18nContext';
import { rwf, toNum, type FinanceOverview } from './types';

export function RevenueBreakdown({ data }: { data: FinanceOverview | null }) {
  const { t } = useI18n();
  const maxCust = Math.max(1, ...(data?.revenueByCustomer ?? []).map((x) => toNum(x.amount)));
  const maxProd = Math.max(1, ...(data?.revenueByProduct ?? []).map((x) => toNum(x.amount)));
  return (
    <div className="finance-3col">
      <section className="card finance-card">
        <div className="finance-section-head">
          <h3>{t('finance.revenue.title')}</h3>
        </div>
        {(data?.revenueByCustomer ?? []).slice(0, 5).map((r, i) => (
          <div key={r.customerId} className="finance-rank-row">
            <span>#{i + 1} {r.customerName}</span>
            <span>{rwf(r.amount)}</span>
            <div className="finance-bar"><i style={{ width: `${(toNum(r.amount) / maxCust) * 100}%` }} /></div>
          </div>
        ))}
      </section>
      <section className="card finance-card">
        <div className="finance-section-head">
          <h3>{t('finance.sections.topProducts')}</h3>
        </div>
        {(data?.revenueByProduct ?? []).slice(0, 5).map((r, i) => (
          <div key={r.productId} className="finance-rank-row">
            <span>#{i + 1} {r.productName}</span>
            <span>{rwf(r.amount)}</span>
            <div className="finance-bar"><i style={{ width: `${(toNum(r.amount) / maxProd) * 100}%` }} /></div>
          </div>
        ))}
      </section>
      <section className="card finance-card">
        <div className="finance-section-head">
          <h3>{t('finance.sections.byMethod')}</h3>
        </div>
        {(data?.revenueByMethod ?? []).map((r) => (
          <div key={r.method} className="finance-rank-row">
            <span>{r.method}</span>
            <span>{rwf(r.amount)}</span>
            <div className="finance-bar"><i style={{ width: `${toNum(r.percentage)}%` }} /></div>
          </div>
        ))}
      </section>
    </div>
  );
}
