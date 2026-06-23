import { jsPDF } from 'jspdf';
import type { StockBatchResponse } from '@/api/types';
import { LOGO_GITERA_URL } from '@/assets/logo';

function n(v: string | number | null | undefined): number {
  if (v == null || v === '') return 0;
  const parsed = typeof v === 'number' ? v : Number(String(v).replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
}

function money(v: number, locale: string): string {
  return new Intl.NumberFormat(locale === 'fr' ? 'fr-FR' : 'en-US', {
    style: 'currency',
    currency: 'RWF',
    currencyDisplay: 'narrowSymbol',
    maximumFractionDigits: 0,
  }).format(v);
}

function value(v: unknown): string {
  if (v == null || v === '') return '-';
  return String(v);
}

async function loadImageDataUrl(src: string): Promise<string | null> {
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = src;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.95);
  } catch {
    return null;
  }
}

export function supplierReceiptTotal(batch: StockBatchResponse): number {
  return n(batch.quantityReceived) * n(batch.costPerUnit);
}

export async function downloadSupplierReceiptPdf(batch: StockBatchResponse, locale: string) {
  const isFr = locale === 'fr';
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const green = '#0f5132';
  const dark = '#07351f';
  const light = '#eaf7ef';
  const soft = '#f3fbf6';
  const total = supplierReceiptTotal(batch);
  const logoDataUrl = await loadImageDataUrl(LOGO_GITERA_URL);
  const headerX = 40;
  const headerY = 28;
  const headerW = pageW - 80;
  const logoW = 135;
  const receiptW = 185;
  const centerX = headerX + logoW;
  const centerW = headerW - logoW - receiptW;
  const receiptX = headerX + headerW - receiptW;

  doc.setFillColor(dark);
  doc.roundedRect(headerX, headerY, headerW, 130, 8, 8, 'F');
  doc.setFillColor(green);
  doc.rect(centerX, headerY, centerW, 130, 'F');
  doc.setFillColor('#1fa44f');
  doc.rect(headerX, 158, headerW, 5, 'F');

  doc.setTextColor('#ffffff');
  if (logoDataUrl) {
    doc.setFillColor('#ffffff');
    doc.circle(headerX + logoW / 2, 92, 42, 'F');
    doc.addImage(logoDataUrl, 'JPEG', headerX + 33, 58, 68, 68);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('GITERA SAFARI', headerX + logoW / 2, 88, { align: 'center', maxWidth: logoW - 18 });
    doc.setFontSize(10);
    doc.text('Quality Wood', headerX + logoW / 2, 108, { align: 'center' });
  }

  const centerTextX = centerX + centerW / 2;
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('TimberTrace IT', centerTextX, 74, { align: 'center', maxWidth: centerW - 28 });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('Quality Wood - e-Wood Management', centerTextX, 98, { align: 'center', maxWidth: centerW - 24 });
  doc.text('Kigali, Rwanda', centerTextX, 116, { align: 'center', maxWidth: centerW - 24 });
  doc.text('info@timbertrace.rw', centerTextX, 134, { align: 'center', maxWidth: centerW - 24 });

  const receiptTextX = receiptX + receiptW - 28;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.text(isFr ? 'RECU' : 'RECEIPT', receiptTextX, 72, { align: 'right', maxWidth: receiptW - 30 });
  doc.setFontSize(8.5);
  doc.text(`No. ${value(batch.batchNumber)}`, receiptTextX, 100, { align: 'right', maxWidth: receiptW - 30 });
  doc.setFont('helvetica', 'normal');
  doc.text(`${isFr ? 'Date' : 'Date'}: ${value(batch.receivedDate)}`, receiptTextX, 122, { align: 'right', maxWidth: receiptW - 30 });

  doc.setTextColor('#111827');
  doc.setDrawColor('#c8dfd0');
  doc.setFillColor(soft);
  doc.roundedRect(40, 190, pageW - 80, 88, 4, 4, 'FD');
  doc.line(pageW / 2, 190, pageW / 2, 278);
  doc.setTextColor(green);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(isFr ? 'FOURNISSEUR' : 'SUPPLIER', 54, 216);
  doc.text(isFr ? 'RECEPTION' : 'RECEIVED BY', 318, 216);
  doc.setTextColor('#111827');
  doc.setFontSize(12);
  doc.text(value(batch.supplierName ?? batch.supplierId), 54, 236);
  doc.text('GITERA SAFARI Ltd', 318, 236);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`${isFr ? 'Emplacement' : 'Storage'}: ${value(batch.storageLocation)}`, 54, 254);
  doc.text(`${isFr ? 'Cree le' : 'Generated'}: ${new Date().toLocaleString()}`, 318, 254);

  const y = 318;
  const cols = [40, 78, 255, 352, 430, pageW - 40];
  doc.setFillColor(light);
  doc.rect(40, y, pageW - 80, 28, 'F');
  doc.setDrawColor('#c8dfd0');
  for (let i = 0; i < cols.length - 1; i += 1) doc.rect(cols[i], y, cols[i + 1] - cols[i], 28);
  doc.setTextColor(green);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('#', 52, y + 18);
  doc.text(isFr ? 'PRODUIT' : 'PRODUCT', 90, y + 18);
  doc.text(isFr ? 'FOURNISSEUR' : 'SUPPLIER', 267, y + 18);
  doc.text(isFr ? 'QTE' : 'QTY', 364, y + 18);
  doc.text(isFr ? 'COUT UNITAIRE' : 'UNIT COST', 442, y + 18);

  doc.setTextColor('#111827');
  doc.setFont('helvetica', 'normal');
  doc.rect(40, y + 28, pageW - 80, 34);
  for (let i = 1; i < cols.length - 1; i += 1) doc.line(cols[i], y + 28, cols[i], y + 62);
  doc.text('1', 52, y + 50);
  doc.text(value(batch.woodProductName ?? batch.woodProductId), 90, y + 50);
  doc.text(value(batch.supplierName ?? batch.supplierId), 267, y + 50);
  doc.text(value(batch.quantityReceived), 364, y + 50);
  doc.text(value(batch.costPerUnit), 442, y + 50);

  const totalsY = y + 96;
  doc.setFont('helvetica', 'normal');
  doc.text(isFr ? 'Sous-total:' : 'Subtotal:', pageW - 210, totalsY);
  doc.text(money(total, locale), pageW - 44, totalsY, { align: 'right' });
  doc.line(pageW - 250, totalsY + 8, pageW - 40, totalsY + 8);
  doc.setFillColor(light);
  doc.rect(pageW - 250, totalsY + 25, 210, 24, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(green);
  doc.text(isFr ? 'TOTAL ESTIME:' : 'ESTIMATED TOTAL:', pageW - 210, totalsY + 41);
  doc.text(money(total, locale), pageW - 44, totalsY + 41, { align: 'right' });

  doc.setTextColor('#374151');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`${isFr ? 'Notes' : 'Notes'}: ${value(batch.notes)}`, 40, totalsY + 82, { maxWidth: pageW - 80 });

  doc.setDrawColor('#111827');
  doc.line(40, 690, 240, 690);
  doc.line(330, 690, 530, 690);
  doc.setFontSize(8);
  doc.text(isFr ? 'Signature fournisseur' : 'Supplier signature', 40, 706);
  doc.text(isFr ? 'Reception par GITERA SAFARI' : 'Received by GITERA SAFARI', 330, 706);
  doc.setFillColor(green);
  doc.rect(40, pageH - 62, pageW - 80, 6, 'F');
  doc.setTextColor('#6b7280');
  doc.text('TimberTrace IT - GITERA SAFARI Ltd', 40, pageH - 38);
  doc.text('Page 1/1', pageW - 40, pageH - 38, { align: 'right' });

  doc.save(`supplier-receipt-${value(batch.batchNumber)}.pdf`);
}
