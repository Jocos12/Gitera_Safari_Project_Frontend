import { useCallback, useEffect, useMemo, useState } from 'react';
import * as api from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import type { DeliveryResponse } from '@/api/types';
import { useI18n } from '@/i18n/I18nContext';

type DeliveryFormState = {
  orderId: string;
  scheduledDate: string;
  driverName: string;
  driverPhone: string;
  vehiclePlate: string;
  deliveryAddress: string;
  notes: string;
};

const EMPTY_FORM: DeliveryFormState = {
  orderId: '',
  scheduledDate: new Date().toISOString().slice(0, 10),
  driverName: '',
  driverPhone: '',
  vehiclePlate: '',
  deliveryAddress: '',
  notes: '',
};

const DELIVERY_STATUSES = ['SCHEDULED', 'IN_TRANSIT', 'DELIVERED', 'FAILED', 'RETURNED'] as const;

function toNum(v: unknown): number {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function badgeClass(status?: string | null): string {
  switch (status) {
    case 'DELIVERED':
      return 'badge badge-green';
    case 'FAILED':
    case 'RETURNED':
      return 'badge badge-red';
    case 'IN_TRANSIT':
      return 'badge badge-blue';
    default:
      return 'badge badge-yellow';
  }
}

export function DeliveriesPage() {
  const { t } = useI18n();
  const [rows, setRows] = useState<DeliveryResponse[]>([]);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [form, setForm] = useState<DeliveryFormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [paidOrderOptions, setPaidOrderOptions] = useState<Array<{ id: number; label: string }>>([]);

  const sortParam = useMemo(() => `${sortBy},${sortDir}`, [sortBy, sortDir]);

  const load = useCallback(async () => {
    setErr('');
    try {
      const data = await api.listManagerDeliveries({
        page,
        size: 12,
        q: q.trim() || undefined,
        status: status || undefined,
        sort: sortParam,
      });
      setRows(data.content);
      setTotalPages(data.totalPages);
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }, [page, q, status, sortParam]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    (async () => {
      try {
        const data = await api.managerListOrders({ page: 0, size: 300 });
        const paid = data.content
          .filter((o) => o.paymentStatus === 'PAID' || toNum(o.remainingAmount) <= 0)
          .map((o) => ({
            id: o.id,
            label: `${o.orderNumber} — ${o.customerName ?? `#${o.customerId}`}`,
          }));
        setPaidOrderOptions(paid);
      } catch {
        setPaidOrderOptions([]);
      }
    })();
  }, []);

  function resetForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  function fillForEdit(d: DeliveryResponse) {
    setEditingId(d.id);
    setForm({
      orderId: d.orderId ? String(d.orderId) : '',
      scheduledDate: d.scheduledDate?.slice(0, 10) ?? new Date().toISOString().slice(0, 10),
      driverName: d.driverName ?? '',
      driverPhone: d.driverPhone ?? '',
      vehiclePlate: d.vehiclePlate ?? '',
      deliveryAddress: d.deliveryAddress ?? '',
      notes: d.notes ?? '',
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      if (editingId) {
        await api.updateDelivery(editingId, {
          scheduledDate: form.scheduledDate,
          driverName: form.driverName,
          driverPhone: form.driverPhone,
          vehiclePlate: form.vehiclePlate,
          deliveryAddress: form.deliveryAddress,
          notes: form.notes || null,
        });
        setMsg(t('deliveries.updated'));
      } else {
        await api.createDelivery({
          orderId: Number(form.orderId),
          scheduledDate: form.scheduledDate,
          driverName: form.driverName,
          driverPhone: form.driverPhone,
          vehiclePlate: form.vehiclePlate,
          deliveryAddress: form.deliveryAddress,
        });
        setMsg(t('deliveries.created'));
      }
      resetForm();
      await load();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(deliveryId: number, nextStatus: string) {
    setErr('');
    try {
      await api.updateDeliveryStatus(deliveryId, { status: nextStatus });
      setMsg(t('deliveries.statusUpdated'));
      await load();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  async function removeDelivery(deliveryId: number) {
    const ok = window.confirm(t('deliveries.deleteConfirm'));
    if (!ok) return;
    setErr('');
    try {
      await api.deleteDelivery(deliveryId);
      setMsg(t('deliveries.deleted'));
      await load();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  return (
    <>
      <div className="page-header">
        <div className="page-title">
          <h1>{t('deliveries.title')}</h1>
          <p>{t('deliveries.subtitle')}</p>
        </div>
      </div>

      {err && <p className="err">{err}</p>}
      {msg && <p style={{ color: 'var(--green-400)' }}>{msg}</p>}

      <div className="card">
        <form onSubmit={submit} className="form-grid">
          {!editingId && (
            <div className="form-group">
              <label>{t('deliveries.orderId')}</label>
              <select
                value={form.orderId}
                onChange={(e) => setForm((f) => ({ ...f, orderId: e.target.value }))}
                required
              >
                <option value="">{t('deliveries.selectPaidOrder')}</option>
                {paidOrderOptions.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="form-group">
            <label>{t('deliveries.scheduled')}</label>
            <input
              type="date"
              value={form.scheduledDate}
              onChange={(e) => setForm((f) => ({ ...f, scheduledDate: e.target.value }))}
              required
            />
          </div>
          <div className="form-group">
            <label>{t('deliveries.driver')}</label>
            <input
              value={form.driverName}
              onChange={(e) => setForm((f) => ({ ...f, driverName: e.target.value }))}
              required
            />
          </div>
          <div className="form-group">
            <label>{t('deliveries.driverPhone')}</label>
            <input
              value={form.driverPhone}
              onChange={(e) => setForm((f) => ({ ...f, driverPhone: e.target.value }))}
              required
            />
          </div>
          <div className="form-group">
            <label>{t('deliveries.plate')}</label>
            <input
              value={form.vehiclePlate}
              onChange={(e) => setForm((f) => ({ ...f, vehiclePlate: e.target.value }))}
              required
            />
          </div>
          <div className="form-group" style={{ gridColumn: '1 / -1' }}>
            <label>{t('deliveries.address')}</label>
            <textarea
              value={form.deliveryAddress}
              onChange={(e) => setForm((f) => ({ ...f, deliveryAddress: e.target.value }))}
              required
            />
          </div>
          {editingId && (
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>{t('deliveries.notes')}</label>
              <textarea
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              />
            </div>
          )}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {editingId ? t('deliveries.update') : t('deliveries.create')}
            </button>
            {editingId && (
              <button type="button" className="btn btn-outline" onClick={resetForm}>
                {t('deliveries.cancelEdit')}
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="card">
        <div className="form-grid">
          <div className="form-group">
            <label>{t('deliveries.search')}</label>
            <input
              placeholder={t('deliveries.searchPlaceholder')}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>{t('deliveries.filterStatus')}</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">{t('deliveries.allStatuses')}</option>
              {DELIVERY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t(`deliveries.status.${s}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>{t('deliveries.sortBy')}</label>
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="createdAt">{t('deliveries.sortCreated')}</option>
              <option value="scheduledDate">{t('deliveries.sortScheduled')}</option>
              <option value="deliveryNumber">{t('deliveries.sortNumber')}</option>
            </select>
          </div>
          <div className="form-group">
            <label>{t('deliveries.sortDir')}</label>
            <select value={sortDir} onChange={(e) => setSortDir(e.target.value as 'asc' | 'desc')}>
              <option value="desc">{t('deliveries.desc')}</option>
              <option value="asc">{t('deliveries.asc')}</option>
            </select>
          </div>
        </div>
      </div>

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>{t('deliveries.colNumber')}</th>
              <th>{t('deliveries.colOrder')}</th>
              <th>{t('deliveries.colCustomer')}</th>
              <th>{t('deliveries.colDriver')}</th>
              <th>{t('deliveries.colScheduled')}</th>
              <th>{t('deliveries.colStatus')}</th>
              <th>{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((d) => (
              <tr key={d.id}>
                <td>{d.deliveryNumber}</td>
                <td>{d.orderNumber ?? `#${d.orderId ?? '—'}`}</td>
                <td>{d.customerName ?? '—'}</td>
                <td>{d.driverName ?? '—'}</td>
                <td>{d.scheduledDate?.slice(0, 10) ?? '—'}</td>
                <td>
                  <span className={badgeClass(d.status)}>{t(`deliveries.status.${d.status}`)}</span>
                </td>
                <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-outline btn-sm" onClick={() => fillForEdit(d)}>
                    {t('common.edit')}
                  </button>
                  <select
                    className="btn btn-outline btn-sm"
                    value={d.status}
                    onChange={(e) => updateStatus(d.id, e.target.value)}
                  >
                    {DELIVERY_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {t(`deliveries.status.${s}`)}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="btn btn-danger btn-sm" onClick={() => removeDelivery(d.id)}>
                    {t('common.delete')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="muted">{t('deliveries.empty')}</p>}
      </div>

      {totalPages > 1 && (
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', alignItems: 'center' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={page <= 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            {t('auditLogs.prev')}
          </button>
          <span className="muted">
            {page + 1} / {totalPages}
          </span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={page >= totalPages - 1}
            onClick={() => setPage((p) => p + 1)}
          >
            {t('auditLogs.next')}
          </button>
        </div>
      )}
    </>
  );
}
