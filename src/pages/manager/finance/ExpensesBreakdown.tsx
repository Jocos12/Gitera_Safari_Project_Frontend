import { useI18n } from '@/i18n/I18nContext';
import { rwf, toNum, type FinanceOverview } from './types';

export function ExpensesBreakdown({ data }: { data: FinanceOverview | null }) {
  const { t } = useI18n();
  return (
    <div className="finance-2col">
      <section className="card finance-card">
        <div className="finance-section-head">
          <h3>{t('finance.expenses.title')}</h3>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t('common.name')}</th><th>{t('inventory.columns.species')}</th><th>{t('finance.table.batches')}</th><th>{t('orders.form_line_qty')}</th><th>{t('finance.table.costUnit')}</th><th>{t('finance.table.totalCost')}</th>
              </tr>
            </thead>
            <tbody>
              {(data?.expensesByProduct ?? []).map((r) => (
                <tr key={`${r.productName}-${r.species}`}>
                  <td>{r.productName}</td><td>{r.species}</td><td>{toNum(r.batchCount)}</td><td>{toNum(r.totalQtyBought).toLocaleString()}</td><td>{rwf(r.avgCostPerUnit)}</td><td>{rwf(r.totalCost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p><b>{t('finance.sections.totalStockSpent')}: {rwf(data?.totalExpenses)}</b></p>
      </section>
      <section className="card finance-card">
        <div className="finance-section-head">
          <h3>{t('finance.sections.marginAnalysis')}</h3>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{t('common.name')}</th><th>{t('finance.table.cost')}</th><th>{t('finance.table.revenue')}</th><th>{t('finance.table.grossMargin')}</th><th>{t('finance.table.marginPct')}</th>
              </tr>
            </thead>
            <tbody>
              {(data?.expensesByProduct ?? []).map((r) => {
                const m = toNum(r.marginPercent);
                return (
                  <tr key={`${r.productName}-m`}>
                    <td>{r.productName}</td><td>{rwf(r.totalCost)}</td><td>{rwf(r.revenueGenerated)}</td><td>{rwf(r.grossMargin)}</td>
                    <td><span className={m > 60 ? 'm-good' : m >= 30 ? 'm-mid' : 'm-low'}>{m.toFixed(1)}%</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
