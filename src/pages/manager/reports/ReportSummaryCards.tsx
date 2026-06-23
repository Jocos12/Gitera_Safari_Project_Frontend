import { useI18n } from '@/i18n/I18nContext';

function formatRawKey(key: string): string {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (s) => s.toUpperCase())
    .trim();
}

function formatKpiValue(
  key: string,
  value: unknown,
  locale: 'en' | 'fr',
  category: string,
): string | null {
  if (value === null || value === undefined) return '\u2014';

  if (key === 'totalAmount' && category === 'stock-movements') {
    const n = Number(value);
    if (!Number.isNaN(n) && n === 0) return null;
  }

  const ks = key.toLowerCase();

  if (ks === 'generated' || ks === 'generatedat') {
    const s = String(value).trim();
    if (s.match(/\d{2} \w{3} \d{4}/)) {
      return s;
    }
    const iso = s.includes('T') ? s : s.replace(' ', 'T');
    const d = new Date(iso);
    if (!Number.isNaN(d.getTime())) {
      return new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Africa/Kigali',
      }).format(d);
    }
  }

  if (
    ks.includes('amount') ||
    ks.includes('revenue') ||
    ks === 'totalpaid' ||
    ks === 'outstandingdebt' ||
    ks.includes('formatted')
  ) {
    const num = Number(value);
    if (!Number.isNaN(num) && typeof value === 'number') {
      if (num === 0 && category === 'stock-movements') return null;
      return `${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} RWF`;
    }
    if (typeof value === 'string' && value.includes('RWF')) {
      return value;
    }
  }

  return String(value);
}

export function ReportSummaryCards({
  summary,
  category,
}: {
  summary: Record<string, unknown>;
  category: string;
}) {
  const { t, locale } = useI18n();

  const cards: { key: string; label: string; value: string }[] = [];

  const label = (path: string, fallbackKey: string) => {
    const s = t(path);
    return s !== path ? s : formatRawKey(fallbackKey);
  };

  const tryAdd = (key: string, labelPath: string) => {
    if (!(key in summary)) return;
    const val = formatKpiValue(key, summary[key], locale, category);
    if (val === null) return;
    cards.push({ key, label: label(labelPath, key), value: val });
  };

  if (category === 'stock-movements') {
    tryAdd('totalMovements', 'reports.kpi.totalMovements');
    if (!cards.length) tryAdd('totalCount', 'reports.kpi.totalRows');
  } else {
    tryAdd('totalCount', 'reports.kpi.totalRows');
    if (!cards.some((c) => c.key === 'totalCount')) tryAdd('totalRows', 'reports.kpi.totalRows');
    tryAdd('totalAmountFormatted', 'reports.kpi.totalAmount');
    if (!cards.some((c) => c.key.includes('totalAmount'))) tryAdd('totalAmount', 'reports.kpi.totalAmount');
  }

  tryAdd('generatedAt', 'reports.kpi.generatedOn');
  if (!cards.some((c) => c.key === 'generatedAt')) tryAdd('generated', 'reports.kpi.generatedOn');

  return (
    <div className="reports-kpis">
      {cards.slice(0, 3).map((c) => (
        <div className="card" key={c.key}>
          <p className="muted" style={{ margin: 0 }}>
            {c.label}
          </p>
          <h3 style={{ marginTop: 6 }}>{c.value}</h3>
        </div>
      ))}
    </div>
  );
}
