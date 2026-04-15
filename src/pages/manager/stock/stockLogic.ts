import type { StockBatchResponse } from '@/api/types';
import { buildPageList } from '@/pages/manager/inventory/inventoryLogic';

export { buildPageList };

export const LOW_STOCK_THRESHOLD = 10;

export function parseQty(v: string | number | null | undefined): number {
  if (v == null || v === '') return 0;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

export type BatchStockFilter = 'all' | 'ok' | 'low' | 'out';

export function batchStatus(b: StockBatchResponse): 'OUT' | 'LOW' | 'OK' {
  const s = b.stockStatus?.toUpperCase();
  if (s === 'OUT' || s === 'LOW' || s === 'OK') return s;
  const q = parseQty(b.quantityAvailable);
  if (q <= 0) return 'OUT';
  if (q <= LOW_STOCK_THRESHOLD) return 'LOW';
  return 'OK';
}

export type SortColumn = 'batch' | 'product' | 'supplier' | 'available' | 'location' | 'received' | 'cost';
export type SortDir = 'asc' | 'desc';

export function matchesBatchSearch(b: StockBatchResponse, q: string): boolean {
  const t = q.trim().toLowerCase();
  if (!t) return true;
  if (b.batchNumber?.toLowerCase().includes(t)) return true;
  if (String(b.woodProductId).includes(t)) return true;
  if ((b.woodProductName ?? '').toLowerCase().includes(t)) return true;
  if ((b.supplierName ?? '').toLowerCase().includes(t)) return true;
  if (String(b.supplierId).includes(t)) return true;
  if ((b.storageLocation ?? '').toLowerCase().includes(t)) return true;
  if (parseQty(b.quantityAvailable).toString() === t) return true;
  return false;
}

function matchesStatus(b: StockBatchResponse, f: BatchStockFilter): boolean {
  if (f === 'all') return true;
  const st = batchStatus(b);
  if (f === 'out') return st === 'OUT';
  if (f === 'low') return st === 'LOW';
  if (f === 'ok') return st === 'OK';
  return true;
}

export function filterBatches(
  rows: StockBatchResponse[],
  opts: { search: string; status: BatchStockFilter; location: string },
): StockBatchResponse[] {
  const loc = opts.location.trim().toLowerCase();
  return rows.filter((b) => {
    if (!matchesBatchSearch(b, opts.search)) return false;
    if (!matchesStatus(b, opts.status)) return false;
    if (loc && !(b.storageLocation ?? '').toLowerCase().includes(loc)) return false;
    return true;
  });
}

function compareBatch(a: StockBatchResponse, b: StockBatchResponse): number {
  return (a.batchNumber ?? '').localeCompare(b.batchNumber ?? '', undefined, { sensitivity: 'base' });
}

function compareProduct(a: StockBatchResponse, b: StockBatchResponse): number {
  return (a.woodProductName ?? '').localeCompare(b.woodProductName ?? '', undefined, { sensitivity: 'base' });
}

function compareSupplier(a: StockBatchResponse, b: StockBatchResponse): number {
  return (a.supplierName ?? '').localeCompare(b.supplierName ?? '', undefined, { sensitivity: 'base' });
}

function compareAvailable(a: StockBatchResponse, b: StockBatchResponse): number {
  return parseQty(a.quantityAvailable) - parseQty(b.quantityAvailable);
}

function compareLocation(a: StockBatchResponse, b: StockBatchResponse): number {
  return (a.storageLocation ?? '').localeCompare(b.storageLocation ?? '', undefined, { sensitivity: 'base' });
}

function compareReceived(a: StockBatchResponse, b: StockBatchResponse): number {
  const ta = a.receivedDate ? new Date(a.receivedDate).getTime() : 0;
  const tb = b.receivedDate ? new Date(b.receivedDate).getTime() : 0;
  return ta - tb;
}

function compareCost(a: StockBatchResponse, b: StockBatchResponse): number {
  return parseQty(a.costPerUnit) - parseQty(b.costPerUnit);
}

export function sortBatches(rows: StockBatchResponse[], column: SortColumn, dir: SortDir): StockBatchResponse[] {
  const arr = [...rows];
  arr.sort((a, b) => {
    let r = 0;
    switch (column) {
      case 'batch':
        r = compareBatch(a, b);
        break;
      case 'product':
        r = compareProduct(a, b);
        break;
      case 'supplier':
        r = compareSupplier(a, b);
        break;
      case 'available':
        r = compareAvailable(a, b);
        break;
      case 'location':
        r = compareLocation(a, b);
        break;
      case 'received':
        r = compareReceived(a, b);
        break;
      case 'cost':
        r = compareCost(a, b);
        break;
      default:
        r = 0;
    }
    if (dir === 'desc') r = -r;
    if (r !== 0) return r;
    return a.id - b.id;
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
  return { column: clicked, dir: 'asc' };
}
