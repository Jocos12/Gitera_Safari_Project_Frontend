/**
 * Mirrors {@code com.giterasafari.timbertrace.enums.NotificationType} for the admin broadcast UI.
 */
export type AdminBroadcastGroupId =
  | 'announcements'
  | 'orders'
  | 'payments'
  | 'inventory'
  | 'deliveries'
  | 'suppliers'
  | 'account';

export const ADMIN_BROADCAST_GROUPS: { id: AdminBroadcastGroupId; types: readonly string[] }[] = [
  {
    id: 'announcements',
    types: ['BROADCAST', 'SECURITY_ALERT', 'USER_REGISTERED', 'USER_ROLE_CHANGED', 'REPORT_READY'],
  },
  {
    id: 'orders',
    types: ['ORDER_CREATED', 'ORDER_CONFIRMED', 'ORDER_DELIVERED', 'ORDER_CANCELLED', 'ORDER_STATUS_CHANGED'],
  },
  {
    id: 'payments',
    types: [
      'PAYMENT_RECEIVED',
      'PAYMENT_DELETED',
      'INVOICE_CREATED',
      'INVOICE_OVERDUE',
      'INVOICE_PAID',
      'DEBT_REMINDER',
      'DEBT_OVERDUE',
    ],
  },
  {
    id: 'inventory',
    types: [
      'LOW_STOCK',
      'STOCK_ZERO',
      'STOCK_RECEIVED',
      'PRODUCT_ADDED',
      'PRODUCT_PRICE_CHANGED',
      'PRODUCT_DEACTIVATED',
    ],
  },
  {
    id: 'deliveries',
    types: ['DELIVERY_UPDATE', 'DELIVERY_CREATED', 'DELIVERY_COMPLETED'],
  },
  {
    id: 'suppliers',
    types: ['SUPPLIER_ADDED', 'SUPPLIER_PURCHASE', 'CERTIFICATE_EXPIRY'],
  },
  {
    id: 'account',
    types: ['OTP_LOGIN', 'PASSWORD_RESET'],
  },
];
