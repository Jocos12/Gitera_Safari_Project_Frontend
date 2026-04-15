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
    const iso = s.includes('T') ? s : s.replace(' ', 'T');
    const d = new Date(iso);
    if (!Number.isNaN(d.getTime())) {
      return new Intl.DateTimeFormat(locale === 'fr' ? 'fr-FR' : 'en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(d);
    }
  }

  if (
    ks.includes('amount') ||
    ks.includes('revenue') ||
    ks === 'totalpaid' ||
    ks === 'outstandingdebt'
  ) {
    const num = Number(value);
    if (!Number.isNaN(num)) {
      if (num === 0 && category === 'stock-movements') return null;
      return `${num.toLocaleString(locale === 'fr' ? 'fr-RW' : 'en-RW')} RWF`;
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
    if (summary.totalMovements !== undefined && summary.totalMovements !== null) {
      tryAdd('totalMovements', 'reports.kpi.totalMovements');
    } else {
      tryAdd('totalRows', 'reports.kpi.totalMovements');
    }
  } else {
    tryAdd('totalRows', 'reports.kpi.totalRows');
    tryAdd('totalAmount', 'reports.kpi.totalAmount');
  }

  const dateKey = summary.generatedAt !== undefined && summary.generatedAt !== null ? 'generatedAt' : 'generated';
  tryAdd(dateKey, 'reports.kpi.generatedOn');

  for (const k of Object.keys(summary)) {
    if (cards.length >= 4) break;
    if (cards.some((c) => c.key === k)) continue;
    if (category === 'stock-movements' && k === 'totalAmount') continue;
    if (category === 'stock-movements' && k === 'totalRows' && cards.some((c) => c.key === 'totalMovements')) continue;
    if (k === 'generated' && dateKey === 'generatedAt') continue;
    tryAdd(k, `reports.kpi.${k}`);
  }

  return (
    <div className="reports-kpis">
      {cards.slice(0, 4).map((c) => (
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
