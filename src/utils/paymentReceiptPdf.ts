import { jsPDF } from 'jspdf';
import type { PaymentResponse } from '@/api/types';

export function downloadPaymentReceipt(
  payment: PaymentResponse,
  orderNumber: string,
  labels: { title: string; order: string; amount: string; method: string; ref: string; date: string; number: string },
) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(45, 80, 22);
  doc.text('TimberTrace IT', 40, 48);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(60, 60, 60);
  doc.text(labels.title, 40, 72);
  doc.setFontSize(10);
  let y = 100;
  const line = (k: string, v: string) => {
    doc.text(`${k}:`, 40, y);
    doc.text(v, 160, y);
    y += 18;
  };
  line(labels.number, payment.paymentNumber);
  line(labels.order, orderNumber);
  line(labels.date, payment.paymentDate ? String(payment.paymentDate).slice(0, 16).replace('T', ' ') : '—');
  line(labels.method, payment.paymentMethod);
  line(labels.amount, String(payment.amount));
  const ref =
    [payment.transactionReference, payment.bankTransactionId, payment.mobileNumber, payment.bankName]
      .filter(Boolean)
      .join(' · ') || '—';
  line(labels.ref, ref);
  doc.save(`receipt-${payment.paymentNumber}.pdf`);
}
