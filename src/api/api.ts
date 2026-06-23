import { api } from './client';
import type {
  AnalyticsResponse,
  AuthResponse,
  CreatePaymentRequest,
  UpdatePaymentRequest,
  CustomerDashboardResponse,
  CustomerProfileResponse,
  DashboardResponse,
  DebtManagerKpiResponse,
  DebtAnalyticsResponse,
  DebtDashboardSummaryResponse,
  DebtResponse,
  AiAnalysisRequest,
  AiAnalysisResponse,
  CustomerResolveResponse,
  ExecutiveSummaryResponse,
  OrderResolveResponse,
  SupplierResolveResponse,
  DebtSettleRequest,
  DebtSettleResponse,
  DebtSummaryResponse,
  InvoiceResponse,
  MessageResponse,
  ManagerPermissionRow,
  ManagerPermissionsDashboardResponse,
  NotificationFilter,
  NotificationPreferencesResponse,
  NotificationResponse,
  UpdateNotificationPreferencesRequest,
  OrderActivityEntry,
  OrderResponse,
  PageResponse,
  PaymentAnalyticsResponse,
  PaymentEditContextResponse,
  PaymentEditLogResponse,
  PaymentEditRequestResponse,
  PaymentResponse,
  PaymentSummaryResponse,
  StockBatchResponse,
  BatchLifecycleResponse,
  StockDashboardPayload,
  StockMovement,
  StockSummaryResponse,
  SupplierPerformanceResponse,
  SupplierRatingHistoryEntry,
  SupplierResponse,
  UserResponse,
  WoodProductResponse,
  PriceChangeAuditResponse,
  PendingOrdersCountResponse,
  OrderItemProductHistoryResponse,
  OtpLogEntry,
  OtpActivationRequestResponse,
  StockMovementProductResponse,
  AuditLogResponse,
  CreditLimitHistoryEntry,
  CustomerBalanceResponse,
  CustomerBalanceTransactionResponse,
  CustomerCreditLimitView,
  CustomerDebtSummaryResponse,
  CustomerDebtSummary,
  CustomerDeadlineSummary,
  DebtPaymentHistoryEntry,
  DebtPaymentHistoryResponse,
  MonthlyDebtPaymentSummary,
  GlobalMonthlyDebtAnalytics,
  DebtReminderPreviewResponse,
  CreateRestockRequestPayload,
  RestockRequestResponse,
  DirectStockUpdatePayload,
  DirectStockUpdateResponse,
  SupplierStockAnalyticsResponse,
  CustomerDebtTransactionResponse,
  PreOrderSummaryResponse,
  DeliveryResponse,
  ReportResponse,
} from './types';
import type { OrderStatus, PaymentMethod, Role, UserStatus, WoodType } from './types';

const jsonHeaders = { 'Content-Type': 'application/json' };

/* ─── Auth ─── */
export async function login(email: string, password: string) {
  const { data } = await api.post<MessageResponse>('/api/v1/auth/login', { email, password });
  return data;
}

export async function verifyOtp(email: string, otpCode: string) {
  const { data } = await api.post<AuthResponse>('/api/v1/auth/verify-otp', { email, otpCode });
  return data;
}

export async function resendOtp(email: string, purpose: string) {
  const { data } = await api.post<MessageResponse>('/api/v1/auth/resend-otp', { email, purpose });
  return data;
}

export async function createOtpActivationRequest(body: {
  email: string;
  requestType: 'RESEND_OTP' | 'MANUAL_ACTIVATION';
  reason?: string;
}) {
  const { data } = await api.post<OtpActivationRequestResponse>('/api/v1/auth/otp-activation-requests', body, {
    headers: jsonHeaders,
  });
  return data;
}

export async function listPendingOtpActivationRequests() {
  const { data } = await api.get<OtpActivationRequestResponse[]>('/api/v1/admin/otp-activation-requests/pending');
  return data;
}

export async function approveOtpActivationRequest(
  requestId: number,
  body: { action: 'RESEND_OTP' | 'MANUAL_ACTIVATION'; adminNote?: string },
) {
  const { data } = await api.patch<OtpActivationRequestResponse>(
    `/api/v1/admin/otp-activation-requests/${requestId}/approve`,
    body,
    { headers: jsonHeaders },
  );
  return data;
}

export async function rejectOtpActivationRequest(requestId: number, adminNote?: string) {
  const { data } = await api.patch<OtpActivationRequestResponse>(
    `/api/v1/admin/otp-activation-requests/${requestId}/reject`,
    adminNote ? { adminNote } : {},
    { headers: jsonHeaders },
  );
  return data;
}

export async function register(body: Record<string, unknown>) {
  const { data } = await api.post<AuthResponse>('/api/v1/auth/register', body);
  return data;
}

export async function sendContactMessage(body: {
  name?: string;
  email: string;
  company?: string;
  phone?: string;
  subject?: string;
  message: string;
}) {
  const { data } = await api.post<MessageResponse>('/api/v1/public/contact', body);
  return data;
}

export async function approveCustomer(userId: number) {
  const { data } = await api.post<MessageResponse>(`/api/v1/users/${userId}/approve`);
  return data;
}

export async function rejectCustomer(userId: number, reason?: string) {
  const { data } = await api.post<MessageResponse>(`/api/v1/users/${userId}/reject`, null, {
    params: reason ? { reason } : undefined,
  });
  return data;
}

export async function forgotPassword(email: string) {
  const { data } = await api.post<MessageResponse>('/api/v1/auth/forgot-password', { email });
  return data;
}

export async function resetPassword(token: string, newPassword: string, confirmPassword: string) {
  const { data } = await api.post<MessageResponse>(
    '/api/v1/auth/reset-password',
    { token, newPassword, confirmPassword },
    { headers: jsonHeaders },
  );
  return data;
}

export async function me() {
  const { data } = await api.get<UserResponse>('/api/v1/auth/me');
  return data;
}

export async function logout() {
  const { data } = await api.post<MessageResponse>('/api/v1/auth/logout', {});
  return data;
}

export async function changePassword(currentPassword: string, newPassword: string, confirmPassword: string) {
  const { data } = await api.post<MessageResponse>(
    '/api/v1/auth/change-password',
    { currentPassword, newPassword, confirmPassword },
    { headers: jsonHeaders },
  );
  return data;
}

/* ─── Users ─── */
export async function getMyProfile() {
  const { data } = await api.get<UserResponse>('/api/v1/users/profile');
  return data;
}

export async function updateMyProfile(body: {
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  locale?: string;
}) {
  const { data } = await api.put<UserResponse>('/api/v1/users/profile', body);
  return data;
}

export async function listUsers(params: {
  page?: number;
  size?: number;
  role?: Role;
  status?: UserStatus;
}) {
  const { data } = await api.get<PageResponse<UserResponse>>('/api/v1/users', { params });
  return data;
}

export async function getUser(id: number) {
  const { data } = await api.get<UserResponse>(`/api/v1/users/${id}`);
  return data;
}

export async function searchUsers(keyword: string, page = 0, size = 20) {
  const { data } = await api.get<PageResponse<UserResponse>>('/api/v1/users/search', {
    params: { keyword, page, size },
  });
  return data;
}

export async function adminUpdateUser(
  id: number,
  body: {
    firstName: string;
    lastName: string;
    phone: string;
    role: Role;
    status: UserStatus;
  },
) {
  const { data } = await api.put<UserResponse>(`/api/v1/users/${id}`, body);
  return data;
}

export async function activateUser(id: number) {
  const { data } = await api.post<MessageResponse>(`/api/v1/users/${id}/activate`);
  return data;
}

export async function deactivateUser(id: number) {
  const { data } = await api.post<MessageResponse>(`/api/v1/users/${id}/deactivate`);
  return data;
}

export async function suspendUser(id: number, reason?: string) {
  const { data } = await api.post<MessageResponse>(`/api/v1/users/${id}/suspend`, null, {
    params: reason != null && reason !== '' ? { reason } : undefined,
  });
  return data;
}

export async function deleteUser(id: number) {
  const { data } = await api.delete<MessageResponse>(`/api/v1/users/${id}`);
  return data;
}

export async function getUserActivity(id: number) {
  const { data } = await api.get<OtpLogEntry[]>(`/api/v1/users/${id}/activity`);
  return data;
}

/** Manager/admin: paged list of user accounts with role CUSTOMER only. */
export async function listManagerCustomerUsers(params: {
  page?: number;
  size?: number;
  status?: UserStatus;
  q?: string;
}) {
  const { data } = await api.get<PageResponse<UserResponse>>('/api/v1/manager/customer-users', { params });
  return data;
}

export async function managerGetCustomerUser(id: number) {
  const { data } = await api.get<UserResponse>(`/api/v1/manager/customer-users/${id}`);
  return data;
}

export async function managerUpdateCustomerUser(
  id: number,
  body: {
    firstName: string;
    lastName: string;
    phone: string;
    role: Role;
    status: UserStatus;
  },
) {
  const { data } = await api.put<UserResponse>(`/api/v1/manager/customer-users/${id}`, body, {
    headers: jsonHeaders,
  });
  return data;
}

export async function managerActivateCustomerUser(id: number) {
  const { data } = await api.post<MessageResponse>(`/api/v1/manager/customer-users/${id}/activate`);
  return data;
}

export async function managerDeactivateCustomerUser(id: number) {
  const { data } = await api.post<MessageResponse>(`/api/v1/manager/customer-users/${id}/deactivate`);
  return data;
}

export async function managerSuspendCustomerUser(id: number, reason?: string) {
  const { data } = await api.post<MessageResponse>(`/api/v1/manager/customer-users/${id}/suspend`, null, {
    params: reason != null && reason !== '' ? { reason } : undefined,
  });
  return data;
}

export async function managerDeleteCustomerUser(id: number) {
  const { data } = await api.delete<MessageResponse>(`/api/v1/manager/customer-users/${id}`);
  return data;
}

/* ─── Profile photo ─── */
export async function uploadProfilePhoto(file: File) {
  const fd = new FormData();
  fd.append('file', file);
  const { data } = await api.patch<MessageResponse>('/api/v1/users/profile-photo', fd, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

/* ─── Manager dashboard ─── */
export async function managerDashboard() {
  const { data } = await api.get<DashboardResponse>('/api/v1/manager/dashboard');
  return data;
}

export async function managerAnalytics(from: string, to: string) {
  const { data } = await api.get<AnalyticsResponse>('/api/v1/manager/analytics', {
    params: { from, to },
  });
  return data;
}

/* ─── Wood products ─── */
export async function listWoodProducts(params: {
  page?: number;
  size?: number;
  woodType?: WoodType;
  isActive?: boolean;
}) {
  const { data } = await api.get<PageResponse<WoodProductResponse>>('/api/v1/manager/wood-products', {
    params,
  });
  return data;
}

export async function getWoodProduct(id: number) {
  const { data } = await api.get<WoodProductResponse>(`/api/v1/manager/wood-products/${id}`);
  return data;
}

export async function createWoodProduct(
  payload: Record<string, unknown>,
  photo?: File | null,
) {
  const fd = new FormData();
  fd.append('data', new Blob([JSON.stringify(payload)], { type: 'application/json' }));
  if (photo) fd.append('photo', photo);
  // Let axios set multipart boundary; a bare Content-Type breaks multipart parsing.
  const { data } = await api.post<WoodProductResponse>('/api/v1/manager/wood-products', fd);
  return data;
}

export async function updateWoodProduct(id: number, payload: Record<string, unknown>) {
  const { data } = await api.put<WoodProductResponse>(`/api/v1/manager/wood-products/${id}`, payload);
  return data;
}

/** PATCH /api/v1/manager/wood-products/{id}/price — also available at /api/products/{id}/price */
export async function patchWoodProductPrice(
  id: number,
  body: { newBasePrice: number; newMinPrice: number; reason: string },
) {
  const { data } = await api.patch<WoodProductResponse>(`/api/v1/manager/wood-products/${id}/price`, body, {
    headers: jsonHeaders,
  });
  return data;
}

export async function getWoodProductPriceHistory(id: number) {
  const { data } = await api.get<PriceChangeAuditResponse[]>(`/api/v1/manager/wood-products/${id}/price-history`);
  return data;
}

export async function getWoodProductPendingOrdersCount(id: number) {
  const { data } = await api.get<PendingOrdersCountResponse>(
    `/api/v1/manager/wood-products/${id}/pending-orders-count`,
  );
  return data;
}

export async function getWoodProductOrderItemHistory(id: number, page = 0, size = 20) {
  const { data } = await api.get<PageResponse<OrderItemProductHistoryResponse>>(
    `/api/v1/manager/wood-products/${id}/order-items`,
    { params: { page, size } },
  );
  return data;
}

export async function getWoodProductStockMovements(id: number, page = 0, size = 20) {
  const { data } = await api.get<PageResponse<StockMovementProductResponse>>(
    `/api/v1/manager/wood-products/${id}/stock-movements`,
    { params: { page, size } },
  );
  return data;
}

export async function uploadWoodProductPhoto(id: number, file: File) {
  const fd = new FormData();
  fd.append('file', file);
  const { data } = await api.post<WoodProductResponse>(`/api/v1/manager/wood-products/${id}/photo`, fd);
  return data;
}

export async function woodSummaryByType() {
  const { data } = await api.get<StockSummaryResponse[]>('/api/v1/manager/wood-products/summary/by-wood-type');
  return data;
}

export async function lowStock(threshold?: number) {
  const { data } = await api.get<WoodProductResponse[]>('/api/v1/manager/wood-products/low-stock', {
    params: { threshold },
  });
  return data;
}

export async function deactivateWoodProduct(id: number) {
  return api.post<MessageResponse>(`/api/v1/manager/wood-products/${id}/deactivate`);
}

export async function activateWoodProduct(id: number) {
  return api.post<MessageResponse>(`/api/v1/manager/wood-products/${id}/activate`);
}

export async function deleteWoodProduct(id: number) {
  return api.delete<MessageResponse>(`/api/v1/manager/wood-products/${id}`);
}

/* ─── Stock ─── */
export async function receiveStockBatch(body: Record<string, unknown>) {
  const { data } = await api.post<StockBatchResponse>('/api/v1/manager/stock/batches/receive', body, {
    headers: jsonHeaders,
  });
  return data;
}

export async function adjustStock(body: Record<string, unknown>) {
  const { data } = await api.post<StockBatchResponse>('/api/v1/manager/stock/batches/adjust', body, {
    headers: jsonHeaders,
  });
  return data;
}

export async function listStockBatches(params: {
  page?: number;
  size?: number;
  productId?: number;
  storageLocation?: string;
}) {
  const { data } = await api.get<PageResponse<StockBatchResponse>>('/api/v1/manager/stock/batches', {
    params,
  });
  return data;
}

export async function updateStockBatch(id: number, body: Record<string, unknown>) {
  const { data } = await api.put<StockBatchResponse>(`/api/v1/manager/stock/batches/${id}`, body, {
    headers: jsonHeaders,
  });
  return data;
}

export async function deleteStockBatch(id: number) {
  return api.delete<MessageResponse>(`/api/v1/manager/stock/batches/${id}`);
}

export async function getStockBatch(id: number) {
  const { data } = await api.get<StockBatchResponse>(`/api/v1/manager/stock/batches/${id}`);
  return data;
}

export async function getStockBatchByNumber(batchNumber: string) {
  const { data } = await api.get<StockBatchResponse>('/api/v1/manager/stock/batches/by-number', {
    params: { batchNumber },
  });
  return data;
}

export async function stockMovements(batchId: number, page = 0, size = 20) {
  const { data } = await api.get<PageResponse<StockMovement>>('/api/v1/manager/stock/movements', {
    params: { batchId, page, size },
  });
  return data;
}

export async function getBatchFullLifecycle(batchId: number) {
  const { data } = await api.get<BatchLifecycleResponse>(`/api/v1/traceability/${batchId}/full-lifecycle`);
  return data;
}

export async function stockDashboard() {
  const { data } = await api.get<StockDashboardPayload>('/api/v1/manager/stock/dashboard');
  return data;
}

export async function createRestockDraft(body: CreateRestockRequestPayload) {
  const { data } = await api.post<RestockRequestResponse>('/api/v1/restock/draft', body, { headers: jsonHeaders });
  return data;
}

export async function createRestockAndSend(body: CreateRestockRequestPayload) {
  const { data } = await api.post<RestockRequestResponse>('/api/v1/restock/send', body, { headers: jsonHeaders });
  return data;
}

export async function listRestockDrafts() {
  const { data } = await api.get<RestockRequestResponse[]>('/api/v1/restock/drafts');
  return data;
}

export async function sendRestockDraft(id: number) {
  const { data } = await api.post<RestockRequestResponse>(`/api/v1/restock/${id}/send`);
  return data;
}

export async function deleteRestockDraft(id: number) {
  await api.delete(`/api/v1/restock/${id}`);
}

export async function directStockUpdate(body: DirectStockUpdatePayload) {
  const { data } = await api.post<DirectStockUpdateResponse>('/api/v1/manager/stock/direct-update', body, {
    headers: jsonHeaders,
  });
  return data;
}

export async function supplierStockAnalytics() {
  const { data } = await api.get<SupplierStockAnalyticsResponse>('/api/v1/manager/suppliers/stock-analytics');
  return data;
}

/* ─── Suppliers ─── */
export async function listSuppliers(page = 0, size = 50, isActive?: boolean) {
  const { data } = await api.get<PageResponse<SupplierResponse>>('/api/v1/manager/suppliers', {
    params: { page, size, isActive },
  });
  return data;
}

export async function getSupplier(id: number) {
  const { data } = await api.get<SupplierResponse>(`/api/v1/manager/suppliers/${id}`);
  return data;
}

export async function createSupplier(body: Record<string, unknown>) {
  const { data } = await api.post<SupplierResponse>('/api/v1/manager/suppliers', body, { headers: jsonHeaders });
  return data;
}

export async function updateSupplier(id: number, body: Record<string, unknown>) {
  const { data } = await api.put<SupplierResponse>(`/api/v1/manager/suppliers/${id}`, body, {
    headers: jsonHeaders,
  });
  return data;
}

export async function deleteSupplier(id: number) {
  return api.delete<MessageResponse>(`/api/v1/manager/suppliers/${id}`);
}

export async function uploadSupplierCert(id: number, file: File) {
  const fd = new FormData();
  fd.append('file', file);
  const { data } = await api.post<SupplierResponse>(
    `/api/v1/manager/suppliers/${id}/certification`,
    fd,
    { headers: { 'Content-Type': 'multipart/form-data' } },
  );
  return data;
}

export async function supplierPerformance(id: number) {
  const { data } = await api.get<SupplierPerformanceResponse>(`/api/v1/manager/suppliers/${id}/performance`);
  return data;
}

export async function getSupplierRatingHistory(id: number) {
  const { data } = await api.get<SupplierRatingHistoryEntry[]>(`/api/v1/manager/suppliers/${id}/rating-history`);
  return data;
}

/* ─── Customers (manager) ─── */
export async function listManagerCustomers() {
  const { data } = await api.get<CustomerProfileResponse[]>('/api/v1/manager/customers');
  return data;
}

/* ─── Admin: customer credit limit ─── */
export async function adminGetCustomerCreditLimit(customerProfileId: number) {
  const { data } = await api.get<CustomerCreditLimitView>(`/api/v1/admin/customers/${customerProfileId}/credit-limit`);
  return data;
}

export async function adminUpdateCustomerCreditLimit(
  customerProfileId: number,
  body: { creditLimit: number | null; reason: string },
) {
  const { data } = await api.put<CustomerCreditLimitView>(
    `/api/v1/admin/customers/${customerProfileId}/credit-limit`,
    body,
    { headers: jsonHeaders },
  );
  return data;
}

export async function adminGetCustomerCreditLimitHistory(customerProfileId: number) {
  const { data } = await api.get<CreditLimitHistoryEntry[]>(
    `/api/v1/admin/customers/${customerProfileId}/credit-limit/history`,
  );
  return data;
}

/* ─── Orders (manager) ─── */
export async function managerCreateOrder(body: Record<string, unknown>) {
  const { data } = await api.post<OrderResponse>('/api/v1/manager/orders', body, { headers: jsonHeaders });
  return data;
}

export async function managerListOrders(params: {
  page?: number;
  size?: number;
  status?: OrderStatus;
  customerId?: number;
  from?: string;
  to?: string;
}) {
  const { data } = await api.get<PageResponse<OrderResponse>>('/api/v1/manager/orders', { params });
  return data;
}

export async function managerGetOrder(id: number) {
  const { data } = await api.get<OrderResponse>(`/api/v1/manager/orders/${id}`);
  return data;
}

export async function managerUpdateOrderStatus(
  orderId: number,
  body: { status: OrderStatus; notes?: string; deliveryAddress?: string },
) {
  const { data } = await api.patch<OrderResponse>(`/api/v1/manager/orders/${orderId}/status`, body, {
    headers: jsonHeaders,
  });
  return data;
}

/** Same as managerUpdateOrderStatus but uses `/sales-orders` + `{ newStatus }` (duplicate backend route). */
export async function updateOrderStatus(orderId: number, newStatus: OrderStatus) {
  const { data } = await api.patch<OrderResponse>(
    `/api/v1/manager/sales-orders/${orderId}/status`,
    { newStatus },
    { headers: jsonHeaders },
  );
  return data;
}

export async function managerCancelOrder(orderId: number, reason: string) {
  const { data } = await api.post<OrderResponse>(`/api/v1/manager/orders/${orderId}/cancel`, { reason }, {
    headers: jsonHeaders,
  });
  return data;
}

export async function managerGetOrderActivity(orderId: number) {
  const { data } = await api.get<OrderActivityEntry[]>(`/api/v1/manager/orders/${orderId}/activity`);
  return data;
}

export async function managerAddOrderNote(orderId: number, body: string) {
  const { data } = await api.post<MessageResponse>(`/api/v1/manager/orders/${orderId}/notes`, { body }, {
    headers: jsonHeaders,
  });
  return data;
}

export async function managerListPreOrders() {
  const { data } = await api.get<OrderResponse[]>('/api/v1/manager/orders/pre-orders');
  return data;
}

export async function managerPreOrdersSummary() {
  const { data } = await api.get<PreOrderSummaryResponse>('/api/v1/manager/orders/pre-orders/summary');
  return data;
}

export async function managerFulfillPreOrder(orderId: number) {
  const { data } = await api.patch<OrderResponse>(
    `/api/v1/manager/orders/${orderId}/fulfill-pre-order`,
    {},
    { headers: jsonHeaders },
  );
  return data;
}

export async function managerConfirmPreOrderCommitment(orderId: number) {
  const { data } = await api.patch<OrderResponse>(
    `/api/v1/manager/orders/${orderId}/confirm-pre-order-commitment`,
    {},
    { headers: jsonHeaders },
  );
  return data;
}

/* ─── Payments ─── */
export async function createPayment(data: CreatePaymentRequest) {
  const { data: res } = await api.post<PaymentResponse>('/api/v1/manager/payments', data, { headers: jsonHeaders });
  return res;
}

export async function updatePayment(id: number, body: UpdatePaymentRequest) {
  const { data } = await api.patch<PaymentResponse>(`/api/v1/manager/payments/${id}`, body, { headers: jsonHeaders });
  return data;
}

export async function getPaymentEditContext(paymentId: number) {
  const { data } = await api.get<PaymentEditContextResponse>(`/api/v1/manager/payments/${paymentId}/edit-context`);
  return data;
}

export async function getPaymentEditLogs(paymentId: number) {
  const { data } = await api.get<PaymentEditLogResponse[]>(`/api/v1/manager/payments/${paymentId}/edit-logs`);
  return data;
}

export async function listPendingPaymentEditRequests() {
  const { data } = await api.get<PaymentEditRequestResponse[]>(
    '/api/v1/manager/payments/pending-payment-edit-requests',
  );
  return data;
}

export async function approvePaymentEditRequest(requestId: number) {
  const { data } = await api.patch<PaymentEditRequestResponse>(
    `/api/v1/manager/payments/payment-edit-requests/${requestId}/approve`,
    {},
    { headers: jsonHeaders },
  );
  return data;
}

export async function rejectPaymentEditRequest(requestId: number) {
  const { data } = await api.patch<PaymentEditRequestResponse>(
    `/api/v1/manager/payments/payment-edit-requests/${requestId}/reject`,
    {},
    { headers: jsonHeaders },
  );
  return data;
}

export async function createPaymentEditRequest(paymentId: number, body: { reason: string }) {
  const { data } = await api.post<PaymentEditRequestResponse>(
    `/api/v1/manager/payments/${paymentId}/payment-edit-request`,
    body,
    { headers: jsonHeaders },
  );
  return data;
}

export async function getPayment(id: number) {
  const { data } = await api.get<PaymentResponse>(`/api/v1/manager/payments/${id}`);
  return data;
}

export async function getPaymentsForOrder(orderId: number, page = 0, size = 50) {
  const { data } = await api.get<PageResponse<PaymentResponse>>(`/api/v1/manager/payments/order/${orderId}`, {
    params: { page, size },
  });
  return data;
}

export async function getPaymentsForCustomer(customerId: number, page = 0, size = 50) {
  const { data } = await api.get<PageResponse<PaymentResponse>>(`/api/v1/manager/payments/customer/${customerId}`, {
    params: { page, size },
  });
  return data;
}

export async function getAllPayments(params: Record<string, string | number | boolean | undefined>) {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''),
  );
  const { data } = await api.get<PageResponse<PaymentResponse>>('/api/v1/manager/payments', { params: clean });
  return data;
}

export async function confirmPayment(id: number) {
  const { data } = await api.patch<PaymentResponse>(`/api/v1/manager/payments/${id}/confirm`);
  return data;
}

export async function cancelPayment(id: number, reason: string) {
  const { data } = await api.patch<PaymentResponse>(`/api/v1/manager/payments/${id}/cancel`, null, {
    params: { reason },
  });
  return data;
}

export async function getPaymentSummaryForOrder(orderId: number) {
  const { data } = await api.get<PaymentSummaryResponse>(`/api/v1/manager/payments/order/${orderId}/summary`);
  return data;
}

export async function getPaymentAnalytics() {
  const { data } = await api.get<PaymentAnalyticsResponse>('/api/v1/manager/payments/analytics');
  return data;
}

export async function getCustomerWalletBalance(customerId: number) {
  const { data } = await api.get<CustomerBalanceResponse>(`/api/v1/manager/payments/customer/${customerId}/balance`);
  return data;
}

export async function getCustomerWalletHistory(customerId: number) {
  const { data } = await api.get<CustomerBalanceTransactionResponse[]>(
    `/api/v1/manager/payments/customer/${customerId}/balance-history`,
  );
  return data;
}

export async function getCustomerLedgerDebtSummary(customerId: number) {
  const { data } = await api.get<CustomerDebtSummaryResponse>(`/api/v1/manager/payments/customer/${customerId}/debt`);
  return data;
}

export async function getCustomerDebtLedgerHistory(customerId: number) {
  const { data } = await api.get<CustomerDebtTransactionResponse[]>(
    `/api/v1/manager/payments/customer/${customerId}/debt-history`,
  );
  return data;
}

/**
 * Creates a pending payment then confirms it (immediate PAID), matching legacy “record payment” behaviour.
 * Requires `customerId` and `orderId` (or `salesOrderId`).
 */
export async function recordPayment(body: Record<string, unknown>) {
  const orderId = Number(body.orderId ?? body.salesOrderId);
  const customerId = Number(body.customerId);
  if (!Number.isFinite(orderId) || !Number.isFinite(customerId)) {
    throw new Error('recordPayment requires customerId and orderId');
  }
  const amount = Number(body.amount);
  const paymentMethod = body.paymentMethod as PaymentMethod;
  const created = await createPayment({
    salesOrderId: orderId,
    customerId,
    amount,
    paymentMethod,
    transactionReference: (body.transactionReference as string) || undefined,
    mobileNumber: (body.mobileNumber as string) || undefined,
    bankName: (body.bankName as string) || undefined,
    bankTransactionId: (body.bankTransactionId as string) || undefined,
    notes: (body.notes as string) || undefined,
  });
  return confirmPayment(created.id);
}

export async function orderPayments(orderId: number) {
  const page = await getPaymentsForOrder(orderId, 0, 500);
  return page.content;
}

export async function deletePayment(paymentId: number, reason: string) {
  const { data } = await api.delete<MessageResponse>(`/api/v1/admin/payments/${paymentId}`, {
    data: { reason },
    headers: jsonHeaders,
  });
  return data;
}

export async function listAuditLogs(params: { page?: number; size?: number }) {
  const { data } = await api.get<PageResponse<AuditLogResponse>>('/api/v1/admin/audit-logs', { params });
  return data;
}

export async function listRecentLogins(limit = 10) {
  const { data } = await api.get<UserResponse[]>('/api/v1/users/recent-logins', { params: { limit } });
  return data;
}

export async function customerPaymentsByCustomer(customerId: number) {
  const { data } = await api.get<unknown[]>(`/api/v1/manager/customers/${customerId}/payments`);
  return data;
}

export async function customerPaymentsSelf() {
  const { data } = await api.get<unknown[]>('/api/v1/customer/payments');
  return data;
}

/* ─── Deliveries ─── */
export async function createDelivery(body: Record<string, unknown>) {
  const { data } = await api.post<DeliveryResponse>('/api/v1/manager/deliveries', body, { headers: jsonHeaders });
  return data;
}

export async function listManagerDeliveries(params?: {
  page?: number;
  size?: number;
  q?: string;
  status?: string;
  sort?: string;
}) {
  const { data } = await api.get<PageResponse<DeliveryResponse>>('/api/v1/manager/deliveries', { params });
  return data;
}

export async function getManagerDelivery(deliveryId: number) {
  const { data } = await api.get<DeliveryResponse>(`/api/v1/manager/deliveries/${deliveryId}`);
  return data;
}

export async function updateDelivery(deliveryId: number, body: Record<string, unknown>) {
  const { data } = await api.put<DeliveryResponse>(`/api/v1/manager/deliveries/${deliveryId}`, body, {
    headers: jsonHeaders,
  });
  return data;
}

export async function updateDeliveryStatus(
  deliveryId: number,
  body: Record<string, unknown>,
) {
  const { data } = await api.patch<DeliveryResponse>(
    `/api/v1/manager/deliveries/${deliveryId}/status`,
    body,
    { headers: jsonHeaders },
  );
  return data;
}

export async function uploadDeliveryProof(deliveryId: number, photo?: File, signature?: File) {
  const fd = new FormData();
  if (photo) fd.append('photo', photo);
  if (signature) fd.append('signature', signature);
  const { data } = await api.post<unknown>(`/api/v1/manager/deliveries/${deliveryId}/proof`, fd, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function deleteDelivery(deliveryId: number) {
  const { data } = await api.delete<MessageResponse>(`/api/v1/manager/deliveries/${deliveryId}`);
  return data;
}

/* ─── Invoices ─── */
export async function generateInvoice(salesOrderId: number) {
  const { data } = await api.post<InvoiceResponse>(
    `/api/v1/manager/invoices/order/${salesOrderId}/generate`,
    {},
    { headers: jsonHeaders },
  );
  return data;
}

export async function getInvoice(id: number) {
  const { data } = await api.get<InvoiceResponse>(`/api/v1/manager/invoices/${id}`);
  return data;
}

export async function getInvoiceByOrderId(orderId: number) {
  const { data } = await api.get<InvoiceResponse>(`/api/v1/manager/invoices/order/${orderId}`);
  return data;
}

export async function getAllInvoices(params: Record<string, string | number | boolean | undefined>) {
  const { data } = await api.get<PageResponse<InvoiceResponse>>('/api/v1/manager/invoices', { params });
  return data;
}

export async function getInvoicesForCustomer(customerId: number, page = 0, size = 50) {
  const { data } = await api.get<PageResponse<InvoiceResponse>>(`/api/v1/manager/invoices/customer/${customerId}`, {
    params: { page, size },
  });
  return data;
}

export async function downloadInvoicePdf(id: number) {
  const { data } = await api.get<Blob>(`/api/v1/manager/invoices/${id}/pdf`, { responseType: 'blob' });
  return data;
}

export async function regenerateInvoicePdf(id: number) {
  const { data } = await api.post<InvoiceResponse>(`/api/v1/manager/invoices/${id}/regenerate-pdf`, {}, {
    headers: jsonHeaders,
  });
  return data;
}

/** @deprecated Prefer getAllInvoices (paged API). */
export async function managerInvoices() {
  return getAllInvoices({ page: 0, size: 500 });
}

export async function listManagerPayments(params?: Record<string, string | number | boolean | undefined>) {
  return getAllPayments(params ?? { page: 0, size: 50 });
}

export async function listManagerDebts(params?: Record<string, string | number | boolean | undefined>) {
  return getAllDebts(params ?? { page: 0, size: 50 });
}

export async function managerInvoice(id: number) {
  return getInvoice(id);
}

/* ─── Debts ─── */
export async function getAllDebts(params: Record<string, string | number | boolean | undefined>) {
  const cleaned: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === '') continue;
    cleaned[k] = v;
  }
  const { data } = await api.get<PageResponse<DebtResponse>>('/api/v1/manager/debts', { params: cleaned });
  return data;
}

export async function getGroupedDebts(params: Record<string, string | number | boolean | undefined>) {
  const cleaned: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === '') continue;
    cleaned[k] = v;
  }
  const { data } = await api.get<CustomerDebtSummary[]>('/api/v1/manager/debts/grouped', { params: cleaned });
  return data;
}

export async function getDebtPaymentHistory(id: number) {
  const { data } = await api.get<DebtPaymentHistoryResponse>(`/api/v1/manager/debts/${id}/payment-history`);
  return data;
}

export async function getDebtDeadlines(status?: string) {
  const { data } = await api.get<CustomerDeadlineSummary[]>('/api/v1/manager/debts/deadlines', {
    params: status ? { status } : undefined,
  });
  return data;
}

export async function getUrgentDebtDeadlines() {
  const { data } = await api.get<CustomerDeadlineSummary[]>('/api/v1/manager/debts/deadlines/urgent');
  return data;
}

export async function getCustomerMonthlyDebtPayments(customerId: number, from?: string, to?: string) {
  const { data } = await api.get<MonthlyDebtPaymentSummary[]>(
    `/api/v1/manager/debts/customers/${customerId}/monthly-payments`,
    { params: { from, to } },
  );
  return data;
}

export async function getGlobalMonthlyDebtAnalytics(from?: string, to?: string, customerId?: number) {
  const { data } = await api.get<GlobalMonthlyDebtAnalytics[]>('/api/v1/manager/debts/analytics/monthly', {
    params: { from, to, customerId },
  });
  return data;
}

export async function getDebtKpis() {
  const { data } = await api.get<DebtManagerKpiResponse>('/api/v1/manager/debts/kpis');
  return data;
}

export async function getDebtAnalytics() {
  const { data } = await api.get<DebtAnalyticsResponse>('/api/v1/manager/debts/analytics');
  return data;
}

export async function getDebtDashboardSummary() {
  const { data } = await api.get<DebtDashboardSummaryResponse>('/api/v1/manager/debts/dashboard-summary');
  return data;
}

export async function getDebt(id: number) {
  const { data } = await api.get<DebtResponse>(`/api/v1/manager/debts/${id}`);
  return data;
}

export async function getDebtsForCustomer(customerId: number, page = 0, size = 50) {
  const { data } = await api.get<PageResponse<DebtResponse>>(`/api/v1/manager/debts/customer/${customerId}`, {
    params: { page, size },
  });
  return data;
}

export async function getDebtSummaryForCustomer(customerId: number) {
  const { data } = await api.get<DebtSummaryResponse>(`/api/v1/manager/debts/customer/${customerId}/summary`);
  return data;
}

export async function settleDebt(id: number, body: DebtSettleRequest) {
  const { data } = await api.post<DebtSettleResponse>(`/api/v1/manager/debts/${id}/settle`, body, {
    headers: jsonHeaders,
  });
  return data;
}

export async function sendDebtReminders() {
  await api.post('/api/v1/manager/debts/send-reminders');
}

export async function customerDebts() {
  const { data } = await api.get<DebtResponse[]>('/api/v1/customer/debts');
  return data;
}

export async function sendDebtReminder(body: {
  debtId: number;
  emailLanguage?: 'en' | 'fr' | 'rw' | string;
  customMessage?: string;
  customEmailSubject?: string;
  customEmailHtml?: string;
}) {
  const { data } = await api.post<DebtResponse>('/api/v1/manager/debt-reminders', body, { headers: jsonHeaders });
  return data;
}

export async function getDebtReminderPreview(id: number, emailLanguage?: string, customMessage?: string) {
  const { data } = await api.get<DebtReminderPreviewResponse>(`/api/v1/manager/debts/${id}/reminder-preview`, {
    params: { emailLanguage, customMessage },
  });
  return data;
}

export async function updateDebt(debtId: number, body: Record<string, unknown>) {
  const { data } = await api.put<DebtResponse>(`/api/v1/manager/debts/${debtId}`, body, {
    headers: jsonHeaders,
  });
  return data;
}

export async function updateDebtDueDate(debtId: number, dueDate: string) {
  const { data } = await api.patch<DebtResponse>(
    `/api/v1/manager/debts/${debtId}/due-date`,
    { dueDate },
    { headers: jsonHeaders },
  );
  return data;
}

/* ─── AI insights (Groq) ─── */
export async function analyzeAi(body: AiAnalysisRequest) {
  const { data } = await api.post<AiAnalysisResponse>('/api/v1/manager/ai/analyze', body, {
    headers: jsonHeaders,
  });
  return data;
}

/** Analysis type: OVERVIEW | FINANCIAL | INVENTORY | SUPPLIER | ORDER | DEBT_FOCUS | … */
export async function analyzeAiByType(type: string, question?: string) {
  const { data } = await api.get<AiAnalysisResponse>('/api/v1/manager/ai/analyze', {
    params: { type, ...(question ? { q: question } : {}) },
  });
  return data;
}

export async function getExecutiveSummary() {
  const { data } = await api.get<ExecutiveSummaryResponse>('/api/v1/manager/ai/executive-summary');
  return data;
}

export async function askAi(question: string) {
  const { data } = await api.post<{ answer: string }>(
    '/api/v1/manager/ai/ask',
    { question },
    { headers: jsonHeaders },
  );
  return data.answer;
}

export async function resolveAiCustomer(code: string, sessionId: string) {
  const { data } = await api.get<CustomerResolveResponse>(
    `/api/v1/manager/ai/resolve/customer/${encodeURIComponent(code)}`,
    { params: { sessionId } },
  );
  return data;
}

export async function resolveAiSupplier(code: string, sessionId: string) {
  const { data } = await api.get<SupplierResolveResponse>(
    `/api/v1/manager/ai/resolve/supplier/${encodeURIComponent(code)}`,
    { params: { sessionId } },
  );
  return data;
}

export async function resolveAiOrder(code: string, sessionId: string) {
  const { data } = await api.get<OrderResolveResponse>(
    `/api/v1/manager/ai/resolve/order/${encodeURIComponent(code)}`,
    { params: { sessionId } },
  );
  return data;
}

/* ─── Notifications ─── */
export async function listNotifications(params?: {
  page?: number;
  size?: number;
  filter?: NotificationFilter;
  /** @deprecated use filter=unread */
  unreadOnly?: boolean;
}) {
  const p = params ?? {};
  const filter =
    p.unreadOnly === true ? 'unread' : (p.filter ?? 'all');
  const { data } = await api.get<PageResponse<NotificationResponse>>('/api/v1/notifications', {
    params: { page: p.page ?? 0, size: p.size ?? 20, filter },
  });
  return data;
}

export async function unreadCount() {
  const { data } = await api.get<{ count: number }>('/api/v1/notifications/unread-count');
  return data.count;
}

export async function markNotificationsRead(ids: number[]) {
  const safeIds = ids.filter((v) => Number.isFinite(v) && v > 0);
  return api.post<MessageResponse>('/api/v1/notifications/mark-read', {
    notificationId: safeIds.length === 1 ? safeIds[0] : null,
    notificationIds: safeIds,
  });
}

export async function markAllRead() {
  return api.post<MessageResponse>('/api/v1/notifications/mark-all-read');
}

export async function deleteNotification(id: number) {
  return api.delete<MessageResponse>(`/api/v1/notifications/${id}`);
}

export async function deleteAllReadNotifications() {
  return api.delete<MessageResponse>('/api/v1/notifications/read');
}

export async function getNotificationPreferences() {
  const { data } = await api.get<NotificationPreferencesResponse>(
    '/api/v1/users/me/notification-preferences',
  );
  return data;
}

export async function updateNotificationPreferences(body: UpdateNotificationPreferencesRequest) {
  const { data } = await api.put<MessageResponse>(
    '/api/v1/users/me/notification-preferences',
    body,
    { headers: jsonHeaders },
  );
  return data;
}

export async function managerNotifications(params?: {
  page?: number;
  size?: number;
  filter?: NotificationFilter;
  unreadOnly?: boolean;
}) {
  const p = params ?? {};
  const filter = p.unreadOnly === true ? 'unread' : (p.filter ?? 'all');
  const { data } = await api.get<PageResponse<NotificationResponse>>('/api/v1/manager/notifications', {
    params: { page: p.page ?? 0, size: p.size ?? 20, filter },
  });
  return data;
}

export async function broadcastNotification(body: Record<string, unknown>) {
  const { data } = await api.post<MessageResponse>('/api/v1/notifications/broadcast', body, {
    headers: jsonHeaders,
  });
  return data;
}

export async function getManagerPermissions(managerId: number) {
  const { data } = await api.get<ManagerPermissionRow[]>(`/api/v1/admin/managers/${managerId}/permissions`);
  return data;
}

export async function putManagerPermissions(managerId: number, permissions: ManagerPermissionRow[]) {
  const { data } = await api.put<MessageResponse>(`/api/v1/admin/managers/${managerId}/permissions`, {
    permissions,
  }, { headers: jsonHeaders });
  return data;
}

export async function getManagerPermissionsDashboard(auditDays = 30) {
  const { data } = await api.get<ManagerPermissionsDashboardResponse>('/api/v1/admin/managers/permissions-dashboard', {
    params: { auditDays },
  });
  return data;
}

/* ─── Customer ─── */
export async function customerDashboard() {
  const { data } = await api.get<CustomerDashboardResponse>('/api/v1/customer/dashboard');
  return data;
}

export async function customerOrders() {
  const { data } = await api.get<OrderResponse[]>('/api/v1/customer/orders');
  return data;
}

export async function customerCreateOrder(body: Record<string, unknown>) {
  const { data } = await api.post<OrderResponse>('/api/v1/customer/orders', body, { headers: jsonHeaders });
  return data;
}

export async function listCustomerCatalogProducts(params?: { page?: number; size?: number; woodType?: WoodType }) {
  const { data } = await api.get<PageResponse<WoodProductResponse>>('/api/v1/customer/catalog/products', {
    params,
  });
  return data;
}

export async function customerDeliveries() {
  const { data } = await api.get<DeliveryResponse[]>('/api/v1/customer/deliveries');
  return data;
}

export async function customerInvoices() {
  const { data } = await api.get<InvoiceResponse[]>('/api/v1/customer/invoices');
  return data;
}

export async function customerNotifs(params?: {
  page?: number;
  size?: number;
  filter?: NotificationFilter;
  unreadOnly?: boolean;
}) {
  const p = params ?? {};
  const filter = p.unreadOnly === true ? 'unread' : (p.filter ?? 'all');
  const { data } = await api.get<PageResponse<NotificationResponse>>('/api/v1/customer/notifications', {
    params: { page: p.page ?? 0, size: p.size ?? 20, filter },
  });
  return data;
}

export async function customerUnreadCount() {
  const { data } = await api.get<{ count: number }>('/api/v1/customer/notifications/unread-count');
  return data.count;
}

export async function customerMarkRead(body: { notificationId?: number; notificationIds?: number[] }) {
  return api.post<MessageResponse>('/api/v1/customer/notifications/mark-read', body);
}

export async function customerMarkAllRead() {
  return api.post<MessageResponse>('/api/v1/customer/notifications/mark-all-read');
}

/** Public file URL (images). */
export function filePublicUrl(path: string): string {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  return `${import.meta.env.VITE_API_BASE ?? ''}${path.startsWith('/') ? path : `/${path}`}`;
}

/* ─── Reports ─── */
export async function getReport(
  category: string,
  params: Record<string, string | number | boolean | undefined>,
) {
  const { data } = await api.get<ReportResponse>(`/api/v1/reports/${category}`, { params });
  return data;
}

export async function getReportSummary(
  category: string,
  params: Record<string, string | number | boolean | undefined>,
) {
  const { data } = await api.get<Record<string, unknown>>(`/api/v1/reports/${category}/summary`, { params });
  return data;
}

export async function exportReportPdf(
  category: string,
  params: Record<string, string | number | boolean | undefined>,
) {
  const { data } = await api.get<Blob>(`/api/v1/reports/${category}/export/pdf`, {
    params,
    responseType: 'blob',
  });
  return data;
}

export async function exportReportExcel(
  category: string,
  params: Record<string, string | number | boolean | undefined>,
) {
  const { data } = await api.get<Blob>(`/api/v1/reports/${category}/export/excel`, {
    params,
    responseType: 'blob',
  });
  return data;
}

export async function reportDashboardKpis(month: number, year: number) {
  const { data } = await api.get<Record<string, unknown>>('/api/v1/reports/dashboard-kpis', {
    params: { month, year },
  });
  return data;
}

export async function reportFinancialMonthly(year: number) {
  const { data } = await api.get<Record<string, unknown>[]>('/api/v1/reports/financial-summary/monthly', {
    params: { year },
  });
  return data;
}

export async function reportPaymentsByMethod(from?: string, to?: string) {
  const { data } = await api.get<Record<string, unknown>[]>('/api/v1/reports/payments/by-method', {
    params: { from, to },
  });
  return data;
}

export async function reportInvoicesByStatus(from?: string, to?: string) {
  const { data } = await api.get<Record<string, unknown>[]>('/api/v1/reports/invoices/by-status', {
    params: { from, to },
  });
  return data;
}

export async function reportTopSpecies(limit = 5) {
  const { data } = await api.get<Record<string, unknown>[]>('/api/v1/reports/products/top-species', {
    params: { limit },
  });
  return data;
}

export async function reportDeliveriesWeeklyTrend(from?: string, to?: string) {
  const { data } = await api.get<Record<string, unknown>[]>('/api/v1/reports/deliveries/weekly-trend', {
    params: { from, to },
  });
  return data;
}

export async function exportSystemReportPdf(lang: 'fr' | 'en') {
  const { data } = await api.get<Blob>('/api/v1/reports/export/system/pdf', {
    params: { lang },
    responseType: 'blob',
  });
  return data;
}

export async function exportSystemReportExcel(lang: 'fr' | 'en') {
  const { data } = await api.get<Blob>('/api/v1/reports/export/system/excel', {
    params: { lang },
    responseType: 'blob',
  });
  return data;
}
