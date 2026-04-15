import { api } from './client';
import type {
  CustomerDebtActionsCount,
  CreateExplanationRequest,
  CreatePaymentClaimRequest,
  DebtExplanationResponse,
  PaymentClaimResponse,
} from './debtActionsTypes';

const jsonHeaders = { 'Content-Type': 'application/json' };

/* ─── Customer ─── */

export async function submitPaymentClaim(body: CreatePaymentClaimRequest) {
  const { data } = await api.post<PaymentClaimResponse>('/api/v1/customer/payment-claims', body, {
    headers: jsonHeaders,
  });
  return data;
}

export async function getMyPaymentClaims() {
  const { data } = await api.get<PaymentClaimResponse[]>('/api/v1/customer/payment-claims');
  return data;
}

export async function getMyDebtActionsCount() {
  const { data } = await api.get<CustomerDebtActionsCount>('/api/v1/customer/debt-actions-count');
  return data;
}

export async function submitExplanationRequest(body: CreateExplanationRequest) {
  const { data } = await api.post<DebtExplanationResponse>('/api/v1/customer/debt-explanations', body, {
    headers: jsonHeaders,
  });
  return data;
}

export async function getMyExplanationRequests() {
  const { data } = await api.get<DebtExplanationResponse[]>('/api/v1/customer/debt-explanations');
  return data;
}

/* ─── Admin / Manager ─── */

export async function listPendingPaymentClaims() {
  const { data } = await api.get<PaymentClaimResponse[]>('/api/v1/admin/debt-claims/payment-claims');
  return data;
}

export async function listClaimsAssignedToMe() {
  const { data } = await api.get<PaymentClaimResponse[]>('/api/v1/admin/debt-claims/payment-claims/assigned-to-me');
  return data;
}

export async function approvePaymentClaim(id: number) {
  const { data } = await api.patch<PaymentClaimResponse>(`/api/v1/admin/debt-claims/payment-claims/${id}/approve`);
  return data;
}

export async function rejectPaymentClaim(id: number, rejectionReason: string) {
  const { data } = await api.patch<PaymentClaimResponse>(
    `/api/v1/admin/debt-claims/payment-claims/${id}/reject`,
    { rejectionReason },
    { headers: jsonHeaders },
  );
  return data;
}

export async function assignPaymentClaim(id: number, managerId: number) {
  const { data } = await api.patch<PaymentClaimResponse>(
    `/api/v1/admin/debt-claims/payment-claims/${id}/assign`,
    { managerId },
    { headers: jsonHeaders },
  );
  return data;
}

export async function listPendingExplanations() {
  const { data } = await api.get<DebtExplanationResponse[]>('/api/v1/admin/debt-claims/explanations');
  return data;
}

export async function listExplanationsAssignedToMe() {
  const { data } = await api.get<DebtExplanationResponse[]>('/api/v1/admin/debt-claims/explanations/assigned-to-me');
  return data;
}

export async function answerExplanation(id: number, adminResponse: string) {
  const { data } = await api.patch<DebtExplanationResponse>(
    `/api/v1/admin/debt-claims/explanations/${id}/answer`,
    { adminResponse },
    { headers: jsonHeaders },
  );
  return data;
}

export async function assignExplanation(id: number, managerId: number) {
  const { data } = await api.patch<DebtExplanationResponse>(
    `/api/v1/admin/debt-claims/explanations/${id}/assign`,
    { managerId },
    { headers: jsonHeaders },
  );
  return data;
}
