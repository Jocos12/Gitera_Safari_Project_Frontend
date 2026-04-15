import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as api from '@/api/api';
import { filePublicUrl } from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import type { SupplierPerformanceResponse, SupplierRatingHistoryEntry, SupplierResponse } from '@/api/types';
import { useI18n } from '@/i18n/I18nContext';
import { ManagerPerm } from '@/components/permissions/ManagerPerm';
import '@/styles/suppliers.css';
import '@/styles/inventory.css';
import {
  buildPageList,
  filterSuppliers,
  sortSuppliers,
  supplierInitials,
  toggleColumnSort,
  type ActiveFilter,
  type SortColumn,
  type SortDir,
} from '@/pages/manager/suppliers/suppliersLogic';
import { SupplierMapPickerModal } from '@/components/suppliers/SupplierMapPickerModal';

const VIEW_LS = 'suppliers_view';
const CLIENT_FETCH_THRESHOLD = 500;
const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

/** Manual rating only; backend defaults to 0 when unset — treat as "no score" in the grid. */
function formatSupplierRating(r: number | null | undefined): string {
  if (r == null || r <= 0) return '—';
  return String(r);
}

function useDebouncedValue<T>(value: T, delay: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setV(value), delay);
    return () => window.clearTimeout(id);
  }, [value, delay]);
  return v;
}

const defaultForm = () => ({
  name: '',
  contactPerson: '',
  email: '',
  phone: '',
  address: '',
  region: '',
  country: 'Rwanda',
  certificationNumber: '',
  certificationStatus: 'PENDING',
  certificationExpiry: '',
  latitude: '',
  longitude: '',
  rating: '',
  notes: '',
});

type ModalMode = 'closed' | 'create' | 'view' | 'edit' | 'delete';

function getSortLabelKey(column: SortColumn, dir: SortDir): string {
  switch (column) {
    case 'name':
      return dir === 'asc' ? 'suppliers.sort_label_name_az' : 'suppliers.sort_label_name_za';
    case 'country':
      return 'suppliers.sort_label_country_az';
    case 'contact':
      return 'suppliers.sort_label_contact_az';
    case 'email':
      return 'suppliers.sort_label_email_az';
    case 'cert':
      return dir === 'asc' ? 'suppliers.sort_label_cert_old' : 'suppliers.sort_label_cert_new';
    case 'rating':
      return dir === 'asc' ? 'suppliers.sort_label_rating_low' : 'suppliers.sort_label_rating_high';
    case 'active':
      return dir === 'asc' ? 'suppliers.sort_label_active_first' : 'suppliers.sort_label_inactive_first';
    case 'recent':
      return 'suppliers.sort_label_recent';
    default:
      return 'suppliers.sort_label_name_az';
  }
}

const SORT_PRESETS: { column: SortColumn; dir: SortDir }[] = [
  { column: 'name', dir: 'asc' },
  { column: 'name', dir: 'desc' },
  { column: 'country', dir: 'asc' },
  { column: 'contact', dir: 'asc' },
  { column: 'email', dir: 'asc' },
  { column: 'cert', dir: 'asc' },
  { column: 'cert', dir: 'desc' },
  { column: 'rating', dir: 'desc' },
  { column: 'rating', dir: 'asc' },
  { column: 'active', dir: 'asc' },
  { column: 'active', dir: 'desc' },
  { column: 'recent', dir: 'desc' },
];

type SupplierDetailTab = 'info' | 'performance' | 'cert' | 'rating';

function formatSupplierDate(iso?: string | null): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString(undefined, { dateStyle: 'medium' });
  } catch {
    return iso;
  }
}

function formatSupplierDateTime(iso?: string | null): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' });
  } catch {
    return iso;
  }
}

/** Calendar days from today to expiry (negative = expired). */
function daysUntilCertExpiry(iso?: string | null): number | null {
  if (!iso) return null;
  const end = new Date(iso);
  if (Number.isNaN(end.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  return Math.round((end.getTime() - today.getTime()) / 86400000);
}

type SupplierDetailViewProps = {
  supplier: SupplierResponse;
  onClose: () => void;
  onEdit: (s: SupplierResponse) => void;
};

function SupplierDetailView({ supplier: initial, onClose, onEdit }: SupplierDetailViewProps) {
  const { t } = useI18n();
  const [tab, setTab] = useState<SupplierDetailTab>('info');
  const [perf, setPerf] = useState<SupplierPerformanceResponse | null>(null);
  const [perfLoading, setPerfLoading] = useState(false);
  const [ratingRows, setRatingRows] = useState<SupplierRatingHistoryEntry[]>([]);
  const [ratingLoading, setRatingLoading] = useState(false);

  useEffect(() => {
    if (tab !== 'performance') return;
    let cancelled = false;
    (async () => {
      setPerfLoading(true);
      try {
        const data = await api.supplierPerformance(initial.id);
        if (!cancelled) setPerf(data);
      } catch {
        if (!cancelled) setPerf(null);
      } finally {
        if (!cancelled) setPerfLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, initial.id]);

  useEffect(() => {
    if (tab !== 'rating') return;
    let cancelled = false;
    (async () => {
      setRatingLoading(true);
      try {
        const rows = await api.getSupplierRatingHistory(initial.id);
        if (!cancelled) setRatingRows(rows);
      } catch {
        if (!cancelled) setRatingRows([]);
      } finally {
        if (!cancelled) setRatingLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, initial.id]);

  const merged = perf?.supplier ?? initial;
  const certDays = daysUntilCertExpiry(merged.certificationExpiry);

  const tabs: { id: SupplierDetailTab; label: string }[] = [
    { id: 'info', label: t('suppliers.detail_tab_info') },
    { id: 'performance', label: t('suppliers.detail_tab_performance') },
    { id: 'cert', label: t('suppliers.detail_tab_cert') },
    { id: 'rating', label: t('suppliers.detail_tab_rating') },
  ];

  return (
    <div className="modal-overlay open" style={{ zIndex: 400 }} onClick={onClose}>
      <div className="modal inventory-modal inventory-modal--view" onClick={(e) => e.stopPropagation()}>
        <div className="inventory-modal__accent" />
        <div className="inventory-modal__head">
          <h2>{t('suppliers.view_title')}</h2>
          <p>{merged.name}</p>
        </div>
        <div className="inventory-modal__body">
          <div className="inventory-detail-tabs" role="tablist" aria-label={t('suppliers.view_title')}>
            {tabs.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                className={`inventory-detail-tab${tab === id ? ' is-active' : ''}`}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'info' && (
            <dl className="inventory-detail-grid">
              <div>
                <dt>{t('suppliers.contact')}</dt>
                <dd>{merged.contactPerson ?? '—'}</dd>
              </div>
              <div>
                <dt>{t('suppliers.email')}</dt>
                <dd>{merged.email ?? '—'}</dd>
              </div>
              <div>
                <dt>{t('suppliers.phone')}</dt>
                <dd>{merged.phone ?? '—'}</dd>
              </div>
              <div>
                <dt>{t('suppliers.country')}</dt>
                <dd>{merged.country ?? '—'}</dd>
              </div>
              <div>
                <dt>{t('suppliers.region')}</dt>
                <dd>{merged.region ?? '—'}</dd>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <dt>{t('suppliers.address')}</dt>
                <dd>{merged.address ?? '—'}</dd>
              </div>
              <div>
                <dt>{t('suppliers.rating')}</dt>
                <dd>{formatSupplierRating(merged.rating)}</dd>
              </div>
              <div>
                <dt>{t('suppliers.orders')}</dt>
                <dd>{merged.totalOrders ?? '—'}</dd>
              </div>
              <div>
                <dt>{t('suppliers.detail_on_time_delivery')}</dt>
                <dd>
                  {merged.onTimeDeliveryRate != null ? `${merged.onTimeDeliveryRate}%` : '—'}
                </dd>
              </div>
              <div>
                <dt>{t('suppliers.active')}</dt>
                <dd>
                  {merged.isActive !== false ? (
                    <span className="badge badge-green">{t('suppliers.yes')}</span>
                  ) : (
                    <span className="badge badge-gray">{t('suppliers.no')}</span>
                  )}
                </dd>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <dt>{t('suppliers.notes')}</dt>
                <dd>{merged.notes || '—'}</dd>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <dt>Created by</dt>
                <dd>
                  {(merged.createdByUsername ?? 'SYSTEM') +
                    ' · ' +
                    (merged.createdAt ? String(merged.createdAt).slice(0, 16).replace('T', ' ') : '—')}
                </dd>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <dt>Updated by</dt>
                <dd>
                  {(merged.updatedByUsername ?? 'SYSTEM') +
                    ' · ' +
                    (merged.updatedAt ? String(merged.updatedAt).slice(0, 16).replace('T', ' ') : '—')}
                </dd>
              </div>
            </dl>
          )}

          {tab === 'performance' && (
            <div className="inventory-detail-panel">
              {perfLoading ? (
                <p className="muted">{t('common.loading')}</p>
              ) : !perf ? (
                <p className="muted">{t('suppliers.detail_perf_error')}</p>
              ) : (
                <dl className="inventory-detail-grid">
                  <div>
                    <dt>{t('suppliers.detail_batches_count')}</dt>
                    <dd>{perf.stockBatchCount}</dd>
                  </div>
                  <div>
                    <dt>{t('suppliers.detail_qty_received')}</dt>
                    <dd>{perf.totalQuantityReceived}</dd>
                  </div>
                  <div>
                    <dt>{t('suppliers.detail_qty_available')}</dt>
                    <dd>{perf.totalQuantityAvailable}</dd>
                  </div>
                  <div>
                    <dt>{t('suppliers.detail_qty_sold')}</dt>
                    <dd>{perf.totalQuantitySold}</dd>
                  </div>
                  <div>
                    <dt>{t('suppliers.detail_first_receipt')}</dt>
                    <dd>{formatSupplierDate(perf.firstReceiptDate)}</dd>
                  </div>
                  <div>
                    <dt>{t('suppliers.detail_last_receipt')}</dt>
                    <dd>{formatSupplierDate(perf.lastReceiptDate)}</dd>
                  </div>
                  <div>
                    <dt>{t('suppliers.orders')}</dt>
                    <dd>{perf.supplier.totalOrders ?? '—'}</dd>
                  </div>
                  <div>
                    <dt>{t('suppliers.detail_on_time_delivery')}</dt>
                    <dd>
                      {perf.supplier.onTimeDeliveryRate != null ? `${perf.supplier.onTimeDeliveryRate}%` : '—'}
                    </dd>
                  </div>
                </dl>
              )}
            </div>
          )}

          {tab === 'cert' && (
            <div className="inventory-detail-panel">
              <dl className="inventory-detail-grid">
                <div>
                  <dt>{t('suppliers.cert_status')}</dt>
                  <dd>{merged.certificationStatusDisplay ?? merged.certificationStatus ?? '—'}</dd>
                </div>
                <div>
                  <dt>{t('suppliers.cert_number')}</dt>
                  <dd>{merged.certificationNumber ?? '—'}</dd>
                </div>
                <div>
                  <dt>{t('suppliers.cert_expiry')}</dt>
                  <dd>{formatSupplierDate(merged.certificationExpiry)}</dd>
                </div>
                <div>
                  <dt>{t('suppliers.detail_cert_days')}</dt>
                  <dd>
                    {certDays == null ? (
                      '—'
                    ) : certDays < 0 ? (
                      <span className="badge badge-gray">{t('suppliers.detail_cert_expired')}</span>
                    ) : (
                      <span
                        className={
                          certDays <= 7
                            ? 'inventory-stock-badge inventory-stock-badge--out'
                            : certDays <= 30
                              ? 'inventory-stock-badge inventory-stock-badge--low'
                              : 'inventory-stock-badge inventory-stock-badge--ok'
                        }
                      >
                        {t('suppliers.detail_cert_days_value', { n: certDays })}
                      </span>
                    )}
                  </dd>
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <dt>{t('suppliers.detail_cert_doc')}</dt>
                  <dd>
                    {merged.certificationDocumentUrl ? (
                      <a
                        href={filePublicUrl(merged.certificationDocumentUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inventory-detail-link"
                      >
                        {t('suppliers.detail_open_document')}
                      </a>
                    ) : (
                      '—'
                    )}
                  </dd>
                </div>
              </dl>
              <p className="muted" style={{ marginTop: 12, fontSize: 13 }}>
                {t('suppliers.detail_cert_scheduler_hint')}
              </p>
            </div>
          )}

          {tab === 'rating' && (
            <div className="inventory-detail-panel">
              <p style={{ marginBottom: 12 }}>
                <strong>{t('suppliers.rating')}</strong>: {formatSupplierRating(merged.rating)}
              </p>
              {ratingLoading ? (
                <p className="muted">{t('common.loading')}</p>
              ) : ratingRows.length === 0 ? (
                <p className="muted">{t('suppliers.detail_no_rating_history')}</p>
              ) : (
                <div className="inventory-detail-table-wrap">
                  <table className="inventory-detail-table">
                    <thead>
                      <tr>
                        <th>{t('suppliers.detail_rating_recorded')}</th>
                        <th>{t('suppliers.detail_rating_value')}</th>
                        <th>{t('suppliers.detail_rating_previous')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ratingRows.map((row) => (
                        <tr key={row.id}>
                          <td>{formatSupplierDateTime(row.recordedAt)}</td>
                          <td>{row.rating ?? '—'}</td>
                          <td>{row.previousRating != null ? row.previousRating : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          <div className="inventory-modal__footer">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              {t('suppliers.close')}
            </button>
            <ManagerPerm module="SUPPLIERS" action="edit">
              <button type="button" className="btn btn-primary" onClick={() => onEdit(initial)}>
                <i className="fa-solid fa-pen" style={{ marginRight: 8 }} />
                {t('suppliers.edit')}
              </button>
            </ManagerPerm>
          </div>
        </div>
      </div>
    </div>
  );
}

async function fetchAllSuppliers(): Promise<SupplierResponse[]> {
  const first = await api.listSuppliers(0, 1);
  const total = first.totalElements;
  if (total === 0) return [];
  const size = 500;
  const pages = Math.ceil(total / size);
  const acc: SupplierResponse[] = [];
  for (let p = 0; p < pages; p++) {
    const res = await api.listSuppliers(p, size);
    acc.push(...res.content);
  }
  return acc;
}

export function SuppliersPage() {
  const { t } = useI18n();

  const [allRows, setAllRows] = useState<SupplierResponse[]>([]);
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const [countryFilter, setCountryFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>('all');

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

  const [modal, setModal] = useState<ModalMode>('closed');
  const [selected, setSelected] = useState<SupplierResponse | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(defaultForm);
  const [certFile, setCertFile] = useState<File | null>(null);
  const [mapPickerOpen, setMapPickerOpen] = useState(false);

  const [photoLightbox, setPhotoLightbox] = useState<{
    initials: string;
    title: string;
    subtitle: string;
    email?: string;
    phone?: string;
    imageUrl?: string | null;
  } | null>(null);

  const sortDetailsRef = useRef<HTMLDetailsElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const rows = await fetchAllSuppliers();
      setAllRows(rows);
      setCatalogTotal(rows.length);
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
    if (!photoLightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPhotoLightbox(null);
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [photoLightbox]);

  const uniqueCountries = useMemo(() => {
    const s = new Set<string>();
    allRows.forEach((r) => {
      if (r.country) s.add(r.country);
    });
    return [...s].sort((a, b) => a.localeCompare(b));
  }, [allRows]);

  const filteredSorted = useMemo(() => {
    const f = filterSuppliers(allRows, {
      search: debouncedSearch,
      country: countryFilter,
      active: activeFilter,
    });
    return sortSuppliers(f, sortColumn, sortDir);
  }, [allRows, debouncedSearch, countryFilter, activeFilter, sortColumn, sortDir]);

  const totalFiltered = filteredSorted.length;
  const totalPages = totalFiltered === 0 ? 0 : Math.ceil(totalFiltered / pageSize);

  useEffect(() => {
    setPage(0);
  }, [debouncedSearch, countryFilter, activeFilter, sortColumn, sortDir, pageSize]);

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
    debouncedSearch.trim().length > 0 || countryFilter !== '' || activeFilter !== 'all';

  function clearAllFilters() {
    setSearchInput('');
    setCountryFilter('');
    setActiveFilter('all');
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

  function applyPreset(preset: { column: SortColumn; dir: SortDir }) {
    setSortColumn(preset.column);
    setSortDir(preset.dir);
    sortDetailsRef.current?.removeAttribute('open');
  }

  function closeModal() {
    setModal('closed');
    setSelected(null);
    setEditingId(null);
    setCertFile(null);
    setErr('');
    setMapPickerOpen(false);
  }

  function openCreate() {
    setForm(defaultForm());
    setCertFile(null);
    setErr('');
    setModal('create');
  }

  function openView(s: SupplierResponse) {
    setSelected(s);
    setModal('view');
  }

  function openEdit(s: SupplierResponse) {
    setEditingId(s.id);
    setSelected(s);
    setForm({
      name: s.name,
      contactPerson: s.contactPerson ?? '',
      email: s.email ?? '',
      phone: s.phone ?? '',
      address: s.address ?? '',
      region: s.region ?? '',
      country: s.country ?? 'Rwanda',
      certificationNumber: s.certificationNumber ?? '',
      certificationStatus: (s.certificationStatus as string) ?? 'PENDING',
      certificationExpiry: s.certificationExpiry ? String(s.certificationExpiry).slice(0, 10) : '',
      latitude: s.latitude != null ? String(s.latitude) : '',
      longitude: s.longitude != null ? String(s.longitude) : '',
      rating: s.rating != null && s.rating > 0 ? String(s.rating) : '',
      notes: s.notes ?? '',
    });
    setCertFile(null);
    setErr('');
    setModal('edit');
  }

  function openDelete(s: SupplierResponse) {
    setSelected(s);
    setModal('delete');
  }

  function openContactPreview(s: SupplierResponse, e: React.MouseEvent) {
    e.stopPropagation();
    const url = s.certificationDocumentUrl?.match(/\.(jpg|jpeg|png|gif|webp)$/i)
      ? filePublicUrl(s.certificationDocumentUrl)
      : null;
    setPhotoLightbox({
      initials: supplierInitials(s),
      title: s.contactPerson || s.name,
      subtitle: s.name,
      email: s.email ?? undefined,
      phone: s.phone ?? undefined,
      imageUrl: url,
    });
  }

  function buildPayload(): Record<string, unknown> {
    const payload: Record<string, unknown> = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      country: form.country.trim() || 'Rwanda',
      certificationStatus: form.certificationStatus,
    };
    const cp = form.contactPerson.trim();
    if (cp) payload.contactPerson = cp;
    const ad = form.address.trim();
    if (ad) payload.address = ad;
    const rg = form.region.trim();
    if (rg) payload.region = rg;
    const cn = form.certificationNumber.trim();
    if (cn) payload.certificationNumber = cn;
    const ce = form.certificationExpiry.trim();
    if (ce) payload.certificationExpiry = ce;
    if (form.latitude.trim()) payload.latitude = Number(form.latitude);
    if (form.longitude.trim()) payload.longitude = Number(form.longitude);
    const rt = form.rating.trim();
    if (rt) payload.rating = Number(rt);
    const n = form.notes.trim();
    if (n) payload.notes = n;
    return payload;
  }

  async function submitCreate(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    if (form.certificationStatus === 'VALID' && !form.certificationExpiry.trim()) {
      setErr('Certification expiry is required when status is VALID.');
      return;
    }
    try {
      const created = await api.createSupplier(buildPayload());
      if (certFile) {
        await api.uploadSupplierCert(created.id, certFile);
      }
      closeModal();
      setForm(defaultForm());
      load();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  async function submitEdit(e: React.FormEvent) {
    e.preventDefault();
    if (editingId == null) return;
    setErr('');
    if (form.certificationStatus === 'VALID' && !form.certificationExpiry.trim()) {
      setErr('Certification expiry is required when status is VALID.');
      return;
    }
    try {
      await api.updateSupplier(editingId, buildPayload());
      if (certFile) {
        await api.uploadSupplierCert(editingId, certFile);
      }
      closeModal();
      load();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  async function confirmDelete() {
    if (!selected) return;
    setErr('');
    try {
      await api.deleteSupplier(selected.id);
      closeModal();
      load();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  const sortLabelKey = getSortLabelKey(sortColumn, sortDir);
  const pageList = totalPages > 0 ? buildPageList(page, totalPages) : [];
  const serverSideMode = catalogTotal > CLIENT_FETCH_THRESHOLD;

  const formFields = (
    <>
      <div className="suppliers-form-grid">
        <div className="form-group">
          <label>{t('suppliers.form.name')}</label>
          <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
        </div>
        <div className="form-group">
          <label>{t('suppliers.form.contactPerson')}</label>
          <input value={form.contactPerson} onChange={(e) => setForm((f) => ({ ...f, contactPerson: e.target.value }))} />
        </div>
        <div className="form-group">
          <label>{t('suppliers.form.email')}</label>
          <input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} required />
        </div>
        <div className="form-group">
          <label>{t('suppliers.form.phone')}</label>
          <input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} required />
        </div>
        <div className="form-group">
          <label>{t('suppliers.form.address')}</label>
          <input value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} />
        </div>
        <div className="form-group">
          <label>{t('suppliers.form.region')}</label>
          <input value={form.region} onChange={(e) => setForm((f) => ({ ...f, region: e.target.value }))} />
        </div>
        <div className="form-group">
          <label>{t('suppliers.form.country')}</label>
          <input value={form.country} onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))} />
        </div>
        <div className="form-group">
          <label>Certification status</label>
          <select
            value={form.certificationStatus}
            onChange={(e) => setForm((f) => ({ ...f, certificationStatus: e.target.value }))}
          >
            <option value="PENDING">PENDING</option>
            <option value="VALID">VALID</option>
            <option value="EXPIRED">EXPIRED</option>
            <option value="REVOKED">REVOKED</option>
          </select>
        </div>
        <div className="form-group">
          <label>{t('suppliers.form.certificationNumber')}</label>
          <input value={form.certificationNumber} onChange={(e) => setForm((f) => ({ ...f, certificationNumber: e.target.value }))} />
        </div>
        <div className="form-group">
          <label>{t('suppliers.form.certificationExpiry')}</label>
          <input type="date" value={form.certificationExpiry} onChange={(e) => setForm((f) => ({ ...f, certificationExpiry: e.target.value }))} />
        </div>
        <div className="form-group">
          <label>Rating (1–5)</label>
          <input
            type="number"
            min={1}
            max={5}
            step={0.5}
            placeholder="optional"
            value={form.rating}
            onChange={(e) => setForm((f) => ({ ...f, rating: e.target.value }))}
          />
        </div>
        <div className="form-group suppliers-coords-block" style={{ gridColumn: '1 / -1' }}>
          <div className="suppliers-coords-row">
            <div className="suppliers-coord-field">
              <label>{t('suppliers.lat')}</label>
              <input
                type="number"
                step="any"
                value={form.latitude}
                onChange={(e) => setForm((f) => ({ ...f, latitude: e.target.value }))}
                placeholder="optional"
              />
            </div>
            <div className="suppliers-coord-field">
              <label>{t('suppliers.lng')}</label>
              <input
                type="number"
                step="any"
                value={form.longitude}
                onChange={(e) => setForm((f) => ({ ...f, longitude: e.target.value }))}
                placeholder="optional"
              />
            </div>
            <div className="suppliers-coord-map">
              <span className="suppliers-coord-map-spacer" aria-hidden />
              <button
                type="button"
                className="btn btn-outline suppliers-map-trigger"
                onClick={() => setMapPickerOpen(true)}
              >
                <i className="fa-solid fa-map-location-dot" aria-hidden /> {t('suppliers.pickOnMap')}
              </button>
            </div>
          </div>
        </div>
        <div className="form-group" style={{ gridColumn: '1 / -1' }}>
          <label>{t('suppliers.form.notes')}</label>
          <textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} rows={2} />
        </div>
        <div className="form-group" style={{ gridColumn: '1 / -1' }}>
          <label>{t('suppliers.cert_upload')}</label>
          <input type="file" accept=".pdf,image/*" onChange={(e) => setCertFile(e.target.files?.[0] ?? null)} />
        </div>
      </div>
    </>
  );

  return (
    <>
      <div className="page-header suppliers-page-header">
        <div className="page-title">
          <h1>{t('suppliers.title')}</h1>
          <p>{t('suppliers.subtitle')}</p>
        </div>
        <div className="suppliers-header-actions">
          <div className="suppliers-view-toggle" role="group" aria-label={t('suppliers.view_table')}>
            <button type="button" aria-pressed={viewMode === 'table'} title={t('suppliers.view_table')} onClick={() => setViewMode('table')}>
              <i className="fa-solid fa-table-cells" aria-hidden />
            </button>
            <button type="button" aria-pressed={viewMode === 'grid'} title={t('suppliers.view_grid')} onClick={() => setViewMode('grid')}>
              <i className="fa-solid fa-border-all" aria-hidden />
            </button>
          </div>
          <details ref={sortDetailsRef} className="suppliers-sort-details">
            <summary>
              <span>
                {t('suppliers.sort_by')}: {t(sortLabelKey)}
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
          <ManagerPerm module="SUPPLIERS" action="add">
            <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
              <i className="fa-solid fa-plus" /> {t('suppliers.new_supplier')}
            </button>
          </ManagerPerm>
        </div>
      </div>

      {err && modal !== 'create' && modal !== 'edit' && modal !== 'delete' && <p className="err">{err}</p>}
      {serverSideMode && <p className="suppliers-catalog-hint">{t('suppliers.large_catalog_hint')}</p>}

      <div className="card">
        <div className="suppliers-search-wrap">
          <i className="fa-solid fa-magnifying-glass suppliers-search-icon" aria-hidden />
          <input
            className="suppliers-search-input"
            type="search"
            placeholder={t('suppliers.search_placeholder')}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            aria-label={t('suppliers.search_placeholder')}
          />
          {searchInput.trim() !== '' && (
            <button type="button" className="suppliers-search-clear" onClick={clearSearchOnly} aria-label={t('suppliers.clear_search')}>
              ×
            </button>
          )}
        </div>
        <p className="suppliers-results-meta">{t('suppliers.showing_results', { shown: totalFiltered, total: catalogTotal })}</p>

        <div className="suppliers-filter-row">
          <div className="suppliers-filter-group">
            <label>{t('suppliers.filter_country')}</label>
            <select className="suppliers-filter-select" value={countryFilter} onChange={(e) => setCountryFilter(e.target.value)}>
              <option value="">{t('suppliers.filter_country_all')}</option>
              {uniqueCountries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="suppliers-filter-group">
            <label>{t('suppliers.active')}</label>
            <div className="suppliers-pill-group" role="group">
              <button type="button" aria-pressed={activeFilter === 'all'} onClick={() => setActiveFilter('all')}>
                {t('suppliers.filter_active_all')}
              </button>
              <button type="button" aria-pressed={activeFilter === 'active'} onClick={() => setActiveFilter('active')}>
                {t('suppliers.filter_active_on')}
              </button>
              <button type="button" aria-pressed={activeFilter === 'inactive'} onClick={() => setActiveFilter('inactive')}>
                {t('suppliers.filter_active_off')}
              </button>
            </div>
          </div>
          {hasActiveFilters && (
            <button type="button" className="suppliers-clear-filters" onClick={clearAllFilters}>
              {t('suppliers.clear_filters')}
            </button>
          )}
        </div>

        {loading && <p className="muted">{t('common.loading')}</p>}

        {!loading && totalFiltered === 0 && (
          <div className="suppliers-empty">
            <i className="fa-solid fa-magnifying-glass" style={{ fontSize: 40, opacity: 0.5 }} aria-hidden />
            <h3 style={{ margin: 0 }}>{t('suppliers.no_results')}</h3>
            <button type="button" className="btn btn-primary btn-sm" onClick={clearSearchOnly}>
              {t('suppliers.clear_search')}
            </button>
          </div>
        )}

        {!loading && totalFiltered > 0 && viewMode === 'table' && (
          <div className="suppliers-table-wrap table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t('suppliers.columns_photo')}</th>
                  <th className={`suppliers-th-sort${sortColumn === 'name' ? ' is-sorted' : ''}`} onClick={() => headerSort('name')}>
                    {t('suppliers.name')}
                    {sortColumn === 'name' && <span className="sup-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                  </th>
                  <th className={`suppliers-th-sort${sortColumn === 'country' ? ' is-sorted' : ''}`} onClick={() => headerSort('country')}>
                    {t('suppliers.country')}
                    {sortColumn === 'country' && <span className="sup-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                  </th>
                  <th className={`suppliers-th-sort${sortColumn === 'contact' ? ' is-sorted' : ''}`} onClick={() => headerSort('contact')}>
                    {t('suppliers.contact')}
                    {sortColumn === 'contact' && <span className="sup-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                  </th>
                  <th className={`suppliers-th-sort${sortColumn === 'email' ? ' is-sorted' : ''}`} onClick={() => headerSort('email')}>
                    {t('suppliers.email')}
                    {sortColumn === 'email' && <span className="sup-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                  </th>
                  <th className={`suppliers-th-sort${sortColumn === 'cert' ? ' is-sorted' : ''}`} onClick={() => headerSort('cert')}>
                    {t('suppliers.cert')}
                    {sortColumn === 'cert' && <span className="sup-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                  </th>
                  <th className={`suppliers-th-sort${sortColumn === 'rating' ? ' is-sorted' : ''}`} onClick={() => headerSort('rating')}>
                    {t('suppliers.rating')}
                    {sortColumn === 'rating' && <span className="sup-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                  </th>
                  <th className={`suppliers-th-sort${sortColumn === 'active' ? ' is-sorted' : ''}`} onClick={() => headerSort('active')}>
                    {t('suppliers.active')}
                    {sortColumn === 'active' && <span className="sup-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>}
                  </th>
                  <th style={{ width: 140 }}>{t('suppliers.columns_actions')}</th>
                </tr>
              </thead>
              <tbody>
                {paginatedRows.map((s) => (
                  <tr key={s.id} className="suppliers-row" onClick={() => openView(s)}>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="suppliers-contact-cell">
                        <button
                          type="button"
                          className="suppliers-avatar-btn"
                          onClick={(e) => openContactPreview(s, e)}
                          title={t('suppliers.contact_preview')}
                          aria-label={t('suppliers.contact_preview')}
                        >
                          {supplierInitials(s)}
                        </button>
                      </div>
                    </td>
                    <td>
                      <b>{s.name}</b>
                    </td>
                    <td>{s.country ?? '—'}</td>
                    <td>{s.contactPerson ?? '—'}</td>
                    <td>{s.email ?? '—'}</td>
                    <td>{s.certificationExpiry ?? '—'}</td>
                    <td>{formatSupplierRating(s.rating)}</td>
                    <td>
                      {s.isActive !== false ? (
                        <span className="badge badge-green">{t('suppliers.yes')}</span>
                      ) : (
                        <span className="badge badge-gray">{t('suppliers.no')}</span>
                      )}
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="inventory-actions">
                        <button type="button" className="btn-icon" onClick={() => openView(s)} aria-label={t('suppliers.view')} title={t('suppliers.view')}>
                          <i className="fa-solid fa-eye" />
                        </button>
                        <ManagerPerm module="SUPPLIERS" action="edit">
                          <button type="button" className="btn-icon" onClick={() => openEdit(s)} aria-label={t('suppliers.edit')} title={t('suppliers.edit')}>
                            <i className="fa-solid fa-pen" />
                          </button>
                        </ManagerPerm>
                        <ManagerPerm module="SUPPLIERS" action="delete">
                          <button
                            type="button"
                            className="btn-icon btn-icon--danger"
                            onClick={() => openDelete(s)}
                            aria-label={t('suppliers.delete')}
                            title={t('suppliers.delete')}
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
          <div className="suppliers-grid">
            {paginatedRows.map((s) => (
              <div key={s.id} className="suppliers-card" onClick={() => openView(s)} role="presentation">
                <div className="suppliers-card__head">
                  <button
                    type="button"
                    className="suppliers-avatar-btn"
                    onClick={(e) => openContactPreview(s, e)}
                    aria-label={t('suppliers.contact_preview')}
                  >
                    {supplierInitials(s)}
                  </button>
                  <div>
                    <h3 className="suppliers-card__title">{s.name}</h3>
                    <div className="muted" style={{ fontSize: 13 }}>
                      {s.country} · {s.email}
                    </div>
                  </div>
                </div>
                <div className="inventory-actions" onClick={(e) => e.stopPropagation()}>
                  <button type="button" className="btn-icon" onClick={() => openView(s)} aria-label={t('suppliers.view')}>
                    <i className="fa-solid fa-eye" />
                  </button>
                  <ManagerPerm module="SUPPLIERS" action="edit">
                    <button type="button" className="btn-icon" onClick={() => openEdit(s)} aria-label={t('suppliers.edit')}>
                      <i className="fa-solid fa-pen" />
                    </button>
                  </ManagerPerm>
                  <ManagerPerm module="SUPPLIERS" action="delete">
                    <button type="button" className="btn-icon btn-icon--danger" onClick={() => openDelete(s)} aria-label={t('suppliers.delete')}>
                      <i className="fa-solid fa-trash" />
                    </button>
                  </ManagerPerm>
                </div>
              </div>
            ))}
          </div>
        )}

        {!loading && totalFiltered > 0 && (
          <div className="suppliers-pagination" role="navigation" aria-label={t('suppliers.pagination_nav')} tabIndex={0}>
            <div className="suppliers-page-size">
              <label htmlFor="sup-page-size">{t('suppliers.items_per_page')}</label>
              <select id="sup-page-size" value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))}>
                {PAGE_SIZE_OPTIONS.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <span className="muted">{t('suppliers.showing_range', { from: pageFrom, to: pageTo, total: totalFiltered })}</span>
            <div className="suppliers-pagination-pages">
              <button type="button" disabled={page <= 0} onClick={() => setPage((p) => Math.max(0, p - 1))} aria-label={t('suppliers.prev')}>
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
                aria-label={t('suppliers.next')}
              >
                »
              </button>
            </div>
          </div>
        )}
      </div>

      {(modal === 'create' || modal === 'edit') && (
        <div className="modal-overlay open" style={{ zIndex: 400 }} onClick={closeModal}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ width: 'min(640px, 100%)' }}>
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head">
              <h2>{modal === 'create' ? t('suppliers.new_supplier') : t('suppliers.edit_title')}</h2>
              <p>{t('suppliers.subtitle')}</p>
            </div>
            <div className="inventory-modal__body">
              {err ? (
                <div className="inventory-modal__error" role="alert">
                  {err}
                </div>
              ) : null}
              <form onSubmit={modal === 'create' ? submitCreate : submitEdit}>
                {formFields}
                <div className="inventory-form-actions">
                  {modal === 'create' ? (
                    <ManagerPerm module="SUPPLIERS" action="add">
                      <button type="submit" className="btn btn-primary">
                        {t('suppliers.form.create')}
                      </button>
                    </ManagerPerm>
                  ) : (
                    <ManagerPerm module="SUPPLIERS" action="edit">
                      <button type="submit" className="btn btn-primary">
                        {t('suppliers.form.save')}
                      </button>
                    </ManagerPerm>
                  )}
                  <button type="button" className="btn btn-outline" onClick={closeModal}>
                    {t('suppliers.cancel')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {modal === 'view' && selected && (
        <SupplierDetailView key={selected.id} supplier={selected} onClose={closeModal} onEdit={openEdit} />
      )}

      {modal === 'delete' && selected && (
        <div className="modal-overlay open" style={{ zIndex: 400 }} onClick={closeModal}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head">
              <h2>{t('suppliers.delete_title')}</h2>
            </div>
            <div className="inventory-modal__body">
              {err ? (
                <div className="inventory-modal__error" role="alert">
                  {err}
                </div>
              ) : null}
              <p className="inventory-delete-hint">{t('suppliers.delete_confirm', { name: selected.name })}</p>
              <div className="inventory-modal__footer" style={{ border: 'none', marginTop: 0, paddingTop: 0 }}>
                <button type="button" className="btn btn-outline" onClick={closeModal}>
                  {t('suppliers.cancel')}
                </button>
                <ManagerPerm module="SUPPLIERS" action="delete">
                  <button type="button" className="btn btn-primary" style={{ background: '#b91c1c', borderColor: '#b91c1c' }} onClick={confirmDelete}>
                    {t('suppliers.delete')}
                  </button>
                </ManagerPerm>
              </div>
            </div>
          </div>
        </div>
      )}

      <SupplierMapPickerModal
        open={mapPickerOpen}
        onClose={() => setMapPickerOpen(false)}
        onConfirm={(lat, lng) => {
          setForm((f) => ({ ...f, latitude: String(lat), longitude: String(lng) }));
          setMapPickerOpen(false);
        }}
        initialLat={
          form.latitude.trim() !== '' && Number.isFinite(Number(form.latitude))
            ? Number(form.latitude)
            : undefined
        }
        initialLng={
          form.longitude.trim() !== '' && Number.isFinite(Number(form.longitude))
            ? Number(form.longitude)
            : undefined
        }
      />

      {photoLightbox && (
        <div className="inventory-photo-lightbox" role="dialog" aria-modal="true" aria-label={t('suppliers.contact_preview')} onClick={() => setPhotoLightbox(null)}>
          <div className="inventory-photo-lightbox__inner" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="inventory-photo-lightbox__close" onClick={() => setPhotoLightbox(null)} aria-label={t('suppliers.close')}>
              ×
            </button>
            {photoLightbox.imageUrl ? (
              <img src={photoLightbox.imageUrl} alt="" style={{ maxHeight: '70vh', borderRadius: 14 }} />
            ) : (
              <div className="suppliers-photo-lightbox__avatar">{photoLightbox.initials}</div>
            )}
            <div className="inventory-photo-lightbox__caption">
              <div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{photoLightbox.title}</div>
              <div style={{ color: '#94a3b8', fontSize: 14, marginTop: 4 }}>{photoLightbox.subtitle}</div>
              {photoLightbox.email && <div style={{ marginTop: 8 }}>{photoLightbox.email}</div>}
              {photoLightbox.phone && <div>{photoLightbox.phone}</div>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
