import { useEffect, useMemo, useState } from 'react';
import * as api from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import type { DebtResponse } from '@/api/types';
import { CustomerEmptyState } from '@/components/customer/CustomerEmptyState';
import { useI18n } from '@/i18n/I18nContext';
import { formatCurrencyAmount, formatDateLocale, toNumber } from '@/i18n/formatLocale';

function paymentBadgeClass(status: string | undefined | null, overdue: boolean | undefined): string {
  if (overdue) return 'badge badge-red';
  const s = (status || '').toUpperCase();
  if (s === 'PAID' || s === 'COMPLETED') return 'badge badge-green';
  if (s === 'OVERDUE' || s === 'UNPAID') return 'badge badge-red';
  if (s === 'PARTIAL' || s === 'PENDING') return 'badge badge-yellow';
  return 'badge badge-blue';
}

export function MyDebtsPage() {
  const { t, locale } = useI18n();
  const [rows, setRows] = useState<DebtResponse[]>([]);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  const summary = useMemo(() => {
    let remaining = 0;
    let overdueCount = 0;
    for (const d of rows) {
      remaining += toNumber(d.remainingAmount);
      if (d.isOverdue) overdueCount++;
    }
    return { remaining, overdueCount, count: rows.length };
  }, [rows]);

  function statusLabel(s: string | undefined | null) {
    if (!s) return '—';
    const key = `orders.paymentStatus.${s}`;
    const v = t(key);
    return v === key ? s.replace(/_/g, ' ') : v;
  }

  useEffect(() => {
    api
      .customerDebts()
      .then(setRows)
      .catch((e) => setErr(apiErrorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <div className="page-header customer-portal-page-header">
        <div className="page-title">
          <h1>{t('customer.myDebts')}</h1>
        </div>
      </div>
      {err && <p className="err">{err}</p>}

      {!loading && rows.length > 0 && (
        <div className="customer-stat-strip">
          <div className="customer-stat-pill">
            <div className="customer-stat-pill__label">{t('customer.statDebtTotal')}</div>
            <div className="customer-stat-pill__value">{formatCurrencyAmount(locale, summary.remaining)}</div>
          </div>
          <div className="customer-stat-pill">
            <div className="customer-stat-pill__label">{t('customer.debtNumber')}</div>
            <div className="customer-stat-pill__value">{summary.count}</div>
          </div>
          <div className="customer-stat-pill">
            <div className="customer-stat-pill__label">{t('customer.overdueBadge')}</div>
            <div className="customer-stat-pill__value">{summary.overdueCount}</div>
          </div>
        </div>
      )}

      <div className="customer-table-card">
        {loading ? (
          <p className="muted" style={{ padding: 24 }}>
            {t('common.loading')}
          </p>
        ) : rows.length === 0 ? (
          <CustomerEmptyState titleKey="customer.emptyDebtsTitle" hintKey="customer.emptyDebtsHint" iconClass="fa-scale-balanced" />
        ) : (
          <div className="table-wrap">
            <table className="customer-table">
              <thead>
                <tr>
                  <th>{t('customer.debtNumber')}</th>
                  <th>{t('customer.orderRef')}</th>
                  <th>{t('customer.debtOriginal')}</th>
                  <th>{t('customer.paid')}</th>
                  <th>{t('customer.remaining')}</th>
                  <th>{t('customer.due')}</th>
                  <th>{t('customer.debtStatus')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((d) => (
                  <tr key={d.id}>
                    <td className="cell-strong">{d.debtNumber}</td>
                    <td>{d.orderNumber ?? '—'}</td>
                    <td className="cell-mono">{formatCurrencyAmount(locale, d.originalAmount)}</td>
                    <td className="cell-mono">{formatCurrencyAmount(locale, d.paidAmount)}</td>
                    <td className="cell-mono">{formatCurrencyAmount(locale, d.remainingAmount)}</td>
                    <td className="cell-mono">{d.dueDate ? formatDateLocale(locale, d.dueDate) : '—'}</td>
                    <td>
                      {d.isOverdue && (
                        <span className="badge badge-red" style={{ marginRight: 6 }}>
                          {t('customer.overdueBadge')}
                        </span>
                      )}
                      <span className={paymentBadgeClass(d.status, d.isOverdue)}>{statusLabel(d.status)}</span>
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
