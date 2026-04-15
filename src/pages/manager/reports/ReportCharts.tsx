import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useI18n } from '@/i18n/I18nContext';

function parseNumber(v: unknown): number {
  if (v == null || v === '') return 0;
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  const s = String(v).replace(/\s/g, '').replace(/,/g, '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

/** Single numeric measure per row (first meaningful field). */
function rowMeasure(r: Record<string, unknown>): number {
  const keys = [
    'netTotal',
    'amount',
    'totalValue',
    'subtotal',
    'totalCost',
    'totalPaid',
    'outstandingDebt',
    'balance',
  ];
  for (const k of keys) {
    const n = parseNumber(r[k]);
    if (n !== 0) return n;
  }
  return parseNumber(r.qtyChange ?? r.currentStock ?? r.totalQty ?? 0);
}

/** Normalize to a stable grouping key (ISO date or month or id). */
function rowGroupKey(r: Record<string, unknown>): string {
  const raw =
    r.date ?? r.issueDate ?? r.scheduledDate ?? r.month ?? r.completionDate ?? r.requestedDeliveryDate;
  if (raw != null && String(raw).trim() !== '') {
    const s = String(raw);
    if (s.includes('T')) {
      const day = s.slice(0, 10);
      if (/^\d{4}-\d{2}-\d{2}$/.test(day)) return day;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(s.slice(0, 10))) return s.slice(0, 10);
    if (/^\d{4}-\d{2}$/.test(s.slice(0, 7))) return s.slice(0, 7);
  }
  const id = r.orderNo ?? r.deliveryNo ?? r.invoiceNo ?? r.paymentId ?? r.batchNo ?? r.reference;
  return id != null ? String(id) : '';
}

function aggregateChartRows(rows: Record<string, unknown>[]): { xKey: string; value: number }[] {
  const map = new Map<string, number>();
  let anon = 0;
  for (const r of rows) {
    let key = rowGroupKey(r);
    if (!key) {
      key = `_row_${anon}`;
      anon += 1;
    }
    const v = rowMeasure(r);
    map.set(key, (map.get(key) ?? 0) + v);
  }

  return [...map.entries()]
    .sort(([a], [b]) => {
      const ta = Date.parse(a.length >= 10 ? a.slice(0, 10) : a);
      const tb = Date.parse(b.length >= 10 ? b.slice(0, 10) : b);
      if (Number.isFinite(ta) && Number.isFinite(tb)) return ta - tb;
      return a.localeCompare(b);
    })
    .map(([xKey, value]) => ({ xKey, value }));
}

function formatYTick(value: number, locale: 'en' | 'fr'): string {
  return new Intl.NumberFormat(locale === 'fr' ? 'fr-FR' : 'en-GB', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value);
}

function formatXTick(xKey: string, locale: 'en' | 'fr'): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(xKey)) {
    const d = new Date(`${xKey}T12:00:00`);
    return d.toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-GB', {
      day: '2-digit',
      month: 'short',
    });
  }
  if (/^\d{4}-\d{2}$/.test(xKey)) return xKey;
  if (xKey.startsWith('_row_')) return '…';
  return xKey.length > 12 ? `${xKey.slice(0, 10)}…` : xKey;
}

function formatTooltipValue(value: number, locale: 'en' | 'fr'): string {
  return new Intl.NumberFormat(locale === 'fr' ? 'fr-FR' : 'en-GB', {
    maximumFractionDigits: 2,
  }).format(value);
}

const CHART_MARGIN = { top: 16, right: 20, left: 8, bottom: 8 } as const;

export function ReportCharts({ rows }: { rows: Record<string, unknown>[] }) {
  const { locale, t } = useI18n();
  const lang = locale === 'fr' ? 'fr' : 'en';

  const data = useMemo(() => {
    const agg = aggregateChartRows(rows);
    const maxBars = 24;
    return agg.length > maxBars ? agg.slice(-maxBars) : agg;
  }, [rows]);

  if (!data.length) return null;

  const maxValue = Math.max(...data.map((d) => d.value), 0);
  const yWidth =
    maxValue >= 1_000_000 ? 88 : maxValue >= 100_000 ? 80 : maxValue >= 10_000 ? 72 : 64;

  return (
    <div className="card reports-chart-preview" style={{ marginTop: 16, padding: 16 }}>
      <h4 style={{ margin: '0 0 12px', fontSize: '1rem' }}>{t('reports.chart.previewTitle')}</h4>
      <div style={{ width: '100%', height: 260 }}>
        <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={CHART_MARGIN}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
          <XAxis
            dataKey="xKey"
            type="category"
            tickFormatter={(v: string) => formatXTick(v, lang)}
            tick={{ fontSize: 11 }}
            interval={0}
            angle={data.length > 10 ? -30 : 0}
            textAnchor={data.length > 10 ? 'end' : 'middle'}
            height={data.length > 10 ? 56 : 32}
          />
          <YAxis
            width={yWidth}
            tickFormatter={(v: number) => formatYTick(Number(v), lang)}
            tick={{ fontSize: 11 }}
            domain={[0, 'auto']}
          />
          <Tooltip
            formatter={(v) => [
              formatTooltipValue(Number(v ?? 0), lang),
              t('reports.chart.value'),
            ]}
            labelFormatter={(label) =>
              formatXTick(typeof label === 'string' ? label : String(label ?? ''), lang)
            }
          />
          <Bar dataKey="value" fill="#1a5c38" radius={[4, 4, 0, 0]} maxBarSize={48} />
        </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
