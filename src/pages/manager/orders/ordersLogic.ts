import type { OrderResponse } from '@/api/types';
import { buildPageList } from '@/pages/manager/inventory/inventoryLogic';

export { buildPageList };

export const ORDER_STATUSES = [
  'PENDING',
  'PRE_ORDER',
  'AWAITING_STOCK',
  'CONFIRMED',
  'IN_PROGRESS',
  'PROCESSING',
  'READY_FOR_DELIVERY',
  'DELIVERED',
  'COMPLETED',
  'CLOSED',
  'REFUNDED',
  'CANCELLED',
] as const;

export type OrderStatusFilter = (typeof ORDER_STATUSES)[number] | 'all';

export type SortColumn = 'ref' | 'customer' | 'status' | 'total' | 'date' | 'recent';
export type SortDir = 'asc' | 'desc';

export function matchesSearch(o: OrderResponse, q: string): boolean {
  const t = q.trim().toLowerCase();
  if (!t) return true;
  if (o.orderNumber?.toLowerCase().includes(t)) return true;
  if ((o.customerName ?? '').toLowerCase().includes(t)) return true;
  if ((o.customerTin ?? '').toLowerCase().includes(t)) return true;
  if ((o.status ?? '').toLowerCase().includes(t)) return true;
  return false;
}

function matchesStatus(o: OrderResponse, f: OrderStatusFilter): boolean {
  if (f === 'all') return true;
  return o.status === f;
}

function matchesCustomer(o: OrderResponse, customerId: string): boolean {
  if (!customerId) return true;
  return String(o.customerId) === customerId;
}

function dateStr(o: OrderResponse): string {
  return o.orderDate ? String(o.orderDate).slice(0, 10) : '';
}

function matchesDateRange(o: OrderResponse, from: string, to: string): boolean {
  const d = dateStr(o);
  if (!d) return true;
  if (from && d < from) return false;
  if (to && d > to) return false;
  return true;
}

export function filterOrders(
  rows: OrderResponse[],
  opts: {
    search: string;
    status: OrderStatusFilter;
    customerId: string;
    dateFrom: string;
    dateTo: string;
  },
): OrderResponse[] {
  return rows.filter((o) => {
    if (!matchesSearch(o, opts.search)) return false;
    if (!matchesStatus(o, opts.status)) return false;
    if (!matchesCustomer(o, opts.customerId)) return false;
    if (!matchesDateRange(o, opts.dateFrom, opts.dateTo)) return false;
    return true;
  });
}

function parseAmount(o: OrderResponse): number {
  const v = o.totalAmount;
  if (v == null) return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function compareRef(a: OrderResponse, b: OrderResponse): number {
  return (a.orderNumber ?? '').localeCompare(b.orderNumber ?? '', undefined, { sensitivity: 'base' });
}

function compareCustomer(a: OrderResponse, b: OrderResponse): number {
  return (a.customerName ?? '').localeCompare(b.customerName ?? '', undefined, { sensitivity: 'base' });
}

function compareStatus(a: OrderResponse, b: OrderResponse): number {
  return (a.status ?? '').localeCompare(b.status ?? '');
}

function compareTotal(a: OrderResponse, b: OrderResponse): number {
  return parseAmount(a) - parseAmount(b);
}

function compareDate(a: OrderResponse, b: OrderResponse): number {
  const ta = a.orderDate ? new Date(a.orderDate).getTime() : 0;
  const tb = b.orderDate ? new Date(b.orderDate).getTime() : 0;
  return ta - tb;
}

export function sortOrders(rows: OrderResponse[], column: SortColumn, dir: SortDir): OrderResponse[] {
  const arr = [...rows];
  arr.sort((a, b) => {
    let r = 0;
    switch (column) {
      case 'ref':
        r = compareRef(a, b);
        break;
      case 'customer':
        r = compareCustomer(a, b);
        break;
      case 'status':
        r = compareStatus(a, b);
        break;
      case 'total':
        r = compareTotal(a, b);
        break;
      case 'date':
      case 'recent':
        r = compareDate(a, b);
        break;
      default:
        r = 0;
    }
    if (dir === 'desc') r = -r;
    if (r !== 0) return r;
    return (a.id ?? 0) - (b.id ?? 0);
  });
  return arr;
}

export function toggleColumnSort(
  currentCol: SortColumn,
  currentDir: SortDir,
  clicked: SortColumn,
): { column: SortColumn; dir: SortDir } {
  if (currentCol === clicked) {
    return { column: clicked, dir: currentDir === 'asc' ? 'desc' : 'asc' };
  }
  return { column: clicked, dir: clicked === 'date' || clicked === 'recent' ? 'desc' : 'asc' };
}

export function getSortLabelKey(column: SortColumn, dir: SortDir): string {
  switch (column) {
    case 'ref':
      return dir === 'asc' ? 'orders.sort_ref_az' : 'orders.sort_ref_za';
    case 'customer':
      return dir === 'asc' ? 'orders.sort_customer_az' : 'orders.sort_customer_za';
    case 'status':
      return dir === 'asc' ? 'orders.sort_status_az' : 'orders.sort_status_za';
    case 'total':
      return dir === 'asc' ? 'orders.sort_total_low' : 'orders.sort_total_high';
    case 'date':
    case 'recent':
      return dir === 'desc' ? 'orders.sort_date_new' : 'orders.sort_date_old';
    default:
      return 'orders.sort_date_new';
  }
}

export const SORT_PRESETS: { column: SortColumn; dir: SortDir }[] = [
  { column: 'date', dir: 'desc' },
  { column: 'date', dir: 'asc' },
  { column: 'ref', dir: 'asc' },
  { column: 'ref', dir: 'desc' },
  { column: 'customer', dir: 'asc' },
  { column: 'status', dir: 'asc' },
  { column: 'total', dir: 'desc' },
  { column: 'total', dir: 'asc' },
  { column: 'recent', dir: 'desc' },
];
