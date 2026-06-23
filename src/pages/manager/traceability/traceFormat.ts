export function toTraceNum(v: string | number | null | undefined): number {
  if (v === null || v === undefined) return 0;
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  const n = parseFloat(String(v).replace(/,/g, ''));
  return Number.isFinite(n) ? n : 0;
}

export function formatTraceCurrency(amount: string | number | null | undefined): string {
  const n = toTraceNum(amount);
  return `${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} RWF`;
}

export function formatTraceQty(qty: string | number | null | undefined): string {
  const n = toTraceNum(qty);
  return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export function statusBadgeClass(status: string): string {
  switch (status) {
    case 'FULLY_SOLD':
      return 'trace-badge trace-badge--sold';
    case 'PARTIALLY_SOLD':
      return 'trace-badge trace-badge--partial';
    default:
      return 'trace-badge trace-badge--stock';
  }
}

export function statusLabel(status: string, t: (k: string) => string): string {
  switch (status) {
    case 'FULLY_SOLD':
      return t('traceability.statusFullySold');
    case 'PARTIALLY_SOLD':
      return t('traceability.statusPartial');
    default:
      return t('traceability.statusInStock');
  }
}
