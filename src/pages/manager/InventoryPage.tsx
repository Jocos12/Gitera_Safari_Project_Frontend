import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import * as api from '@/api/api';
import { filePublicUrl } from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import { WOOD_LABEL, WOOD_TYPES } from '@/constants/wood';
import type {
  OrderItemProductHistoryResponse,
  PageResponse,
  PriceChangeAuditResponse,
  StockBatchResponse,
  StockMovementProductResponse,
  WoodProductResponse,
} from '@/api/types';
import { useI18n } from '@/i18n/I18nContext';
import { ManagerPerm } from '@/components/permissions/ManagerPerm';
import '@/styles/inventory.css';
import {
  LOW_STOCK_THRESHOLD,
  buildPageList,
  catalogUnitPrice,
  filterProducts,
  lowThresholdFor,
  parseQty,
  sortProducts,
  toggleColumnSort,
  type ActiveFilter,
  type SortColumn,
  type SortDir,
  type StockStatusFilter,
} from '@/pages/manager/inventory/inventoryLogic';

type ModalMode = 'closed' | 'create' | 'edit' | 'view' | 'delete';

type DetailTab = 'info' | 'batches' | 'price' | 'orders' | 'movements';

const DETAIL_PAGE_SIZE = 20;

function formatDetailDate(iso?: string | null): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' });
  } catch {
    return iso;
  }
}

function batchLineValueRwf(b: StockBatchResponse): number {
  const q = parseQty(b.quantityAvailable);
  const c = Number(b.costPerUnit);
  if (!Number.isFinite(c)) return 0;
  return q * c;
}

function formatBatchMoney(n: number): string {
  if (!Number.isFinite(n)) return '—';
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(Math.round(n))} RWF`;
}

const VIEW_LS = 'inventory_view';
const CLIENT_FETCH_THRESHOLD = 500;
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

const defaultForm = () => ({
  name: '',
  woodType: WOOD_TYPES[0] as string,
  description: '',
  dimensions: '—',
  grade: 'A',
  basePrice: '',
  minPrice: '',
  minStockThreshold: '10',
  active: true,
  unit: 'm³',
  allowPreorder: true,
  allowBackorder: false,
});

function useDebouncedValue<T>(value: T, delay: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setV(value), delay);
    return () => window.clearTimeout(id);
  }, [value, delay]);
  return v;
}

function getSortLabelKey(column: SortColumn, dir: SortDir): string {
  switch (column) {
    case 'name':
      return dir === 'asc' ? 'inventory.sort_label_name_az' : 'inventory.sort_label_name_za';
    case 'species':
      return dir === 'asc' ? 'inventory.sort_label_species_az' : 'inventory.sort_label_species_za';
    case 'price':
      return dir === 'asc' ? 'inventory.sort_label_price_low' : 'inventory.sort_label_price_high';
    case 'stock':
      return dir === 'asc' ? 'inventory.sort_label_stock_low' : 'inventory.sort_label_stock_high';
    case 'recent':
      return 'inventory.sort_label_recent';
    case 'active':
      return dir === 'asc' ? 'inventory.sort_label_active_first' : 'inventory.sort_label_inactive_first';
    default:
      return 'inventory.sort_label_name_az';
  }
}

const SORT_PRESETS: { column: SortColumn; dir: SortDir }[] = [
  { column: 'name', dir: 'asc' },
  { column: 'name', dir: 'desc' },
  { column: 'price', dir: 'asc' },
  { column: 'price', dir: 'desc' },
  { column: 'stock', dir: 'asc' },
  { column: 'stock', dir: 'desc' },
  { column: 'recent', dir: 'desc' },
  { column: 'species', dir: 'asc' },
];

type InventoryProductDetailViewProps = {
  product: WoodProductResponse;
  onClose: () => void;
  onEdit: (p: WoodProductResponse) => void;
};

function InventoryProductDetailView({ product: selected, onClose, onEdit }: InventoryProductDetailViewProps) {
  const { t } = useI18n();
  const [detailTab, setDetailTab] = useState<DetailTab>('info');
  const [detailBatches, setDetailBatches] = useState<StockBatchResponse[]>([]);
  const [detailBatchesLoading, setDetailBatchesLoading] = useState(false);
  const [detailPriceHistory, setDetailPriceHistory] = useState<PriceChangeAuditResponse[]>([]);
  const [detailPriceLoading, setDetailPriceLoading] = useState(false);
  const [detailOrdersPage, setDetailOrdersPage] = useState(0);
  const [detailOrdersData, setDetailOrdersData] = useState<PageResponse<OrderItemProductHistoryResponse> | null>(null);
  const [detailOrdersLoading, setDetailOrdersLoading] = useState(false);
  const [detailMovementsPage, setDetailMovementsPage] = useState(0);
  const [detailMovementsData, setDetailMovementsData] = useState<PageResponse<StockMovementProductResponse> | null>(null);
  const [detailMovementsLoading, setDetailMovementsLoading] = useState(false);

  const batchesInventoryTotal = useMemo(
    () => detailBatches.reduce((sum, b) => sum + batchLineValueRwf(b), 0),
    [detailBatches],
  );

  function setTab(tab: DetailTab) {
    if (tab !== 'orders') setDetailOrdersPage(0);
    if (tab !== 'movements') setDetailMovementsPage(0);
    setDetailTab(tab);
  }

  useEffect(() => {
    const id = selected.id;
    let cancelled = false;

    async function run() {
      if (detailTab === 'batches') {
        setDetailBatchesLoading(true);
        try {
          const res = await api.listStockBatches({ productId: id, page: 0, size: 100 });
          if (!cancelled) setDetailBatches(res.content);
        } catch {
          if (!cancelled) setDetailBatches([]);
        } finally {
          if (!cancelled) setDetailBatchesLoading(false);
        }
      } else if (detailTab === 'price') {
        setDetailPriceLoading(true);
        try {
          const rows = await api.getWoodProductPriceHistory(id);
          if (!cancelled) setDetailPriceHistory(rows);
        } catch {
          if (!cancelled) setDetailPriceHistory([]);
        } finally {
          if (!cancelled) setDetailPriceLoading(false);
        }
      } else if (detailTab === 'orders') {
        setDetailOrdersLoading(true);
        try {
          const res = await api.getWoodProductOrderItemHistory(id, detailOrdersPage, DETAIL_PAGE_SIZE);
          if (!cancelled) setDetailOrdersData(res);
        } catch {
          if (!cancelled) setDetailOrdersData(null);
        } finally {
          if (!cancelled) setDetailOrdersLoading(false);
        }
      } else if (detailTab === 'movements') {
        setDetailMovementsLoading(true);
        try {
          const res = await api.getWoodProductStockMovements(id, detailMovementsPage, DETAIL_PAGE_SIZE);
          if (!cancelled) setDetailMovementsData(res);
        } catch {
          if (!cancelled) setDetailMovementsData(null);
        } finally {
          if (!cancelled) setDetailMovementsLoading(false);
        }
      }
    }

    void run();
    return () => {
      cancelled = true;
    };
  }, [selected.id, detailTab, detailOrdersPage, detailMovementsPage]);

  function stockBadge() {
    if (selected.isOutOfStock === true) {
      return <span className="inventory-stock-badge inventory-stock-badge--out">{t('inventory.out_of_stock')}</span>;
    }
    if (selected.isLowStock === true) {
      const q = Math.round(parseQty(selected.currentTotalStock) * 1000) / 1000;
      return <span className="inventory-stock-badge inventory-stock-badge--low">{t('inventory.low_stock', { qty: q })}</span>;
    }
    const q = Math.round(parseQty(selected.currentTotalStock) * 1000) / 1000;
    const lowTh = lowThresholdFor(selected);
    if (q === 0) {
      return <span className="inventory-stock-badge inventory-stock-badge--out">{t('inventory.out_of_stock')}</span>;
    }
    if (q > 0 && q <= lowTh) {
      return <span className="inventory-stock-badge inventory-stock-badge--low">{t('inventory.low_stock', { qty: q })}</span>;
    }
    return <span className="inventory-stock-badge inventory-stock-badge--ok">{t('inventory.in_stock', { qty: q })}</span>;
  }

  const tabIds: DetailTab[] = ['info', 'batches', 'price', 'orders', 'movements'];
  const tabLabel = (tab: DetailTab) => {
    switch (tab) {
      case 'info':
        return t('inventory.detail_tab_info');
      case 'batches':
        return t('inventory.detail_tab_batches');
      case 'price':
        return t('inventory.detail_tab_price');
      case 'orders':
        return t('inventory.detail_tab_orders');
      case 'movements':
        return t('inventory.detail_tab_movements');
      default:
        return tab;
    }
  };

  return (
    <div className="modal-overlay open" style={{ zIndex: 400 }} onClick={onClose}>
      <div className="modal inventory-modal inventory-modal--view" onClick={(e) => e.stopPropagation()}>
        <div className="inventory-modal__accent" />
        <div className="inventory-modal__head">
          <h2>{t('inventory.viewTitle')}</h2>
          <p>{selected.name}</p>
        </div>
        <div className="inventory-modal__body">
          <div className="inventory-detail-tabs" role="tablist" aria-label={t('inventory.viewTitle')}>
            {tabIds.map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={detailTab === tab}
                className={`inventory-detail-tab${detailTab === tab ? ' is-active' : ''}`}
                onClick={() => setTab(tab)}
              >
                {tabLabel(tab)}
              </button>
            ))}
          </div>

          {detailTab === 'info' && (
            <>
              {selected.photoUrl && (
                <div className="inventory-detail-photo">
                  <img src={filePublicUrl(selected.photoUrl)} alt="" />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>{selected.name}</div>
                    <div style={{ color: 'var(--muted)', fontSize: 13, marginTop: 4 }}>
                      {WOOD_LABEL[selected.woodType] ?? selected.woodType}
                    </div>
                  </div>
                </div>
              )}
              <dl className="inventory-detail-grid">
                {!selected.photoUrl && (
                  <>
                    <div>
                      <dt>{t('inventory.columns.name')}</dt>
                      <dd>{selected.name}</dd>
                    </div>
                    <div>
                      <dt>{t('inventory.columns.species')}</dt>
                      <dd>{WOOD_LABEL[selected.woodType] ?? selected.woodType}</dd>
                    </div>
                  </>
                )}
                <div>
                  <dt>{t('inventory.columns.price')}</dt>
                  <dd>{catalogUnitPrice(selected)} RWF</dd>
                </div>
                {selected.minPrice != null && (
                  <div>
                    <dt>{t('inventory.detail_min_price')}</dt>
                    <dd>{String(selected.minPrice)} RWF</dd>
                  </div>
                )}
                <div>
                  <dt>{t('inventory.unit')}</dt>
                  <dd>{selected.unit}</dd>
                </div>
                <div>
                  <dt>{t('inventory.columns.stock')}</dt>
                  <dd>
                    {selected.currentTotalStock} {stockBadge()}
                  </dd>
                </div>
                <div>
                  <dt>{t('inventory.batches')}</dt>
                  <dd>{selected.stockBatchesCount}</dd>
                </div>
                {selected.lastBatchCostPerUnit != null && String(selected.lastBatchCostPerUnit).length > 0 && (
                  <div>
                    <dt>{t('inventory.detail_last_batch_cost')}</dt>
                    <dd>{String(selected.lastBatchCostPerUnit)} RWF</dd>
                  </div>
                )}
                <div>
                  <dt>{t('inventory.grade')}</dt>
                  <dd>{selected.grade}</dd>
                </div>
                <div>
                  <dt>{t('inventory.dimensions')}</dt>
                  <dd>{selected.dimensions}</dd>
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <dt>{t('inventory.description')}</dt>
                  <dd style={{ fontWeight: 500 }}>{selected.description || '—'}</dd>
                </div>
                <div>
                  <dt>{t('inventory.columns.active')}</dt>
                  <dd>
                    {selected.isActive ? (
                      <span className="badge badge-green">{t('inventory.yes')}</span>
                    ) : (
                      <span className="badge badge-gray">{t('inventory.no')}</span>
                    )}
                  </dd>
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <dt>Created by</dt>
                  <dd>
                    {(selected.createdByUsername ?? 'SYSTEM') +
                      ' · ' +
                      (selected.createdAt ? String(selected.createdAt).slice(0, 16).replace('T', ' ') : '—')}
                  </dd>
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <dt>Updated by</dt>
                  <dd>
                    {(selected.updatedByUsername ?? 'SYSTEM') +
                      ' · ' +
                      (selected.updatedAt ? String(selected.updatedAt).slice(0, 16).replace('T', ' ') : '—')}
                  </dd>
                </div>
              </dl>
            </>
          )}

          {detailTab === 'batches' && (
            <div className="inventory-detail-panel">
              {detailBatchesLoading ? (
                <p className="muted">{t('common.loading')}</p>
              ) : detailBatches.length === 0 ? (
                <p className="muted">{t('inventory.detail_no_batches')}</p>
              ) : (
                <div className="inventory-detail-table-wrap">
                  <table className="inventory-detail-table">
                    <thead>
                      <tr>
                        <th>{t('stock.batch')}</th>
                        <th>{t('stock.available')}</th>
                        <th>{t('stock.qty_received')}</th>
                        <th>{t('stock.supplier')}</th>
                        <th>{t('stock.location')}</th>
                        <th>{t('stock.cost')}</th>
                        <th>{t('inventory.detail_batch_line_total')}</th>
                        <th>{t('stock.status')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailBatches.map((b) => (
                        <tr key={b.id}>
                          <td>{b.batchNumber}</td>
                          <td>{b.quantityAvailable != null && b.quantityAvailable !== '' ? String(b.quantityAvailable) : '—'}</td>
                          <td>{b.quantityReceived != null && b.quantityReceived !== '' ? String(b.quantityReceived) : '—'}</td>
                          <td>{b.supplierName ?? '—'}</td>
                          <td>{b.storageLocation ?? '—'}</td>
                          <td>{b.costPerUnit != null ? String(b.costPerUnit) : '—'}</td>
                          <td>{formatBatchMoney(batchLineValueRwf(b))}</td>
                          <td>{b.stockStatus ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="inventory-detail-table__foot">
                        <td colSpan={6} style={{ textAlign: 'right', fontWeight: 700 }}>
                          {t('inventory.detail_batches_sum_total')}
                        </td>
                        <td style={{ fontWeight: 700 }}>{formatBatchMoney(batchesInventoryTotal)}</td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          )}

          {detailTab === 'price' && (
            <div className="inventory-detail-panel">
              {detailPriceLoading ? (
                <p className="muted">{t('common.loading')}</p>
              ) : detailPriceHistory.length === 0 ? (
                <p className="muted">{t('inventory.detail_no_price_history')}</p>
              ) : (
                <div className="inventory-detail-table-wrap">
                  <table className="inventory-detail-table">
                    <thead>
                      <tr>
                        <th>{t('inventory.detail_price_changed_at')}</th>
                        <th>{t('inventory.detail_price_prev_base')}</th>
                        <th>{t('inventory.detail_price_new_base')}</th>
                        <th>{t('inventory.detail_price_prev_min')}</th>
                        <th>{t('inventory.detail_price_new_min')}</th>
                        <th>{t('inventory.detail_price_reason')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailPriceHistory.map((row) => (
                        <tr key={row.id}>
                          <td>{formatDetailDate(row.changedAt)}</td>
                          <td>{row.previousBasePrice ?? '—'}</td>
                          <td>{row.newBasePrice ?? '—'}</td>
                          <td>{row.previousMinPrice ?? '—'}</td>
                          <td>{row.newMinPrice ?? '—'}</td>
                          <td>{row.reason ?? '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {detailTab === 'orders' && (
            <div className="inventory-detail-panel">
              {detailOrdersLoading ? (
                <p className="muted">{t('common.loading')}</p>
              ) : !detailOrdersData || detailOrdersData.content.length === 0 ? (
                <p className="muted">{t('inventory.detail_no_orders')}</p>
              ) : (
                <>
                  <div className="inventory-detail-table-wrap">
                    <table className="inventory-detail-table">
                      <thead>
                        <tr>
                          <th>{t('inventory.detail_order_number')}</th>
                          <th>{t('inventory.detail_order_date')}</th>
                          <th>{t('inventory.detail_qty')}</th>
                          <th>{t('inventory.detail_unit_price')}</th>
                          <th>{t('inventory.detail_batch')}</th>
                          <th>{t('inventory.detail_customer')}</th>
                          <th>{t('inventory.columns.actions')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detailOrdersData.content.map((row, idx) => (
                          <tr key={`${row.orderId}-${idx}`}>
                            <td>{row.orderNumber}</td>
                            <td>{formatDetailDate(row.orderDate)}</td>
                            <td>{row.quantity ?? '—'}</td>
                            <td>{row.unitPrice ?? '—'}</td>
                            <td>{row.batchNumber ?? '—'}</td>
                            <td>{row.customerName ?? '—'}</td>
                            <td>
                              <Link className="inventory-detail-link" to={`/app/orders/${row.orderId}`}>
                                {t('inventory.detail_open_order')}
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {detailOrdersData.totalPages > 1 && (
                    <div className="inventory-detail-pagination">
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={detailOrdersData.isFirst}
                        onClick={() => setDetailOrdersPage((p) => Math.max(0, p - 1))}
                        aria-label={t('inventory.prev')}
                      >
                        «
                      </button>
                      <span className="muted">
                        {detailOrdersPage + 1} / {detailOrdersData.totalPages}
                      </span>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={detailOrdersData.isLast}
                        onClick={() => setDetailOrdersPage((p) => p + 1)}
                        aria-label={t('inventory.next')}
                      >
                        »
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {detailTab === 'movements' && (
            <div className="inventory-detail-panel">
              {detailMovementsLoading ? (
                <p className="muted">{t('common.loading')}</p>
              ) : !detailMovementsData || detailMovementsData.content.length === 0 ? (
                <p className="muted">{t('inventory.detail_no_movements')}</p>
              ) : (
                <>
                  <div className="inventory-detail-table-wrap">
                    <table className="inventory-detail-table">
                      <thead>
                        <tr>
                          <th>{t('inventory.detail_movement_date')}</th>
                          <th>{t('inventory.detail_movement_type')}</th>
                          <th>{t('inventory.detail_quantity')}</th>
                          <th>{t('inventory.detail_prev_qty')}</th>
                          <th>{t('inventory.detail_new_qty')}</th>
                          <th>{t('inventory.detail_batch')}</th>
                          <th>{t('inventory.detail_reason')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detailMovementsData.content.map((row) => (
                          <tr key={row.id}>
                            <td>{formatDetailDate(row.movementDate)}</td>
                            <td>{row.movementType}</td>
                            <td>{row.quantity ?? '—'}</td>
                            <td>{row.previousQuantity ?? '—'}</td>
                            <td>{row.newQuantity ?? '—'}</td>
                            <td>{row.batchNumber ?? '—'}</td>
                            <td>{row.reason ?? '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {detailMovementsData.totalPages > 1 && (
                    <div className="inventory-detail-pagination">
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={detailMovementsData.isFirst}
                        onClick={() => setDetailMovementsPage((p) => Math.max(0, p - 1))}
                        aria-label={t('inventory.prev')}
                      >
                        «
                      </button>
                      <span className="muted">
                        {detailMovementsPage + 1} / {detailMovementsData.totalPages}
                      </span>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        disabled={detailMovementsData.isLast}
                        onClick={() => setDetailMovementsPage((p) => p + 1)}
                        aria-label={t('inventory.next')}
                      >
                        »
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          <div className="inventory-modal__footer">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              {t('inventory.close')}
            </button>
            <ManagerPerm module="INVENTORY" action="edit">
              <button type="button" className="btn btn-primary" onClick={() => onEdit(selected)}>
                <i className="fa-solid fa-pen" style={{ marginRight: 8 }} />
                {t('inventory.edit')}
              </button>
            </ManagerPerm>
          </div>
        </div>
      </div>
    </div>
  );
}

export function InventoryPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { productId } = useParams<{ productId: string }>();

  const [allProducts, setAllProducts] = useState<WoodProductResponse[]>([]);
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 300);

  const [speciesSet, setSpeciesSet] = useState<Set<string>>(new Set());
  const speciesKey = useMemo(() => [...speciesSet].sort().join(','), [speciesSet]);

  const [stockFilter, setStockFilter] = useState<StockStatusFilter>('all');
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>('all');

  const [priceMinInput, setPriceMinInput] = useState('');
  const [priceMaxInput, setPriceMaxInput] = useState('');
  const [appliedMinPrice, setAppliedMinPrice] = useState<number | null>(null);
  const [appliedMaxPrice, setAppliedMaxPrice] = useState<number | null>(null);

  const [sortColumn, setSortColumn] = useState<SortColumn>('name');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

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

  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  const [modal, setModal] = useState<ModalMode>('closed');
  const [selected, setSelected] = useState<WoodProductResponse | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(defaultForm);
  const userEditedMinRef = useRef(false);
  const skipPendingDeactivateRef = useRef(false);
  const [pendingDeactivate, setPendingDeactivate] = useState<
    | { type: 'bulk'; ids: number[]; count: number }
    | { type: 'edit'; count: number }
    | null
  >(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoLightbox, setPhotoLightbox] = useState<{ src: string; label: string } | null>(null);

  const headerSelectRef = useRef<HTMLInputElement>(null);
  const sortDetailsRef = useRef<HTMLDetailsElement>(null);

  const closePhotoLightbox = useCallback(() => setPhotoLightbox(null), []);

  const fetchAllProducts = useCallback(async () => {
    const first = await api.listWoodProducts({ page: 0, size: 1 });
    const total = first.totalElements;
    setCatalogTotal(total);
    if (total === 0) {
      setAllProducts([]);
      return;
    }
    const batchSize = 500;
    const pages = Math.ceil(total / batchSize);
    const acc: WoodProductResponse[] = [];
    for (let p = 0; p < pages; p++) {
      const res = await api.listWoodProducts({ page: p, size: batchSize });
      acc.push(...res.content);
    }
    setAllProducts(acc);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      await fetchAllProducts();
    } catch (e) {
      setErr(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [fetchAllProducts]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_LS, viewMode);
    } catch {
      /* ignore */
    }
  }, [viewMode]);

  const filteredSorted = useMemo(() => {
    const filtered = filterProducts(allProducts, {
      search: debouncedSearch,
      species: speciesSet,
      stock: stockFilter,
      active: activeFilter,
      minPrice: appliedMinPrice,
      maxPrice: appliedMaxPrice,
    });
    return sortProducts(filtered, sortColumn, sortDir);
  }, [
    allProducts,
    debouncedSearch,
    speciesKey,
    stockFilter,
    activeFilter,
    appliedMinPrice,
    appliedMaxPrice,
    sortColumn,
    sortDir,
  ]);

  const totalFiltered = filteredSorted.length;
  const totalPages = totalFiltered === 0 ? 0 : Math.ceil(totalFiltered / pageSize);

  useEffect(() => {
    setPage(0);
  }, [
    debouncedSearch,
    speciesKey,
    stockFilter,
    activeFilter,
    appliedMinPrice,
    appliedMaxPrice,
    sortColumn,
    sortDir,
    pageSize,
  ]);

  useEffect(() => {
    if (totalPages === 0) {
      setPage(0);
      return;
    }
    setPage((p) => Math.min(p, totalPages - 1));
  }, [totalPages]);

  useEffect(() => {
    setSelectedIds(new Set());
  }, [debouncedSearch, speciesKey, stockFilter, activeFilter, appliedMinPrice, appliedMaxPrice]);

  const paginatedRows = useMemo(() => {
    const start = page * pageSize;
    return filteredSorted.slice(start, start + pageSize);
  }, [filteredSorted, page, pageSize]);

  const pageFrom = totalFiltered === 0 ? 0 : page * pageSize + 1;
  const pageTo = totalFiltered === 0 ? 0 : Math.min((page + 1) * pageSize, totalFiltered);

  const uniqueSpecies = useMemo(() => {
    const s = new Set<string>(WOOD_TYPES as unknown as string[]);
    allProducts.forEach((p) => s.add(p.woodType));
    return [...s];
  }, [allProducts]);

  const hasActiveFilters =
    debouncedSearch.trim().length > 0 ||
    speciesSet.size > 0 ||
    stockFilter !== 'all' ||
    activeFilter !== 'all' ||
    appliedMinPrice != null ||
    appliedMaxPrice != null;

  function applyPriceRange() {
    const min = priceMinInput.trim() === '' ? null : Number(priceMinInput);
    const max = priceMaxInput.trim() === '' ? null : Number(priceMaxInput);
    setAppliedMinPrice(min != null && Number.isFinite(min) ? min : null);
    setAppliedMaxPrice(max != null && Number.isFinite(max) ? max : null);
  }

  function clearAllFilters() {
    setSearchInput('');
    setSpeciesSet(new Set());
    setStockFilter('all');
    setActiveFilter('all');
    setPriceMinInput('');
    setPriceMaxInput('');
    setAppliedMinPrice(null);
    setAppliedMaxPrice(null);
    setSortColumn('name');
    setSortDir('asc');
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

  function applyPresetPreset(preset: { column: SortColumn; dir: SortDir }) {
    setSortColumn(preset.column);
    setSortDir(preset.dir);
    sortDetailsRef.current?.removeAttribute('open');
  }

  const toggleId = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const pageIds = paginatedRows.map((r) => r.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const somePageSelected = pageIds.some((id) => selectedIds.has(id));

  useEffect(() => {
    const el = headerSelectRef.current;
    if (el) el.indeterminate = somePageSelected && !allPageSelected;
  }, [somePageSelected, allPageSelected, paginatedRows]);

  function toggleSelectAllPage() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) pageIds.forEach((id) => next.delete(id));
      else pageIds.forEach((id) => next.add(id));
      return next;
    });
  }

  useEffect(() => {
    if (!photoLightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePhotoLightbox();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [photoLightbox, closePhotoLightbox]);

  useEffect(() => {
    if (productId) return;
    setModal((m) => {
      if (m === 'view') {
        setSelected(null);
        return 'closed';
      }
      return m;
    });
  }, [productId]);

  useEffect(() => {
    if (!productId) return;
    const id = Number(productId);
    if (!Number.isFinite(id)) return;
    const found = allProducts.find((p) => p.id === id);
    if (found) {
      setSelected(found);
      setModal('view');
      return;
    }
    if (loading) return;
    api
      .getWoodProduct(id)
      .then((p) => {
        setSelected(p);
        setModal('view');
      })
      .catch(() => navigate('/app/inventory', { replace: true }));
  }, [productId, allProducts, loading, navigate]);

  function openRowDetail(p: WoodProductResponse) {
    navigate(`/app/inventory/${p.id}`);
  }

  function openCreate() {
    userEditedMinRef.current = false;
    setFieldErrors({});
    setForm(defaultForm());
    setPhoto(null);
    setEditingId(null);
    setSelected(null);
    setErr('');
    setModal('create');
  }

  function openViewNavigate(p: WoodProductResponse) {
    navigate(`/app/inventory/${p.id}`);
  }

  function openEdit(p: WoodProductResponse) {
    userEditedMinRef.current = true;
    setFieldErrors({});
    const bp = catalogUnitPrice(p);
    setForm({
      name: p.name,
      woodType: p.woodType,
      description: p.description ?? '',
      dimensions: p.dimensions ?? '—',
      grade: p.grade ?? 'A',
      basePrice: bp != null ? String(bp) : '',
      minPrice: p.minPrice != null ? String(p.minPrice) : '',
      minStockThreshold:
        p.minStockThreshold != null ? String(p.minStockThreshold) : String(LOW_STOCK_THRESHOLD),
      active: p.isActive,
      unit: p.unit,
      allowPreorder: p.allowPreorder !== false,
      allowBackorder: p.allowBackorder === true,
    });
    setPhoto(null);
    setEditingId(p.id);
    setSelected(p);
    setErr('');
    setModal('edit');
    if (productId) navigate('/app/inventory', { replace: true });
  }

  function openDelete(p: WoodProductResponse) {
    setSelected(p);
    setModal('delete');
  }

  function closeModal() {
    setModal('closed');
    setSelected(null);
    setEditingId(null);
    setPhoto(null);
    skipPendingDeactivateRef.current = false;
    if (productId) navigate('/app/inventory', { replace: true });
  }

  function validateCreateForm(): boolean {
    const errors: Record<string, string> = {};
    const name = form.name.trim();
    if (name.length < 2) errors.name = 'Name must be at least 2 characters.';
    if (name.length > 100) errors.name = 'Name must be at most 100 characters.';
    if (!form.woodType) errors.woodType = 'Select a species.';
    const base = Number(String(form.basePrice).replace(',', '.'));
    const min = Number(String(form.minPrice).replace(',', '.'));
    if (!Number.isFinite(base) || base <= 0) errors.basePrice = 'Base price must be greater than 0.';
    if (!Number.isFinite(min) || min <= 0) errors.minPrice = 'Min price must be greater than 0.';
    if (Number.isFinite(base) && Number.isFinite(min) && min > base) {
      errors.minPrice = 'Min price must be less than or equal to base price.';
    }
    if (form.description && form.description.length > 500) {
      errors.description = 'Description must be at most 500 characters.';
    }
    const mst = Number(String(form.minStockThreshold).replace(',', '.'));
    if (!Number.isFinite(mst) || mst <= 0) {
      errors.minStockThreshold = 'Min stock threshold must be greater than 0.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function submitCreate(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    if (!validateCreateForm()) return;
    setSubmitting(true);
    try {
      const created = await api.createWoodProduct(
        {
          name: form.name.trim(),
          woodType: form.woodType,
          description: form.description || undefined,
          dimensions: form.dimensions || '—',
          grade: form.grade || 'A',
          basePrice: Number(String(form.basePrice).replace(',', '.')),
          minPrice: Number(String(form.minPrice).replace(',', '.')),
          currency: 'RWF',
          unit: form.unit.trim(),
          active: form.active,
          minStockThreshold: Number(String(form.minStockThreshold).replace(',', '.')),
          allowPreorder: form.allowPreorder,
          allowBackorder: form.allowBackorder,
        },
        photo,
      );
      setSuccessToast(`Product ${created.name} created successfully`);
      window.setTimeout(() => setSuccessToast(null), 5000);
      closeModal();
      navigate(`/app/inventory/${created.id}`);
      load();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    } finally {
      setSubmitting(false);
    }
  }

  async function performEditSubmit() {
    if (editingId == null) return;
    await api.updateWoodProduct(editingId, {
      name: form.name.trim(),
      woodType: form.woodType,
      description: form.description || undefined,
      dimensions: form.dimensions || '—',
      grade: form.grade || 'A',
      unit: form.unit.trim(),
      currency: 'RWF',
      minStockThreshold: Number(String(form.minStockThreshold).replace(',', '.')),
      active: form.active,
      allowPreorder: form.allowPreorder,
      allowBackorder: form.allowBackorder,
    });
    if (photo) {
      await api.uploadWoodProductPhoto(editingId, photo);
    }
    closeModal();
    load();
  }

  async function submitEdit(e: React.FormEvent) {
    e.preventDefault();
    if (editingId == null) return;
    setErr('');
    try {
      if (selected?.isActive && !form.active && !skipPendingDeactivateRef.current) {
        const { pendingOrdersCount } = await api.getWoodProductPendingOrdersCount(editingId);
        if (pendingOrdersCount > 0) {
          setPendingDeactivate({ type: 'edit', count: pendingOrdersCount });
          return;
        }
      }
      skipPendingDeactivateRef.current = false;
      await performEditSubmit();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  async function confirmDelete() {
    if (!selected) return;
    setErr('');
    try {
      await api.deleteWoodProduct(selected.id);
      closeModal();
      load();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  async function bulkActivate() {
    const ids = [...selectedIds];
    if (!ids.length) return;
    setErr('');
    try {
      await Promise.all(ids.map((id) => api.activateWoodProduct(id)));
      setSelectedIds(new Set());
      load();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  async function runBulkDeactivate(ids: number[]) {
    await Promise.all(ids.map((id) => api.deactivateWoodProduct(id)));
    setSelectedIds(new Set());
    load();
  }

  async function bulkDeactivate() {
    const ids = [...selectedIds];
    if (!ids.length) return;
    setErr('');
    try {
      const results = await Promise.all(ids.map((id) => api.getWoodProductPendingOrdersCount(id)));
      const totalPending = results.reduce((a, r) => a + r.pendingOrdersCount, 0);
      if (totalPending > 0) {
        setPendingDeactivate({ type: 'bulk', ids, count: totalPending });
        return;
      }
      await runBulkDeactivate(ids);
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  function confirmPendingDeactivate() {
    const p = pendingDeactivate;
    if (!p) return;
    setPendingDeactivate(null);
    setErr('');
    if (p.type === 'bulk') {
      void runBulkDeactivate(p.ids).catch((ex) => setErr(apiErrorMessage(ex)));
    } else {
      skipPendingDeactivateRef.current = true;
      void performEditSubmit().catch((ex) => setErr(apiErrorMessage(ex)));
    }
  }

  function cancelPendingDeactivate() {
    setPendingDeactivate(null);
    skipPendingDeactivateRef.current = false;
  }

  async function bulkDelete() {
    const ids = [...selectedIds];
    if (!ids.length) return;
    if (!window.confirm(t('inventory.bulk_delete_confirm', { count: ids.length }))) return;
    setErr('');
    try {
      await Promise.all(ids.map((id) => api.deleteWoodProduct(id)));
      setSelectedIds(new Set());
      load();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  function toggleSpecies(wt: string) {
    setSpeciesSet((prev) => {
      const next = new Set(prev);
      if (next.has(wt)) next.delete(wt);
      else next.add(wt);
      return next;
    });
  }

  function removeSpeciesChip(wt: string) {
    setSpeciesSet((prev) => {
      const next = new Set(prev);
      next.delete(wt);
      return next;
    });
  }

  function onPaginationKeyDown(e: React.KeyboardEvent) {
    if (totalPages <= 1) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setPage((p) => Math.max(0, p - 1));
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setPage((p) => Math.min(totalPages - 1, p + 1));
    }
  }

  const baseN = Number(String(form.basePrice).replace(',', '.'));
  const lastCost =
    modal === 'create' ? null : selected?.lastBatchCostPerUnit != null ? Number(selected.lastBatchCostPerUnit) : null;
  const marginPct =
    lastCost != null && Number.isFinite(lastCost) && lastCost > 0 && Number.isFinite(baseN) && baseN > 0
      ? Math.round(((baseN - lastCost) / lastCost) * 1000) / 10
      : null;

  const formFields = (
    <>
      <div className="form-group">
        <label>{t('inventory.columns.name')} *</label>
        <input
          value={form.name}
          onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          minLength={2}
          maxLength={100}
          required
        />
        {fieldErrors.name && <p className="err" style={{ marginTop: 6 }}>{fieldErrors.name}</p>}
      </div>
      <div className="form-group">
        <label>{t('inventory.columns.species')} *</label>
        <select value={form.woodType} onChange={(e) => setForm((f) => ({ ...f, woodType: e.target.value }))}>
          {WOOD_TYPES.map((wt) => (
            <option key={wt} value={wt}>
              {WOOD_LABEL[wt]}
            </option>
          ))}
        </select>
        {fieldErrors.woodType && <p className="err" style={{ marginTop: 6 }}>{fieldErrors.woodType}</p>}
      </div>
      {modal === 'create' ? (
        <>
          <div className="form-group">
            <label>Selling price per unit (RWF) *</label>
            <input
              type="number"
              min={0}
              step="any"
              value={form.basePrice}
              onChange={(e) => {
                const v = e.target.value;
                setForm((f) => {
                  if (!userEditedMinRef.current) {
                    const n = Number(String(v).replace(',', '.'));
                    const nextMin =
                      Number.isFinite(n) && n > 0 ? (n * 0.8).toFixed(2) : f.minPrice;
                    return { ...f, basePrice: v, minPrice: nextMin };
                  }
                  return { ...f, basePrice: v };
                });
              }}
            />
            <p className="muted" style={{ fontSize: 13, marginTop: 6 }}>
              Selling at {form.basePrice || '—'} RWF | Min allowed: {form.minPrice || '—'} RWF
              {marginPct != null && (
                <>
                  {' '}
                  | Profit margin vs last batch cost: +{marginPct}%
                </>
              )}
            </p>
            {fieldErrors.basePrice && <p className="err" style={{ marginTop: 6 }}>{fieldErrors.basePrice}</p>}
          </div>
          <div className="form-group">
            <label>Min price (RWF) *</label>
            <p className="muted" style={{ fontSize: 12, marginBottom: 6 }}>
              Minimum price allowed for discounts
            </p>
            <input
              type="number"
              min={0}
              step="any"
              value={form.minPrice}
              onChange={(e) => {
                userEditedMinRef.current = true;
                setForm((f) => ({ ...f, minPrice: e.target.value }));
              }}
            />
            {fieldErrors.minPrice && <p className="err" style={{ marginTop: 6 }}>{fieldErrors.minPrice}</p>}
          </div>
        </>
      ) : (
        <>
          <div className="form-group">
            <label>Base price (RWF)</label>
            <input value={form.basePrice} disabled className="muted" />
            <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
              Use catalog price change (manager) to update selling and min prices.
            </p>
          </div>
          <div className="form-group">
            <label>Min price (RWF)</label>
            <input value={form.minPrice} disabled className="muted" />
          </div>
        </>
      )}
      <div className="form-group">
        <label>{t('inventory.description')}</label>
        <textarea
          value={form.description}
          onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          rows={3}
          maxLength={500}
        />
        {fieldErrors.description && <p className="err" style={{ marginTop: 6 }}>{fieldErrors.description}</p>}
      </div>
      <div className="form-grid">
        <div className="form-group">
          <label>{t('inventory.dimensions')}</label>
          <input value={form.dimensions} onChange={(e) => setForm((f) => ({ ...f, dimensions: e.target.value }))} />
        </div>
        <div className="form-group">
          <label>{t('inventory.grade')}</label>
          <input value={form.grade} onChange={(e) => setForm((f) => ({ ...f, grade: e.target.value }))} />
        </div>
        <div className="form-group">
          <label>{t('inventory.unit')}</label>
          <input value={form.unit} onChange={(e) => setForm((f) => ({ ...f, unit: e.target.value }))} required />
        </div>
        <div className="form-group">
          <label>Min stock threshold</label>
          <input
            type="number"
            min={0}
            step="any"
            value={form.minStockThreshold}
            onChange={(e) => setForm((f) => ({ ...f, minStockThreshold: e.target.value }))}
          />
          {fieldErrors.minStockThreshold && (
            <p className="err" style={{ marginTop: 6 }}>{fieldErrors.minStockThreshold}</p>
          )}
        </div>
      </div>
      <div className="form-group">
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={form.allowPreorder}
            onChange={(e) => setForm((f) => ({ ...f, allowPreorder: e.target.checked }))}
          />
          {t('inventory.allowPreorder')}
        </label>
      </div>
      <div className="form-group">
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={form.allowBackorder}
            onChange={(e) => setForm((f) => ({ ...f, allowBackorder: e.target.checked }))}
          />
          {t('inventory.allowBackorder')}
        </label>
      </div>
      <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <label htmlFor="inv-active-toggle" style={{ margin: 0 }}>
          Active
        </label>
        <button
          type="button"
          id="inv-active-toggle"
          className={form.active ? 'btn btn-primary btn-sm' : 'btn btn-outline btn-sm'}
          onClick={() => setForm((f) => ({ ...f, active: !f.active }))}
        >
          {form.active ? 'YES' : 'NO'}
        </button>
      </div>
      <div className="form-group">
        <label>{t('inventory.photo')}</label>
        <input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
      </div>
    </>
  );

  function renderStockBadge(w: WoodProductResponse) {
    const q = Math.round(parseQty(w.currentTotalStock) * 1000) / 1000;
    const lowTh = lowThresholdFor(w);
    if (q === 0) {
      return <span className="inventory-stock-badge inventory-stock-badge--out">{t('inventory.out_of_stock')}</span>;
    }
    if (q > 0 && q <= lowTh) {
      return <span className="inventory-stock-badge inventory-stock-badge--low">{t('inventory.low_stock', { qty: q })}</span>;
    }
    return <span className="inventory-stock-badge inventory-stock-badge--ok">{t('inventory.in_stock', { qty: q })}</span>;
  }

  function renderPhotoCell(w: WoodProductResponse) {
    if (w.photoUrl) {
      return (
        <button
          type="button"
          className="inventory-thumb-btn"
          onClick={(e) => {
            e.stopPropagation();
            setPhotoLightbox({ src: filePublicUrl(w.photoUrl!), label: w.name });
          }}
          aria-label={t('inventory.viewPhoto')}
          title={t('inventory.viewPhoto')}
        >
          <img src={filePublicUrl(w.photoUrl)} alt="" />
        </button>
      );
    }
    return (
      <div className="inventory-photo-placeholder" aria-hidden onClick={(e) => e.stopPropagation()}>
        <i className="fa-solid fa-tree" />
      </div>
    );
  }

  const sortLabelKey = getSortLabelKey(sortColumn, sortDir);
  const pageList = totalPages > 0 ? buildPageList(page, totalPages) : [];

  const serverSideMode = catalogTotal > CLIENT_FETCH_THRESHOLD;

  return (
    <>
      <div className="page-header inventory-page-header">
        <div className="page-title">
          <h1>{t('inventory.title')}</h1>
          <p>{t('inventory.subtitle')}</p>
        </div>
        <div className="inventory-header-actions">
          <div className="inventory-view-toggle" role="group" aria-label={t('inventory.view_table')}>
            <button
              type="button"
              aria-pressed={viewMode === 'table'}
              title={t('inventory.view_table')}
              onClick={() => setViewMode('table')}
            >
              <i className="fa-solid fa-table-cells" aria-hidden />
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'grid'}
              title={t('inventory.view_grid')}
              onClick={() => setViewMode('grid')}
            >
              <i className="fa-solid fa-border-all" aria-hidden />
            </button>
          </div>
          <details ref={sortDetailsRef} className="inventory-sort-details">
            <summary>
              <span>
                {t('inventory.sort_by')}: {t(sortLabelKey)}
              </span>
              <i className="fa-solid fa-chevron-down" aria-hidden style={{ fontSize: 12 }} />
            </summary>
            <div className="inventory-sort-panel" role="menu">
              {SORT_PRESETS.map((preset) => {
                const key = getSortLabelKey(preset.column, preset.dir);
                const isActive = sortColumn === preset.column && sortDir === preset.dir;
                return (
                  <button
                    key={`${preset.column}-${preset.dir}`}
                    type="button"
                    role="menuitem"
                    className={`inventory-sort-option${isActive ? ' is-active' : ''}`}
                    onClick={() => applyPresetPreset(preset)}
                  >
                    {isActive ? <i className="fa-solid fa-check" style={{ width: 18 }} /> : <span style={{ width: 18, display: 'inline-block' }} />}
                    {t(key)}
                  </button>
                );
              })}
            </div>
          </details>
          <ManagerPerm module="INVENTORY" action="add">
            <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
              <i className="fa-solid fa-plus" /> {t('inventory.newProduct')}
            </button>
          </ManagerPerm>
        </div>
      </div>

      {err && modal === 'closed' && !pendingDeactivate && <p className="err">{err}</p>}
      {successToast && (
        <p className="inventory-success-toast" style={{ background: 'rgba(22, 163, 74, 0.15)', color: '#166534', padding: '10px 14px', borderRadius: 8 }}>
          {successToast}
        </p>
      )}

      {serverSideMode && (
        <p className="inventory-catalog-hint">{t('inventory.large_catalog_hint')}</p>
      )}

      <div className="card">
        <div className="inventory-search-wrap">
          <i className="fa-solid fa-magnifying-glass inventory-search-icon" aria-hidden />
          <input
            className="inventory-search-input"
            type="search"
            placeholder={t('inventory.search_placeholder')}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label={t('inventory.search_placeholder')}
          />
          {searchInput.trim() !== '' && (
            <button type="button" className="inventory-search-clear" onClick={clearSearchOnly} aria-label={t('inventory.clear_search')}>
              ×
            </button>
          )}
        </div>
        <p className="inventory-results-meta">
          {t('inventory.showing_results', { shown: totalFiltered, total: catalogTotal || allProducts.length })}
        </p>

        <div className="inventory-filter-row">
          <div className="inventory-filter-group">
            <label>{t('inventory.filter_species')}</label>
            <details className="inventory-filter-details">
              <summary>
                {t('inventory.filter_species')}
                {speciesSet.size > 0 ? ` (${speciesSet.size})` : ''}
              </summary>
              <div className="inventory-filter-panel">
                <label className="inventory-species-option">
                  <input
                    type="checkbox"
                    checked={speciesSet.size === 0}
                    onChange={() => setSpeciesSet(new Set())}
                  />{' '}
                  {t('inventory.filter_stock_all')}
                </label>
                {uniqueSpecies.map((wt) => (
                  <label key={wt} className="inventory-species-option">
                    <input type="checkbox" checked={speciesSet.has(wt)} onChange={() => toggleSpecies(wt)} /> {WOOD_LABEL[wt] ?? wt}
                  </label>
                ))}
              </div>
            </details>
          </div>

          <div className="inventory-filter-group">
            <label>{t('inventory.filter_stock_status')}</label>
            <select
              className="inventory-filter-select"
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value as StockStatusFilter)}
            >
              <option value="all">{t('inventory.filter_stock_all')}</option>
              <option value="in_stock">{t('inventory.filter_stock_in')}</option>
              <option value="low">{t('inventory.filter_stock_low')}</option>
              <option value="out">{t('inventory.filter_stock_out')}</option>
            </select>
          </div>

          <div className="inventory-filter-group">
            <label>{t('inventory.columns.active')}</label>
            <div className="inventory-pill-group" role="group">
              <button type="button" aria-pressed={activeFilter === 'all'} onClick={() => setActiveFilter('all')}>
                {t('inventory.filter_active_all')}
              </button>
              <button type="button" aria-pressed={activeFilter === 'active'} onClick={() => setActiveFilter('active')}>
                {t('inventory.filter_active_on')}
              </button>
              <button type="button" aria-pressed={activeFilter === 'inactive'} onClick={() => setActiveFilter('inactive')}>
                {t('inventory.filter_active_off')}
              </button>
            </div>
          </div>

          <div className="inventory-filter-group">
            <label>{t('inventory.filter_price_range')}</label>
            <div className="inventory-price-range">
              <input
                type="number"
                min={0}
                step="any"
                placeholder={t('inventory.filter_price_min')}
                value={priceMinInput}
                onChange={(e) => setPriceMinInput(e.target.value)}
              />
              <span aria-hidden>—</span>
              <input
                type="number"
                min={0}
                step="any"
                placeholder={t('inventory.filter_price_max')}
                value={priceMaxInput}
                onChange={(e) => setPriceMaxInput(e.target.value)}
              />
              <button type="button" className="btn btn-outline btn-sm" onClick={applyPriceRange}>
                {t('inventory.filter_price_apply')}
              </button>
            </div>
          </div>

          {hasActiveFilters && (
            <button type="button" className="inventory-clear-filters" onClick={clearAllFilters}>
              {t('inventory.clear_filters')}
            </button>
          )}
        </div>

        {speciesSet.size > 0 && (
          <div className="inventory-filter-chips">
            {[...speciesSet].map((wt) => (
              <span key={wt} className="inventory-chip">
                {WOOD_LABEL[wt] ?? wt}
                <button type="button" onClick={() => removeSpeciesChip(wt)} aria-label={t('inventory.clear_filters')}>
                  ×
                </button>
              </span>
            ))}
          </div>
        )}

        {selectedIds.size > 0 && (
          <div className="inventory-bulk-bar">
            <span>{t('inventory.selected_count', { count: selectedIds.size })}</span>
            <ManagerPerm module="INVENTORY" action="edit">
              <button type="button" className="btn btn-outline btn-sm" onClick={bulkActivate}>
                {t('inventory.bulk_activate')}
              </button>
            </ManagerPerm>
            <ManagerPerm module="INVENTORY" action="edit">
              <button type="button" className="btn btn-outline btn-sm" onClick={bulkDeactivate}>
                {t('inventory.bulk_deactivate')}
              </button>
            </ManagerPerm>
            <ManagerPerm module="INVENTORY" action="delete">
              <button type="button" className="btn btn-outline btn-sm" style={{ borderColor: '#b91c1c', color: '#f87171' }} onClick={bulkDelete}>
                {t('inventory.bulk_delete')}
              </button>
            </ManagerPerm>
          </div>
        )}

        {loading && <p className="muted">{t('common.loading')}</p>}

        {!loading && totalFiltered === 0 && (
          <div className="inventory-empty">
            <i className="fa-solid fa-magnifying-glass inventory-empty-icon" aria-hidden />
            <h3>{t('inventory.no_results')}</h3>
            <button type="button" className="btn btn-primary btn-sm" onClick={clearSearchOnly}>
              {t('inventory.clear_search')}
            </button>
          </div>
        )}

        {!loading && totalFiltered > 0 && viewMode === 'table' && (
          <div className="inventory-table-wrap table-wrap">
            <table>
              <thead>
                <tr>
                  <th style={{ width: 44 }}>
                    <input
                      ref={headerSelectRef}
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={toggleSelectAllPage}
                      aria-label={t('inventory.select_all')}
                    />
                  </th>
                  <th>{t('inventory.columns.photo')}</th>
                  <th
                    className={`inventory-th-sort${sortColumn === 'name' ? ' is-sorted' : ''}`}
                    onClick={() => headerSort('name')}
                  >
                    {t('inventory.columns.name')}
                    {sortColumn === 'name' && <span className="inv-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                  </th>
                  <th
                    className={`inventory-th-sort${sortColumn === 'species' ? ' is-sorted' : ''}`}
                    onClick={() => headerSort('species')}
                  >
                    {t('inventory.columns.species')}
                    {sortColumn === 'species' && <span className="inv-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                  </th>
                  <th
                    className={`inventory-th-sort${sortColumn === 'price' ? ' is-sorted' : ''}`}
                    onClick={() => headerSort('price')}
                  >
                    {t('inventory.columns.price')}
                    {sortColumn === 'price' && <span className="inv-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                  </th>
                  <th
                    className={`inventory-th-sort${sortColumn === 'stock' ? ' is-sorted' : ''}`}
                    onClick={() => headerSort('stock')}
                  >
                    {t('inventory.columns.stock')}
                    {sortColumn === 'stock' && <span className="inv-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                  </th>
                  <th
                    className={`inventory-th-sort${sortColumn === 'active' ? ' is-sorted' : ''}`}
                    onClick={() => headerSort('active')}
                  >
                    {t('inventory.columns.active')}
                    {sortColumn === 'active' && <span className="inv-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                  </th>
                  <th style={{ width: 140 }}>{t('inventory.columns.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {paginatedRows.map((w) => (
                  <tr key={w.id} className="inventory-row" onClick={() => openRowDetail(w)}>
                    <td onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedIds.has(w.id)}
                        onChange={() => toggleId(w.id)}
                        aria-label={t('inventory.columns_select')}
                      />
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>{renderPhotoCell(w)}</td>
                    <td>{w.name}</td>
                    <td>{WOOD_LABEL[w.woodType] ?? w.woodType}</td>
                    <td>{catalogUnitPrice(w)}</td>
                    <td>{renderStockBadge(w)}</td>
                    <td>
                      {w.isActive ? (
                        <span className="badge badge-green">{t('inventory.yes')}</span>
                      ) : (
                        <span className="badge badge-gray">{t('inventory.no')}</span>
                      )}
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="inventory-actions">
                        <button
                          type="button"
                          className="btn-icon"
                          onClick={() => openViewNavigate(w)}
                          aria-label={t('inventory.view')}
                          title={t('inventory.view')}
                        >
                          <i className="fa-solid fa-eye" />
                        </button>
                        <ManagerPerm module="INVENTORY" action="edit">
                          <button
                            type="button"
                            className="btn-icon"
                            onClick={() => openEdit(w)}
                            aria-label={t('inventory.edit')}
                            title={t('inventory.edit')}
                          >
                            <i className="fa-solid fa-pen" />
                          </button>
                        </ManagerPerm>
                        <ManagerPerm module="INVENTORY" action="delete">
                          <button
                            type="button"
                            className="btn-icon btn-icon--danger"
                            onClick={() => openDelete(w)}
                            aria-label={t('inventory.delete')}
                            title={t('inventory.delete')}
                          >
                            <i className="fa-solid fa-trash" />
                          </button>
                        </ManagerPerm>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && totalFiltered > 0 && viewMode === 'grid' && (
          <div className="inventory-grid">
            {paginatedRows.map((w) => (
              <div
                key={w.id}
                className="inventory-card"
                onClick={() => openRowDetail(w)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openRowDetail(w);
                  }
                }}
              >
                <div className="inventory-card__check" onClick={(e) => e.stopPropagation()}>
                  <input type="checkbox" checked={selectedIds.has(w.id)} onChange={() => toggleId(w.id)} aria-label={t('inventory.columns_select')} />
                </div>
                <div className="inventory-card__media">
                  {w.photoUrl ? (
                    <img src={filePublicUrl(w.photoUrl)} alt="" />
                  ) : (
                    <div className="inventory-photo-placeholder" style={{ width: '100%', height: '100%', borderRadius: 0 }}>
                      <i className="fa-solid fa-tree" />
                    </div>
                  )}
                </div>
                <div className="inventory-card__body">
                  <h3 className="inventory-card__title">{w.name}</h3>
                  <div className="inventory-card__meta">{WOOD_LABEL[w.woodType] ?? w.woodType}</div>
                  <div className="inventory-card__badges">
                    <span className="badge badge-green">{catalogUnitPrice(w)}</span>
                    {renderStockBadge(w)}
                  </div>
                  <div className="inventory-card__actions" onClick={(e) => e.stopPropagation()}>
                    <button type="button" className="btn-icon" onClick={() => openViewNavigate(w)} aria-label={t('inventory.view')}>
                      <i className="fa-solid fa-eye" />
                    </button>
                    <ManagerPerm module="INVENTORY" action="edit">
                      <button type="button" className="btn-icon" onClick={() => openEdit(w)} aria-label={t('inventory.edit')}>
                        <i className="fa-solid fa-pen" />
                      </button>
                    </ManagerPerm>
                    <ManagerPerm module="INVENTORY" action="delete">
                      <button type="button" className="btn-icon btn-icon--danger" onClick={() => openDelete(w)} aria-label={t('inventory.delete')}>
                        <i className="fa-solid fa-trash" />
                      </button>
                    </ManagerPerm>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && totalFiltered > 0 && (
          <div
            className="inventory-pagination"
            role="navigation"
            aria-label={t('inventory.pagination_nav')}
            tabIndex={0}
            onKeyDown={onPaginationKeyDown}
          >
            <div className="inventory-page-size">
              <label htmlFor="inv-page-size">{t('inventory.items_per_page')}</label>
              <select
                id="inv-page-size"
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
              >
                {PAGE_SIZE_OPTIONS.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <span className="muted">
              {t('inventory.showing_range', { from: pageFrom, to: pageTo, total: totalFiltered })}
            </span>
            <div className="inventory-pagination-pages">
              <button
                type="button"
                disabled={page <= 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                aria-label={t('inventory.prev')}
              >
                «
              </button>
              {pageList.map((item, i) =>
                item === 'ellipsis' ? (
                  <span key={`e-${i}`} className="ellipsis">
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    className={item === page ? 'is-current' : ''}
                    onClick={() => setPage(item)}
                  >
                    {item + 1}
                  </button>
                ),
              )}
              <button
                type="button"
                disabled={totalPages <= 0 || page >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                aria-label={t('inventory.next')}
              >
                »
              </button>
            </div>
          </div>
        )}
      </div>

      {(modal === 'create' || modal === 'edit') && (
        <div className="modal-overlay open" style={{ zIndex: 400 }} onClick={closeModal}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()}>
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head">
              <h2>{modal === 'create' ? t('inventory.modalTitle') : t('inventory.editTitle')}</h2>
              <p>{t('inventory.subtitle')}</p>
            </div>
            <div className="inventory-modal__body">
              {err && (
                <div className="inventory-modal__error" role="alert" style={{ marginBottom: 12 }}>
                  {err}
                </div>
              )}
              <form onSubmit={modal === 'create' ? submitCreate : submitEdit}>
                {formFields}
                <div className="inventory-form-actions">
                  {modal === 'create' ? (
                    <ManagerPerm module="INVENTORY" action="add">
                      <button type="submit" className="btn btn-primary" disabled={submitting}>
                        {submitting ? (
                          <>
                            <i className="fa-solid fa-spinner fa-spin" aria-hidden style={{ marginRight: 8 }} />
                            {t('common.loading')}
                          </>
                        ) : (
                          t('inventory.create')
                        )}
                      </button>
                    </ManagerPerm>
                  ) : (
                    <ManagerPerm module="INVENTORY" action="edit">
                      <button type="submit" className="btn btn-primary" disabled={false}>
                        {t('inventory.save')}
                      </button>
                    </ManagerPerm>
                  )}
                  <button type="button" className="btn btn-outline" onClick={closeModal}>
                    {t('inventory.cancel')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {modal === 'view' && selected && (
        <InventoryProductDetailView key={selected.id} product={selected} onClose={closeModal} onEdit={openEdit} />
      )}

      {pendingDeactivate && (
        <div className="modal-overlay open" style={{ zIndex: 500 }} onClick={cancelPendingDeactivate}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head">
              <h2>{t('inventory.deactivate_pending_title')}</h2>
            </div>
            <div className="inventory-modal__body">
              {err && (
                <div className="inventory-modal__error" role="alert" style={{ marginBottom: 12 }}>
                  {err}
                </div>
              )}
              <p className="inventory-delete-hint">
                {pendingDeactivate.type === 'bulk'
                  ? t('inventory.deactivate_pending_bulk', { n: pendingDeactivate.count })
                  : t('inventory.deactivate_pending_body', { n: pendingDeactivate.count })}
              </p>
              <div className="inventory-modal__footer" style={{ border: 'none', marginTop: 0, paddingTop: 0 }}>
                <button type="button" className="btn btn-outline" onClick={cancelPendingDeactivate}>
                  {t('inventory.cancel')}
                </button>
                <ManagerPerm module="INVENTORY" action="edit">
                  <button type="button" className="btn btn-primary" onClick={confirmPendingDeactivate}>
                    {t('inventory.deactivate_confirm')}
                  </button>
                </ManagerPerm>
              </div>
            </div>
          </div>
        </div>
      )}

      {modal === 'delete' && selected && (
        <div className="modal-overlay open" style={{ zIndex: 400 }} onClick={closeModal}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head">
              <h2>{t('inventory.deleteTitle')}</h2>
            </div>
            <div className="inventory-modal__body">
              <p className="inventory-delete-hint">{t('inventory.deleteConfirm', { name: selected.name })}</p>
              <div className="inventory-modal__footer" style={{ border: 'none', marginTop: 0, paddingTop: 0 }}>
                <button type="button" className="btn btn-outline" onClick={closeModal}>
                  {t('inventory.cancel')}
                </button>
                <ManagerPerm module="INVENTORY" action="delete">
                  <button type="button" className="btn btn-primary" style={{ background: '#b91c1c', borderColor: '#b91c1c' }} onClick={confirmDelete}>
                    {t('inventory.delete')}
                  </button>
                </ManagerPerm>
              </div>
            </div>
          </div>
        </div>
      )}

      {photoLightbox && (
        <div
          className="inventory-photo-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={t('inventory.viewPhoto')}
          onClick={closePhotoLightbox}
        >
          <div className="inventory-photo-lightbox__inner" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="inventory-photo-lightbox__close"
              onClick={closePhotoLightbox}
              aria-label={t('inventory.close')}
            >
              ×
            </button>
            <img src={photoLightbox.src} alt={photoLightbox.label} />
            <div className="inventory-photo-lightbox__caption">{photoLightbox.label}</div>
          </div>
        </div>
      )}
    </>
  );
}
