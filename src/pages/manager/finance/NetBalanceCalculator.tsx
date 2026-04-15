import { useI18n } from '@/i18n/I18nContext';
import { rwf, toNum, type FinanceOverview } from './types';

export function NetBalanceCalculator({ data }: { data: FinanceOverview | null }) {
  const { t } = useI18n();
  const potential = toNum(data?.actualCashInHand) + toNum(data?.totalOutstanding);
  return (
    <section className="card finance-card finance-balance">
      <div className="finance-section-head">
        <h3>{t('finance.balance.title')}</h3>
      </div>
      <p>+ {rwf(data?.totalRevenue)} <span>{t('finance.kpi.revenue')}</span></p>
      <p>- {rwf(data?.totalExpenses)} <span>{t('finance.kpi.expenses')}</span></p>
      <p>= {rwf(data?.netProfit)} <span>{t('finance.kpi.netProfit')}</span></p>
      <p>- {rwf(data?.totalOutstanding)} <span>{t('finance.kpi.outstanding')}</span></p>
      <p>= <b>{rwf(data?.actualCashInHand)}</b> <span>{t('finance.kpi.cashInHand')}</span></p>
      <p>~ {rwf(potential)} <span>{t('finance.sections.potential')}</span></p>
      <div className="finance-summary-box">{data?.financialHealthSummary ?? ''}</div>
    </section>
  );
}
