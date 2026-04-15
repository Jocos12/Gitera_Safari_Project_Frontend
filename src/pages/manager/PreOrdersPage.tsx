import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import type { OrderResponse, PreOrderSummaryResponse } from '@/api/types';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/i18n/I18nContext';
import { ManagerPerm } from '@/components/permissions/ManagerPerm';
import '@/styles/suppliers.css';
import '@/styles/preorders.css';

export function PreOrdersPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const isManager = user?.role === 'MANAGER';
  const [rows, setRows] = useState<OrderResponse[]>([]);
  const [summary, setSummary] = useState<PreOrderSummaryResponse | null>(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [busyConfirmId, setBusyConfirmId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setErr('');
    try {
      const [list, sum] = await Promise.all([api.managerListPreOrders(), api.managerPreOrdersSummary()]);
      setRows(list);
      setSummary(sum);
    } catch (e) {
      setErr(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function fulfill(id: number) {
    setBusyId(id);
    setErr('');
    try {
      await api.managerFulfillPreOrder(id);
      await load();
    } catch (e) {
      setErr(apiErrorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  async function confirmCommitment(id: number) {
    setBusyConfirmId(id);
    setErr('');
    try {
      await api.managerConfirmPreOrderCommitment(id);
      await load();
    } catch (e) {
      setErr(apiErrorMessage(e));
    } finally {
      setBusyConfirmId(null);
    }
  }

  function statusLabel(s: string) {
    const key = `orders.status.${s}` as const;
    const v = t(key);
    return v === key ? s : v;
  }

  return (
    <div className="preorders-page">
      <div className="page-header suppliers-page-header preorders-hero">
        <div className="page-title">
          <h1>{t('preOrders.title')}</h1>
          <p>{t('preOrders.subtitle')}</p>
        </div>
        <div className="suppliers-header-actions">
          <Link to="/app/orders" className="btn btn-outline btn-sm">
            {t('orders.title')}
          </Link>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => load()} disabled={loading}>
            {t('preOrders.refresh')}
          </button>
        </div>
      </div>

      {err && <p className="err">{err}</p>}

      {summary && (
        <div className="preorders-kpi-grid">
          <div className="card preorders-kpi-card">
            <div className="card-title preorders-kpi-title">{t('preOrders.summaryTitle')}</div>
            <div className="preorders-stat-list">
              <div className="preorders-stat-row">
                <span>{t('preOrders.preOrderCount')}</span>
                <strong>{summary.preOrderCount}</strong>
              </div>
              <div className="preorders-stat-row">
                <span>{t('preOrders.awaitingCount')}</span>
                <strong>{summary.awaitingStockCount}</strong>
              </div>
              <div className="preorders-stat-row is-total">
                <span>{t('preOrders.totalPending')}</span>
                <strong>{summary.totalPendingPreOrders}</strong>
              </div>
            </div>
          </div>
          <div className="card preorders-kpi-card">
            <div className="card-title preorders-kpi-title">{t('preOrders.productsTitle')}</div>
            {(summary.productsAffected ?? []).length === 0 ? (
              <p className="muted">—</p>
            ) : (
              <ul className="preorders-product-list">
                {summary.productsAffected!.map((p) => (
                  <li key={p.woodProductId}>
                    <span className="preorders-product-name">{p.productName ?? `#${p.woodProductId}`}</span>
                    <span className="preorders-product-count">
                      {p.orderCount} {t('preOrders.ordersWord')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      <div className="card preorders-main-card">
        {loading && <p className="muted">{t('common.loading')}</p>}
        {!loading && rows.length === 0 && (
          <div className="preorders-empty">
            <i className="fa-regular fa-circle-check" />
            <p className="muted">{t('preOrders.empty')}</p>
          </div>
        )}
        {!loading && rows.length > 0 && (
          <div className="table-wrap preorders-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t('orders.ref')}</th>
                  <th>{t('orders.client')}</th>
                  <th>{t('common.status')}</th>
                  <th>{t('preOrders.colType')}</th>
                  <th>{t('preOrders.colCommitment')}</th>
                  <th>{t('orders.total')}</th>
                  <th>{t('orders.date')}</th>
                  <th>{t('orders.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((o) => (
                  <tr key={o.id} className="preorders-row">
                    <td>
                      <Link to={`/app/orders/${o.id}`}>
                        <b>{o.orderNumber}</b>
                      </Link>
                    </td>
                    <td>{o.customerName ?? '—'}</td>
                    <td>
                      <span className="badge badge-yellow">{statusLabel(o.status)}</span>
                    </td>
                    <td>
                      {o.backOrder ? (
                        <span className="badge badge-blue">{t('preOrders.typeBack')}</span>
                      ) : (
                        <span className="muted">{t('preOrders.typePre')}</span>
                      )}
                    </td>
                    <td>
                      {o.preOrderCustomerConfirmed ? (
                        <span className="badge badge-green">{t('preOrders.commitmentYes')}</span>
                      ) : (
                        <span className="badge badge-red">{t('preOrders.commitmentNo')}</span>
                      )}
                    </td>
                    <td>{o.totalAmount ?? '—'}</td>
                    <td>{o.orderDate ? String(o.orderDate).slice(0, 10) : '—'}</td>
                    <td>
                      <div className="preorders-actions">
                        <Link to={`/app/orders/${o.id}`} className="btn btn-outline btn-sm">
                          {t('orders.view')}
                        </Link>
                        {!o.preOrderCustomerConfirmed && (
                          <ManagerPerm module="PRE_ORDERS" action="edit">
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              disabled={busyConfirmId === o.id}
                              onClick={() => confirmCommitment(o.id)}
                            >
                              {busyConfirmId === o.id ? '…' : t('preOrders.confirmCustomer')}
                            </button>
                          </ManagerPerm>
                        )}
                        <ManagerPerm module="PRE_ORDERS" action="edit">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={
                              busyId === o.id || (isManager && o.preOrderCustomerConfirmed === false)
                            }
                            onClick={() => fulfill(o.id)}
                          >
                            {busyId === o.id ? '…' : t('preOrders.fulfill')}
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
      </div>
    </div>
  );
}
