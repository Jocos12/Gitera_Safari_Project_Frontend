import type { SupplierResponse } from '@/api/types';
import { buildPageList } from '@/pages/manager/inventory/inventoryLogic';

export { buildPageList };

export type ActiveFilter = 'all' | 'active' | 'inactive';
export type SortColumn = 'name' | 'country' | 'contact' | 'email' | 'cert' | 'rating' | 'active' | 'recent';
export type SortDir = 'asc' | 'desc';

export function matchesSearch(s: SupplierResponse, q: string): boolean {
  const t = q.trim().toLowerCase();
  if (!t) return true;
  if (s.name?.toLowerCase().includes(t)) return true;
  if ((s.contactPerson ?? '').toLowerCase().includes(t)) return true;
  if ((s.email ?? '').toLowerCase().includes(t)) return true;
  if ((s.phone ?? '').toLowerCase().includes(t)) return true;
  if ((s.country ?? '').toLowerCase().includes(t)) return true;
  if ((s.region ?? '').toLowerCase().includes(t)) return true;
  if ((s.certificationNumber ?? '').toLowerCase().includes(t)) return true;
  return false;
}

function matchesCountry(s: SupplierResponse, country: string): boolean {
  if (!country) return true;
  return (s.country ?? '').toLowerCase() === country.toLowerCase();
}

function matchesActive(s: SupplierResponse, f: ActiveFilter): boolean {
  if (f === 'all') return true;
  if (f === 'active') return s.isActive !== false;
  return s.isActive === false;
}

export function filterSuppliers(
  rows: SupplierResponse[],
  opts: { search: string; country: string; active: ActiveFilter },
): SupplierResponse[] {
  return rows.filter((s) => {
    if (!matchesSearch(s, opts.search)) return false;
    if (!matchesCountry(s, opts.country)) return false;
    if (!matchesActive(s, opts.active)) return false;
    return true;
  });
}

function compareName(a: SupplierResponse, b: SupplierResponse): number {
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
}

function compareCountry(a: SupplierResponse, b: SupplierResponse): number {
  return (a.country ?? '').localeCompare(b.country ?? '', undefined, { sensitivity: 'base' });
}

function compareContact(a: SupplierResponse, b: SupplierResponse): number {
  return (a.contactPerson ?? '').localeCompare(b.contactPerson ?? '', undefined, { sensitivity: 'base' });
}

function compareEmail(a: SupplierResponse, b: SupplierResponse): number {
  return (a.email ?? '').localeCompare(b.email ?? '', undefined, { sensitivity: 'base' });
}

function compareCert(a: SupplierResponse, b: SupplierResponse): number {
  const ta = a.certificationExpiry ? new Date(a.certificationExpiry).getTime() : 0;
  const tb = b.certificationExpiry ? new Date(b.certificationExpiry).getTime() : 0;
  return ta - tb;
}

function compareRating(a: SupplierResponse, b: SupplierResponse): number {
  return (a.rating ?? 0) - (b.rating ?? 0);
}

function compareActive(a: SupplierResponse, b: SupplierResponse): number {
  return Number(a.isActive !== false) - Number(b.isActive !== false);
}

export function sortSuppliers(rows: SupplierResponse[], column: SortColumn, dir: SortDir): SupplierResponse[] {
  const arr = [...rows];
  arr.sort((a, b) => {
    let r = 0;
    switch (column) {
      case 'name':
        r = compareName(a, b);
        break;
      case 'country':
        r = compareCountry(a, b);
        break;
      case 'contact':
        r = compareContact(a, b);
        break;
      case 'email':
        r = compareEmail(a, b);
        break;
      case 'cert':
        r = compareCert(a, b);
        break;
      case 'rating':
        r = compareRating(a, b);
        break;
      case 'active': {
        const pa = a.isActive !== false;
        const pb = b.isActive !== false;
        if (pa === pb) r = 0;
        else r = dir === 'asc' ? (pa ? -1 : 1) : (pa ? 1 : -1);
        break;
      }
      case 'recent':
        r = a.id - b.id;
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

export function supplierInitials(s: SupplierResponse): string {
  const p = (s.contactPerson || s.name || '?').trim();
  const parts = p.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return p.slice(0, 2).toUpperCase() || '?';
}
