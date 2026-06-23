import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import * as api from '@/api/api';
import type { ReportResponse } from '@/api/types';
import { apiErrorMessage } from '@/api/client';
import { ReportCharts } from './reports/ReportCharts';
import { ReportExportButtons } from './reports/ReportExportButtons';
import {
  defaultReportExtraFilters,
  ReportAdvancedFilters,
  type ReportExtraFiltersState,
} from './reports/ReportAdvancedFilters';
import { ReportFilterBar } from './reports/ReportFilterBar';
import { ReportLayout } from './reports/ReportLayout';
import { ReportSummaryCards } from './reports/ReportSummaryCards';
import { ReportGroupedTable } from './reports/ReportGroupedTable';
import { ReportTable } from './reports/ReportTable';
import { useReportTranslations } from './reports/useReportTranslations';
import type { ReportLang } from './reports/useReportTranslations';
import { useI18n } from '@/i18n/I18nContext';
import '@/styles/reports.css';

function buildReportParams(
  from: string,
  to: string,
  groupBy: string,
  lang: ReportLang,
  xf: ReportExtraFiltersState,
): Record<string, string | number | boolean | undefined> {
  const base: Record<string, string | number | boolean | undefined> = {
    from: from || undefined,
    to: to || undefined,
    groupBy,
    lang,
  };
  if (xf.productId) base.productId = xf.productId;
  if (xf.customerId) base.customerId = xf.customerId;
  if (xf.supplierId) base.supplierId = xf.supplierId;
  if (xf.userId) base.userId = xf.userId;
  if (xf.movementType) base.movementType = xf.movementType;
  if (xf.paymentMethod) base.paymentMethod = xf.paymentMethod;
  if (xf.orderStatus) base.orderStatus = xf.orderStatus;
  if (xf.role) base.role = xf.role;
  if (xf.sortBy) base.sortBy = xf.sortBy;
  if (xf.sortDirection) base.sortDirection = xf.sortDirection;
  return base;
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function ReportCategoryPage() {
  const { category = 'sales-orders' } = useParams();
  const navigate = useNavigate();
  const { locale } = useI18n();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [groupBy, setGroupBy] = useState('month');
  const [extraFilters, setExtraFilters] = useState<ReportExtraFiltersState>(() => defaultReportExtraFilters());
  const lang: ReportLang = locale === 'fr' ? 'fr' : 'en';
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [data, setData] = useState<ReportResponse>({
    summary: {},
    data: [],
    rows: [],
    generatedAt: '',
    period: '',
    language: 'fr',
  });
  const tr = useReportTranslations(lang);
  const categoryLabel = useMemo(() => {
    const mapFr: Record<string, string> = {
      'sales-orders': 'commandes',
      invoices: 'factures',
      payments: 'paiements',
      'customer-debts': 'dettes clients',
      suppliers: 'fournisseurs',
      products: 'produits',
      'stock-movements': 'mouvements stock',
      'stock-batches': 'lots stock',
      deliveries: 'livraisons',
      'user-activity': 'activite utilisateurs',
      'user-activity-by-role': 'activite par role',
      'price-changes': 'changements de prix',
      'financial-summary': 'resume financier',
    };
    const mapEn: Record<string, string> = {
      'sales-orders': 'sales orders',
      invoices: 'invoices',
      payments: 'payments',
      'customer-debts': 'customer debts',
      suppliers: 'suppliers',
      products: 'products',
      'stock-movements': 'stock movements',
      'stock-batches': 'stock batches',
      deliveries: 'deliveries',
      'user-activity': 'user activity',
      'user-activity-by-role': 'user activity by role',
      'price-changes': 'price changes',
      'financial-summary': 'financial summary',
    };
    return (lang === 'fr' ? mapFr : mapEn)[category] ?? category.replace(/-/g, ' ');
  }, [category, lang]);

  const params = useMemo(
    () => buildReportParams(from, to, groupBy, lang, extraFilters),
    [from, to, groupBy, lang, extraFilters],
  );

  async function load(overrideExtra?: ReportExtraFiltersState) {
    const xf = overrideExtra ?? extraFilters;
    const query = buildReportParams(from, to, groupBy, lang, xf);
    setLoading(true);
    setErr('');
    try {
      const res = await api.getReport(category, query);
      setData(res);
    } catch (e) {
      setErr(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const xf = defaultReportExtraFilters();
    setExtraFilters(xf);
    void load(xf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category]);

  return (
    <ReportLayout
      title={`${tr.reportOf} - ${categoryLabel}`}
      actions={
        <ReportExportButtons
          loading={loading}
          onBack={() => navigate('/app/reports')}
          backLabel={tr.back}
          onRefresh={() => void load()}
          refreshLabel={tr.refresh}
          pdfLabel={tr.exportPdf}
          excelLabel={tr.exportExcel}
          printLabel={tr.print}
          onPdf={async () => saveBlob(await api.exportReportPdf(category, params), `${category}.pdf`)}
          onExcel={async () =>
            saveBlob(await api.exportReportExcel(category, params), `${category}.xlsx`)
          }
          onPrint={() => window.print()}
        />
      }
    >
      {err && <p className="err">{err}</p>}
      <ReportFilterBar
        from={from}
        to={to}
        groupBy={groupBy}
        setFrom={setFrom}
        setTo={setTo}
        setGroupBy={setGroupBy}
        onGenerate={() => void load()}
        labels={tr}
      />
      <ReportAdvancedFilters category={category} value={extraFilters} onChange={setExtraFilters} />
      <ReportSummaryCards summary={data.summary} category={category} />
      <div className="card">
        {loading ? (
          <p className="muted">{tr.loading}</p>
        ) : data.data && data.data.length > 0 ? (
          <ReportGroupedTable
            groups={data.data}
            noDataLabel={tr.noData}
            wide={category === 'stock-movements'}
          />
        ) : (
          <ReportTable rows={data.rows} noDataLabel={tr.noData} wide={category === 'stock-movements'} />
        )}
      </div>
      <ReportCharts rows={data.rows} />
    </ReportLayout>
  );
}

