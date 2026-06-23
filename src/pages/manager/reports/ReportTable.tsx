function prettyHeader(key: string): string {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (s) => s.toUpperCase())
    .trim();
}

const MONEY_KEYS = new Set([
  'amount',
  'netTotal',
  'subtotal',
  'tax',
  'paid',
  'balance',
  'totalValue',
  'totalCost',
  'stockValue',
  'unitPrice',
  'unitCost',
  'outstandingDebt',
  'totalPaid',
  'creditLimit',
  'oldPrice',
  'newPrice',
]);

function formatCell(key: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '\u2014';
  if (typeof value === 'string' && value.includes('RWF')) return value;
  if (MONEY_KEYS.has(key) && (typeof value === 'number' || typeof value === 'string')) {
    const n = typeof value === 'number' ? value : parseFloat(String(value).replace(/,/g, ''));
    if (!Number.isNaN(n)) {
      return `${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} RWF`;
    }
  }
  return String(value);
}

function isInternalKey(key: string): boolean {
  return key.startsWith('_') || key === 'createdById';
}

export function ReportTable({
  rows,
  noDataLabel,
  wide = false,
}: {
  rows: Record<string, unknown>[];
  noDataLabel?: string;
  wide?: boolean;
}) {
  if (!rows.length) return <p className="muted">{noDataLabel ?? 'No data'}</p>;
  const cols = Object.keys(rows[0] ?? {}).filter((c) => !isInternalKey(c));
  return (
    <div className={`table-wrap reports-table-wrap ${wide ? 'is-wide' : ''}`}>
      <table className="reports-table">
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c}>{prettyHeader(c)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {cols.map((c) => (
                <td key={`${i}-${c}`} className={c.toLowerCase().includes('no') || c.endsWith('Id') ? 'cell-mono' : undefined}>
                  {formatCell(c, r[c])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
