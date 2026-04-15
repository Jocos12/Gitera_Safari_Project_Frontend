import { useI18n } from '@/i18n/I18nContext';
import { rwf, toNum, type FinanceOverview } from './types';

export function DebtImpactPanel({ data }: { data: FinanceOverview | null }) {
  const { t } = useI18n();
  const overdue = (data?.debtByCustomer ?? []).reduce((s, d) => s + toNum(d.overdueAmount), 0);
  const collected = Math.max(0, toNum(data?.cashCollected) - toNum(data?.totalOutstanding));
  return (
    <section className="card finance-card">
      <div className="finance-section-head">
        <h3>{t('finance.debt.title')}</h3>
      </div>
      <div className="finance-kpis mini">
        <article className="finance-kpi-card"><p>{t('finance.sections.totalOwed')}</p><h3>{rwf(data?.totalOutstanding)}</h3></article>
        <article className="finance-kpi-card"><p>{t('finance.sections.overdue')}</p><h3>{rwf(overdue)}</h3></article>
        <article className="finance-kpi-card"><p>{t('finance.sections.collected')}</p><h3>{rwf(collected)}</h3></article>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>{t('common.name')}</th><th>{t('finance.table.debts')}</th><th>{t('finance.table.totalOwed')}</th><th>{t('finance.table.overdue')}</th><th>{t('finance.table.nextDue')}</th></tr></thead>
          <tbody>
            {(data?.debtByCustomer ?? []).map((d) => (
              <tr key={d.customerId}><td>{d.customerName}</td><td>{toNum(d.openDebtCount)}</td><td>{rwf(d.totalOwed)}</td><td>{rwf(d.overdueAmount)}</td><td>{d.nextDueDate ?? '—'}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
