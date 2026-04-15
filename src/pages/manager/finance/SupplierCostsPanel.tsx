import { useI18n } from '@/i18n/I18nContext';
import { rwf, toNum, type FinanceOverview } from './types';

export function SupplierCostsPanel({ data }: { data: FinanceOverview | null }) {
  const { t } = useI18n();
  return (
    <div className="finance-3col">
      <section className="card finance-card">
        <div className="finance-section-head">
          <h3>{t('finance.supplier.title')}</h3>
        </div>
        {(data?.suppliersByMoneyPaid ?? []).map((s, i) => (
          <p key={s.supplierId} className="finance-list-line">#{i + 1} {s.supplierName} {rwf(s.totalMoneyPaid)} • {toNum(s.batchCount)} {t('finance.words.batches')}</p>
        ))}
      </section>
      <section className="card finance-card">
        <div className="finance-section-head">
          <h3>{t('finance.sections.byVolume')}</h3>
        </div>
        {(data?.suppliersByVolume ?? []).map((s, i) => (
          <p key={s.supplierId} className="finance-list-line">#{i + 1} {s.supplierName} {toNum(s.totalUnitsSupplied).toLocaleString()} {t('finance.words.units')} • {toNum(s.supplyCount)} {t('finance.words.supplies')}</p>
        ))}
      </section>
      <section className="card finance-card">
        <div className="finance-section-head">
          <h3>{t('finance.sections.supplyRisk')}</h3>
        </div>
        {(data?.supplyRiskAnalysis ?? []).map((r) => (
          <p key={r.productName} className={`finance-list-line ${r.riskLevel === 'HIGH' ? 'risk-high' : 'risk-ok'}`}>
            {r.riskLevel === 'HIGH' ? '⚠' : '✅'} {r.productName} ({toNum(r.supplierCount)} {t('finance.words.suppliers')})
          </p>
        ))}
      </section>
    </div>
  );
}
