function prettyHeader(key: string): string {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (s) => s.toUpperCase())
    .trim();
}

function formatCell(key: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '\u2014';
  return String(value);
}

function isInternalKey(key: string): boolean {
  return key.startsWith('_') || key === 'createdById';
}

export function ReportGroupedTable({
  groups,
  noDataLabel,
  wide = false,
}: {
  groups: Array<{
    groupLabel: string;
    rows: Record<string, unknown>[];
    subtotal?: { count?: number; amountFormatted?: string; amount?: unknown };
  }>;
  noDataLabel?: string;
  wide?: boolean;
}) {
  if (!groups.length) {
    return <p className="muted">{noDataLabel ?? 'No data'}</p>;
  }

  const sampleRow = groups.find((g) => g.rows.length > 0)?.rows[0];
  const cols = Object.keys(sampleRow ?? {}).filter((c) => !isInternalKey(c));
  if (!cols.length) {
    return <p className="muted">{noDataLabel ?? 'No data'}</p>;
  }

  return (
    <div className={`table-wrap reports-table-wrap ${wide ? 'is-wide' : ''}`}>
      {groups.map((group) => (
        <section key={group.groupLabel} className="reports-group-section" style={{ marginBottom: 24 }}>
          <h4 className="reports-group-title" style={{ margin: '0 0 10px', color: '#1a5c38' }}>
            {group.groupLabel}
          </h4>
          <table className="reports-table">
            <thead>
              <tr>
                {cols.map((c) => (
                  <th key={c}>{prettyHeader(c)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {group.rows.map((r, i) => (
                <tr key={`${group.groupLabel}-${i}`}>
                  {cols.map((c) => (
                    <td key={`${group.groupLabel}-${i}-${c}`}>{formatCell(c, r[c])}</td>
                  ))}
                </tr>
              ))}
              {group.subtotal && (
                <tr className="reports-subtotal-row" style={{ background: '#f0fdf4', fontWeight: 600 }}>
                  <td colSpan={cols.length}>
                    Subtotal — {group.subtotal.count ?? group.rows.length} records
                    {group.subtotal.amountFormatted || group.subtotal.amount
                      ? ` | ${String(group.subtotal.amountFormatted ?? group.subtotal.amount)}`
                      : ''}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
