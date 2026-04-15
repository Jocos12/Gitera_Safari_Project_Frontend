export type PaymentClaimStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type ExplanationRequestStatus = 'PENDING' | 'ANSWERED';

export interface PaymentClaimResponse {
  id: number;
  debtId: number;
  debtNumber: string;
  salesOrderId?: number | null;
  orderNumber?: string | null;
  customerId: number;
  customerName: string;
  customerEmail: string;
  claimedAmount: number | string;
  paymentMethod: 'CASH' | 'BANK_TRANSFER' | 'MOBILE_MONEY';
  reference?: string | null;
  paymentDate?: string | null;
  note?: string | null;
  status: PaymentClaimStatus;
  rejectionReason?: string | null;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
  assignedToName?: string | null;
  assignedToId?: number | null;
  createdAt: string;
}

export interface DebtExplanationResponse {
  id: number;
  debtId: number;
  debtNumber: string;
  customerId: number;
  customerName: string;
  customerEmail: string;
  reasonType: string;
  explanation: string;
  status: ExplanationRequestStatus;
  adminResponse?: string | null;
  answeredByName?: string | null;
  answeredAt?: string | null;
  assignedToName?: string | null;
  assignedToId?: number | null;
  createdAt: string;
}

export interface CustomerDebtActionsCount {
  pendingClaims: number;
  pendingExplanations: number;
  answeredExplanations: number;
}

export interface CreatePaymentClaimRequest {
  debtId: number;
  claimedAmount: number;
  paymentMethod: 'CASH' | 'BANK_TRANSFER' | 'MOBILE_MONEY';
  reference?: string;
  paymentDate?: string;
  note?: string;
}

export interface CreateExplanationRequest {
  debtId: number;
  reasonType: string;
  explanation: string;
}
