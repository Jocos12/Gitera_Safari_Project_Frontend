/** Mirrors backend enums (string values). */
export type Role = 'ADMIN' | 'MANAGER' | 'CUSTOMER';
export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'PENDING_VERIFICATION' | 'PENDING_APPROVAL';
export type WoodType = string;

export type OrderStatus =
  | 'PENDING'
  | 'PRE_ORDER'
  | 'AWAITING_STOCK'
  | 'CONFIRMED'
  | 'IN_PROGRESS'
  | 'READY_FOR_DELIVERY'
  | 'DELIVERED'
  | 'COMPLETED'
  | 'CLOSED'
  | 'CANCELLED'
  | 'REFUNDED';

/** Order/invoice/debt aggregate status; PENDING is also used for payment lines awaiting confirmation. */
export type PaymentStatus =
  | 'PENDING'
  | 'UNPAID'
  | 'PARTIALLY_PAID'
  | 'PAID'
  | 'OVERDUE'
  | 'REFUNDED'
  | 'CANCELLED';

export type PaymentMethod =
  | 'CASH'
  | 'MOBILE_MONEY'
  | 'BANK_TRANSFER'
  | 'CHEQUE'
  | 'CREDIT';
export type DeliveryStatus = string;
export type NotificationType = string;

export interface AiAnalysisRequest {
  analysisType: string;
  userQuestion?: string;
  conversationHistory?: { role: string; content: string }[];
}

export interface AiAnalysisResponse {
  response: string;
  insightId?: number | null;
  dataAnonymized: boolean;
  /** Present after analyze: use with resolve endpoints for CUSTOMER_/SUPPLIER_/ORDER_ codes. */
  sessionId?: string | null;
}

export interface CustomerResolveResponse {
  anonymousCode: string;
  id: number;
  fullName: string;
  email?: string | null;
  phone?: string | null;
  tinNumber?: string | null;
  address?: string | null;
  totalOrders: number;
  totalSpent?: string | number | null;
  totalDebt?: string | number | null;
  lastOrderDate?: string | null;
  status?: string | null;
  profileUrl?: string | null;
}

export interface SupplierResolveResponse {
  anonymousCode: string;
  id: number;
  name: string;
  contactPerson?: string | null;
  email?: string | null;
  phone?: string | null;
  region?: string | null;
  certificationStatus?: string | null;
  certificationExpiry?: string | null;
  rating?: string | number | null;
  totalBatchesSupplied: number;
  totalVolumeSupplied?: string | number | null;
  onTimeDeliveryRate?: number | null;
  profileUrl?: string | null;
}

export interface OrderResolveResponse {
  anonymousCode: string;
  realRef: string;
  orderId: number;
  customerName?: string | null;
  status?: string | null;
  grandTotal?: string | number | null;
  paidAmount?: string | number | null;
  remainingAmount?: string | number | null;
  createdAt?: string | null;
  profileUrl?: string | null;
}

/** GET /api/v1/manager/ai/executive-summary */
export interface ExecutiveSummaryResponse {
  health_score: number;
  financial_status: string;
  top_3_alerts: string[];
  top_3_opportunities: string[];
  revenue_this_month: number | string;
  profit_margin: string;
  stock_health: string;
  ai_recommendation: string;
}

export type NotificationFilter =
  | 'all'
  | 'unread'
  | 'orders'
  | 'payments'
  | 'inventory'
  | 'deliveries'
  | 'system'
  | 'invoices'
  | 'suppliers'
  | 'users';
export type NotificationCategory =
  | 'ORDER'
  | 'PAYMENT'
  | 'INVENTORY'
  | 'DELIVERY'
  | 'USER'
  | 'SYSTEM'
  | 'INVOICE'
  | 'SUPPLIER';
export type NotificationPriority = 'URGENT' | 'WARNING' | 'SUCCESS' | 'INFO' | 'SYSTEM';
export type StockMovementType = string;

export type ManagerPermissionModule =
  | 'INVENTORY'
  | 'STOCK'
  | 'SUPPLIERS'
  | 'ORDERS_SALES'
  | 'PRE_ORDERS'
  | 'PAYMENTS'
  | 'INVOICES'
  | 'FINANCIAL_OVERVIEW'
  | 'DEBTS_MANAGER'
  | 'CUSTOMER_MANAGEMENT'
  | 'REPORTS';

export interface ManagerCredentialInsightRow {
  managerId: number;
  fullName: string;
  email: string;
  legacyFullAccess: boolean;
  viewableModuleCount: number;
  permissionScore: number;
  lastLoginAt?: string | null;
  recentAuditActions: number;
}

export interface ModuleVisibilityStat {
  module: ManagerPermissionModule;
  managerCountWithView: number;
}

export interface ManagerPermissionsDashboardResponse {
  managers: ManagerCredentialInsightRow[];
  moduleVisibility: ModuleVisibilityStat[];
  auditWindowStart: string;
  auditWindowDays: number;
}

export interface ManagerPermissionRow {
  module: ManagerPermissionModule;
  canView: boolean;
  canAdd: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

export interface UserResponse {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: Role;
  status: UserStatus;
  profilePhotoUrl?: string | null;
  profilePhotoOriginalName?: string | null;
  /** API JSON uses `emailVerified` (Jackson); legacy `isEmailVerified` optional for older payloads. */
  emailVerified?: boolean;
  isEmailVerified?: boolean;
  locale?: string | null;
  lastLoginAt?: string | null;
  customerProfile?: CustomerProfileResponse | null;
  /**
   * MANAGER only: default rows are returned by backend; null/empty means no module access in UI.
   */
  managerPermissions?: ManagerPermissionRow[] | null;
}

/** Serialized OTP log row from GET /users/{id}/activity (Jackson may use `used` for boolean). */
export interface OtpLogEntry {
  id?: number;
  purpose?: string;
  expiresAt?: string;
  isUsed?: boolean;
  used?: boolean;
  ipAddress?: string | null;
  createdAt?: string;
}

export interface CustomerProfileResponse {
  id: number;
  tinNumber: string;
  companyName?: string | null;
  address?: string | null;
  preferredPaymentMethod?: PaymentMethod | null;
  creditLimit?: string | null;
  totalDebt?: string | null;
  /** Wallet (overpayment credit), applied to new orders */
  creditBalance?: string | number | null;
  outstandingDebt?: string | number | null;
  totalCreditUsed?: string | number | null;
  pendingDebtsCount?: number;
  createdAt?: string | null;
  updatedAt?: string | null;
  createdByUsername?: string | null;
  createdById?: number | null;
  updatedByUsername?: string | null;
  updatedById?: number | null;
}

export type CustomerCreditLimitStatus = 'ACTIVE' | 'NOT_SET';

/** GET /api/v1/admin/customers/{id}/credit-limit */
export interface CustomerCreditLimitView {
  customerProfileId: number;
  userId?: number | null;
  userEmail?: string | null;
  companyName?: string | null;
  tinNumber?: string | null;
  creditLimit?: string | number | null;
  openDebtSum?: string | number | null;
  status: CustomerCreditLimitStatus;
}

export interface CreditLimitHistoryEntry {
  id: number;
  changedAt?: string | null;
  oldLimit?: string | number | null;
  newLimit?: string | number | null;
  changedByUserId?: number | null;
  changedByName?: string | null;
  reason: string;
}

export interface AuthResponse {
  accessToken?: string;
  refreshToken?: string;
  tokenType?: string;
  expiresIn?: number;
  user?: UserResponse;
  message?: string;
}

export interface MessageResponse {
  message: string;
  recipientCount?: number | null;
}

export type OtpActivationRequestType = 'RESEND_OTP' | 'MANUAL_ACTIVATION';
export type OtpActivationRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type OtpActivationApprovalAction = 'RESEND_OTP' | 'MANUAL_ACTIVATION';

export interface OtpActivationRequestResponse {
  id: number;
  userId: number;
  userEmail: string;
  userName?: string | null;
  requestType: OtpActivationRequestType;
  reason?: string | null;
  status: OtpActivationRequestStatus;
  approvedAction?: OtpActivationApprovalAction | null;
  adminNote?: string | null;
  reviewedByUserId?: number | null;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
  createdAt?: string | null;
}

/** GET /api/v1/admin/audit-logs */
export interface AuditLogResponse {
  id: number;
  createdAt?: string | null;
  actorUserId?: number | null;
  actorEmail?: string | null;
  action: string;
  summary?: string | null;
}

export interface PageResponse<T> {
  content: T[];
  pageNumber: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  isFirst: boolean;
  isLast: boolean;
}

export interface DashboardResponse {
  totalRevenue: string | null;
  totalOrders: number;
  pendingOrders: number;
  totalCustomers: number;
  totalDebt: string | null;
  lowStockAlerts: string[];
  recentOrders: OrderResponse[];
  stockSummary: StockSummaryResponse[];
  revenueByMonthLast6?: MonthRevenuePoint[];
  ordersByStatus?: OrderStatusBreakdown;
  topCustomersByRevenue?: TopCustomerRevenueRow[];
  lowStockItems?: LowStockItemRow[];
  stockByWoodType?: WoodTypeQuantityRow[];
  trends?: DashboardTrends;
}

export interface MonthRevenuePoint {
  monthKey: string;
  revenue: string | number | null;
}

export interface OrderStatusBreakdown {
  pending: number;
  confirmed: number;
  delivered: number;
  cancelled: number;
}

export interface TopCustomerRevenueRow {
  customerName: string;
  totalRevenue: string | number | null;
}

export interface LowStockItemRow {
  productName: string;
  currentQuantity: string | number | null;
  minimumQuantity: string | number | null;
}

export interface WoodTypeQuantityRow {
  woodType: WoodType;
  quantity: string | number | null;
}

export interface DashboardTrends {
  revenueChangePercent: string | number | null;
  ordersChangePercent: string | number | null;
  pendingChangePercent: string | number | null;
  customersChangePercent: string | number | null;
}

export interface StockSummaryResponse {
  woodType: WoodType;
  /** Legacy field name */
  totalStock?: string | null;
  totalQuantity?: string | number | null;
  totalBatches?: number;
  totalValue?: string | number | null;
  productCount?: number;
}

export interface PriceChangeAuditResponse {
  id: number;
  woodProductId: number;
  changedByUserId: number;
  previousBasePrice?: string | null;
  newBasePrice?: string | null;
  previousMinPrice?: string | null;
  newMinPrice?: string | null;
  reason?: string | null;
  changedAt?: string | null;
}

export interface WoodProductResponse {
  id: number;
  name: string;
  woodType: WoodType;
  description?: string | null;
  dimensions?: string | null;
  grade?: string | null;
  /** Official selling price per unit */
  basePrice?: string | number | null;
  minPrice?: string | number | null;
  currency?: string | null;
  minStockThreshold?: string | number | null;
  /** @deprecated use basePrice */
  unitPrice?: string | null;
  unit: string;
  photoUrl?: string | null;
  isActive: boolean;
  currentTotalStock: string | null;
  stockBatchesCount: number;
  /** From backend aggregated stock vs min threshold */
  isLowStock?: boolean;
  isOutOfStock?: boolean;
  allowPreorder?: boolean;
  allowBackorder?: boolean;
  lastBatchCostPerUnit?: string | number | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  createdByUsername?: string | null;
  createdById?: number | null;
  updatedByUsername?: string | null;
  updatedById?: number | null;
}

export interface PendingOrdersCountResponse {
  pendingOrdersCount: number;
}

export interface OrderItemProductHistoryResponse {
  orderId: number;
  orderNumber: string;
  orderDate?: string | null;
  quantity: string | null;
  unitPrice: string | null;
  batchNumber?: string | null;
  customerName?: string | null;
}

export interface StockMovementProductResponse {
  id: number;
  movementDate?: string | null;
  movementType: string;
  quantity: string | null;
  previousQuantity?: string | null;
  newQuantity?: string | null;
  batchNumber?: string | null;
  reason?: string | null;
}

export interface OrderResponse {
  id: number;
  orderNumber: string;
  customerId: number;
  customerName?: string | null;
  customerTin?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  subtotalAmount?: string | null;
  taxAmount?: string | null;
  totalAmount: string | null;
  paidAmount: string | null;
  remainingAmount: string | null;
  debtCarriedOver?: string | number | null;
  preOrder?: boolean | null;
  backOrder?: boolean | null;
  preOrderCustomerConfirmed?: boolean | null;
  preOrderNote?: string | null;
  stockAvailableAt?: string | null;
  orderDate?: string | null;
  expectedDeliveryDate?: string | null;
  deliveryAddress?: string | null;
  notes?: string | null;
  createdBy?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  createdByUsername?: string | null;
  createdById?: number | null;
  updatedByUsername?: string | null;
  updatedById?: number | null;
  itemsCount?: number;
  orderItems?: OrderItemResponse[];
  delivery?: DeliveryResponse | null;
}

export interface CustomerBalanceResponse {
  customerId: number;
  creditBalance: string | number | null;
  totalCreditUsed: string | number | null;
  outstandingDebt: string | number | null;
}

export interface CustomerBalanceTransactionResponse {
  id: number;
  type: string;
  amount: string | number | null;
  description?: string | null;
  relatedOrderId?: number | null;
  createdAt?: string | null;
}

export interface CustomerDebtSummaryResponse {
  customerId: number;
  outstandingDebt: string | number | null;
  totalDebtOnProfile: string | number | null;
}

export interface CustomerDebtTransactionResponse {
  id: number;
  type: string;
  amount: string | number | null;
  description?: string | null;
  relatedOrderId?: number | null;
  createdAt?: string | null;
}

export interface PreOrderProductSummaryDto {
  woodProductId: number;
  productName?: string | null;
  orderCount: number;
}

export interface PreOrderSummaryResponse {
  preOrderCount: number;
  awaitingStockCount: number;
  totalPendingPreOrders: number;
  productsAffected: PreOrderProductSummaryDto[];
}

export interface OrderActivityEntry {
  kind: string;
  timestamp?: string | null;
  eventType?: string | null;
  previousStatus?: string | null;
  newStatus?: string | null;
  text?: string | null;
  actorName?: string | null;
  id?: number;
}

export interface OrderItemResponse {
  id?: number;
  woodProductId?: number;
  woodProductName?: string | null;
  quantity: string | null;
  unitPrice: string | null;
  subtotal?: string | null;
  woodType?: WoodType;
}

export interface DeliveryResponse {
  id: number;
  deliveryNumber: string;
  orderId?: number | null;
  orderNumber?: string | null;
  customerName?: string | null;
  status: DeliveryStatus;
  scheduledDate?: string | null;
  actualDeliveryDate?: string | null;
  driverName?: string | null;
  driverPhone?: string | null;
  vehiclePlate?: string | null;
  deliveryAddress?: string | null;
  notes?: string | null;
  proofOfDeliveryPhotoUrl?: string | null;
  customerSignatureUrl?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  createdByUsername?: string | null;
  createdById?: number | null;
  updatedByUsername?: string | null;
  updatedById?: number | null;
}

export interface StockBatchResponse {
  id: number;
  batchNumber: string;
  woodProductId: number;
  woodProductName?: string | null;
  supplierId?: number | null;
  supplierName?: string | null;
  quantityReceived: string | null;
  quantityAvailable: string | null;
  quantitySold?: string | null;
  quantityDamaged?: string | null;
  receivedDate?: string | null;
  expiryDate?: string | null;
  storageLocation?: string | null;
  costPerUnit?: string | null;
  sellingPrice?: string | null;
  barcodeQrCode?: string | null;
  notes?: string | null;
  /** Backend: "OK" | "LOW" | "OUT" */
  stockStatus?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  createdByUsername?: string | null;
  createdById?: number | null;
  updatedByUsername?: string | null;
  updatedById?: number | null;
}

export interface TraceabilityMovement {
  date: string;
  type: string;
  quantity: string | number;
  reason?: string | null;
  doneBy?: string | null;
  qtyBefore?: string | number | null;
  qtyAfter?: string | number | null;
}

export interface TraceabilityPayment {
  paymentId: string;
  date: string;
  amount: string | number;
  method?: string | null;
}

export interface TraceabilityDelivery {
  deliveryId?: string | null;
  deliveryDate?: string | null;
  deliveredQuantity?: string | number | null;
  proofUrl?: string | null;
  status?: string | null;
  reached?: boolean;
}

export interface TraceabilityInvoice {
  invoiceId?: string | null;
  issueDate?: string | null;
  dueDate?: string | null;
  amount?: string | number | null;
  status?: string | null;
  reached?: boolean;
}

export interface TraceabilityOrder {
  orderDbId?: number;
  orderId: string;
  customerName?: string | null;
  date: string;
  quantity: string | number;
  unitPrice: string | number;
  lineTotal: string | number;
  delivery?: TraceabilityDelivery | null;
  payments?: TraceabilityPayment[];
  invoice?: TraceabilityInvoice | null;
}

export interface BatchLifecycleResponse {
  batch: {
    id: number;
    batchId: string;
    productName?: string | null;
    woodType?: string | null;
    species?: string | null;
    supplierName?: string | null;
    receivedDate?: string | null;
    initialQty: string | number;
    availableQty: string | number;
    status: string;
    unitCost?: string | number | null;
    totalCost?: string | number | null;
  };
  reception: {
    supplierName?: string | null;
    dateReceived?: string | null;
    quantityReceived: string | number;
    unitPrice: string | number;
    totalCost: string | number;
    batchReference: string;
    reached: boolean;
  };
  stockEntry: {
    date?: string | null;
    location?: string | null;
    batchNumber?: string | null;
    quantityAtEntry: string | number;
    reached: boolean;
  };
  movements: TraceabilityMovement[];
  orders: TraceabilityOrder[];
  summary: {
    totalReceived: string | number;
    totalSold: string | number;
    remaining: string | number;
    totalRevenue: string | number;
    totalCost: string | number;
    profit: string | number;
    outstandingPayments: string | number;
  };
  charts: {
    quantityFlow: { label: string; date?: string; value: string | number; series?: string }[];
    revenueBreakdown: { name: string; value: string | number; percent: string | number }[];
    stockHistory: { label: string; date?: string; value: string | number; series?: string }[];
  };
}

/** GET /api/v1/manager/stock/dashboard */
export interface StockMovementSummaryDto {
  id: number;
  movementType: string;
  quantity?: string | number | null;
  movementDate?: string | null;
  batchNumber?: string | null;
  woodProductName?: string | null;
  reason?: string | null;
  referenceNumber?: string | null;
}

export interface StockDashboardPayload {
  totalStockValue?: string | number | null;
  totalItems?: number;
  lowStockItems?: number;
  stockByType?: Record<string, string | number | null>;
  recentMovements?: StockMovementSummaryDto[];
}

export interface SupplierResponse {
  id: number;
  name: string;
  contactPerson?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  region?: string | null;
  country?: string | null;
  certificationNumber?: string | null;
  certificationStatus?: string | null;
  certificationExpiry?: string | null;
  certificationDocumentUrl?: string | null;
  rating?: number | null;
  totalOrders?: number | null;
  onTimeDeliveryRate?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  notes?: string | null;
  isActive?: boolean;
  totalDeliveries?: number;
  certificationStatusDisplay?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  createdByUsername?: string | null;
  createdById?: number | null;
  updatedByUsername?: string | null;
  updatedById?: number | null;
}

/** GET /api/v1/manager/suppliers/{id}/performance */
export interface SupplierPerformanceResponse {
  supplier: SupplierResponse;
  stockBatchCount: number;
  totalQuantityReceived: string;
  totalQuantityAvailable: string;
  totalQuantitySold: string;
  firstReceiptDate?: string | null;
  lastReceiptDate?: string | null;
}

/** GET /api/v1/manager/suppliers/{id}/rating-history */
export interface SupplierRatingHistoryEntry {
  id: number;
  rating: number | null;
  previousRating?: number | null;
  recordedAt?: string | null;
}

export interface RestockItemInput {
  stockBatchId: number;
  requestedQuantity: number;
}

export interface CreateRestockRequestPayload {
  supplierId: number;
  priority: 'NORMALE' | 'URGENTE' | 'CRITIQUE';
  requestedDeliveryDate: string;
  notes?: string;
  items: RestockItemInput[];
}

export interface RestockRequestResponse {
  id: number;
  requestNumber: string;
  supplierId?: number | null;
  supplierName?: string | null;
  status: string;
  priority: string;
  requestedDeliveryDate?: string | null;
  notes?: string | null;
  sentAt?: string | null;
  createdAt?: string | null;
  items?: {
    stockBatchId: number;
    batchNumber?: string | null;
    productName?: string | null;
    location?: string | null;
    requestedQuantity?: number | null;
    receivedQuantity?: number | null;
    itemStatus?: string | null;
  }[];
  totalBatches: number;
  totalUnitsRequested: number;
}

export interface DirectStockUpdatePayload {
  items: {
    stockBatchId: number;
    newQuantity: number;
    supplierId?: number;
    notes?: string;
  }[];
}

export interface DirectStockUpdateResponse {
  updatedBatches: {
    batchNumber: string;
    productName?: string | null;
    quantityBefore: string;
    quantityAfter: string;
    previousStatus: string;
    newStatus: string;
    updatedByUsername?: string | null;
    updatedById?: number | null;
    updatedAt?: string | null;
    supplierChanged: boolean;
    oldSupplierName?: string | null;
    newSupplierName?: string | null;
  }[];
}

export interface SupplierStockAnalyticsResponse {
  rankings: {
    supplierId: number;
    supplierName: string;
    suppliedTimes: number;
    totalBatches: number;
  }[];
  sameProductSuppliers: {
    productName: string;
    suppliers: string[];
  }[];
}

export interface NotificationResponse {
  id: number;
  type: NotificationType;
  category?: NotificationCategory | null;
  priority?: NotificationPriority | null;
  /** Full i18n path e.g. notifications.events.orderCreated */
  eventKey?: string | null;
  params?: Record<string, string> | null;
  link?: string | null;
  title: string;
  message: string;
  isRead: boolean;
  createdAt?: string | null;
  relatedEntityId?: number | null;
  relatedEntityType?: string | null;
}

export interface NotificationPreferencesResponse {
  orderAlerts: boolean;
  paymentAlerts: boolean;
  inventoryAlerts: boolean;
  deliveryAlerts: boolean;
  systemAlerts: boolean;
  userAlerts: boolean;
  invoiceAlerts: boolean;
  supplierAlerts: boolean;
  emailNotifications: boolean;
}

export interface UpdateNotificationPreferencesRequest {
  orderAlerts?: boolean;
  paymentAlerts?: boolean;
  inventoryAlerts?: boolean;
  deliveryAlerts?: boolean;
  systemAlerts?: boolean;
  userAlerts?: boolean;
  invoiceAlerts?: boolean;
  supplierAlerts?: boolean;
  emailNotifications?: boolean;
}

export interface CreatePaymentRequest {
  salesOrderId: number;
  customerId?: number;
  amount: number;
  paymentMethod: PaymentMethod;
  transactionReference?: string;
  mobileNumber?: string;
  bankName?: string;
  bankTransactionId?: string;
  notes?: string;
  /** UUID per modal session; avoids false "already processing" on the next payment. */
  clientIdempotencyKey?: string;
}

export interface PaymentSummaryResponse {
  totalPaid: number;
  totalRemaining: number;
  paymentCount: number;
}

export interface DebtSummaryResponse {
  totalDebt: number;
  totalPaid: number;
  totalRemaining: number;
  overdueCount: number;
  activeDebtCount: number;
}

/** Manager debts KPI cards (server aggregates). */
export interface DebtManagerKpiResponse {
  totalOriginal: number | string;
  totalPaid: number | string;
  totalRemainingOpen: number | string;
  overdueCount: number;
}

export interface DebtMonthlyVolume {
  month: string;
  count: number;
  amount: number | string;
}

export interface DebtAgingBucket {
  label: string;
  debtCount: number;
  remainingTotal: number | string;
}

export interface DebtorOutstandingRow {
  customerId: number;
  customerName: string;
  openDebtCount: number;
  totalRemaining: number | string;
  maxDaysOverdue?: number | null;
  oldestOpenDaysSinceCreated?: number | null;
}

export interface DebtOpenSummaryRow {
  debtId: number;
  debtNumber: string;
  salesOrderId?: number | null;
  orderNumber?: string | null;
  customerId?: number | null;
  customerName?: string | null;
  remainingAmount: number | string;
  originalAmount?: number | string | null;
  dueDate?: string | null;
  daysOverdue: number;
  daysSinceCreated: number;
}

export interface DebtPayerVelocityRow {
  customerId: number;
  customerName: string;
  settledDebtCount: number;
  avgDaysToSettle?: number | null;
}

export interface DebtAnalyticsResponse {
  debtsCreatedByMonth: DebtMonthlyVolume[];
  openAgingByDaysPastDue: DebtAgingBucket[];
  openRemainingByDueMonth: DebtMonthlyVolume[];
  topDebtorsByRemaining: DebtorOutstandingRow[];
  longestOpenDebts: DebtOpenSummaryRow[];
  fastestSettlingCustomers: DebtPayerVelocityRow[];
}

export interface DebtMonthlyPaymentRow {
  month: string;
  totalAmount: number | string;
  paymentCount: number;
}

export interface DebtRecentPaymentRow {
  paymentId: number;
  paymentNumber?: string | null;
  customerId: number;
  customerName?: string | null;
  paymentMethod?: string | null;
  amount: number | string;
  paymentDate?: string | null;
  orderNumber?: string | null;
  salesOrderId?: number | null;
}

export interface DebtDashboardSummaryResponse {
  totalOpenRemaining: number | string;
  totalPaidOnDebtsLifetime: number | string;
  totalOriginalAllDebts: number | string;
  openDebtRowCount: number;
  fullyPaidDebtRowCount: number;
  paymentsReceivedByMonth: DebtMonthlyPaymentRow[];
  recentPaidPayments: DebtRecentPaymentRow[];
}

export interface PaymentMethodTotalRow {
  paymentMethod: string;
  totalAmount: number | string;
  count: number;
}

export interface PaymentMethodStatusRow {
  paymentMethod: string;
  paymentStatus: string;
  totalAmount: number | string;
  count: number;
}

export interface PaymentMonthlyBucket {
  month: string;
  totalAmount: number | string;
  count: number;
}

export interface PaymentCustomerMethodRow {
  customerId: number;
  customerName: string;
  paymentMethod: string;
  totalAmount: number | string;
  paymentCount: number;
}

export interface PaymentAnalyticsResponse {
  grandTotalAllPayments: number | string;
  grandTotalPaidStatus: number | string;
  grandTotalPendingStatus: number | string;
  /** Sum of (order total − paid) on payable orders; use for “still to collect” KPI. */
  grandTotalOutstandingOrderBalance?: number | string;
  totalsByMethodPaid: PaymentMethodTotalRow[];
  totalsByMethodAndStatus: PaymentMethodStatusRow[];
  paidAmountByMonth: PaymentMonthlyBucket[];
  customerTotalsByMethod: PaymentCustomerMethodRow[];
}

export interface DebtSettleRequest {
  amount: number;
  paymentMethod: PaymentMethod;
  transactionReference?: string;
  mobileNumber?: string;
  bankName?: string;
  bankTransactionId?: string;
  notes?: string;
}

export interface DebtSettleResponse {
  debtNumber: string;
  amountSettled: number | string;
  remainingAmount: number | string;
  newStatus?: PaymentStatus;
  newStatusName?: string;
  fullyPaid: boolean;
}

export interface InvoiceLineItem {
  lineNumber: number;
  productName: string;
  woodType: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface DebtResponse {
  id: number;
  debtNumber: string;
  customerId?: number | null;
  customerName?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
  customerTin?: string | null;
  salesOrderId?: number | null;
  orderNumber?: string | null;
  originalAmount?: string | number | null;
  paidAmount?: string | number | null;
  remainingAmount?: string | number | null;
  status?: PaymentStatus;
  dueDate?: string | null;
  paymentMethod?: PaymentMethod | null;
  reminderCount?: number;
  lastReminderSentAt?: string | null;
  notes?: string | null;
  isOverdue?: boolean;
  daysOverdue?: number;
  paymentHistory?: DebtPaymentHistoryEntry[];
  createdAt?: string | null;
  updatedAt?: string | null;
  createdByUsername?: string | null;
  createdById?: number | null;
  updatedByUsername?: string | null;
  updatedById?: number | null;
}

export interface DebtPaymentHistoryEntry {
  paymentDate?: string | null;
  amount?: string | number | null;
  paymentMethod?: PaymentMethod | null;
  recordedBy?: string | null;
  notes?: string | null;
  remainingAfterPayment?: string | number | null;
}

export interface CustomerDebtSummary {
  customerId: number;
  customerName?: string | null;
  orderCount: number;
  totalOriginal?: string | number | null;
  totalPaid?: string | number | null;
  totalRemaining?: string | number | null;
  worstStatus?: PaymentStatus | null;
  nextDueDate?: string | null;
  nextDueAmount?: string | number | null;
  nextDueOrderRef?: string | null;
  daysUntilNextDue?: number;
  overdueCount?: number;
  totalOverdueAmount?: string | number | null;
  dueSoonCount?: number;
  latestDeadline?: string | null;
  estimatedSettlementDate?: string | null;
  settlementConfidence?: 'HIGH' | 'MEDIUM' | 'LOW' | string;
  debts: DebtResponse[];
}

export interface CustomerDeadlineSummary {
  customerId: number;
  customerName?: string | null;
  nextDueDate?: string | null;
  nextDueAmount?: string | number | null;
  nextDueOrderRef?: string | null;
  daysUntilNextDue?: number;
  deadlineStatus?: 'ON_TRACK' | 'DUE_SOON' | 'OVERDUE' | string;
  overdueCount?: number;
  totalOverdueAmount?: string | number | null;
  dueSoonCount?: number;
  totalDueSoonAmount?: string | number | null;
  totalRemainingAmount?: string | number | null;
}

export interface MonthlyDebtPaymentSummary {
  yearMonth: string;
  totalPaidThisMonth?: string | number | null;
  paymentCount: number;
  ordersAffected: string[];
  paymentMethods: Record<string, string | number>;
  remainingAfterMonth?: string | number | null;
}

export interface GlobalMonthlyDebtAnalytics {
  yearMonth: string;
  totalCollected?: string | number | null;
  totalRemainingAtEnd?: string | number | null;
  newDebtsCreated: number;
  newDebtsAmount?: string | number | null;
  fullySettledDebts: number;
  customersPaid: number;
  topPayerCustomerId?: number | null;
  topPayerAmount?: string | number | null;
}

export interface DebtPaymentHistoryResponse {
  entries: DebtPaymentHistoryEntry[];
  byMonth: MonthlyDebtPaymentSummary[];
  totalPaid?: string | number | null;
  totalRemaining?: string | number | null;
  originalAmount?: string | number | null;
}

export interface DebtReminderPreviewResponse {
  subject: string;
  plainText: string;
  html: string;
}

export interface InvoiceResponse {
  id: number;
  invoiceNumber: string;
  orderId?: number | null;
  customerId?: number | null;
  customerName?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
  salesOrderId?: number | null;
  orderNumber?: string | null;
  status?: PaymentStatus;
  totalAmount?: string | number | null;
  taxAmount?: string | number | null;
  discountAmount?: string | number | null;
  netAmount?: string | number | null;
  paidAmount?: string | number | null;
  remainingAmount?: string | number | null;
  issuedDate?: string | null;
  dueDate?: string | null;
  invoiceFileUrl?: string | null;
  notes?: string | null;
  sentToCustomerAt?: string | null;
  assignedManagerId?: number | null;
  assignedManagerName?: string | null;
  lineItems?: InvoiceLineItem[];
}

export interface PaymentResponse {
  id: number;
  paymentNumber: string;
  orderId?: number | null;
  salesOrderId?: number | null;
  orderNumber?: string | null;
  customerId?: number | null;
  customerName?: string | null;
  amount: string | number;
  amountPaid?: string | number | null;
  paymentMethod: PaymentMethod;
  paymentStatus?: PaymentStatus;
  paymentDate?: string | null;
  transactionReference?: string | null;
  mobileNumber?: string | null;
  bankName?: string | null;
  bankTransactionId?: string | null;
  receivedByUserId?: number | null;
  receivedByName?: string | null;
  notes?: string | null;
  orderTotal?: string | number | null;
  orderPaidAmount?: string | number | null;
  orderRemainingAmount?: string | number | null;
  remainingBalance?: string | number | null;
  overpayment?: string | number | null;
  newPaymentStatus?: string | null;
  customerCreditBalance?: string | number | null;
  message?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  createdBy?: string | null;
  updatedBy?: string | null;
  lastEditedAt?: string | null;
  lastEditedByName?: string | null;
}

export interface UpdatePaymentRequest {
  /** Required by API when saving edits (admin or manager with approval). */
  editReason?: string;
  transactionReference?: string;
  mobileNumber?: string;
  bankName?: string;
  bankTransactionId?: string;
  notes?: string;
}

export type PaymentEditRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'USED' | 'EXPIRED';

export interface PaymentEditContextResponse {
  paymentId: number;
  adminMayEditDirectly: boolean;
  managerUiState: string;
  activeEditRequestId?: number | null;
  approvedUntil?: string | null;
  lastReviewerName?: string | null;
}

export interface PaymentEditRequestResponse {
  id: number;
  paymentId?: number | null;
  paymentNumber?: string | null;
  paymentAmount?: string | number | null;
  requestedByUserId?: number | null;
  requestedByName?: string | null;
  reason?: string | null;
  status?: PaymentEditRequestStatus | null;
  reviewedByUserId?: number | null;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
  approvedUntil?: string | null;
  createdAt?: string | null;
}

export interface PaymentEditLogResponse {
  id: number;
  editedByUserId?: number | null;
  editedByName?: string | null;
  editRequestId?: number | null;
  reason?: string | null;
  oldValuesJson?: string | null;
  newValuesJson?: string | null;
  editedAt?: string | null;
}

export interface CustomerDashboardResponse {
  myTotalOrders: number;
  pendingOrders: number;
  deliveredOrders: number;
  totalDebt: string | null;
  overdueDebt: string | null;
  recentOrders: OrderResponse[];
  unreadNotifications: number;
}

export interface StockMovement {
  id: number;
  movementType: StockMovementType;
  quantity?: string | null;
  movementDate?: string | null;
  reason?: string | null;
}

/** Full manager analytics dashboard payload (GET /api/v1/manager/analytics). */
export interface AnalyticsResponse {
  from: string;
  to: string;
  kpis: AnalyticsKpis;
  revenueVsExpenses: MonthFinancialPoint[];
  revenueByWoodTypeStacked: WoodStackedMonth[];
  invoiceStatusDistribution: LabelValueRow[];
  monthlyDebt: MonthValuePoint[];
  ordersByStatus: LabelValueRow[];
  ordersVolumeByWeek: WeekOrderVolume[];
  ordersWeeklyAverage: string | number | null;
  topCustomersByRevenue: NameAmountRow[];
  salesRadarWoodTypes: RadarWoodSales;
  stockByWoodType: StockWoodBar[];
  stockLowThreshold: string | number | null;
  stockConsumptionByWood: ConsumptionWeekRow[];
  inventoryTreemap: TreemapItem[];
  stockInVsOut: MonthStockFlow[];
  topSuppliersByVolume: NameQuantityRow[];
  supplierReliabilityTop5: SupplierReliability[];
  supplierPurchaseCostLines: SupplierMonthlySpend[];
  deliveriesByStatus: LabelValueRow[];
  deliveriesOverTime: DeliveryWeekStack[];
  userActivityHeatmap: HeatmapCell[];
  actionsByRole: LabelValueRow[];
}

export interface ReportGroup {
  groupLabel: string;
  rows: Record<string, unknown>[];
  subtotal?: {
    count?: number;
    amount?: number | string;
    amountFormatted?: string;
  };
}

export interface ReportResponse {
  summary: Record<string, unknown>;
  data?: ReportGroup[];
  rows: Record<string, unknown>[];
  generatedAt: string;
  period: string;
  language: string;
}

export interface AnalyticsKpis {
  totalRevenuePaid: string | number | null;
  revenueChangeVsPrevMonthPercent: string | number | null;
  revenueSparkline6Months: MonthValuePoint[];
  totalOrders: number;
  ordersChangeVsPrevMonthPercent: string | number | null;
  totalDebtOutstanding: string | number | null;
  activeCustomersLast90Days: number;
  activeCustomersChangeVsPrev90DaysPercent: string | number | null;
  totalStockValue: string | number | null;
  stockValueChangeVsPrevMonthPercent: string | number | null;
  pendingDeliveries: number;
}

export interface MonthFinancialPoint {
  monthKey: string;
  revenue: string | number | null;
  expenses: string | number | null;
  profit: string | number | null;
}

export interface WoodStackedMonth {
  monthKey: string;
  byWoodType: Record<string, string | number | null>;
}

export interface LabelValueRow {
  key: string;
  label: string;
  value: string | number | null;
}

export interface MonthValuePoint {
  monthKey: string;
  value: string | number | null;
}

export interface WeekOrderVolume {
  weekLabel: string;
  weekStart: string;
  orders: number;
}

export interface NameAmountRow {
  name: string;
  amount: string | number | null;
}

export interface RadarWoodSales {
  thisMonthByWood: Record<string, string | number | null>;
  lastMonthByWood: Record<string, string | number | null>;
}

export interface StockWoodBar {
  woodType: string;
  quantity: string | number | null;
  threshold: string | number | null;
  health: string;
}

export interface ConsumptionWeekRow {
  weekLabel: string;
  quantityOutByWoodType: Record<string, string | number | null>;
}

export interface TreemapItem {
  name: string;
  value: string | number | null;
  quantity: string | number | null;
  health: string;
}

export interface MonthStockFlow {
  monthKey: string;
  stockIn: string | number | null;
  stockOut: string | number | null;
}

export interface NameQuantityRow {
  name: string;
  quantity: string | number | null;
}

export interface SupplierReliability {
  supplierName: string;
  onTimePercent: string | number | null;
  totalDeliveries: number;
}

export interface SupplierMonthlySpend {
  monthKey: string;
  supplierSpend: Record<string, string | number | null>;
}

export interface DeliveryWeekStack {
  weekLabel: string;
  completed: number;
  pendingOrInTransit: number;
}

export interface HeatmapCell {
  date: string;
  dayOfWeek: number;
  weekIndex: number;
  count: number;
}
