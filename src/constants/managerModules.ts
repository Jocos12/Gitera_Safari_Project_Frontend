import type { ManagerPermissionModule } from '@/api/types';

export type { ManagerPermissionModule };

export const MANAGER_PERMISSION_MODULES: ManagerPermissionModule[] = [
  'INVENTORY',
  'STOCK',
  'SUPPLIERS',
  'ORDERS_SALES',
  'PRE_ORDERS',
  'PAYMENTS',
  'INVOICES',
  'FINANCIAL_OVERVIEW',
  'DEBTS_MANAGER',
  'CUSTOMER_MANAGEMENT',
  'REPORTS',
];

export function managerModuleForPath(pathname: string): ManagerPermissionModule | null {
  const p = pathname.replace(/\/+$/, '') || '/';
  if (p.startsWith('/app/inventory')) return 'INVENTORY';
  if (p.startsWith('/app/stock')) return 'STOCK';
  if (p.startsWith('/app/suppliers')) return 'SUPPLIERS';
  if (p.startsWith('/app/supplier-receipts')) return 'SUPPLIERS';
  if (p.startsWith('/app/orders')) return 'ORDERS_SALES';
  if (p.startsWith('/app/pre-orders')) return 'PRE_ORDERS';
  if (p.startsWith('/app/payments')) return 'PAYMENTS';
  if (p.startsWith('/app/invoices')) return 'INVOICES';
  if (p.startsWith('/app/finance')) return 'FINANCIAL_OVERVIEW';
  if (p.startsWith('/app/debts')) return 'DEBTS_MANAGER';
  if (p.startsWith('/app/customer-users')) return 'CUSTOMER_MANAGEMENT';
  if (p.startsWith('/app/reports')) return 'REPORTS';
  return null;
}

const EXTRA_STAFF_SEGMENTS = new Set(['analytics', 'ai-assistant', 'deliveries', 'traceability']);

/** Paths under /app that are manager staff but not covered by credential modules. */
export function isExtraStaffPath(pathname: string): boolean {
  const seg = pathname.replace(/^\/?app\/?/, '').split('/')[0] ?? '';
  return EXTRA_STAFF_SEGMENTS.has(seg);
}
