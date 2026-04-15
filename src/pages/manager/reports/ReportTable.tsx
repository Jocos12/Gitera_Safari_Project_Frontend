function prettyHeader(key: string): string {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (s) => s.toUpperCase())
    .trim();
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
  const cols = Object.keys(rows[0] ?? {});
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
                <td key={`${i}-${c}`}>{String(r[c] ?? '')}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

