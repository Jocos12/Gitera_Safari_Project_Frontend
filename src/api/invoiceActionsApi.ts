import { api } from '@/api/client';
import type { InvoiceResponse } from '@/api/types';

export type InvoiceRequestStatus = 'PENDING' | 'FULFILLED' | 'REJECTED';

export interface InvoiceRequestResponse {
  id: number;
  customerId?: number | null;
  customerName?: string | null;
  customerEmail?: string | null;
  orderReference?: string | null;
  message: string;
  status: InvoiceRequestStatus;
  adminNote?: string | null;
  fulfilledInvoiceId?: number | null;
  fulfilledInvoiceNumber?: string | null;
  createdAt?: string | null;
}

export interface CreateInvoiceRequestBody {
  orderReference?: string;
  message: string;
}

/* ─── Admin: send invoice to customer ─── */
export async function sendInvoiceToCustomer(id: number, note?: string): Promise<InvoiceResponse> {
  const params = note ? { note } : undefined;
  const { data } = await api.post<InvoiceResponse>(`/api/v1/manager/invoices/${id}/send`, {}, { params });
  return data;
}

/* ─── Admin: assign manager responsible for invoice ─── */
export async function assignManagerToInvoice(id: number, managerId: number): Promise<InvoiceResponse> {
  const { data } = await api.post<InvoiceResponse>(
    `/api/v1/manager/invoices/${id}/assign-manager/${managerId}`,
    {},
  );
  return data;
}

/* ─── Customer: download invoice PDF (customer-accessible endpoint) ─── */
export async function downloadCustomerInvoicePdf(id: number): Promise<Blob> {
  const { data } = await api.get<Blob>(`/api/v1/customer/invoices/${id}/pdf`, { responseType: 'blob' });
  return data;
}

/* ─── Customer: submit invoice request ─── */
export async function createInvoiceRequest(body: CreateInvoiceRequestBody): Promise<InvoiceRequestResponse> {
  const { data } = await api.post<InvoiceRequestResponse>('/api/v1/customer/invoice-requests', body);
  return data;
}

/* ─── Customer: list my invoice requests ─── */
export async function getMyInvoiceRequests(): Promise<InvoiceRequestResponse[]> {
  const { data } = await api.get<InvoiceRequestResponse[]>('/api/v1/customer/invoice-requests');
  return data;
}

/* ─── Admin: list pending invoice requests ─── */
export async function listPendingInvoiceRequests(): Promise<InvoiceRequestResponse[]> {
  const { data } = await api.get<InvoiceRequestResponse[]>('/api/v1/manager/invoice-requests');
  return data;
}

/* ─── Admin: list all invoice requests ─── */
export async function listAllInvoiceRequests(): Promise<InvoiceRequestResponse[]> {
  const { data } = await api.get<InvoiceRequestResponse[]>('/api/v1/manager/invoice-requests/all');
  return data;
}

/* ─── Admin: fulfil invoice request ─── */
export async function fulfillInvoiceRequest(
  id: number,
  options?: { orderId?: number; note?: string },
): Promise<InvoiceRequestResponse> {
  const { data } = await api.post<InvoiceRequestResponse>(
    `/api/v1/manager/invoice-requests/${id}/fulfill`,
    options ?? {},
  );
  return data;
}

/* ─── Admin: reject invoice request ─── */
export async function rejectInvoiceRequest(id: number, reason: string): Promise<InvoiceRequestResponse> {
  const { data } = await api.post<InvoiceRequestResponse>(
    `/api/v1/manager/invoice-requests/${id}/reject`,
    { reason },
  );
  return data;
}
