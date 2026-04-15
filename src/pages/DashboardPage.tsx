import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CustomerActivitySummaryBar,
  CustomerOrdersCharts,
  CustomerOrdersVolumeBar,
} from '@/components/customer/CustomerAnalyticsCharts';
import { CustomerEmptyState } from '@/components/customer/CustomerEmptyState';
import { ManagerDashboard } from '@/components/dashboard/ManagerDashboard';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/i18n/I18nContext';
import * as api from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import { formatCurrencyAmount, formatDateLocale } from '@/i18n/formatLocale';
import type { CustomerDashboardResponse, DashboardResponse, OrderResponse } from '@/api/types';

function greetingKey(hour: number): 'greetingMorning' | 'greetingAfternoon' | 'greetingEvening' | 'greetingNight' {
  if (hour >= 5 && hour < 12) return 'greetingMorning';
  if (hour >= 12 && hour < 18) return 'greetingAfternoon';
  if (hour >= 18 && hour < 22) return 'greetingEvening';
  return 'greetingNight';
}

function orderStatusBadgeClass(status: string): string {
  switch (status) {
    case 'PENDING':
    case 'PRE_ORDER':
    case 'AWAITING_STOCK':
      return 'badge badge-yellow';
    case 'DELIVERED':
      return 'badge badge-green';
    case 'CANCELLED':
      return 'badge badge-red';
    default:
      return 'badge badge-blue';
  }
}

function orderStatusLabel(t: (k: string) => string, status: string): string {
  const key = `orders.status.${status}`;
  const label = t(key);
  return label === key ? status : label;
}

export function DashboardPage() {
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const [m, setM] = useState<DashboardResponse | null>(null);
  const [c, setC] = useState<CustomerDashboardResponse | null>(null);
  const [customerOrders, setCustomerOrders] = useState<OrderResponse[]>([]);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const run = async () => {
      try {
        if (user?.role === 'CUSTOMER') {
          const [d, orders] = await Promise.all([api.customerDashboard(), api.customerOrders()]);
          if (alive) {
            setC(d);
            setCustomerOrders(orders);
          }
        } else {
          const d = await api.managerDashboard();
          if (alive) setM(d);
        }
      } catch (e) {
        if (alive) setErr(apiErrorMessage(e));
      } finally {
        if (alive) setLoading(false);
      }
    };
    void run();
    return () => {
      alive = false;
    };
  }, [user?.role]);

  if (loading) return <div className="loading">{t('common.loading')}</div>;
  if (err) return <p className="err">{err}</p>;

  if (user?.role === 'CUSTOMER' && c) {
    const firstName = user?.firstName?.trim() || t('common.name');
    const greeting = t(`dashboard.${greetingKey(new Date().getHours())}`, { name: firstName });
    return (
      <>
        <div className="page-header">
          <div className="page-title">
            <h1>{t('dashboard.titleCustomer')}</h1>
            <p className="dashboard-greeting">{greeting}</p>
          </div>
        </div>
        <div className="customer-stat-strip">
          <div className="customer-stat-pill">
            <div className="customer-stat-pill__label">{t('dashboard.myOrders')}</div>
            <div className="customer-stat-pill__value">{c.myTotalOrders}</div>
          </div>
          <div className="customer-stat-pill">
            <div className="customer-stat-pill__label">{t('dashboard.pendingMine')}</div>
            <div className="customer-stat-pill__value">{c.pendingOrders}</div>
          </div>
          <div className="customer-stat-pill">
            <div className="customer-stat-pill__label">{t('dashboard.delivered')}</div>
            <div className="customer-stat-pill__value">{c.deliveredOrders}</div>
          </div>
          <div className="customer-stat-pill">
            <div className="customer-stat-pill__label">{t('dashboard.totalDebt')}</div>
            <div className="customer-stat-pill__value">{formatCurrencyAmount(locale, c.totalDebt)}</div>
          </div>
          {user?.customerProfile?.creditBalance != null && Number(user.customerProfile.creditBalance) > 0 && (
            <div className="customer-stat-pill">
              <div className="customer-stat-pill__label">{t('dashboard.walletCredit')}</div>
              <div className="customer-stat-pill__value">{formatCurrencyAmount(locale, user.customerProfile.creditBalance)}</div>
            </div>
          )}
        </div>

        <div className="customer-chart-grid">
          <CustomerOrdersCharts
            orders={customerOrders}
            t={t}
            titleOrders={t('customer.chartOrdersByStatus')}
            subtitleOrders={t('customer.chartOrdersByStatusSub')}
          />
          <CustomerOrdersVolumeBar
            orders={customerOrders}
            t={t}
            title={t('customer.chartOrdersVolume')}
            subtitle={t('customer.chartOrdersVolumeSub')}
          />
          <CustomerActivitySummaryBar
            dashboard={c}
            t={t}
            title={t('customer.chartActivity')}
            subtitle={t('customer.chartActivitySub')}
          />
        </div>

        <div className="customer-table-card">
          <div className="card-header" style={{ padding: '16px 20px', borderBottom: '1px solid rgba(34,197,94,0.12)' }}>
            <div className="card-title">{t('dashboard.recentOrders')}</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Link to="/app/new-order" className="btn btn-primary btn-sm">
                {t('nav.newOrder')}
              </Link>
              <Link to="/app/my-orders" className="btn btn-outline btn-sm">
                {t('dashboard.viewAll')}
              </Link>
            </div>
          </div>
          {(c.recentOrders ?? []).length === 0 ? (
            <CustomerEmptyState titleKey="customer.emptyOrdersTitle" hintKey="customer.emptyOrdersHint" iconClass="fa-cart-shopping" />
          ) : (
            <div className="table-wrap">
              <table className="customer-table">
                <thead>
                  <tr>
                    <th>{t('dashboard.ref')}</th>
                    <th>{t('common.status')}</th>
                    <th>{t('dashboard.date')}</th>
                    <th>{t('common.amount')}</th>
                  </tr>
                </thead>
                <tbody>
                  {(c.recentOrders ?? []).map((o) => (
                    <tr key={o.id}>
                      <td className="cell-strong">{o.orderNumber}</td>
                      <td>
                        <span className={orderStatusBadgeClass(o.status)}>{orderStatusLabel(t, o.status)}</span>
                      </td>
                      <td className="cell-mono">{formatDateLocale(locale, o.orderDate ?? undefined)}</td>
                      <td className="cell-mono">{formatCurrencyAmount(locale, o.totalAmount)}</td>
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

  if (!m) return null;

  return <ManagerDashboard data={m} />;
}
