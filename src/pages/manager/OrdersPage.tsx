import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import { ModalAlertBanner } from '@/components/modal/ModalAlertBanner';
import type { CustomerProfileResponse, OrderResponse, StockBatchResponse, WoodProductResponse } from '@/api/types';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/i18n/I18nContext';
import { ManagerPerm } from '@/components/permissions/ManagerPerm';
import '@/styles/suppliers.css';
import '@/styles/inventory.css';
import {
  buildPageList,
  filterOrders,
  getSortLabelKey,
  sortOrders,
  SORT_PRESETS,
  toggleColumnSort,
  type OrderStatusFilter,
  type SortColumn,
  type SortDir,
} from '@/pages/manager/orders/ordersLogic';

const VIEW_LS = 'orders_view';
const CLIENT_FETCH_THRESHOLD = 500;
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

function useDebouncedValue<T>(value: T, delay: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setV(value), delay);
    return () => window.clearTimeout(id);
  }, [value, delay]);
  return v;
}

async function fetchAllOrders(): Promise<OrderResponse[]> {
  const size = 500;
  const first = await api.managerListOrders({ page: 0, size: 1 });
  const total = first.totalElements;
  if (total === 0) return [];
  const pages = Math.ceil(total / size);
  const acc: OrderResponse[] = [];
  for (let p = 0; p < pages; p++) {
    const res = await api.managerListOrders({ page: p, size });
    acc.push(...res.content);
  }
  return acc;
}

async function fetchAllWoodProducts(): Promise<WoodProductResponse[]> {
  const size = 200;
  const first = await api.listWoodProducts({ page: 0, size: 1 });
  const total = first.totalElements;
  if (total === 0) return [];
  const pages = Math.ceil(total / size);
  const acc: WoodProductResponse[] = [];
  for (let p = 0; p < pages; p++) {
    const res = await api.listWoodProducts({ page: p, size });
    acc.push(...res.content);
  }
  return acc;
}

async function fetchAllStockBatches(): Promise<StockBatchResponse[]> {
  const size = 500;
  const first = await api.listStockBatches({ page: 0, size: 1 });
  const total = first.totalElements;
  if (total === 0) return [];
  const pages = Math.ceil(total / size);
  const acc: StockBatchResponse[] = [];
  for (let p = 0; p < pages; p++) {
    const res = await api.listStockBatches({ page: p, size });
    acc.push(...res.content);
  }
  return acc;
}

type LineDraft = { woodProductId: number; stockBatchId: number; quantity: string; unitPrice: string };

const defaultLine = (): LineDraft => ({ woodProductId: 0, stockBatchId: 0, quantity: '1', unitPrice: '' });

function defaultUnitPriceFromProduct(p: WoodProductResponse | undefined): string {
  if (p == null) return '';
  const n = parseMoney(String(p.basePrice ?? ''));
  return Number.isFinite(n) && n > 0 ? String(n) : '';
}

function parseMoney(s: string | null | undefined): number {
  if (s == null || s === '') return NaN;
  const n = Number(String(s).replace(/,/g, ''));
  return Number.isFinite(n) ? n : NaN;
}

function batchOptionLabel(b: StockBatchResponse): string {
  const avail = b.quantityAvailable ?? '0';
  const cost = b.costPerUnit;
  const base = `${b.batchNumber} (avail: ${avail})`;
  if (cost != null && String(cost).trim() !== '') {
    return `${base} · cost/u: ${cost}`;
  }
  return base;
}

function statusBadgeClass(s: string): string {
  switch (s) {
    case 'DELIVERED':
    case 'COMPLETED':
      return 'badge badge-green';
    case 'CLOSED':
      return 'badge badge-gray';
    case 'CANCELLED':
    case 'REFUNDED':
      return 'badge badge-gray';
    case 'READY_FOR_DELIVERY':
      return 'badge badge-yellow';
    case 'IN_PROGRESS':
    case 'PROCESSING':
      return 'badge badge-blue';
    case 'PENDING':
    case 'PRE_ORDER':
    case 'AWAITING_STOCK':
      return 'badge badge-yellow';
    default:
      return 'badge badge-blue';
  }
}

export function OrdersPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [allRows, setAllRows] = useState<OrderResponse[]>([]);
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [listErr, setListErr] = useState('');
  const [createErr, setCreateErr] = useState('');
  const [cancelErr, setCancelErr] = useState('');

  const [customers, setCustomers] = useState<CustomerProfileResponse[]>([]);
  const [woodProducts, setWoodProducts] = useState<WoodProductResponse[]>([]);
  const [batches, setBatches] = useState<StockBatchResponse[]>([]);

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const [statusFilter, setStatusFilter] = useState<OrderStatusFilter>('all');
  const [customerFilter, setCustomerFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [sortColumn, setSortColumn] = useState<SortColumn>('date');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const [viewMode, setViewMode] = useState<'table' | 'grid'>(() => {
    try {
      const s = localStorage.getItem(VIEW_LS);
      if (s === 'grid' || s === 'table') return s;
    } catch {
      /* ignore */
    }
    return 'table';
  });

  const [createOpen, setCreateOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<OrderResponse | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [statusTarget, setStatusTarget] = useState<OrderResponse | null>(null);
  const [statusDraft, setStatusDraft] = useState<OrderResponse['status']>('PENDING');
  const [statusNote, setStatusNote] = useState('');
  const [statusErr, setStatusErr] = useState('');
  const [statusSaving, setStatusSaving] = useState(false);

  const [formCustomerId, setFormCustomerId] = useState<number>(0);
  const [formPayment, setFormPayment] = useState<'CASH' | 'MOBILE_MONEY' | 'BANK_TRANSFER'>('CASH');
  const [formDeliveryAddress, setFormDeliveryAddress] = useState('');
  const [formExpected, setFormExpected] = useState(() => new Date().toISOString().slice(0, 10));
  const [formNotes, setFormNotes] = useState('');
  const [formAllowPreOrder, setFormAllowPreOrder] = useState(false);
  const [formAllowBackOrder, setFormAllowBackOrder] = useState(false);
  const [formPreOrderNote, setFormPreOrderNote] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([defaultLine()]);

  const sortDetailsRef = useRef<HTMLDetailsElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setListErr('');
    try {
      const rows = await fetchAllOrders();
      setAllRows(rows);
      setCatalogTotal(rows.length);
    } catch (e) {
      setListErr(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (cancelTarget) setCancelErr('');
  }, [cancelTarget]);

  useEffect(() => {
    api
      .listManagerCustomers()
      .then(setCustomers)
      .catch(() => setCustomers([]));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_LS, viewMode);
    } catch {
      /* ignore */
    }
  }, [viewMode]);

  const filteredSorted = useMemo(() => {
    const f = filterOrders(allRows, {
      search: debouncedSearch,
      status: statusFilter,
      customerId: customerFilter,
      dateFrom,
      dateTo,
    });
    return sortOrders(f, sortColumn, sortDir);
  }, [allRows, debouncedSearch, statusFilter, customerFilter, dateFrom, dateTo, sortColumn, sortDir]);

  const totalFiltered = filteredSorted.length;
  const totalPages = totalFiltered === 0 ? 0 : Math.ceil(totalFiltered / pageSize);

  useEffect(() => {
    setPage(0);
  }, [debouncedSearch, statusFilter, customerFilter, dateFrom, dateTo, sortColumn, sortDir, pageSize]);

  useEffect(() => {
    if (totalPages === 0) {
      setPage(0);
      return;
    }
    setPage((p) => Math.min(p, totalPages - 1));
  }, [totalPages]);

  const paginatedRows = useMemo(() => {
    const start = page * pageSize;
    return filteredSorted.slice(start, start + pageSize);
  }, [filteredSorted, page, pageSize]);

  const pageFrom = totalFiltered === 0 ? 0 : page * pageSize + 1;
  const pageTo = totalFiltered === 0 ? 0 : Math.min((page + 1) * pageSize, totalFiltered);

  const hasActiveFilters =
    debouncedSearch.trim().length > 0 ||
    statusFilter !== 'all' ||
    customerFilter !== '' ||
    dateFrom !== '' ||
    dateTo !== '';

  function clearAllFilters() {
    setSearchInput('');
    setStatusFilter('all');
    setCustomerFilter('');
    setDateFrom('');
    setDateTo('');
    setSortColumn('date');
    setSortDir('desc');
    setPage(0);
  }

  function clearSearchOnly() {
    setSearchInput('');
  }

  function headerSort(clicked: SortColumn) {
    const next = toggleColumnSort(sortColumn, sortDir, clicked);
    setSortColumn(next.column);
    setSortDir(next.dir);
  }

  function applyPreset(preset: { column: SortColumn; dir: SortDir }) {
    setSortColumn(preset.column);
    setSortDir(preset.dir);
    sortDetailsRef.current?.removeAttribute('open');
  }

  async function openCreate() {
    setCreateErr('');
    setFormCustomerId(0);
    setFormPayment('CASH');
    setFormDeliveryAddress('');
    setFormExpected(new Date().toISOString().slice(0, 10));
    setFormNotes('');
    setFormAllowPreOrder(false);
    setFormPreOrderNote('');
    setLines([defaultLine()]);
    try {
      const [wp, bt] = await Promise.all([fetchAllWoodProducts(), fetchAllStockBatches()]);
      setWoodProducts(wp);
      setBatches(bt);
    } catch (e) {
      setCreateErr(apiErrorMessage(e));
    }
    setCreateOpen(true);
  }

  function setLine(i: number, patch: Partial<LineDraft>) {
    setLines((prev) => {
      const next = [...prev];
      const prevLine = next[i];
      next[i] = { ...prevLine, ...patch };
      if (patch.stockBatchId != null && patch.stockBatchId > 0) {
        const b = batches.find((x) => x.id === patch.stockBatchId);
        if (b) {
          const oldPid = prevLine.woodProductId;
          next[i].woodProductId = b.woodProductId;
          if (oldPid === 0 || oldPid !== b.woodProductId) {
            const p = woodProducts.find((x) => x.id === b.woodProductId);
            next[i].unitPrice = defaultUnitPriceFromProduct(p);
          }
        }
      }
      return next;
    });
  }

  async function submitCreate(e: React.FormEvent) {
    e.preventDefault();
    if (formCustomerId <= 0) {
      setCreateErr(t('orders.form_customer'));
      return;
    }
    const offStockFlow = formAllowPreOrder || formAllowBackOrder;
    const activeLines = offStockFlow
      ? lines.filter((l) => l.woodProductId > 0 && Number(l.quantity) > 0)
      : lines.filter((l) => l.woodProductId > 0 && l.stockBatchId > 0 && Number(l.quantity) > 0);
    if (activeLines.length === 0) {
      setCreateErr(offStockFlow ? t('orders.form_error_lines_pre') : t('orders.form_error_lines'));
      return;
    }
    for (const l of activeLines) {
      if (!offStockFlow) {
        const selectedBatch = batches.find((b) => b.id === l.stockBatchId);
        const avail = Number(selectedBatch?.quantityAvailable ?? 0);
        const qty = Number(l.quantity);
        if (!selectedBatch || !Number.isFinite(avail) || avail <= 0 || !Number.isFinite(qty) || qty > avail) {
          setCreateErr(
            `${t('orders.form_error_lines_pre')} (Selected batch out-of-stock/insufficient. Use Pre-order or Back-order.)`,
          );
          return;
        }
      }
      const p = woodProducts.find((x) => x.id === l.woodProductId);
      const base = p ? parseMoney(String(p.basePrice ?? '')) : NaN;
      const override = parseMoney(l.unitPrice);
      const effective = Number.isFinite(override) && override > 0 ? override : base;
      if (!Number.isFinite(effective) || effective <= 0) {
        setCreateErr(t('orders.form_error_unit_price'));
        return;
      }
    }
    const orderItems = activeLines.map((l) => {
      const p = woodProducts.find((x) => x.id === l.woodProductId);
      const base = p ? parseMoney(String(p.basePrice ?? '')) : NaN;
      const override = parseMoney(l.unitPrice);
      const effective = Number.isFinite(override) && override > 0 ? override : base;
      const item: Record<string, unknown> = {
        woodProductId: l.woodProductId,
        quantity: Number(l.quantity),
        unitPrice: effective,
      };
      if (!offStockFlow && l.stockBatchId > 0) {
        item.stockBatchId = l.stockBatchId;
      }
      return item;
    });
    setCreateErr('');
    try {
      await api.managerCreateOrder({
        customerId: formCustomerId,
        paymentMethod: formPayment,
        expectedDeliveryDate: formExpected,
        deliveryAddress: formDeliveryAddress.trim() || undefined,
        notes: formNotes.trim() || undefined,
        allowBackOrder: formAllowBackOrder || undefined,
        allowPreOrder: formAllowPreOrder && !formAllowBackOrder ? true : undefined,
        preOrderNote:
          (formAllowPreOrder || formAllowBackOrder) && formPreOrderNote.trim()
            ? formPreOrderNote.trim()
            : undefined,
        orderItems,
      });
      setCreateOpen(false);
      load();
    } catch (ex) {
      setCreateErr(apiErrorMessage(ex));
    }
  }

  async function confirmCancel() {
    if (!cancelTarget) return;
    setCancelErr('');
    try {
      await api.managerCancelOrder(cancelTarget.id, cancelReason.trim() || 'Cancelled by manager');
      setCancelTarget(null);
      setCancelReason('');
      load();
    } catch (ex) {
      setCancelErr(apiErrorMessage(ex));
    }
  }

  async function confirmManualStatusChange() {
    if (!statusTarget) return;
    setStatusErr('');
    setStatusSaving(true);
    try {
      await api.managerUpdateOrderStatus(statusTarget.id, {
        status: statusDraft,
        notes: statusNote.trim() || 'Admin manual status change',
      });
      setStatusTarget(null);
      setStatusNote('');
      await load();
    } catch (ex) {
      setStatusErr(apiErrorMessage(ex));
    } finally {
      setStatusSaving(false);
    }
  }

  function canCancel(o: OrderResponse): boolean {
    return (
      o.status === 'PENDING' ||
      o.status === 'PRE_ORDER' ||
      o.status === 'AWAITING_STOCK' ||
      o.status === 'CONFIRMED'
    );
  }

  function statusLabel(s: string): string {
    const key = `orders.status.${s}` as const;
    const v = t(key);
    return v === key ? s : v;
  }

  const sortLabelKey = getSortLabelKey(sortColumn, sortDir);
  const pageList = totalPages > 0 ? buildPageList(page, totalPages) : [];
  const serverSideMode = catalogTotal > CLIENT_FETCH_THRESHOLD;
  const quickStats = useMemo(() => {
    const total = filteredSorted.length;
    let pending = 0;
    let preOrAwaiting = 0;
    let completed = 0;
    let totalAmount = 0;
    for (const o of filteredSorted) {
      if (o.status === 'PENDING') pending += 1;
      if (o.status === 'PRE_ORDER' || o.status === 'AWAITING_STOCK') preOrAwaiting += 1;
      if (o.status === 'COMPLETED' || o.status === 'DELIVERED' || o.status === 'CLOSED') completed += 1;
      const n = Number(o.totalAmount ?? 0);
      if (Number.isFinite(n)) totalAmount += n;
    }
    return { total, pending, preOrAwaiting, completed, totalAmount };
  }, [filteredSorted]);

  const batchesByProduct = useMemo(() => {
    const m = new Map<number, StockBatchResponse[]>();
    batches.forEach((b) => {
      const pid = b.woodProductId;
      if (!m.has(pid)) m.set(pid, []);
      m.get(pid)!.push(b);
    });
    return m;
  }, [batches]);

  return (
    <>
      <div className="page-header suppliers-page-header">
        <div className="page-title">
          <h1>{t('orders.title')}</h1>
          <p>{t('orders.subtitle')}</p>
        </div>
        <div className="suppliers-header-actions">
          <div className="suppliers-view-toggle" role="group" aria-label={t('orders.view_table')}>
            <button type="button" aria-pressed={viewMode === 'table'} title={t('orders.view_table')} onClick={() => setViewMode('table')}>
              <i className="fa-solid fa-table-cells" aria-hidden />
            </button>
            <button type="button" aria-pressed={viewMode === 'grid'} title={t('orders.view_grid')} onClick={() => setViewMode('grid')}>
              <i className="fa-solid fa-border-all" aria-hidden />
            </button>
          </div>
          <details ref={sortDetailsRef} className="suppliers-sort-details">
            <summary>
              <span>
                {t('orders.sort_by')}: {t(sortLabelKey)}
              </span>
              <i className="fa-solid fa-chevron-down" aria-hidden style={{ fontSize: 12 }} />
            </summary>
            <div className="suppliers-sort-panel" role="menu">
              {SORT_PRESETS.map((preset) => {
                const key = getSortLabelKey(preset.column, preset.dir);
                const isActive = sortColumn === preset.column && sortDir === preset.dir;
                return (
                  <button
                    key={`${preset.column}-${preset.dir}`}
                    type="button"
                    role="menuitem"
                    className={`suppliers-sort-option${isActive ? ' is-active' : ''}`}
                    onClick={() => applyPreset(preset)}
                  >
                    {isActive ? <i className="fa-solid fa-check" style={{ width: 18 }} /> : <span style={{ width: 18, display: 'inline-block' }} />}
                    {t(key)}
                  </button>
                );
              })}
            </div>
          </details>
          <Link to="/app/pre-orders" className="btn btn-outline btn-sm">
            {t('preOrders.nav')}
          </Link>
          <ManagerPerm module="ORDERS_SALES" action="add">
            <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
              <i className="fa-solid fa-plus" /> {t('orders.new_order')}
            </button>
          </ManagerPerm>
        </div>
      </div>

      {listErr && <p className="err">{listErr}</p>}
      {serverSideMode && <p className="suppliers-catalog-hint">{t('orders.large_catalog_hint')}</p>}

      <div className="card">
        <div className="orders-stats-strip">
          <div className="orders-stat-tile">
            <span>{t('orders.title')}</span>
            <strong>{quickStats.total}</strong>
          </div>
          <div className="orders-stat-tile">
            <span>{t('orders.status.PENDING')}</span>
            <strong>{quickStats.pending}</strong>
          </div>
          <div className="orders-stat-tile">
            <span>{t('orders.status.AWAITING_STOCK')}</span>
            <strong>{quickStats.preOrAwaiting}</strong>
          </div>
          <div className="orders-stat-tile">
            <span>{t('orders.status.COMPLETED')}</span>
            <strong>{quickStats.completed}</strong>
          </div>
          <div className="orders-stat-tile orders-stat-tile--amount">
            <span>{t('orders.total')}</span>
            <strong>{quickStats.totalAmount.toLocaleString('fr-FR')}</strong>
          </div>
        </div>

        <div className="suppliers-search-wrap">
          <i className="fa-solid fa-magnifying-glass suppliers-search-icon" aria-hidden />
          <input
            className="suppliers-search-input"
            type="search"
            placeholder={t('orders.search_placeholder')}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label={t('orders.search_placeholder')}
          />
          {searchInput.trim() !== '' && (
            <button type="button" className="suppliers-search-clear" onClick={clearSearchOnly} aria-label={t('orders.clear_search')}>
              ×
            </button>
          )}
        </div>
        <p className="suppliers-results-meta">{t('orders.showing_results', { shown: totalFiltered, total: catalogTotal })}</p>

        <div className="suppliers-filter-row">
          <div className="suppliers-filter-group">
            <label>{t('orders.filter_status')}</label>
            <select className="suppliers-filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as OrderStatusFilter)}>
              <option value="all">{t('orders.filter_status_all')}</option>
              <option value="PENDING">{t('orders.status.PENDING')}</option>
              <option value="PRE_ORDER">{t('orders.status.PRE_ORDER')}</option>
              <option value="AWAITING_STOCK">{t('orders.status.AWAITING_STOCK')}</option>
              <option value="CONFIRMED">{t('orders.status.CONFIRMED')}</option>
              <option value="PROCESSING">{t('orders.status.PROCESSING')}</option>
              <option value="IN_PROGRESS">{t('orders.status.IN_PROGRESS')}</option>
              <option value="READY_FOR_DELIVERY">{t('orders.status.READY_FOR_DELIVERY')}</option>
              <option value="DELIVERED">{t('orders.status.DELIVERED')}</option>
              <option value="COMPLETED">{t('orders.status.COMPLETED')}</option>
              <option value="CLOSED">{t('orders.status.CLOSED')}</option>
              <option value="REFUNDED">{t('orders.status.REFUNDED')}</option>
              <option value="CANCELLED">{t('orders.status.CANCELLED')}</option>
            </select>
          </div>
          <div className="suppliers-filter-group">
            <label>{t('orders.filter_customer')}</label>
            <select className="suppliers-filter-select" value={customerFilter} onChange={(e) => setCustomerFilter(e.target.value)}>
              <option value="">{t('orders.filter_customer_all')}</option>
              {customers.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.companyName || c.tinNumber || `#${c.id}`}
                </option>
              ))}
            </select>
          </div>
          <div className="suppliers-filter-group">
            <label>{t('orders.filter_date_from')}</label>
            <input type="date" className="suppliers-filter-select" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </div>
          <div className="suppliers-filter-group">
            <label>{t('orders.filter_date_to')}</label>
            <input type="date" className="suppliers-filter-select" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>
          {hasActiveFilters && (
            <button type="button" className="suppliers-clear-filters" onClick={clearAllFilters}>
              {t('orders.clear_filters')}
            </button>
          )}
        </div>

        {loading && <p className="muted">{t('common.loading')}</p>}

        {!loading && totalFiltered === 0 && (
          <div className="suppliers-empty">
            <i className="fa-solid fa-magnifying-glass" style={{ fontSize: 40, opacity: 0.5 }} aria-hidden />
            <h3 style={{ margin: 0 }}>{t('orders.no_results')}</h3>
            <button type="button" className="btn btn-primary btn-sm" onClick={clearSearchOnly}>
              {t('orders.clear_search')}
            </button>
          </div>
        )}

        {!loading && totalFiltered > 0 && viewMode === 'table' && (
          <div className="suppliers-table-wrap table-wrap">
            <table>
              <thead>
                <tr>
                  <th className={`suppliers-th-sort${sortColumn === 'ref' ? ' is-sorted' : ''}`} onClick={() => headerSort('ref')}>
                    {t('orders.ref')}
                    {sortColumn === 'ref' && <span className="sup-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                  </th>
                  <th className={`suppliers-th-sort${sortColumn === 'customer' ? ' is-sorted' : ''}`} onClick={() => headerSort('customer')}>
                    {t('orders.client')}
                    {sortColumn === 'customer' && <span className="sup-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                  </th>
                  <th className={`suppliers-th-sort${sortColumn === 'status' ? ' is-sorted' : ''}`} onClick={() => headerSort('status')}>
                    {t('orders.filter_status')}
                    {sortColumn === 'status' && <span className="sup-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                  </th>
                  <th className={`suppliers-th-sort${sortColumn === 'total' ? ' is-sorted' : ''}`} onClick={() => headerSort('total')}>
                    {t('orders.total')}
                    {sortColumn === 'total' && <span className="sup-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                  </th>
                  <th className={`suppliers-th-sort${sortColumn === 'date' ? ' is-sorted' : ''}`} onClick={() => headerSort('date')}>
                    {t('orders.date')}
                    {sortColumn === 'date' && <span className="sup-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                  </th>
                  <th>{t('orders.payment')}</th>
                  <th style={{ width: 160 }}>{t('orders.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {paginatedRows.map((o) => (
                  <tr key={o.id} className="suppliers-row">
                    <td>
                      <b>{o.orderNumber}</b>
                    </td>
                    <td>{o.customerName ?? '—'}</td>
                    <td>
                      <span className={statusBadgeClass(o.status)}>{statusLabel(o.status)}</span>
                    </td>
                    <td>{o.totalAmount ?? '—'}</td>
                    <td>{o.orderDate ? String(o.orderDate).slice(0, 10) : '—'}</td>
                    <td>{o.paymentMethod ?? '—'}</td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="inventory-actions">
                        <Link to={`/app/orders/${o.id}`} className="btn-icon" title={t('orders.view')} aria-label={t('orders.view')}>
                          <i className="fa-solid fa-eye" />
                        </Link>
                        {isAdmin && (
                          <button
                            type="button"
                            className="btn-icon"
                            title="Change status"
                            aria-label="Change status"
                            onClick={() => {
                              setStatusTarget(o);
                              setStatusDraft(o.status);
                              setStatusNote('');
                              setStatusErr('');
                            }}
                          >
                            <i className="fa-solid fa-arrows-rotate" />
                          </button>
                        )}
                        {canCancel(o) && (
                          <ManagerPerm module="ORDERS_SALES" action="delete">
                            <button
                              type="button"
                              className="btn-icon btn-icon--danger"
                              title={t('orders.cancel')}
                              aria-label={t('orders.cancel')}
                              onClick={() => {
                                setCancelTarget(o);
                                setCancelReason('');
                              }}
                            >
                              <i className="fa-solid fa-ban" />
                            </button>
                          </ManagerPerm>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && totalFiltered > 0 && viewMode === 'grid' && (
          <div className="suppliers-grid">
            {paginatedRows.map((o) => (
              <div key={o.id} className="suppliers-card orders-grid-card">
                <div className="suppliers-card__head" style={{ alignItems: 'flex-start' }}>
                  <div style={{ flex: 1 }}>
                    <h3 className="suppliers-card__title orders-grid-card__title">{o.orderNumber}</h3>
                    <div className="muted orders-grid-card__meta" style={{ fontSize: 13 }}>
                      {o.customerName} · {o.orderDate ? String(o.orderDate).slice(0, 10) : '—'}
                    </div>
                    <div style={{ marginTop: 8 }}>
                      <span className={statusBadgeClass(o.status)}>{statusLabel(o.status)}</span>
                    </div>
                    <div className="orders-grid-card__amount">{o.totalAmount}</div>
                  </div>
                </div>
                <div className="inventory-actions">
                  <Link to={`/app/orders/${o.id}`} className="btn-icon" aria-label={t('orders.view')}>
                    <i className="fa-solid fa-eye" />
                  </Link>
                  {isAdmin && (
                    <button
                      type="button"
                      className="btn-icon"
                      aria-label="Change status"
                      onClick={() => {
                        setStatusTarget(o);
                        setStatusDraft(o.status);
                        setStatusNote('');
                        setStatusErr('');
                      }}
                    >
                      <i className="fa-solid fa-arrows-rotate" />
                    </button>
                  )}
                  {canCancel(o) && (
                    <ManagerPerm module="ORDERS_SALES" action="delete">
                      <button type="button" className="btn-icon btn-icon--danger" onClick={() => setCancelTarget(o)} aria-label={t('orders.cancel')}>
                        <i className="fa-solid fa-ban" />
                      </button>
                    </ManagerPerm>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && totalFiltered > 0 && (
          <div className="suppliers-pagination" role="navigation" aria-label={t('orders.pagination_nav')} tabIndex={0}>
            <div className="suppliers-page-size">
              <label htmlFor="ord-page-size">{t('orders.items_per_page')}</label>
              <select id="ord-page-size" value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))}>
                {PAGE_SIZE_OPTIONS.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <span className="muted">{t('orders.showing_range', { from: pageFrom, to: pageTo, total: totalFiltered })}</span>
            <div className="suppliers-pagination-pages">
              <button type="button" disabled={page <= 0} onClick={() => setPage((p) => Math.max(0, p - 1))} aria-label={t('orders.prev')}>
                «
              </button>
              {pageList.map((item, i) =>
                item === 'ellipsis' ? (
                  <span key={`e-${i}`} className="ellipsis">
                    …
                  </span>
                ) : (
                  <button key={item} type="button" className={item === page ? 'is-current' : ''} onClick={() => setPage(item)}>
                    {item + 1}
                  </button>
                ),
              )}
              <button
                type="button"
                disabled={totalPages <= 0 || page >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                aria-label={t('orders.next')}
              >
                »
              </button>
            </div>
          </div>
        )}
      </div>

      {createOpen && (
        <div className="modal-overlay open" style={{ zIndex: 400 }} onClick={() => setCreateOpen(false)}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ width: 'min(720px, 100%)' }}>
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head">
              <h2>{t('orders.new_order')}</h2>
              <p>{t('orders.subtitle')}</p>
            </div>
            <div className="inventory-modal__body">
              <form onSubmit={submitCreate}>
                <ModalAlertBanner error={createErr} />
                <div className="suppliers-form-grid">
                  <div className="form-group">
                    <label>{t('orders.form_customer')}</label>
                    <select
                      value={formCustomerId === 0 ? '' : String(formCustomerId)}
                      onChange={(e) => {
                        const id = Number(e.target.value);
                        setFormCustomerId(id);
                        const c = customers.find((x) => x.id === id);
                        setFormDeliveryAddress((c?.address ?? '').trim());
                      }}
                      required
                    >
                      <option value="">{t('orders.filter_customer_all')}</option>
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.companyName || c.tinNumber || `#${c.id}`}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>{t('orders.form_payment_method')}</label>
                    <select value={formPayment} onChange={(e) => setFormPayment(e.target.value as typeof formPayment)}>
                      <option value="CASH">CASH</option>
                      <option value="MOBILE_MONEY">MOBILE_MONEY</option>
                      <option value="BANK_TRANSFER">BANK_TRANSFER</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>{t('orders.form_payment_status')}</label>
                    <input
                      type="text"
                      readOnly
                      value={t('orderDetail.paymentStatus.UNPAID')}
                      style={{ background: 'var(--surface-2)', cursor: 'default' }}
                    />
                    <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                      {t('orders.form_payment_status_hint')}
                    </p>
                  </div>
                  <div className="form-group">
                    <label>{t('orders.form_expected_delivery')}</label>
                    <input type="date" value={formExpected} onChange={(e) => setFormExpected(e.target.value)} required />
                  </div>
                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label>{t('orders.form_delivery_address')}</label>
                    <textarea value={formDeliveryAddress} onChange={(e) => setFormDeliveryAddress(e.target.value)} rows={2} />
                  </div>
                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label>{t('orders.form_notes')}</label>
                    <textarea value={formNotes} onChange={(e) => setFormNotes(e.target.value)} rows={2} />
                  </div>
                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={formAllowPreOrder}
                        onChange={(e) => {
                          const c = e.target.checked;
                          setFormAllowPreOrder(c);
                          if (c) setFormAllowBackOrder(false);
                        }}
                      />
                      {t('orders.form_allow_preorder')}
                    </label>
                    <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                      {t('orders.form_allow_preorder_hint')}
                    </p>
                  </div>
                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={formAllowBackOrder}
                        onChange={(e) => {
                          const c = e.target.checked;
                          setFormAllowBackOrder(c);
                          if (c) setFormAllowPreOrder(false);
                        }}
                      />
                      {t('orders.form_allow_backorder')}
                    </label>
                    <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                      {t('orders.form_allow_backorder_hint')}
                    </p>
                  </div>
                  {(formAllowPreOrder || formAllowBackOrder) && (
                    <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                      <label>{t('orders.form_preorder_note')}</label>
                      <textarea value={formPreOrderNote} onChange={(e) => setFormPreOrderNote(e.target.value)} rows={2} />
                    </div>
                  )}
                </div>
                <div style={{ marginTop: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <strong>{t('orderDetail.detail')}</strong>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setLines((l) => [...l, defaultLine()])}>
                      + {t('orders.form_add_line')}
                    </button>
                  </div>
                  {lines.map((line, i) => (
                    <div key={i} className="suppliers-form-grid" style={{ marginBottom: 12, borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
                      <div className="form-group">
                        <label>{t('orders.form_line_product')}</label>
                        <select
                          value={line.woodProductId || ''}
                          onChange={(e) => {
                            const pid = Number(e.target.value);
                            const p = woodProducts.find((x) => x.id === pid);
                            setLine(i, {
                              woodProductId: pid,
                              stockBatchId: 0,
                              unitPrice: defaultUnitPriceFromProduct(p),
                            });
                          }}
                        >
                          <option value="0">—</option>
                          {woodProducts.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="form-group">
                        <label>{t('orders.form_line_batch')}</label>
                        <select
                          value={line.stockBatchId || ''}
                          onChange={(e) => setLine(i, { stockBatchId: Number(e.target.value) })}
                          disabled={formAllowPreOrder || formAllowBackOrder}
                        >
                          <option value="0">
                            {formAllowPreOrder || formAllowBackOrder ? t('orders.form_batch_optional') : '—'}
                          </option>
                          {(line.woodProductId ? batchesByProduct.get(line.woodProductId) ?? [] : batches).map((b) => (
                            <option key={b.id} value={b.id}>
                              {batchOptionLabel(b)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="form-group">
                        <label>{t('orders.form_line_qty')}</label>
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={line.quantity}
                          onChange={(e) => setLine(i, { quantity: e.target.value })}
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label>{t('orders.form_line_unit_price')}</label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={line.unitPrice}
                          onChange={(e) => setLine(i, { unitPrice: e.target.value })}
                        />
                        <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                          {t('orders.form_line_unit_price_hint')}
                        </p>
                      </div>
                      <div className="form-group" style={{ alignSelf: 'end' }}>
                        <ManagerPerm module="ORDERS_SALES" action="edit">
                          <button type="button" className="btn btn-outline btn-sm" onClick={() => setLines((prev) => prev.filter((_, j) => j !== i))}>
                            {t('orders.form_remove_line')}
                          </button>
                        </ManagerPerm>
                      </div>
                      {(() => {
                        const b = line.stockBatchId ? batches.find((x) => x.id === line.stockBatchId) : undefined;
                        const q = Number(line.quantity);
                        const cpu = b?.costPerUnit ? parseMoney(b.costPerUnit) : NaN;
                        if (!b || !Number.isFinite(q) || q <= 0 || !Number.isFinite(cpu)) return null;
                        return (
                          <p className="muted" style={{ fontSize: 12, margin: '4px 0 0', gridColumn: '1 / -1' }}>
                            {t('orders.form_line_cost_hint', { cost: String(b.costPerUnit), lineTotal: Math.round(q * cpu) })}
                          </p>
                        );
                      })()}
                    </div>
                  ))}
                </div>
                <div className="inventory-form-actions">
                  <ManagerPerm module="ORDERS_SALES" action="add">
                    <button type="submit" className="btn btn-primary">
                      {t('orders.create_submit')}
                    </button>
                  </ManagerPerm>
                  <button type="button" className="btn btn-outline" onClick={() => setCreateOpen(false)}>
                    {t('orders.close')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {cancelTarget && (
        <div className="modal-overlay open" style={{ zIndex: 400 }} onClick={() => setCancelTarget(null)}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head">
              <h2>{t('orders.cancel_title')}</h2>
            </div>
            <div className="inventory-modal__body">
              <ModalAlertBanner error={cancelErr} />
              <p className="inventory-delete-hint">{t('orders.cancel_confirm', { ref: cancelTarget.orderNumber })}</p>
              <div className="form-group">
                <label>{t('orders.cancel_reason')}</label>
                <textarea value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} rows={2} />
              </div>
              <div className="inventory-modal__footer" style={{ border: 'none', marginTop: 0, paddingTop: 0 }}>
                <button type="button" className="btn btn-outline" onClick={() => setCancelTarget(null)}>
                  {t('orders.close')}
                </button>
                <ManagerPerm module="ORDERS_SALES" action="delete">
                  <button type="button" className="btn btn-primary" style={{ background: '#b91c1c', borderColor: '#b91c1c' }} onClick={confirmCancel}>
                    {t('orders.cancel')}
                  </button>
                </ManagerPerm>
              </div>
            </div>
          </div>
        </div>
      )}

      {statusTarget && (
        <div className="modal-overlay open" style={{ zIndex: 401 }} onClick={() => !statusSaving && setStatusTarget(null)}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head">
              <h2>Change status</h2>
              <p className="muted">{statusTarget.orderNumber}</p>
            </div>
            <div className="inventory-modal__body">
              <ModalAlertBanner error={statusErr} />
              <div className="form-group">
                <label>{t('orders.filter_status')}</label>
                <select value={statusDraft} onChange={(e) => setStatusDraft(e.target.value as OrderResponse['status'])}>
                  {[
                    'PENDING',
                    'PRE_ORDER',
                    'AWAITING_STOCK',
                    'CONFIRMED',
                    'IN_PROGRESS',
                    'READY_FOR_DELIVERY',
                    'DELIVERED',
                    'COMPLETED',
                    'REFUNDED',
                    'CANCELLED',
                  ].map((s) => (
                    <option key={s} value={s}>
                      {statusLabel(s)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>{t('orders.form_notes')}</label>
                <textarea rows={2} value={statusNote} onChange={(e) => setStatusNote(e.target.value)} />
              </div>
              <div className="inventory-modal__footer" style={{ border: 'none', marginTop: 0, paddingTop: 0 }}>
                <button type="button" className="btn btn-outline" disabled={statusSaving} onClick={() => setStatusTarget(null)}>
                  {t('common.cancel')}
                </button>
                <ManagerPerm module="ORDERS_SALES" action="edit">
                  <button type="button" className="btn btn-primary" disabled={statusSaving} onClick={confirmManualStatusChange}>
                    {statusSaving ? <i className="fa-solid fa-spinner fa-spin" aria-hidden /> : null} {t('common.save')}
                  </button>
                </ManagerPerm>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
