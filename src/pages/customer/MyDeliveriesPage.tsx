import { useEffect, useState } from 'react';
import * as api from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import type { DeliveryResponse } from '@/api/types';
import { CustomerEmptyState } from '@/components/customer/CustomerEmptyState';
import { useI18n } from '@/i18n/I18nContext';
import { formatDateLocale } from '@/i18n/formatLocale';

function deliveryBadgeClass(status: string): string {
  const s = (status || '').toUpperCase();
  if (s === 'DELIVERED') return 'badge badge-green';
  if (s === 'FAILED' || s === 'RETURNED') return 'badge badge-red';
  if (s === 'IN_TRANSIT') return 'badge badge-blue';
  return 'badge badge-yellow';
}

export function MyDeliveriesPage() {
  const { t, locale } = useI18n();
  const [rows, setRows] = useState<DeliveryResponse[]>([]);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .customerDeliveries()
      .then(setRows)
      .catch((e) => setErr(apiErrorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <div className="page-header customer-portal-page-header">
        <div className="page-title">
          <h1>{t('customer.myDeliveries')}</h1>
        </div>
      </div>
      {err && <p className="err">{err}</p>}
      <div className="customer-table-card">
        {loading ? (
          <p className="muted" style={{ padding: 24 }}>
            {t('common.loading')}
          </p>
        ) : rows.length === 0 ? (
          <CustomerEmptyState titleKey="customer.emptyDeliveriesTitle" hintKey="customer.emptyDeliveriesHint" iconClass="fa-truck" />
        ) : (
          <div className="table-wrap">
            <table className="customer-table">
              <thead>
                <tr>
                  <th>{t('customer.deliveryNumber')}</th>
                  <th>{t('customer.deliveryOrder')}</th>
                  <th>{t('customer.deliveryStatus')}</th>
                  <th>{t('customer.deliveryScheduled')}</th>
                  <th>{t('customer.deliveryDriver')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((d) => (
                  <tr key={d.id}>
                    <td className="cell-strong">{d.deliveryNumber}</td>
                    <td>{d.orderNumber ?? '—'}</td>
                    <td>
                      <span className={deliveryBadgeClass(d.status)}>{d.status?.replace(/_/g, ' ') ?? '—'}</span>
                    </td>
                    <td className="cell-mono">{d.scheduledDate ? formatDateLocale(locale, d.scheduledDate) : '—'}</td>
                    <td>{d.driverName || '—'}</td>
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
