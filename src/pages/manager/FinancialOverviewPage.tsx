import { useEffect, useMemo, useState } from 'react';
import { api, apiErrorMessage } from '@/api/client';
import { useI18n } from '@/i18n/I18nContext';
import { ManagerPerm } from '@/components/permissions/ManagerPerm';
import { FinancialKpiBar } from './finance/FinancialKpiBar';
import { MoneyFlowChart } from './finance/MoneyFlowChart';
import { RevenueBreakdown } from './finance/RevenueBreakdown';
import { ExpensesBreakdown } from './finance/ExpensesBreakdown';
import { SupplierCostsPanel } from './finance/SupplierCostsPanel';
import { DebtImpactPanel } from './finance/DebtImpactPanel';
import { NetBalanceCalculator } from './finance/NetBalanceCalculator';
import type { FinanceOverview } from './finance/types';
import '@/styles/finance.css';

const PERIODS = ['TODAY', 'WEEK', 'MONTH', 'QUARTER', 'YEAR'] as const;

export function FinancialOverviewPage() {
  const { t } = useI18n();
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>('MONTH');
  const [data, setData] = useState<FinanceOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const periodLabel: Record<(typeof PERIODS)[number], string> = useMemo(
    () => ({
      TODAY: t('finance.period.today'),
      WEEK: t('finance.period.week'),
      MONTH: t('finance.period.month'),
      QUARTER: t('finance.period.quarter'),
      YEAR: t('finance.period.year'),
    }),
    [t],
  );

  async function load(p: string) {
    setLoading(true);
    setErr('');
    try {
      const { data: response } = await api.get<FinanceOverview>('/api/v1/finance/overview/period', { params: { period: p } });
      setData(response);
    } catch (e) {
      setErr(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(period);
  }, [period]);

  async function exportFile(kind: 'pdf' | 'excel') {
    if (!data?.periodFrom || !data?.periodTo) return;
    const { data: blob } = await api.post<Blob>(
      `/api/v1/finance/overview/export/${kind === 'pdf' ? 'pdf' : 'excel'}`,
      { from: data.periodFrom, to: data.periodTo },
      { responseType: 'blob' as 'json' },
    );
    const b = blob as unknown as Blob;
    const url = URL.createObjectURL(b);
    const a = document.createElement('a');
    a.href = url;
    a.download = kind === 'pdf' ? 'financial-overview.pdf' : 'financial-overview.xlsx';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <div className="page-header suppliers-page-header finance-hero">
        <div className="page-title">
          <h1>{t('finance.title')}</h1>
          <p>{t('finance.subtitle')}</p>
        </div>
        <div className="finance-hero-chip">
          <span>{data?.periodFrom ?? '—'}</span>
          <strong>→</strong>
          <span>{data?.periodTo ?? '—'}</span>
        </div>
      </div>

      <div className="card finance-toolbar">
        <div className="finance-periods">
          {PERIODS.map((p) => (
            <button key={p} type="button" className={`btn btn-sm ${period === p ? 'btn-primary' : 'btn-outline'}`} onClick={() => setPeriod(p)}>
              {periodLabel[p]}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <ManagerPerm module="FINANCIAL_OVERVIEW" action="edit">
            <button type="button" className="btn btn-sm btn-outline" onClick={() => void exportFile('pdf')}>
              📄 {t('analytics.exportPdf')}
            </button>
          </ManagerPerm>
          <ManagerPerm module="FINANCIAL_OVERVIEW" action="edit">
            <button type="button" className="btn btn-sm btn-primary" onClick={() => void exportFile('excel')}>
              📊 {t('analytics.exportExcel')}
            </button>
          </ManagerPerm>
        </div>
      </div>

      {err && <p className="err finance-state">{err}</p>}
      {loading && <p className="muted finance-state">{t('common.loading')}</p>}

      <FinancialKpiBar data={data} />
      <MoneyFlowChart data={data} />
      <RevenueBreakdown data={data} />
      <ExpensesBreakdown data={data} />
      <SupplierCostsPanel data={data} />
      <DebtImpactPanel data={data} />
      <NetBalanceCalculator data={data} />
    </>
  );
}
