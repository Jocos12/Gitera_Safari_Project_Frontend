import type { WoodProductResponse } from '@/api/types';
import { WOOD_LABEL } from '@/constants/wood';

/** Matches backend default in WoodProductServiceImpl.getLowStockProducts */
export const LOW_STOCK_THRESHOLD = 10;

export function parseQty(v: string | number | null | undefined): number {
  if (v == null || v === '') return 0;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

export type StockStatusFilter = 'all' | 'in_stock' | 'low' | 'out';
export type ActiveFilter = 'all' | 'active' | 'inactive';

/** Sortable columns (header click). "recent" is dropdown-only. */
export type SortColumn = 'name' | 'species' | 'price' | 'stock' | 'active' | 'recent';
export type SortDir = 'asc' | 'desc';

export function matchesSearch(w: WoodProductResponse, q: string): boolean {
  const t = q.trim().toLowerCase();
  if (!t) return true;
  if (w.name.toLowerCase().includes(t)) return true;
  const species = (WOOD_LABEL[w.woodType] ?? w.woodType).toLowerCase();
  if (species.includes(t)) return true;
  if (w.woodType.toLowerCase().includes(t)) return true;
  const up = catalogUnitPrice(w);
  const priceStr = String(up ?? '').toLowerCase();
  if (priceStr.includes(t)) return true;
  const pq = parseQty(up);
  if (pq.toString() === t) return true;
  return false;
}

function matchesSpecies(w: WoodProductResponse, selected: Set<string>): boolean {
  if (selected.size === 0) return true;
  return selected.has(w.woodType);
}

/** Per-product low threshold; falls back to {@link LOW_STOCK_THRESHOLD}. */
export function lowThresholdFor(w: WoodProductResponse): number {
  const m = w.minStockThreshold;
  if (m == null || m === '') return LOW_STOCK_THRESHOLD;
  const n = Number(String(m).replace(',', '.'));
  return Number.isFinite(n) ? n : LOW_STOCK_THRESHOLD;
}

function matchesStockFilter(w: WoodProductResponse, f: StockStatusFilter): boolean {
  const q = parseQty(w.currentTotalStock);
  const lowTh = lowThresholdFor(w);
  if (f === 'all') return true;
  if (f === 'in_stock') return q > 0;
  if (f === 'out') return q === 0;
  if (f === 'low') return q > 0 && q <= lowTh;
  return true;
}

function matchesActive(w: WoodProductResponse, f: ActiveFilter): boolean {
  if (f === 'all') return true;
  if (f === 'active') return w.isActive;
  return !w.isActive;
}

export function catalogUnitPrice(w: WoodProductResponse): string | null {
  const raw = w.basePrice ?? w.unitPrice;
  if (raw == null) return null;
  return String(raw);
}

function matchesPriceRange(w: WoodProductResponse, min: number | null, max: number | null): boolean {
  const p = parseQty(catalogUnitPrice(w));
  if (min != null && p < min) return false;
  if (max != null && p > max) return false;
  return true;
}

export function filterProducts(
  rows: WoodProductResponse[],
  opts: {
    search: string;
    species: Set<string>;
    stock: StockStatusFilter;
    active: ActiveFilter;
    minPrice: number | null;
    maxPrice: number | null;
  },
): WoodProductResponse[] {
  return rows.filter((w) => {
    if (!matchesSearch(w, opts.search)) return false;
    if (!matchesSpecies(w, opts.species)) return false;
    if (!matchesStockFilter(w, opts.stock)) return false;
    if (!matchesActive(w, opts.active)) return false;
    if (!matchesPriceRange(w, opts.minPrice, opts.maxPrice)) return false;
    return true;
  });
}

function compareName(a: WoodProductResponse, b: WoodProductResponse): number {
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
}

function compareSpecies(a: WoodProductResponse, b: WoodProductResponse): number {
  const sa = (WOOD_LABEL[a.woodType] ?? a.woodType).toLowerCase();
  const sb = (WOOD_LABEL[b.woodType] ?? b.woodType).toLowerCase();
  return sa.localeCompare(sb, undefined, { sensitivity: 'base' });
}

function comparePrice(a: WoodProductResponse, b: WoodProductResponse): number {
  return parseQty(catalogUnitPrice(a)) - parseQty(catalogUnitPrice(b));
}

function compareStock(a: WoodProductResponse, b: WoodProductResponse): number {
  return parseQty(a.currentTotalStock) - parseQty(b.currentTotalStock);
}

function compareRecent(a: WoodProductResponse, b: WoodProductResponse): number {
  const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
  const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
  if (ta !== tb) return ta - tb;
  return a.id - b.id;
}

export function sortProducts(rows: WoodProductResponse[], column: SortColumn, dir: SortDir): WoodProductResponse[] {
  const arr = [...rows];
  arr.sort((a, b) => {
    let r = 0;
    switch (column) {
      case 'name':
        r = compareName(a, b);
        break;
      case 'species':
        r = compareSpecies(a, b);
        break;
      case 'price':
        r = comparePrice(a, b);
        break;
      case 'stock':
        r = compareStock(a, b);
        break;
      case 'active':
        if (a.isActive === b.isActive) r = 0;
        else if (dir === 'asc') r = a.isActive ? -1 : 1;
        else r = a.isActive ? 1 : -1;
        break;
      case 'recent':
        r = compareRecent(a, b);
        break;
      default:
        r = 0;
    }
    if (column !== 'active') {
      if (dir === 'desc') r = -r;
    }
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

export function buildPageList(current: number, totalPages: number): (number | 'ellipsis')[] {
  if (totalPages <= 0) return [];
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i);
  }
  const pages = new Set<number>();
  pages.add(0);
  pages.add(totalPages - 1);
  for (let i = current - 1; i <= current + 1; i++) {
    if (i >= 0 && i < totalPages) pages.add(i);
  }
  const sorted = [...pages].sort((a, b) => a - b);
  const out: (number | 'ellipsis')[] = [];
  let prev = -2;
  for (const p of sorted) {
    if (p - prev > 1) out.push('ellipsis');
    out.push(p);
    prev = p;
  }
  return out;
}
