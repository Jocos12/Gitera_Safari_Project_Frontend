import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import type { OrderResponse } from '@/api/types';
import { CustomerOrdersCharts, CustomerOrdersVolumeBar } from '@/components/customer/CustomerAnalyticsCharts';
import { CustomerEmptyState } from '@/components/customer/CustomerEmptyState';
import { useI18n } from '@/i18n/I18nContext';
import { formatCurrencyAmount, toNumber } from '@/i18n/formatLocale';

function statusClass(s: string): string {
  if (s === 'PRE_ORDER' || s === 'AWAITING_STOCK') return 'badge badge-yellow';
  if (s === 'DELIVERED' || s === 'COMPLETED') return 'badge badge-green';
  if (s === 'CANCELLED' || s === 'REFUNDED') return 'badge badge-gray';
  return 'badge badge-blue';
}

export function MyOrdersPage() {
  const { t, locale } = useI18n();
  const [rows, setRows] = useState<OrderResponse[]>([]);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  const stats = useMemo(() => {
    let pending = 0;
    let delivered = 0;
    for (const o of rows) {
      const s = o.status || '';
      if (s === 'DELIVERED' || s === 'COMPLETED') delivered++;
      else if (s !== 'CANCELLED' && s !== 'REFUNDED') pending++;
    }
    return { total: rows.length, pending, delivered };
  }, [rows]);

  function statusLabel(s: string) {
    const key = `orders.status.${s}` as const;
    const v = t(key);
    return v === key ? s : v;
  }

  useEffect(() => {
    api
      .customerOrders()
      .then(setRows)
      .catch((e) => setErr(apiErrorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <div className="page-header customer-portal-page-header">
        <div className="page-title">
          <h1>{t('customer.myOrders')}</h1>
        </div>
        <Link to="/app/new-order" className="btn btn-primary btn-sm">
          {t('nav.newOrder')}
        </Link>
      </div>
      {err && <p className="err">{err}</p>}

      {!loading && rows.length > 0 && (
        <>
          <div className="customer-stat-strip">
            <div className="customer-stat-pill">
              <div className="customer-stat-pill__label">{t('customer.statTotalOrders')}</div>
              <div className="customer-stat-pill__value">{stats.total}</div>
            </div>
            <div className="customer-stat-pill">
              <div className="customer-stat-pill__label">{t('customer.statPending')}</div>
              <div className="customer-stat-pill__value">{stats.pending}</div>
            </div>
            <div className="customer-stat-pill">
              <div className="customer-stat-pill__label">{t('customer.statDelivered')}</div>
              <div className="customer-stat-pill__value">{stats.delivered}</div>
            </div>
          </div>
          <div className="customer-chart-grid">
            <CustomerOrdersCharts
              orders={rows}
              t={t}
              titleOrders={t('customer.chartOrdersByStatus')}
              subtitleOrders={t('customer.chartOrdersByStatusSub')}
            />
            <CustomerOrdersVolumeBar
              orders={rows}
              t={t}
              title={t('customer.chartOrdersVolume')}
              subtitle={t('customer.chartOrdersVolumeSub')}
            />
          </div>
        </>
      )}

      <div className="customer-table-card">
        {loading ? (
          <p className="muted" style={{ padding: 24 }}>
            {t('common.loading')}
          </p>
        ) : rows.length === 0 ? (
          <CustomerEmptyState titleKey="customer.emptyOrdersTitle" hintKey="customer.emptyOrdersHint" iconClass="fa-cart-shopping" />
        ) : (
          <div className="table-wrap">
            <table className="customer-table">
              <thead>
                <tr>
                  <th>{t('customer.orderRef')}</th>
                  <th>{t('common.status')}</th>
                  <th>{t('customer.total')}</th>
                  <th>{t('customer.paid')}</th>
                  <th>{t('customer.remaining')}</th>
                  <th>{t('customer.debtCarried')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <span className="cell-strong">{o.orderNumber}</span>
                      {o.preOrder && (
                        <span className="badge badge-yellow" style={{ marginLeft: 8 }}>
                          {t('customer.preOrder')}
                        </span>
                      )}
                      {o.backOrder && (
                        <span className="badge badge-blue" style={{ marginLeft: 8 }}>
                          {t('preOrders.typeBack')}
                        </span>
                      )}
                    </td>
                    <td>
                      <span className={statusClass(o.status)}>{statusLabel(o.status)}</span>
                    </td>
                    <td className="cell-mono">{formatCurrencyAmount(locale, o.totalAmount)}</td>
                    <td className="cell-mono">{formatCurrencyAmount(locale, o.paidAmount)}</td>
                    <td className="cell-mono">{formatCurrencyAmount(locale, o.remainingAmount)}</td>
                    <td className="cell-mono">
                      {toNumber(o.debtCarriedOver) > 0 ? formatCurrencyAmount(locale, o.debtCarriedOver) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
