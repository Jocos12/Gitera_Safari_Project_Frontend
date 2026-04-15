import type { AnalyticsResponse } from '@/api/types';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export type QuickRange = '7d' | '30d' | '3m' | '6m' | '12m' | 'custom';

export function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function defaultRangeLastDays(days: number): { from: string; to: string } {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - days);
  return { from: isoDate(from), to: isoDate(to) };
}

export function applyQuickRange(key: QuickRange): { from: string; to: string } {
  const to = new Date();
  const from = new Date(to);
  switch (key) {
    case '7d':
      from.setDate(from.getDate() - 7);
      break;
    case '30d':
      from.setDate(from.getDate() - 30);
      break;
    case '3m':
      from.setMonth(from.getMonth() - 3);
      break;
    case '6m':
      from.setMonth(from.getMonth() - 6);
      break;
    case '12m':
      from.setMonth(from.getMonth() - 12);
      break;
    default:
      from.setDate(from.getDate() - 30);
  }
  return { from: isoDate(from), to: isoDate(to) };
}

export function exportAnalyticsCsv(a: AnalyticsResponse): void {
  const lines: string[] = [];
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  lines.push(['section', 'key', 'value'].join(','));
  const row = (section: string, key: string, val: unknown) =>
    lines.push([esc(section), esc(key), esc(val)].join(','));

  row('range', 'from', a.from);
  row('range', 'to', a.to);
  row('kpi', 'totalRevenuePaid', a.kpis?.totalRevenuePaid);
  row('kpi', 'totalOrders', a.kpis?.totalOrders);
  row('kpi', 'totalDebt', a.kpis?.totalDebtOutstanding);
  row('kpi', 'activeCustomers90d', a.kpis?.activeCustomersLast90Days);
  row('kpi', 'stockValue', a.kpis?.totalStockValue);
  row('kpi', 'pendingDeliveries', a.kpis?.pendingDeliveries);

  a.revenueVsExpenses?.forEach((r) => {
    row('revenueVsExpenses', r.monthKey, `${r.revenue}|${r.expenses}|${r.profit}`);
  });
  a.topCustomersByRevenue?.forEach((r) => row('topCustomers', r.name, r.amount));
  a.invoiceStatusDistribution?.forEach((r) => row('invoices', r.key, r.value));
  a.ordersByStatus?.forEach((r) => row('ordersStatus', r.key, r.value));
  a.topSuppliersByVolume?.forEach((r) => row('suppliers', r.name, r.quantity));

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `analytics-${a.from}-${a.to}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export async function exportAnalyticsPdf(
  a: AnalyticsResponse,
  t: (k: string, params?: Record<string, string | number>) => string,
): Promise<void> {
  // ── Load logo as base64 ────────────────────────────────────────────────────
  let logoDataUrl: string | null = null;
  try {
    const resp = await fetch('/logoGitera.jpeg');
    const blob = await resp.blob();
    logoDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    // logo unavailable — continue without it
  }

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const PW = 595;
  const PH = 842;
  const M = 36;
  const W = PW - 2 * M;

  const GREEN: [number, number, number] = [45, 140, 66];
  const DARK_GREEN: [number, number, number] = [20, 83, 45];
  const LIGHT_GREEN: [number, number, number] = [240, 253, 244];
  const TEXT: [number, number, number] = [30, 41, 59];
  const MUTED: [number, number, number] = [100, 116, 139];
  const ROW_ALT: [number, number, number] = [248, 250, 252];

  const lastY = () =>
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 0);

  // ── HEADER ────────────────────────────────────────────────────────────────
  doc.setFillColor(...DARK_GREEN);
  doc.rect(0, 0, PW, 72, 'F');

  if (logoDataUrl) {
    doc.addImage(logoDataUrl, 'JPEG', 16, 8, 56, 56);
  }

  doc.setTextColor(255, 255, 255);
  const textX = logoDataUrl ? 82 : M;
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('GITERA SAFARI', textX, 34);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text('Timber Trace Management System', textX, 48);

  // Right-aligned block — compute x manually to avoid jsPDF align:'right' encoding bugs
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  const titleStr = t('analytics.title').toUpperCase();
  doc.text(titleStr, PW - M - doc.getTextWidth(titleStr), 30);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  const dateStr = a.from + ' - ' + a.to;
  doc.text(dateStr, PW - M - doc.getTextWidth(dateStr), 44);
  const genDate = 'Generated: ' + new Date().toLocaleDateString('en-CA');
  doc.text(genDate, PW - M - doc.getTextWidth(genDate), 58);

  // Accent bar
  doc.setFillColor(76, 175, 80);
  doc.rect(0, 72, PW, 4, 'F');

  let y = 94;

  // ── SECTION TITLE helper ──────────────────────────────────────────────────
  const sectionTitle = (title: string) => {
    if (y > PH - 130) {
      doc.addPage();
      y = 40;
    }
    doc.setFillColor(...GREEN);
    doc.roundedRect(M, y, W, 22, 3, 3, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(title.toUpperCase(), M + 10, y + 15);
    y += 30;
    doc.setTextColor(...TEXT);
    doc.setFont('helvetica', 'normal');
  };

  // ── KPI CARDS ─────────────────────────────────────────────────────────────
  sectionTitle('Key Performance Indicators');

  const kpis: [string, string][] = [
    [t('analytics.kpi_total_revenue'), String(a.kpis?.totalRevenuePaid ?? '–')],
    [t('analytics.kpi_total_orders'), String(a.kpis?.totalOrders ?? '–')],
    [t('analytics.kpi_total_debt'), String(a.kpis?.totalDebtOutstanding ?? '–')],
    [t('analytics.kpi_active_customers'), String(a.kpis?.activeCustomersLast90Days ?? '–')],
    [t('analytics.kpi_stock_value'), String(a.kpis?.totalStockValue ?? '–')],
    [t('analytics.kpi_pending_deliveries'), String(a.kpis?.pendingDeliveries ?? '–')],
  ];

  const kpiW = (W - 14) / 2;
  const rowStart = y;
  kpis.forEach(([label, value], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const cx = M + col * (kpiW + 14);
    const cy = rowStart + row * 50;

    doc.setFillColor(...LIGHT_GREEN);
    doc.setDrawColor(...GREEN);
    doc.setLineWidth(0.6);
    doc.roundedRect(cx, cy, kpiW, 42, 4, 4, 'FD');

    doc.setFillColor(...GREEN);
    doc.roundedRect(cx, cy, 5, 42, 2, 2, 'F');

    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...MUTED);
    doc.text(label, cx + 12, cy + 14);

    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...DARK_GREEN);
    doc.text(value, cx + 12, cy + 31);
  });
  y = rowStart + Math.ceil(kpis.length / 2) * 50 + 16;

  // ── REVENUE VS EXPENSES ───────────────────────────────────────────────────
  if (a.revenueVsExpenses?.length) {
    sectionTitle(t('analytics.chart_a_title'));
    autoTable(doc, {
      startY: y,
      head: [[
        t('analytics.dateRange'),
        t('analytics.legend_revenue'),
        t('analytics.legend_expenses'),
        t('analytics.legend_profit'),
      ]],
      body: a.revenueVsExpenses.map((r) => [
        r.monthKey,
        `$${Number(r.revenue).toLocaleString()}`,
        `$${Number(r.expenses).toLocaleString()}`,
        `$${Number(r.profit).toLocaleString()}`,
      ]),
      styles: { fontSize: 9, cellPadding: 6, textColor: TEXT },
      headStyles: { fillColor: GREEN, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
      alternateRowStyles: { fillColor: ROW_ALT },
      tableLineColor: [203, 213, 225],
      tableLineWidth: 0.3,
      margin: { left: M, right: M },
    });
    y = lastY() + 20;
  }

  // ── TOP CUSTOMERS ─────────────────────────────────────────────────────────
  if (a.topCustomersByRevenue?.length) {
    sectionTitle(t('analytics.chart_g_title'));
    autoTable(doc, {
      startY: y,
      head: [['#', t('common.name'), t('common.amount')]],
      body: a.topCustomersByRevenue.map((r, i) => [
        String(i + 1),
        r.name,
        `$${Number(r.amount).toLocaleString()}`,
      ]),
      styles: { fontSize: 9, cellPadding: 6, textColor: TEXT },
      headStyles: { fillColor: DARK_GREEN, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
      alternateRowStyles: { fillColor: ROW_ALT },
      columnStyles: { 0: { cellWidth: 30, halign: 'center' }, 2: { halign: 'right' } },
      tableLineColor: [203, 213, 225],
      tableLineWidth: 0.3,
      margin: { left: M, right: M },
    });
    y = lastY() + 20;
  }

  // ── INVOICE STATUS ────────────────────────────────────────────────────────
  if (a.invoiceStatusDistribution?.length) {
    sectionTitle(t('analytics.chart_c_title'));
    autoTable(doc, {
      startY: y,
      head: [['Status', 'Count']],
      body: a.invoiceStatusDistribution.map((r) => [
        String(r.key).toUpperCase(),
        String(r.value),
      ]),
      styles: { fontSize: 9, cellPadding: 6, textColor: TEXT },
      headStyles: { fillColor: GREEN, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
      alternateRowStyles: { fillColor: ROW_ALT },
      tableLineColor: [203, 213, 225],
      tableLineWidth: 0.3,
      margin: { left: M, right: M },
    });
    y = lastY() + 20;
  }

  // ── ORDERS BY STATUS ──────────────────────────────────────────────────────
  if (a.ordersByStatus?.length) {
    sectionTitle(t('analytics.chart_e_title'));
    autoTable(doc, {
      startY: y,
      head: [['Status', 'Count']],
      body: a.ordersByStatus.map((r) => [String(r.key).toUpperCase(), String(r.value)]),
      styles: { fontSize: 9, cellPadding: 6, textColor: TEXT },
      headStyles: { fillColor: GREEN, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
      alternateRowStyles: { fillColor: ROW_ALT },
      tableLineColor: [203, 213, 225],
      tableLineWidth: 0.3,
      margin: { left: M, right: M },
    });
    y = lastY() + 20;
  }

  // ── TOP SUPPLIERS ─────────────────────────────────────────────────────────
  if (a.topSuppliersByVolume?.length) {
    sectionTitle(t('analytics.chart_m_title'));
    autoTable(doc, {
      startY: y,
      head: [['#', t('common.name'), 'Volume (m³)']],
      body: a.topSuppliersByVolume.map((r, i) => [String(i + 1), r.name, String(r.quantity)]),
      styles: { fontSize: 9, cellPadding: 6, textColor: TEXT },
      headStyles: { fillColor: DARK_GREEN, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
      alternateRowStyles: { fillColor: ROW_ALT },
      columnStyles: { 0: { cellWidth: 30, halign: 'center' } },
      tableLineColor: [203, 213, 225],
      tableLineWidth: 0.3,
      margin: { left: M, right: M },
    });
    y = lastY() + 20;
  }

  // ── DELIVERIES BY STATUS ──────────────────────────────────────────────────
  if (a.deliveriesByStatus?.length) {
    sectionTitle(t('analytics.chart_p_title'));
    autoTable(doc, {
      startY: y,
      head: [['Status', 'Count']],
      body: a.deliveriesByStatus.map((r) => [String(r.key).toUpperCase(), String(r.value)]),
      styles: { fontSize: 9, cellPadding: 6, textColor: TEXT },
      headStyles: { fillColor: GREEN, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 },
      alternateRowStyles: { fillColor: ROW_ALT },
      tableLineColor: [203, 213, 225],
      tableLineWidth: 0.3,
      margin: { left: M, right: M },
    });
  }

  // ── FOOTER on every page ──────────────────────────────────────────────────
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFillColor(...DARK_GREEN);
    doc.rect(0, PH - 26, PW, 26, 'F');
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(255, 255, 255);
    doc.text(
      'Gitera Safari  |  timbertrace@giterasafari.com  |  www.giterasafari.com',
      M,
      PH - 9,
    );
    const pageStr = 'Page ' + p + ' / ' + totalPages;
    doc.text(pageStr, PW - M - doc.getTextWidth(pageStr), PH - 9);
  }

  doc.save(`analytics-${a.from}-${a.to}.pdf`);
}
