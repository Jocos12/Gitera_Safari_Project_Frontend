import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import { WOOD_LABEL } from '@/constants/wood';
import type {
  DirectStockUpdatePayload,
  PreOrderSummaryResponse,
  RestockRequestResponse,
  SupplierStockAnalyticsResponse,
  StockBatchResponse,
  StockDashboardPayload,
  StockMovementSummaryDto,
  SupplierResponse,
  WoodProductResponse,
} from '@/api/types';
import { useI18n } from '@/i18n/I18nContext';
import { ManagerPerm } from '@/components/permissions/ManagerPerm';
import '@/styles/stock.css';
import '@/styles/inventory.css';
import {
  batchStatus,
  buildPageList,
  filterBatches,
  parseQty,
  sortBatches,
  toggleColumnSort,
  type BatchStockFilter,
  type SortColumn,
  type SortDir,
} from '@/pages/manager/stock/stockLogic';

const VIEW_LS = 'stock_view';
const CLIENT_FETCH_THRESHOLD = 500;
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

const defaultReceiveForm = () => ({
  woodProductId: '',
  supplierId: '',
  quantityReceived: '',
  receivedDate: new Date().toISOString().slice(0, 10),
  storageLocation: '',
  costPerUnit: '',
  notes: '',
  expiryDate: '',
});

type ModalMode = 'closed' | 'create' | 'view' | 'edit' | 'delete';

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
    case 'batch':
      return dir === 'asc' ? 'stock.sort_label_batch_az' : 'stock.sort_label_batch_za';
    case 'product':
      return dir === 'asc' ? 'stock.sort_label_product_az' : 'stock.sort_label_product_za';
    case 'supplier':
      return dir === 'asc' ? 'stock.sort_label_supplier_az' : 'stock.sort_label_supplier_za';
    case 'available':
      return dir === 'asc' ? 'stock.sort_label_available_low' : 'stock.sort_label_available_high';
    case 'location':
      return dir === 'asc' ? 'stock.sort_label_location_az' : 'stock.sort_label_location_za';
    case 'received':
      return dir === 'asc' ? 'stock.sort_label_received_old' : 'stock.sort_label_received_new';
    case 'cost':
      return dir === 'asc' ? 'stock.sort_label_cost_low' : 'stock.sort_label_cost_high';
    default:
      return 'stock.sort_label_batch_az';
  }
}

const SORT_PRESETS: { column: SortColumn; dir: SortDir }[] = [
  { column: 'batch', dir: 'asc' },
  { column: 'batch', dir: 'desc' },
  { column: 'product', dir: 'asc' },
  { column: 'supplier', dir: 'asc' },
  { column: 'available', dir: 'asc' },
  { column: 'available', dir: 'desc' },
  { column: 'location', dir: 'asc' },
  { column: 'received', dir: 'desc' },
  { column: 'received', dir: 'asc' },
  { column: 'cost', dir: 'asc' },
  { column: 'cost', dir: 'desc' },
];

async function fetchAllBatches(): Promise<StockBatchResponse[]> {
  const first = await api.listStockBatches({ page: 0, size: 1 });
  const total = first.totalElements;
  if (total === 0) return [];
  const batchSize = 500;
  const pages = Math.ceil(total / batchSize);
  const acc: StockBatchResponse[] = [];
  for (let p = 0; p < pages; p++) {
    const res = await api.listStockBatches({ page: p, size: batchSize });
    acc.push(...res.content);
  }
  return acc;
}

async function fetchAllWoodProducts(): Promise<WoodProductResponse[]> {
  const first = await api.listWoodProducts({ page: 0, size: 1 });
  const total = first.totalElements;
  if (total === 0) return [];
  const batchSize = 500;
  const pages = Math.ceil(total / batchSize);
  const acc: WoodProductResponse[] = [];
  for (let p = 0; p < pages; p++) {
    const res = await api.listWoodProducts({ page: p, size: batchSize });
    acc.push(...res.content);
  }
  return acc;
}

function formatMoney(v: string | number | null | undefined, locale: string): string {
  const n = Number(v);
  if (!Number.isFinite(n)) return '—';
  return new Intl.NumberFormat(locale === 'fr' ? 'fr-FR' : 'en-US', {
    style: 'currency',
    currency: 'RWF',
    currencyDisplay: 'narrowSymbol',
    maximumFractionDigits: 0,
  }).format(n);
}

function formatMovementDateDisplay(iso: string | null | undefined, locale: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 19).replace('T', ' ');
  return new Intl.DateTimeFormat(locale === 'fr-FR' ? 'fr-FR' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(d);
}

function movementTypeVariant(t: string): 'in' | 'out' | 'return' | 'other' {
  const u = t.toUpperCase();
  if (u === 'IN') return 'in';
  if (u === 'OUT') return 'out';
  if (u === 'RETURN') return 'return';
  return 'other';
}

function escapeHtml(value: unknown): string {
  return String(value ?? '—')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function printSupplierReceipt(batch: StockBatchResponse, locale: string, targetWindow?: Window | null) {
  const isFr = locale === 'fr';
  const total = Number(batch.quantityReceived ?? 0) * Number(batch.costPerUnit ?? 0);
  const money = Number.isFinite(total)
    ? new Intl.NumberFormat(isFr ? 'fr-FR' : 'en-US', {
        style: 'currency',
        currency: 'RWF',
        currencyDisplay: 'narrowSymbol',
        maximumFractionDigits: 0,
      }).format(total)
    : '—';
  const w = targetWindow ?? window.open('', '_blank', 'width=760,height=900');
  if (!w) return;
  w.document.write(`
    <!doctype html>
    <html>
      <head>
        <title>${isFr ? 'Recu fournisseur' : 'Supplier receipt'} ${escapeHtml(batch.batchNumber)}</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 32px; color: #12301f; }
          .header { border-bottom: 3px solid #166534; padding-bottom: 14px; margin-bottom: 22px; }
          h1 { margin: 0; font-size: 24px; }
          .muted { color: #64748b; font-size: 13px; }
          table { width: 100%; border-collapse: collapse; margin-top: 18px; }
          td, th { border: 1px solid #d1d5db; padding: 10px; text-align: left; }
          th { background: #f0fdf4; }
          .total { margin-top: 18px; font-size: 18px; font-weight: 800; text-align: right; }
          .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 48px; margin-top: 70px; }
          .line { border-top: 1px solid #111827; padding-top: 8px; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>GITERA SAFARI Ltd - TimberTrace IT</h1>
          <div class="muted">${isFr ? 'Recu de reception fournisseur' : 'Supplier goods receipt'}</div>
        </div>
        <p><strong>${isFr ? 'Recu no' : 'Receipt #'}</strong>: ${escapeHtml(batch.batchNumber)}</p>
        <p><strong>${isFr ? 'Date' : 'Date'}</strong>: ${escapeHtml(batch.receivedDate)}</p>
        <table>
          <tr><th>${isFr ? 'Fournisseur' : 'Supplier'}</th><td>${escapeHtml(batch.supplierName ?? batch.supplierId)}</td></tr>
          <tr><th>${isFr ? 'Produit' : 'Product'}</th><td>${escapeHtml(batch.woodProductName ?? batch.woodProductId)}</td></tr>
          <tr><th>${isFr ? 'Quantite amenee' : 'Quantity supplied'}</th><td>${escapeHtml(batch.quantityReceived)}</td></tr>
          <tr><th>${isFr ? 'Cout unitaire' : 'Unit cost'}</th><td>${escapeHtml(batch.costPerUnit)}</td></tr>
          <tr><th>${isFr ? 'Emplacement' : 'Storage location'}</th><td>${escapeHtml(batch.storageLocation)}</td></tr>
          <tr><th>${isFr ? 'Notes' : 'Notes'}</th><td>${escapeHtml(batch.notes)}</td></tr>
        </table>
        <div class="total">${isFr ? 'Total estime' : 'Estimated total'}: ${escapeHtml(money)}</div>
        <div class="signatures">
          <div class="line">${isFr ? 'Signature fournisseur' : 'Supplier signature'}</div>
          <div class="line">${isFr ? 'Reception par GITERA SAFARI' : 'Received by GITERA SAFARI'}</div>
        </div>
        <script>window.print();</script>
      </body>
    </html>
  `);
  w.document.close();
}

export function StockPage() {
  const { t, locale } = useI18n();
  const loc = locale === 'fr' ? 'fr-FR' : 'en-US';

  const [tab, setTab] = useState<'list' | 'receive'>('list');
  const [allBatches, setAllBatches] = useState<StockBatchResponse[]>([]);
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [dash, setDash] = useState<StockDashboardPayload | null>(null);
  const [preOrderSummary, setPreOrderSummary] = useState<PreOrderSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [toast, setToast] = useState('');

  const [products, setProducts] = useState<WoodProductResponse[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierResponse[]>([]);

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const [statusFilter, setStatusFilter] = useState<BatchStockFilter>('all');
  const [locationFilter, setLocationFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');

  const [sortColumn, setSortColumn] = useState<SortColumn>('batch');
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

  const sortDetailsRef = useRef<HTMLDetailsElement>(null);

  const [modal, setModal] = useState<ModalMode>('closed');
  const [selectedBatch, setSelectedBatch] = useState<StockBatchResponse | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState({
    storageLocation: '',
    notes: '',
    expiryDate: '',
    costPerUnit: '',
  });

  const [form, setForm] = useState(defaultReceiveForm);
  const [ruptureOpen, setRuptureOpen] = useState(false);
  const [ruptureSearch, setRuptureSearch] = useState('');
  const [selectedRuptureIds, setSelectedRuptureIds] = useState<number[]>([]);
  const [ruptureSupplierId, setRuptureSupplierId] = useState('');
  const [ruptureRequestedQty, setRuptureRequestedQty] = useState<Record<number, string>>({});
  const [ruptureDesiredDate, setRuptureDesiredDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });
  const [rupturePriority, setRupturePriority] = useState<'NORMALE' | 'URGENTE' | 'CRITIQUE'>('NORMALE');
  const [ruptureNotes, setRuptureNotes] = useState('');
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [draftRows, setDraftRows] = useState<RestockRequestResponse[]>([]);
  const [supplierStatsOpen, setSupplierStatsOpen] = useState(false);
  const [supplierStats, setSupplierStats] = useState<SupplierStockAnalyticsResponse | null>(null);
  const isFr = locale === 'fr';

  const load = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const [batches, dashboard, preSum, drafts] = await Promise.all([
        fetchAllBatches(),
        api.stockDashboard(),
        api.managerPreOrdersSummary().catch(() => null),
        api.listRestockDrafts().catch(() => [] as RestockRequestResponse[]),
      ]);
      setAllBatches(batches);
      setCatalogTotal(batches.length);
      setDash(dashboard);
      setPreOrderSummary(preSum);
      setDraftRows(drafts);
    } catch (e) {
      setErr(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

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

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(''), 3500);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [p, s] = await Promise.all([fetchAllWoodProducts(), api.listSuppliers(0, 500)]);
        if (!cancelled) {
          setProducts(p);
          setSuppliers(s.content);
        }
      } catch {
        /* ignore — receive form still works with manual IDs */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredSorted = useMemo(() => {
    const filteredBase = filterBatches(allBatches, {
      search: debouncedSearch,
      status: statusFilter,
      location: locationFilter,
    });
    const filtered =
      supplierFilter.trim() === ''
        ? filteredBase
        : filteredBase.filter((b) =>
            String(b.supplierName ?? b.supplierId ?? '')
              .toLowerCase()
              .includes(supplierFilter.trim().toLowerCase()),
          );
    return sortBatches(filtered, sortColumn, sortDir);
  }, [allBatches, debouncedSearch, statusFilter, locationFilter, supplierFilter, sortColumn, sortDir]);

  const totalFiltered = filteredSorted.length;
  const totalPages = totalFiltered === 0 ? 0 : Math.ceil(totalFiltered / pageSize);

  useEffect(() => {
    setPage(0);
  }, [debouncedSearch, statusFilter, locationFilter, supplierFilter, sortColumn, sortDir, pageSize]);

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
    locationFilter.trim().length > 0 ||
    supplierFilter.trim().length > 0;

  function clearAllFilters() {
    setSearchInput('');
    setStatusFilter('all');
    setLocationFilter('');
    setSupplierFilter('');
    setSortColumn('batch');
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

  function applyPreset(preset: { column: SortColumn; dir: SortDir }) {
    setSortColumn(preset.column);
    setSortDir(preset.dir);
    sortDetailsRef.current?.removeAttribute('open');
  }

  function closeModal() {
    setModal('closed');
    setSelectedBatch(null);
    setEditingId(null);
  }

  function openCreate() {
    setForm(defaultReceiveForm());
    setErr('');
    setModal('create');
  }

  function openView(b: StockBatchResponse) {
    setSelectedBatch(b);
    setModal('view');
  }

  function openEdit(b: StockBatchResponse) {
    setEditingId(b.id);
    setSelectedBatch(b);
    setEditForm({
      storageLocation: b.storageLocation ?? '',
      notes: b.notes ?? '',
      expiryDate: b.expiryDate ? String(b.expiryDate).slice(0, 10) : '',
      costPerUnit: b.costPerUnit != null ? String(b.costPerUnit) : '',
    });
    setErr('');
    setModal('edit');
  }

  function openDelete(b: StockBatchResponse) {
    setSelectedBatch(b);
    setModal('delete');
  }

  async function submitEdit(e: React.FormEvent) {
    e.preventDefault();
    if (editingId == null) return;
    setErr('');
    try {
      await api.updateStockBatch(editingId, {
        storageLocation: editForm.storageLocation,
        notes: editForm.notes,
        expiryDate: editForm.expiryDate || undefined,
        costPerUnit: Number(editForm.costPerUnit),
      });
      closeModal();
      load();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  async function confirmDelete() {
    if (!selectedBatch) return;
    setErr('');
    try {
      await api.deleteStockBatch(selectedBatch.id);
      closeModal();
      load();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  async function receive(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    const qty = Number(form.quantityReceived);
    if (!Number.isFinite(qty) || qty <= 0) {
      setErr(isFr ? 'La quantite doit etre un nombre valide superieur a 0.' : 'Quantity must be a valid number greater than 0.');
      return;
    }
    const cost = Number(form.costPerUnit);
    if (!Number.isFinite(cost) || cost <= 0) {
      setErr(isFr ? 'Le cout par unite doit etre un nombre valide.' : 'Cost / unit must be a valid number.');
      return;
    }
    try {
      const saved = await api.receiveStockBatch({
        woodProductId: Number(form.woodProductId),
        supplierId: Number(form.supplierId),
        quantityReceived: String(qty),
        receivedDate: form.receivedDate,
        storageLocation: form.storageLocation,
        costPerUnit: String(cost),
        notes: form.notes || undefined,
        expiryDate: form.expiryDate || undefined,
      });
      closeModal();
      setTab('list');
      setForm(defaultReceiveForm());
      setToast(
        isFr
          ? `Reception enregistree (${saved.batchNumber ?? 'lot'}).`
          : `Receipt saved (${saved.batchNumber ?? 'batch'}).`,
      );
      load();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  function renderStatusBadge(b: StockBatchResponse) {
    const st = batchStatus(b);
    if (st === 'OUT') {
      return <span className="stock-status-badge stock-status-badge--out">{t('stock.status_out')}</span>;
    }
    if (st === 'LOW') {
      return <span className="stock-status-badge stock-status-badge--low">{t('stock.status_low')}</span>;
    }
    return <span className="stock-status-badge stock-status-badge--ok">{t('stock.status_ok')}</span>;
  }

  const sortLabelKey = getSortLabelKey(sortColumn, sortDir);
  const pageList = totalPages > 0 ? buildPageList(page, totalPages) : [];
  const serverSideMode = catalogTotal > CLIENT_FETCH_THRESHOLD;

  const speciesEntries = useMemo(() => {
    const raw = dash?.stockByType;
    if (!raw || typeof raw !== 'object') return [] as [string, number][];
    return Object.entries(raw).map(([k, v]) => [k, Number(v)] as [string, number]);
  }, [dash]);

  const sortedSpecies = useMemo(() => {
    return [...speciesEntries].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [speciesEntries]);

  const movements = useMemo(() => {
    const m = dash?.recentMovements;
    return Array.isArray(m) ? (m as StockMovementSummaryDto[]) : [];
  }, [dash]);
  const ruptureRows = useMemo(() => allBatches.filter((b) => batchStatus(b) === 'OUT'), [allBatches]);
  const ruptureCount = ruptureRows.length;
  const ruptureSelectedRows = ruptureRows.filter((b) => selectedRuptureIds.includes(b.id));
  const ruptureOptions = ruptureRows.filter((b) => {
    if (selectedRuptureIds.includes(b.id)) return false;
    const q = ruptureSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      String(b.batchNumber ?? '').toLowerCase().includes(q) ||
      String(b.woodProductName ?? b.woodProductId ?? '').toLowerCase().includes(q) ||
      String(b.supplierName ?? b.supplierId ?? '').toLowerCase().includes(q)
    );
  });

  async function submitRestock(mode: 'draft' | 'send') {
    if (selectedRuptureIds.length === 0) {
      setErr(isFr ? 'Selectionnez au moins un lot en rupture.' : 'Select at least one out-of-stock batch.');
      return;
    }
    const supplierId = Number(ruptureSupplierId);
    if (!Number.isFinite(supplierId) || supplierId <= 0) {
      setErr(isFr ? 'Selectionnez un fournisseur.' : 'Select supplier.');
      return;
    }
    if (mode === 'send') {
      const supplier = suppliers.find((s) => s.id === supplierId);
      const email = (supplier?.email ?? '').trim();
      if (!email) {
        setErr(
          isFr
            ? 'Ce fournisseur n\'a pas d\'adresse e-mail. Ajoutez un e-mail dans la fiche fournisseur.'
            : 'This supplier has no email address. Add an email in the supplier profile.',
        );
        return;
      }
    }
    if (!ruptureDesiredDate) {
      setErr(isFr ? 'Indiquez la date de livraison souhaitee.' : 'Enter the requested delivery date.');
      return;
    }
    const items = selectedRuptureIds.map((id) => ({
      stockBatchId: id,
      requestedQuantity: Number(ruptureRequestedQty[id] || '0'),
    }));
    if (items.some((x) => !Number.isFinite(x.requestedQuantity) || x.requestedQuantity <= 0)) {
      setErr(
        isFr
          ? 'La quantite demandee doit etre > 0 pour chaque lot.'
          : 'Requested quantity must be > 0 for each selected batch.',
      );
      return;
    }
    setErr('');
    try {
      const payload = {
        supplierId,
        priority: rupturePriority,
        requestedDeliveryDate: ruptureDesiredDate,
        notes: ruptureNotes.trim() || undefined,
        items,
      };
      if (mode === 'send') {
        await api.createRestockAndSend(payload);
        const supplier = suppliers.find((s) => s.id === supplierId);
        setToast(
          isFr
            ? `Demande envoyee par e-mail a ${supplier?.name ?? 'le fournisseur'}.`
            : `Request emailed to ${supplier?.name ?? 'supplier'}.`,
        );
      } else {
        await api.createRestockDraft(payload);
        setToast(isFr ? 'Demande de reapprovisionnement en brouillon enregistree.' : 'Restock request saved as draft.');
      }
      setRuptureOpen(false);
      setSelectedRuptureIds([]);
      setRuptureRequestedQty({});
      setRuptureNotes('');
      load();
    } catch (e) {
      setErr(apiErrorMessage(e));
    }
  }

  async function loadDrafts() {
    try {
      const rows = await api.listRestockDrafts();
      setDraftRows(rows);
    } catch (e) {
      setErr(apiErrorMessage(e));
    }
  }

  async function runDirectStockUpdate(ids: number[], requestedQtyByBatch: Record<number, string>) {
    if (ids.length === 0) {
      setErr(isFr ? 'Aucun lot selectionne.' : 'No selected batch.');
      return;
    }
    const supplierId = Number(ruptureSupplierId);
    const items: DirectStockUpdatePayload['items'] = ids.map((id) => ({
      stockBatchId: id,
      newQuantity: Number(requestedQtyByBatch[id] || '0'),
      supplierId: Number.isFinite(supplierId) && supplierId > 0 ? supplierId : undefined,
      notes: ruptureNotes.trim() || undefined,
    }));
    if (items.some((x) => !Number.isFinite(x.newQuantity) || x.newQuantity < 0)) {
      setErr(isFr ? 'Quantite invalide.' : 'Invalid quantity.');
      return;
    }
    try {
      const res = await api.directStockUpdate({ items });
      // Instant local sync for visible available quantities before full reload.
      setAllBatches((prev) =>
        prev.map((b) => {
          const hit = res.updatedBatches.find((u) => u.batchNumber === b.batchNumber);
          return hit ? { ...b, quantityAvailable: hit.quantityAfter } : b;
        }),
      );
      setToast(
        isFr
          ? `Stock mis a jour (${res.updatedBatches.length} lot(s)).`
          : `Stock updated (${res.updatedBatches.length} batch(es)).`,
      );
      await load();
      setRuptureOpen(false);
      setDraftsOpen(false);
    } catch (e) {
      setErr(apiErrorMessage(e));
    }
  }

  /** Matches the batches table: value = Σ (qty available × cost per unit); low = batches in LOW status. */
  const warehouseKpi = useMemo(() => {
    let totalStockValue = 0;
    let lowStockItems = 0;
    const totalItems = allBatches.length;
    for (const b of allBatches) {
      const q = parseQty(b.quantityAvailable);
      const c = Number(b.costPerUnit);
      if (Number.isFinite(c)) totalStockValue += q * c;
      if (batchStatus(b) === 'LOW') lowStockItems++;
    }
    return { totalStockValue, totalItems, lowStockItems };
  }, [allBatches]);

  return (
    <>
      <div className="page-header stock-page-header">
        <div className="page-title">
          <h1>{t('stock.title')}</h1>
          <p>{t('stock.subtitle')}</p>
        </div>
        <div className="stock-header-actions">
          <div className="stock-tab-toggle" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'list'} aria-pressed={tab === 'list'} onClick={() => setTab('list')}>
              {t('stock.batches')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'receive'}
              aria-pressed={tab === 'receive'}
              onClick={() => setTab('receive')}
            >
              {t('stock.receive')}
            </button>
          </div>
          {tab === 'list' && (
            <>
              <div className="stock-view-toggle" role="group" aria-label={t('stock.view_table')}>
                <button type="button" aria-pressed={viewMode === 'table'} title={t('stock.view_table')} onClick={() => setViewMode('table')}>
                  <i className="fa-solid fa-table-cells" aria-hidden />
                </button>
                <button type="button" aria-pressed={viewMode === 'grid'} title={t('stock.view_grid')} onClick={() => setViewMode('grid')}>
                  <i className="fa-solid fa-border-all" aria-hidden />
                </button>
              </div>
              <details ref={sortDetailsRef} className="stock-sort-details">
                <summary>
                  <span>
                    {t('stock.sort_by')}: {t(sortLabelKey)}
                  </span>
                  <i className="fa-solid fa-chevron-down" aria-hidden style={{ fontSize: 12 }} />
                </summary>
                <div className="stock-sort-panel" role="menu">
                  {SORT_PRESETS.map((preset) => {
                    const key = getSortLabelKey(preset.column, preset.dir);
                    const isActive = sortColumn === preset.column && sortDir === preset.dir;
                    return (
                      <button
                        key={`${preset.column}-${preset.dir}`}
                        type="button"
                        role="menuitem"
                        className={`stock-sort-option${isActive ? ' is-active' : ''}`}
                        onClick={() => applyPreset(preset)}
                      >
                        {isActive ? <i className="fa-solid fa-check" style={{ width: 18 }} /> : <span style={{ width: 18, display: 'inline-block' }} />}
                        {t(key)}
                      </button>
                    );
                  })}
                </div>
              </details>
              <ManagerPerm module="STOCK" action="add">
                <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
                  <i className="fa-solid fa-plus" /> {t('stock.new_batch')}
                </button>
              </ManagerPerm>
              <ManagerPerm module="STOCK" action="edit">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    void loadDrafts();
                    setDraftsOpen(true);
                  }}
                >
                  <i className="fa-regular fa-folder-open" /> {isFr ? 'Brouillons Rupture' : 'Out-of-Stock Drafts'} ({draftRows.length})
                </button>
              </ManagerPerm>
              <ManagerPerm module="STOCK" action="edit">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  style={{ borderColor: '#dc2626', color: '#dc2626' }}
                  onClick={() => {
                    setSelectedRuptureIds([]);
                    setRuptureSupplierId('');
                    setRuptureRequestedQty({});
                    setRuptureNotes('');
                    setRuptureOpen(true);
                  }}
                >
                  <i className="fa-solid fa-triangle-exclamation" /> {(isFr ? 'Gerer les Ruptures' : 'Manage Out-of-Stock')} ({ruptureCount})
                </button>
              </ManagerPerm>
            </>
          )}
        </div>
      </div>

      {toast && (
        <p style={{ color: '#166534', fontWeight: 600 }} role="status">
          {toast}
        </p>
      )}
      {/* Page-level load error only (shown when no modal is open) */}
      {err && modal === 'closed' && !ruptureOpen && !draftsOpen && !supplierStatsOpen && (
        <div className="inventory-modal__error stock-error-box" role="alert">
          {err}
        </div>
      )}

      {tab === 'list' && !loading && (
        <div className="stock-dashboard card" style={{ marginBottom: 16 }}>
          <div className="stock-dashboard__head">
            <div>
              <h2 className="stock-dashboard__title">{t('stock.warehouseSummary')}</h2>
              <p className="stock-dashboard__subtitle muted">{t('stock.dashboard_subtitle')}</p>
            </div>
          </div>

          <div className="stock-kpi-grid stock-kpi-grid--hero">
            <div className="stock-kpi-card stock-kpi-card--accent">
              <p className="stock-kpi-card__label">{t('stock.kpi_total_value')}</p>
              <p className="stock-kpi-card__value">{formatMoney(warehouseKpi.totalStockValue, loc)}</p>
            </div>
            <div className="stock-kpi-card">
              <p className="stock-kpi-card__label">{t('stock.kpi_total_batches')}</p>
              <p className="stock-kpi-card__value">{warehouseKpi.totalItems}</p>
            </div>
            <div className="stock-kpi-card">
              <p className="stock-kpi-card__label">{t('stock.kpi_low_batches')}</p>
              <p className="stock-kpi-card__value">{warehouseKpi.lowStockItems}</p>
            </div>
          </div>

          {preOrderSummary != null && preOrderSummary.totalPendingPreOrders > 0 && (
            <Link to="/app/pre-orders" className="stock-preorders-strip">
              <div className="stock-preorders-strip__icon" aria-hidden>
                <i className="fa-solid fa-clock-rotate-left" />
              </div>
              <div className="stock-preorders-strip__body">
                <span className="stock-preorders-strip__title">{t('stock.dashboard_preorders_title')}</span>
                <span className="stock-preorders-strip__meta">
                  {t('stock.dashboard_preorders_counts', {
                    total: preOrderSummary.totalPendingPreOrders,
                    pre: preOrderSummary.preOrderCount,
                    awaiting: preOrderSummary.awaitingStockCount,
                  })}
                </span>
              </div>
              <span className="stock-preorders-strip__cta">
                {t('stock.dashboard_preorders_cta')} <i className="fa-solid fa-arrow-right" />
              </span>
            </Link>
          )}

          <div className="stock-dashboard-split">
            <section className="stock-panel stock-panel--species" aria-labelledby="stock-species-heading">
              <div className="stock-panel__head">
                <h3 id="stock-species-heading" className="stock-panel__title">
                  <i className="fa-solid fa-tree stock-panel__title-icon" aria-hidden />
                  {t('stock.species_breakdown')}
                </h3>
                <p className="stock-panel__hint muted">{t('stock.species_panel_hint')}</p>
              </div>
              {sortedSpecies.length === 0 ? (
                <p className="muted stock-panel__empty">{t('stock.species_empty')}</p>
              ) : (
                <div className="stock-species-cards">
                  {sortedSpecies.map(([wt, qty]) => {
                    const label = WOOD_LABEL[wt] ?? wt;
                    const isOut = qty <= 0;
                    return (
                      <div
                        key={wt}
                        className={`stock-species-card${isOut ? ' stock-species-card--out' : ''}`}
                      >
                        <div className="stock-species-card__top">
                          <span className="stock-species-card__name">{label}</span>
                          {isOut && (
                            <span className="stock-species-card__badge">{t('stock.filter_status_out')}</span>
                          )}
                        </div>
                        <div className="stock-species-card__qty" title={`${label}: ${qty}`}>
                          {Number.isInteger(qty) ? qty : qty.toFixed(2)}
                          <span className="stock-species-card__unit">{t('stock.species_qty_unit')}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="stock-panel stock-panel--movements" aria-labelledby="stock-movements-heading">
              <div className="stock-panel__head">
                <h3 id="stock-movements-heading" className="stock-panel__title">
                  <i className="fa-solid fa-arrow-right-arrow-left stock-panel__title-icon" aria-hidden />
                  {t('stock.recent_movements')}
                </h3>
                <p className="stock-panel__hint muted">{t('stock.movements_panel_hint')}</p>
              </div>
              {movements.length === 0 ? (
                <p className="muted stock-panel__empty">{t('stock.no_movements')}</p>
              ) : (
                <ul className="stock-movement-list">
                  {movements.map((m) => {
                    const variant = movementTypeVariant(m.movementType ?? '');
                    const qtyStr = m.quantity != null ? String(m.quantity) : '—';
                    const when = formatMovementDateDisplay(m.movementDate ?? null, loc);
                    return (
                      <li key={m.id} className={`stock-movement-item stock-movement-item--${variant}`}>
                        <div className="stock-movement-item__rail" aria-hidden />
                        <div className="stock-movement-item__main">
                          <div className="stock-movement-item__row1">
                            <span className={`stock-move-type stock-move-type--${variant}`}>{m.movementType}</span>
                            <span className="stock-movement-item__qty">
                              {t('stock.movement_qty_label')}: <strong>{qtyStr}</strong>
                            </span>
                          </div>
                          <div className="stock-movement-item__row2">
                            {m.woodProductName && (
                              <span className="stock-movement-item__product">{m.woodProductName}</span>
                            )}
                            {m.batchNumber && (
                              <span className="stock-movement-item__batch muted">
                                {t('stock.batch')}: {m.batchNumber}
                              </span>
                            )}
                          </div>
                          {(m.reason || m.referenceNumber) && (
                            <p className="stock-movement-item__reason muted" title={m.reason ?? ''}>
                              {m.referenceNumber && (
                                <span className="stock-movement-item__ref">{m.referenceNumber}</span>
                              )}
                              {m.referenceNumber && m.reason ? ' · ' : null}
                              {m.reason}
                            </p>
                          )}
                          <time className="stock-movement-item__time" dateTime={m.movementDate ?? undefined}>
                            {when}
                          </time>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {tab === 'list' && serverSideMode && <p className="stock-catalog-hint">{t('stock.large_catalog_hint')}</p>}

      {tab === 'list' && (
        <div className="card">
          <div className="stock-search-wrap">
            <i className="fa-solid fa-magnifying-glass stock-search-icon" aria-hidden />
            <input
              className="stock-search-input"
              type="search"
              placeholder={t('stock.search_placeholder')}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              aria-label={t('stock.search_placeholder')}
            />
            {searchInput.trim() !== '' && (
              <button type="button" className="stock-search-clear" onClick={clearSearchOnly} aria-label={t('stock.clear_search')}>
                ×
              </button>
            )}
          </div>
          <p className="stock-results-meta">{t('stock.showing_results', { shown: totalFiltered, total: catalogTotal })}</p>

          <div className="stock-filter-row">
            <div className="stock-filter-group">
              <label>{t('stock.filter_status')}</label>
              <select className="stock-filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as BatchStockFilter)}>
                <option value="all">{t('stock.filter_status_all')}</option>
                <option value="ok">{t('stock.filter_status_ok')}</option>
                <option value="low">{t('stock.filter_status_low')}</option>
                <option value="out">{t('stock.filter_status_out')}</option>
              </select>
            </div>
            <div className="stock-filter-group">
              <label>{t('stock.filter_location')}</label>
              <input
                className="stock-filter-input"
                type="search"
                placeholder={t('stock.filter_location_placeholder')}
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
              />
            </div>
            <div className="stock-filter-group">
              <label>{isFr ? 'Supplier contains' : 'Supplier contains'}</label>
              <input
                className="stock-filter-input"
                type="search"
                placeholder={isFr ? 'Filtrer par fournisseur...' : 'Filter by supplier...'}
                value={supplierFilter}
                onChange={(e) => setSupplierFilter(e.target.value)}
              />
            </div>
            <div className="stock-filter-group" style={{ justifyContent: 'flex-end' }}>
              <label>&nbsp;</label>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={async () => {
                  try {
                    const stats = await api.supplierStockAnalytics();
                    setSupplierStats(stats);
                    setSupplierStatsOpen(true);
                  } catch (e) {
                    setErr(apiErrorMessage(e));
                  }
                }}
              >
                <i className="fa-solid fa-chart-simple" /> {isFr ? 'Stats fournisseurs' : 'Supplier stats'}
              </button>
            </div>
            {hasActiveFilters && (
              <button type="button" className="stock-clear-filters" onClick={clearAllFilters}>
                {t('stock.clear_filters')}
              </button>
            )}
          </div>

          {loading && <p className="muted">{t('common.loading')}</p>}

          {!loading && totalFiltered === 0 && (
            <div className="stock-empty">
              <i className="fa-solid fa-magnifying-glass" style={{ fontSize: 40, opacity: 0.5 }} aria-hidden />
              <h3 style={{ margin: 0 }}>{t('stock.no_results')}</h3>
              <button type="button" className="btn btn-primary btn-sm" onClick={clearSearchOnly}>
                {t('stock.clear_search')}
              </button>
            </div>
          )}

          {!loading && totalFiltered > 0 && viewMode === 'table' && (
            <div className="stock-table-wrap table-wrap">
              <table>
                <thead>
                  <tr>
                    <th
                      className={`stock-th-sort${sortColumn === 'batch' ? ' is-sorted' : ''}`}
                      onClick={() => headerSort('batch')}
                    >
                      {t('stock.batch')}
                      {sortColumn === 'batch' && <span className="stock-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                    </th>
                    <th
                      className={`stock-th-sort${sortColumn === 'product' ? ' is-sorted' : ''}`}
                      onClick={() => headerSort('product')}
                    >
                      {t('stock.product')}
                      {sortColumn === 'product' && <span className="stock-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                    </th>
                    <th
                      className={`stock-th-sort${sortColumn === 'supplier' ? ' is-sorted' : ''}`}
                      onClick={() => headerSort('supplier')}
                    >
                      {t('stock.supplier')}
                      {sortColumn === 'supplier' && <span className="stock-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                    </th>
                    <th
                      className={`stock-th-sort${sortColumn === 'available' ? ' is-sorted' : ''}`}
                      onClick={() => headerSort('available')}
                    >
                      {t('stock.available')}
                      {sortColumn === 'available' && <span className="stock-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                    </th>
                    <th
                      className={`stock-th-sort${sortColumn === 'location' ? ' is-sorted' : ''}`}
                      onClick={() => headerSort('location')}
                    >
                      {t('stock.location')}
                      {sortColumn === 'location' && <span className="stock-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                    </th>
                    <th
                      className={`stock-th-sort${sortColumn === 'received' ? ' is-sorted' : ''}`}
                      onClick={() => headerSort('received')}
                    >
                      {t('stock.received')}
                      {sortColumn === 'received' && <span className="stock-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                    </th>
                    <th
                      className={`stock-th-sort${sortColumn === 'cost' ? ' is-sorted' : ''}`}
                      onClick={() => headerSort('cost')}
                    >
                      {t('stock.cost')}
                      {sortColumn === 'cost' && <span className="stock-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                    </th>
                    <th>{t('stock.status')}</th>
                    <th style={{ width: 140 }}>{t('stock.columns_actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedRows.map((b) => (
                    <tr key={b.id} className="stock-row" onClick={() => openView(b)}>
                      <td>{b.batchNumber}</td>
                      <td>{b.woodProductName ?? b.woodProductId}</td>
                      <td>{b.supplierName ?? b.supplierId ?? '—'}</td>
                      <td>{b.quantityAvailable}</td>
                      <td>{b.storageLocation ?? '—'}</td>
                      <td>{b.receivedDate ?? '—'}</td>
                      <td>{b.costPerUnit ?? '—'}</td>
                      <td>{renderStatusBadge(b)}</td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <div className="inventory-actions">
                          <button
                            type="button"
                            className="btn-icon"
                            onClick={() => openView(b)}
                            aria-label={t('stock.view')}
                            title={t('stock.view')}
                          >
                            <i className="fa-solid fa-eye" />
                          </button>
                          <button
                            type="button"
                            className="btn-icon"
                            onClick={() => openEdit(b)}
                            aria-label={t('stock.edit')}
                            title={t('stock.edit')}
                          >
                            <i className="fa-solid fa-pen" />
                          </button>
                          <button
                            type="button"
                            className="btn-icon btn-icon--danger"
                            onClick={() => openDelete(b)}
                            aria-label={t('stock.delete')}
                            title={t('stock.delete')}
                          >
                            <i className="fa-solid fa-trash" />
                          </button>
                          {batchStatus(b) === 'OUT' && (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              style={{ borderColor: '#dc2626', color: '#dc2626', marginLeft: 6, padding: '4px 8px' }}
                              onClick={() => {
                                setSelectedRuptureIds([b.id]);
                                setRuptureSupplierId(b.supplierId != null ? String(b.supplierId) : '');
                                setRuptureRequestedQty({ [b.id]: '1' });
                                setRuptureOpen(true);
                              }}
                            >
                              {isFr ? 'Reappro' : 'Restock'}
                            </button>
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
            <div className="stock-grid">
              {paginatedRows.map((b) => (
                <div key={b.id} className="stock-card" onClick={() => openView(b)} role="presentation">
                  <h3 className="stock-card__title">{b.batchNumber}</h3>
                  <div className="stock-card__meta">{b.woodProductName ?? b.woodProductId}</div>
                  <div className="stock-card__meta">
                    {b.supplierName ?? b.supplierId ?? '—'} · {b.storageLocation ?? '—'}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <span className="badge badge-green">
                      {t('stock.available')}: {b.quantityAvailable}
                    </span>
                    {renderStatusBadge(b)}
                  </div>
                  <div className="inventory-actions" style={{ marginTop: 8 }} onClick={(e) => e.stopPropagation()}>
                    <button type="button" className="btn-icon" onClick={() => openView(b)} aria-label={t('stock.view')}>
                      <i className="fa-solid fa-eye" />
                    </button>
                    <button type="button" className="btn-icon" onClick={() => openEdit(b)} aria-label={t('stock.edit')}>
                      <i className="fa-solid fa-pen" />
                    </button>
                    <button type="button" className="btn-icon btn-icon--danger" onClick={() => openDelete(b)} aria-label={t('stock.delete')}>
                      <i className="fa-solid fa-trash" />
                    </button>
                    {batchStatus(b) === 'OUT' && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        style={{ borderColor: '#dc2626', color: '#dc2626', marginLeft: 6, padding: '4px 8px' }}
                        onClick={() => {
                          setSelectedRuptureIds([b.id]);
                          setRuptureSupplierId(b.supplierId != null ? String(b.supplierId) : '');
                          setRuptureRequestedQty({ [b.id]: '1' });
                          setRuptureOpen(true);
                        }}
                      >
                        {isFr ? 'Reappro' : 'Restock'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {!loading && totalFiltered > 0 && (
            <div className="stock-pagination" role="navigation" aria-label={t('stock.pagination_nav')} tabIndex={0}>
              <div className="stock-page-size">
                <label htmlFor="stock-page-size">{t('stock.items_per_page')}</label>
                <select id="stock-page-size" value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))}>
                  {PAGE_SIZE_OPTIONS.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <span className="muted">{t('stock.showing_range', { from: pageFrom, to: pageTo, total: totalFiltered })}</span>
              <div className="stock-pagination-pages">
                <button type="button" disabled={page <= 0} onClick={() => setPage((p) => Math.max(0, p - 1))} aria-label={t('stock.prev')}>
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
                  aria-label={t('stock.next')}
                >
                  »
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'receive' && (
        <div className="card stock-receive-card">
          <form onSubmit={receive}>
            <div className="form-grid">
              <div className="form-group">
                <label>{t('stock.receiveForm.woodProductId')}</label>
                <select
                  value={form.woodProductId}
                  onChange={(e) => setForm((f) => ({ ...f, woodProductId: e.target.value }))}
                  required
                >
                  <option value="">{t('stock.receiveForm.choose')}</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>{t('stock.receiveForm.supplierId')}</label>
                <select
                  value={form.supplierId}
                  onChange={(e) => setForm((f) => ({ ...f, supplierId: e.target.value }))}
                  required
                >
                  <option value="">{t('stock.receiveForm.choose')}</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>{t('stock.receiveForm.qty')}</label>
                <input
                  value={form.quantityReceived}
                  onChange={(e) => setForm((f) => ({ ...f, quantityReceived: e.target.value }))}
                  required
                />
              </div>
              <div className="form-group">
                <label>{t('stock.receiveForm.date')}</label>
                <input type="date" value={form.receivedDate} onChange={(e) => setForm((f) => ({ ...f, receivedDate: e.target.value }))} required />
              </div>
              <div className="form-group">
                <label>{t('stock.receiveForm.storage')}</label>
                <input value={form.storageLocation} onChange={(e) => setForm((f) => ({ ...f, storageLocation: e.target.value }))} required />
              </div>
              <div className="form-group">
                <label>{t('stock.receiveForm.cost')}</label>
                <input value={form.costPerUnit} onChange={(e) => setForm((f) => ({ ...f, costPerUnit: e.target.value }))} required />
              </div>
              <div className="form-group">
                <label>{t('stock.receiveForm.expiry')}</label>
                <input type="date" value={form.expiryDate} onChange={(e) => setForm((f) => ({ ...f, expiryDate: e.target.value }))} />
              </div>
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label>{t('stock.receiveForm.notes')}</label>
                <textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} rows={3} />
              </div>
            </div>
            <div className="stock-receive-actions">
              <ManagerPerm module="STOCK" action="add">
                <button type="submit" className="btn btn-primary">
                  {t('stock.receiveForm.submit')}
                </button>
              </ManagerPerm>
            </div>
          </form>
        </div>
      )}

      {ruptureOpen && (
        <div className="modal-overlay open" style={{ zIndex: 401 }} onClick={() => setRuptureOpen(false)}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 780 }}>
            <div className="inventory-modal__head">
              <h2>{isFr ? 'Gestion des Ruptures de Stock' : 'Out-of-Stock Management'}</h2>
              <p className="muted">
                {isFr ? `${ruptureCount} lots en rupture` : `${ruptureCount} out-of-stock batches`}
              </p>
            </div>
            <div className="inventory-modal__body">
              {err && (
                <div className="inventory-modal__error" role="alert" style={{ marginBottom: 12 }}>
                  {err}
                </div>
              )}
              <div className="form-group">
                <label>{isFr ? 'ComboBox lots en rupture' : 'Out-of-stock batch ComboBox'}</label>
                <input
                  placeholder={isFr ? 'Rechercher batch / produit / fournisseur...' : 'Search batch / product / supplier...'}
                  value={ruptureSearch}
                  onChange={(e) => setRuptureSearch(e.target.value)}
                />
                <select
                  style={{ marginTop: 8 }}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    if (!id) return;
                    if (!selectedRuptureIds.includes(id)) setSelectedRuptureIds((prev) => [...prev, id]);
                    e.currentTarget.value = '';
                  }}
                >
                  <option value="">{isFr ? '-- Selectionner lot rupture --' : '-- Select out-of-stock batch --'}</option>
                  {ruptureOptions.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.batchNumber} | {b.woodProductName ?? b.woodProductId} | {b.supplierName ?? b.supplierId ?? '—'}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>{isFr ? 'Lots selectionnes' : 'Selected batches'}</label>
                {ruptureSelectedRows.length === 0 ? (
                  <p className="muted">{isFr ? 'Aucun lot selectionne.' : 'No selected batch.'}</p>
                ) : (
                  <div style={{ display: 'grid', gap: 8 }}>
                    {ruptureSelectedRows.map((b) => (
                      <div key={b.id} style={{ border: '1px solid #fecaca', borderRadius: 8, background: '#fef2f2', padding: 10 }}>
                        <b>{b.batchNumber}</b> · {b.woodProductName ?? b.woodProductId} · {b.supplierName ?? b.supplierId ?? '—'}
                        <div style={{ marginTop: 8 }}>
                          <label>{isFr ? 'Quantite demandee' : 'Requested quantity'}</label>
                          <input
                            type="number"
                            min={1}
                            value={ruptureRequestedQty[b.id] ?? '1'}
                            onChange={(e) => setRuptureRequestedQty((prev) => ({ ...prev, [b.id]: e.target.value }))}
                          />
                        </div>
                        <div style={{ marginTop: 8 }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => setSelectedRuptureIds((prev) => prev.filter((x) => x !== b.id))}
                          >
                            {isFr ? 'Retirer' : 'Remove'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label>{isFr ? 'Fournisseur *' : 'Supplier *'}</label>
                  <select value={ruptureSupplierId} onChange={(e) => setRuptureSupplierId(e.target.value)}>
                    <option value="">{isFr ? 'Choisir fournisseur' : 'Choose supplier'}</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>{isFr ? 'Date souhaitee de livraison *' : 'Requested delivery date *'}</label>
                  <input type="date" value={ruptureDesiredDate} onChange={(e) => setRuptureDesiredDate(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>{isFr ? 'Priorite' : 'Priority'}</label>
                  <select value={rupturePriority} onChange={(e) => setRupturePriority(e.target.value as 'NORMALE' | 'URGENTE' | 'CRITIQUE')}>
                    <option value="NORMALE">NORMALE</option>
                    <option value="URGENTE">URGENTE</option>
                    <option value="CRITIQUE">CRITIQUE</option>
                  </select>
                </div>
                <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                  <label>{isFr ? 'Notes' : 'Notes'}</label>
                  <textarea rows={3} value={ruptureNotes} onChange={(e) => setRuptureNotes(e.target.value)} />
                </div>
              </div>
              <div className="inventory-modal__footer">
                <button type="button" className="btn btn-outline" onClick={() => setRuptureOpen(false)}>
                  {isFr ? 'Fermer' : 'Close'}
                </button>
                <ManagerPerm module="STOCK" action="add">
                  <button type="button" className="btn btn-outline" onClick={() => void submitRestock('draft')}>
                    {isFr ? 'Enregistrer brouillon' : 'Save draft'}
                  </button>
                </ManagerPerm>
                <ManagerPerm module="STOCK" action="edit">
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => void runDirectStockUpdate(selectedRuptureIds, ruptureRequestedQty)}
                  >
                    {isFr ? 'Update stock now' : 'Update stock now'}
                  </button>
                </ManagerPerm>
                <ManagerPerm module="STOCK" action="add">
                  <button type="button" className="btn btn-primary" onClick={() => void submitRestock('send')}>
                    {isFr ? 'Envoyer au fournisseur' : 'Send to supplier'}
                  </button>
                </ManagerPerm>
              </div>
            </div>
          </div>
        </div>
      )}

      {draftsOpen && (
        <div className="modal-overlay open" style={{ zIndex: 402 }} onClick={() => setDraftsOpen(false)}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 820 }}>
            <div className="inventory-modal__head">
              <h2>{isFr ? 'Brouillons rupture sauvegardes' : 'Saved out-of-stock drafts'}</h2>
              <p className="muted">{isFr ? `${draftRows.length} brouillon(s)` : `${draftRows.length} draft(s)`}</p>
            </div>
            <div className="inventory-modal__body" style={{ maxHeight: '70vh', overflow: 'auto' }}>
              {err && (
                <div className="inventory-modal__error" role="alert" style={{ marginBottom: 12 }}>
                  {err}
                </div>
              )}
              {draftRows.length === 0 ? (
                <p className="muted">{isFr ? 'Aucun brouillon.' : 'No drafts.'}</p>
              ) : (
                <div style={{ display: 'grid', gap: 10 }}>
                  {draftRows.map((d) => (
                    <div key={d.id} style={{ border: '1px solid #e5e7eb', borderRadius: 8, padding: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                        <b>{d.requestNumber}</b>
                        <span>{d.supplierName ?? '—'}</span>
                        <span>{d.totalBatches} {isFr ? 'lots' : 'batches'}</span>
                        <span>{d.totalUnitsRequested} {isFr ? 'unites' : 'units'}</span>
                      </div>
                      <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={async () => {
                            try {
                              await api.sendRestockDraft(d.id);
                              await loadDrafts();
                              setToast(
                                isFr
                                  ? `Brouillon envoye par e-mail a ${d.supplierName ?? 'le fournisseur'}.`
                                  : `Draft emailed to ${d.supplierName ?? 'supplier'}.`,
                              );
                            } catch (e) {
                              setErr(apiErrorMessage(e));
                            }
                          }}
                        >
                          {isFr ? 'Envoyer' : 'Send'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={async () => {
                            const rowIds = (d.items ?? []).map((x) => x.stockBatchId).filter((x) => Number.isFinite(x));
                            if (rowIds.length === 0) {
                              setErr(isFr ? 'Ce brouillon ne contient pas de lots.' : 'This draft has no batches.');
                              return;
                            }
                            const qtyMap: Record<number, string> = {};
                            for (const it of d.items ?? []) {
                              qtyMap[it.stockBatchId] = String(it.requestedQuantity ?? 0);
                            }
                            await runDirectStockUpdate(rowIds, qtyMap);
                            try {
                              await api.deleteRestockDraft(d.id);
                              await loadDrafts();
                            } catch (e) {
                              setErr(apiErrorMessage(e));
                            }
                          }}
                        >
                          {isFr ? 'Update stock now' : 'Update stock now'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={async () => {
                            try {
                              await api.deleteRestockDraft(d.id);
                              await loadDrafts();
                              setToast(isFr ? 'Brouillon supprime.' : 'Draft deleted.');
                            } catch (e) {
                              setErr(apiErrorMessage(e));
                            }
                          }}
                        >
                          {isFr ? 'Supprimer' : 'Delete'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <div className="inventory-modal__footer" style={{ marginTop: 14 }}>
                <button type="button" className="btn btn-outline" onClick={() => setDraftsOpen(false)}>
                  {isFr ? 'Fermer' : 'Close'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {supplierStatsOpen && (
        <div className="modal-overlay open" style={{ zIndex: 402 }} onClick={() => setSupplierStatsOpen(false)}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 900 }}>
            <div className="inventory-modal__head">
              <h2>{isFr ? 'Details fournisseurs' : 'Supplier details'}</h2>
            </div>
            <div className="inventory-modal__body" style={{ maxHeight: '70vh', overflow: 'auto' }}>
              <h3 style={{ marginTop: 0 }}>{isFr ? 'Fournisseurs les plus actifs' : 'Most active suppliers'}</h3>
              <table>
                <thead>
                  <tr>
                    <th>{isFr ? 'Fournisseur' : 'Supplier'}</th>
                    <th>{isFr ? 'Nombre de fournitures' : 'Supply times'}</th>
                    <th>{isFr ? 'Lots total' : 'Total batches'}</th>
                  </tr>
                </thead>
                <tbody>
                  {(supplierStats?.rankings ?? []).map((r) => (
                    <tr key={r.supplierId}>
                      <td>{r.supplierName}</td>
                      <td>{r.suppliedTimes}</td>
                      <td>{r.totalBatches}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <h3 style={{ marginTop: 16 }}>{isFr ? 'Fournisseurs par meme produit' : 'Suppliers by same product'}</h3>
              <table>
                <thead>
                  <tr>
                    <th>{isFr ? 'Produit' : 'Product'}</th>
                    <th>{isFr ? 'Fournisseurs' : 'Suppliers'}</th>
                  </tr>
                </thead>
                <tbody>
                  {(supplierStats?.sameProductSuppliers ?? []).map((g) => (
                    <tr key={g.productName}>
                      <td>{g.productName}</td>
                      <td>{g.suppliers.join(', ') || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="inventory-modal__footer" style={{ marginTop: 14 }}>
                <button type="button" className="btn btn-outline" onClick={() => setSupplierStatsOpen(false)}>
                  {isFr ? 'Fermer' : 'Close'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {modal === 'create' && (
        <div className="modal-overlay open" style={{ zIndex: 400 }} onClick={closeModal}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()}>
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head">
              <h2>{t('stock.new_batch')}</h2>
              <p>{t('stock.subtitle')}</p>
            </div>
            <div className="inventory-modal__body">
              {err && (
                <div className="inventory-modal__error" role="alert" style={{ marginBottom: 12 }}>
                  {err}
                </div>
              )}
              <form onSubmit={receive}>
                <div className="form-grid">
                  <div className="form-group">
                    <label>{t('stock.receiveForm.woodProductId')}</label>
                    <select
                      value={form.woodProductId}
                      onChange={(e) => setForm((f) => ({ ...f, woodProductId: e.target.value }))}
                      required
                    >
                      <option value="">{t('stock.receiveForm.choose')}</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>{t('stock.receiveForm.supplierId')}</label>
                    <select
                      value={form.supplierId}
                      onChange={(e) => setForm((f) => ({ ...f, supplierId: e.target.value }))}
                      required
                    >
                      <option value="">{t('stock.receiveForm.choose')}</option>
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>{t('stock.receiveForm.qty')}</label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={form.quantityReceived}
                      onChange={(e) => setForm((f) => ({ ...f, quantityReceived: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>{t('stock.receiveForm.date')}</label>
                    <input type="date" value={form.receivedDate} onChange={(e) => setForm((f) => ({ ...f, receivedDate: e.target.value }))} required />
                  </div>
                  <div className="form-group">
                    <label>{t('stock.receiveForm.storage')}</label>
                    <input value={form.storageLocation} onChange={(e) => setForm((f) => ({ ...f, storageLocation: e.target.value }))} required />
                  </div>
                  <div className="form-group">
                    <label>{t('stock.receiveForm.cost')}</label>
                    <input value={form.costPerUnit} onChange={(e) => setForm((f) => ({ ...f, costPerUnit: e.target.value }))} required />
                  </div>
                  <div className="form-group">
                    <label>{t('stock.receiveForm.expiry')}</label>
                    <input type="date" value={form.expiryDate} onChange={(e) => setForm((f) => ({ ...f, expiryDate: e.target.value }))} />
                  </div>
                  <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                    <label>{t('stock.receiveForm.notes')}</label>
                    <textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} rows={3} />
                  </div>
                </div>
                <div className="inventory-form-actions">
                  <ManagerPerm module="STOCK" action="add">
                    <button type="submit" className="btn btn-primary">
                      {t('stock.receiveForm.submit')}
                    </button>
                  </ManagerPerm>
                  <button type="button" className="btn btn-outline" onClick={closeModal}>
                    {t('stock.cancel')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {modal === 'view' && selectedBatch && (
        <div className="modal-overlay open" style={{ zIndex: 400 }} onClick={closeModal}>
          <div className="modal inventory-modal inventory-modal--view" onClick={(e) => e.stopPropagation()}>
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head">
              <h2>{t('stock.view_title')}</h2>
              <p>{selectedBatch.batchNumber}</p>
            </div>
            <div className="inventory-modal__body">
              <dl className="inventory-detail-grid">
                <div>
                  <dt>{t('stock.product')}</dt>
                  <dd>{selectedBatch.woodProductName ?? selectedBatch.woodProductId}</dd>
                </div>
                <div>
                  <dt>{t('stock.supplier')}</dt>
                  <dd>{selectedBatch.supplierName ?? selectedBatch.supplierId ?? '—'}</dd>
                </div>
                <div>
                  <dt>{t('stock.qty_received')}</dt>
                  <dd>{selectedBatch.quantityReceived ?? '—'}</dd>
                </div>
                <div>
                  <dt>{t('stock.available')}</dt>
                  <dd>{selectedBatch.quantityAvailable ?? '—'}</dd>
                </div>
                <div>
                  <dt>{t('stock.qty_sold')}</dt>
                  <dd>{selectedBatch.quantitySold ?? '—'}</dd>
                </div>
                <div>
                  <dt>{t('stock.qty_damaged')}</dt>
                  <dd>{selectedBatch.quantityDamaged ?? '—'}</dd>
                </div>
                <div>
                  <dt>{t('stock.location')}</dt>
                  <dd>{selectedBatch.storageLocation ?? '—'}</dd>
                </div>
                <div>
                  <dt>{t('stock.cost')}</dt>
                  <dd>{selectedBatch.costPerUnit ?? '—'}</dd>
                </div>
                <div>
                  <dt>{t('stock.expiry')}</dt>
                  <dd>{selectedBatch.expiryDate ?? '—'}</dd>
                </div>
                <div>
                  <dt>{t('stock.received')}</dt>
                  <dd>{selectedBatch.receivedDate ?? '—'}</dd>
                </div>
                <div>
                  <dt>{t('stock.status')}</dt>
                  <dd>{renderStatusBadge(selectedBatch)}</dd>
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <dt>{t('stock.receiveForm.notes')}</dt>
                  <dd>{selectedBatch.notes || '—'}</dd>
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <dt>Created by</dt>
                  <dd>
                    {(selectedBatch.createdByUsername ?? 'SYSTEM') +
                      ' · ' +
                      (selectedBatch.createdAt ? String(selectedBatch.createdAt).slice(0, 16).replace('T', ' ') : '—')}
                  </dd>
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <dt>Updated by</dt>
                  <dd>
                    {(selectedBatch.updatedByUsername ?? 'SYSTEM') +
                      ' · ' +
                      (selectedBatch.updatedAt ? String(selectedBatch.updatedAt).slice(0, 16).replace('T', ' ') : '—')}
                  </dd>
                </div>
              </dl>
              <div className="inventory-modal__footer">
                <button type="button" className="btn btn-outline" onClick={closeModal}>
                  {t('stock.close')}
                </button>
                <button type="button" className="btn btn-outline" onClick={() => printSupplierReceipt(selectedBatch, locale)}>
                  <i className="fa-solid fa-receipt" style={{ marginRight: 8 }} />
                  {isFr ? 'Imprimer reçu' : 'Print receipt'}
                </button>
                <ManagerPerm module="STOCK" action="edit">
                  <button type="button" className="btn btn-primary" onClick={() => openEdit(selectedBatch)}>
                    <i className="fa-solid fa-pen" style={{ marginRight: 8 }} />
                    {t('stock.edit')}
                  </button>
                </ManagerPerm>
              </div>
            </div>
          </div>
        </div>
      )}

      {modal === 'edit' && selectedBatch && (
        <div className="modal-overlay open" style={{ zIndex: 400 }} onClick={closeModal}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()}>
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head">
              <h2>{t('stock.edit_title')}</h2>
              <p>{selectedBatch.batchNumber}</p>
            </div>
            <div className="inventory-modal__body">
              {err && (
                <div className="inventory-modal__error" role="alert" style={{ marginBottom: 12 }}>
                  {err}
                </div>
              )}
              <form onSubmit={submitEdit}>
                <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>
                  {selectedBatch.batchNumber} · {selectedBatch.woodProductName ?? selectedBatch.woodProductId}
                </p>
                <div className="form-group">
                  <label>{t('stock.receiveForm.storage')}</label>
                  <input
                    value={editForm.storageLocation}
                    onChange={(e) => setEditForm((f) => ({ ...f, storageLocation: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>{t('stock.receiveForm.cost')}</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={editForm.costPerUnit}
                    onChange={(e) => setEditForm((f) => ({ ...f, costPerUnit: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>{t('stock.expiry')}</label>
                  <input
                    type="date"
                    value={editForm.expiryDate}
                    onChange={(e) => setEditForm((f) => ({ ...f, expiryDate: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label>{t('stock.receiveForm.notes')}</label>
                  <textarea value={editForm.notes} onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))} rows={3} />
                </div>
                <div className="inventory-form-actions">
                  <ManagerPerm module="STOCK" action="edit">
                    <button type="submit" className="btn btn-primary">
                      {t('stock.save')}
                    </button>
                  </ManagerPerm>
                  <button type="button" className="btn btn-outline" onClick={closeModal}>
                    {t('stock.cancel')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {modal === 'delete' && selectedBatch && (
        <div className="modal-overlay open" style={{ zIndex: 400 }} onClick={closeModal}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head">
              <h2>{t('stock.delete_title')}</h2>
            </div>
            <div className="inventory-modal__body">
              {err && (
                <div className="inventory-modal__error" role="alert" style={{ marginBottom: 12 }}>
                  {err}
                </div>
              )}
              <p className="inventory-delete-hint">{t('stock.delete_confirm', { batch: selectedBatch.batchNumber })}</p>
              <div className="inventory-modal__footer" style={{ border: 'none', marginTop: 0, paddingTop: 0 }}>
                <button type="button" className="btn btn-outline" onClick={closeModal}>
                  {t('stock.cancel')}
                </button>
                <ManagerPerm module="STOCK" action="delete">
                  <button type="button" className="btn btn-primary" style={{ background: '#b91c1c', borderColor: '#b91c1c' }} onClick={confirmDelete}>
                    {t('stock.delete')}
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
