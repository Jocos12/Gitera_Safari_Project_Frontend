import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import * as api from '@/api/api';
import { filePublicUrl } from '@/api/api';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/i18n/I18nContext';
import { LOGO_GITERA_URL } from '@/assets/logo';
import type { ManagerPermissionModule, Role } from '@/api/types';
import { managerNavCanViewModule, managerNavIsRestricted } from '@/utils/managerNav';

type NavLabelKey =
  | 'dashboard'
  | 'analytics'
  | 'inventory'
  | 'stock'
  | 'suppliers'
  | 'supplierReceipts'
  | 'orders'
  | 'preOrders'
  | 'newOrder'
  | 'deliveries'
  | 'invoices'
  | 'payments'
  | 'financeOverview'
  | 'traceability'
  | 'myOrders'
  | 'myDebts'
  | 'myDeliveries'
  | 'myInvoices'
  | 'debtsManager'
  | 'debtClaims'
  | 'users'
  | 'customerUsers'
  | 'broadcast'
  | 'managerCredentials'
  | 'reports'
  | 'auditLogs'
  | 'aiAssistant'
  | 'notifications'
  | 'settings'
  | 'profile';

type Item = {
  to: string;
  icon: string;
  labelKey: NavLabelKey;
  roles?: Role[];
  /** When manager has saved credentials, require VIEW for this module. */
  managerModule?: ManagerPermissionModule;
  /** Hidden for managers with custom credentials (not part of the nine modules). */
  staffOnlyExtra?: boolean;
};

const ITEMS: Item[] = [
  { to: '/app/dashboard', icon: 'fa-gauge-high', labelKey: 'dashboard' },
  {
    to: '/app/ai-assistant',
    icon: 'fa-wand-magic-sparkles',
    labelKey: 'aiAssistant',
    roles: ['ADMIN', 'MANAGER'],
    staffOnlyExtra: true,
  },
  {
    to: '/app/analytics',
    icon: 'fa-chart-line',
    labelKey: 'analytics',
    roles: ['ADMIN', 'MANAGER'],
    staffOnlyExtra: true,
  },
  { to: '/app/inventory', icon: 'fa-boxes-stacked', labelKey: 'inventory', roles: ['ADMIN', 'MANAGER'], managerModule: 'INVENTORY' },
  { to: '/app/stock', icon: 'fa-warehouse', labelKey: 'stock', roles: ['ADMIN', 'MANAGER'], managerModule: 'STOCK' },
  { to: '/app/suppliers', icon: 'fa-truck', labelKey: 'suppliers', roles: ['ADMIN', 'MANAGER'], managerModule: 'SUPPLIERS' },
  {
    to: '/app/supplier-receipts',
    icon: 'fa-receipt',
    labelKey: 'supplierReceipts',
    roles: ['ADMIN', 'MANAGER'],
    managerModule: 'SUPPLIERS',
  },
  { to: '/app/orders', icon: 'fa-file-invoice', labelKey: 'orders', roles: ['ADMIN', 'MANAGER'], managerModule: 'ORDERS_SALES' },
  { to: '/app/pre-orders', icon: 'fa-clock', labelKey: 'preOrders', roles: ['ADMIN', 'MANAGER'], managerModule: 'PRE_ORDERS' },
  { to: '/app/payments', icon: 'fa-money-bill-wave', labelKey: 'payments', roles: ['ADMIN', 'MANAGER'], managerModule: 'PAYMENTS' },
  {
    to: '/app/finance',
    icon: 'fa-coins',
    labelKey: 'financeOverview',
    roles: ['ADMIN', 'MANAGER'],
    managerModule: 'FINANCIAL_OVERVIEW',
  },
  { to: '/app/debts', icon: 'fa-scale-balanced', labelKey: 'debtsManager', roles: ['ADMIN', 'MANAGER'], managerModule: 'DEBTS_MANAGER' },
  { to: '/app/debt-claims', icon: 'fa-inbox', labelKey: 'debtClaims', roles: ['ADMIN', 'MANAGER'], managerModule: 'DEBTS_MANAGER' },
  { to: '/app/invoices', icon: 'fa-file-invoice-dollar', labelKey: 'invoices', roles: ['ADMIN', 'MANAGER'], managerModule: 'INVOICES' },
  {
    to: '/app/deliveries',
    icon: 'fa-map-location-dot',
    labelKey: 'deliveries',
    roles: ['ADMIN', 'MANAGER'],
    staffOnlyExtra: true,
  },
  {
    to: '/app/traceability',
    icon: 'fa-route',
    labelKey: 'traceability',
    roles: ['ADMIN', 'MANAGER'],
    staffOnlyExtra: true,
  },
  { to: '/app/new-order', icon: 'fa-plus', labelKey: 'newOrder', roles: ['CUSTOMER'] },
  { to: '/app/my-orders', icon: 'fa-cart-shopping', labelKey: 'myOrders', roles: ['CUSTOMER'] },
  { to: '/app/my-debts', icon: 'fa-hand-holding-dollar', labelKey: 'myDebts', roles: ['CUSTOMER'] },
  { to: '/app/my-deliveries', icon: 'fa-truck-fast', labelKey: 'myDeliveries', roles: ['CUSTOMER'] },
  { to: '/app/my-invoices', icon: 'fa-file-lines', labelKey: 'myInvoices', roles: ['CUSTOMER'] },
  { to: '/app/users', icon: 'fa-users', labelKey: 'users', roles: ['ADMIN'] },
  {
    to: '/app/customer-users',
    icon: 'fa-user-group',
    labelKey: 'customerUsers',
    roles: ['MANAGER'],
    managerModule: 'CUSTOMER_MANAGEMENT',
  },
  { to: '/app/admin/broadcast', icon: 'fa-bullhorn', labelKey: 'broadcast', roles: ['ADMIN'] },
  {
    to: '/app/admin/manager-credentials',
    icon: 'fa-id-card-clip',
    labelKey: 'managerCredentials',
    roles: ['ADMIN'],
  },
  { to: '/app/reports', icon: 'fa-file-chart-column', labelKey: 'reports', roles: ['ADMIN', 'MANAGER'], managerModule: 'REPORTS' },
  { to: '/app/audit-logs', icon: 'fa-clipboard-list', labelKey: 'auditLogs', roles: ['ADMIN'] },
  { to: '/app/notifications', icon: 'fa-bell', labelKey: 'notifications' },
  { to: '/app/settings', icon: 'fa-gear', labelKey: 'settings' },
];

export function Sidebar({
  collapsed,
  mobileOpen,
}: {
  collapsed: boolean;
  mobileOpen: boolean;
}) {
  const { user } = useAuth();
  const { t } = useI18n();
  const role = user?.role;
  const [overdueDebts, setOverdueDebts] = useState(0);

  useEffect(() => {
    if (role !== 'ADMIN' && role !== 'MANAGER') return;
    let cancelled = false;
    api
      .getDebtKpis()
      .then((k) => {
        if (!cancelled) setOverdueDebts(k.overdueCount);
      })
      .catch(() => {
        if (!cancelled) setOverdueDebts(0);
      });
    return () => {
      cancelled = true;
    };
  }, [role]);

  const restrictedManager = role === 'MANAGER' && managerNavIsRestricted(user);
  const visible = ITEMS.filter((i) => {
    if (i.roles && !(role && i.roles.includes(role))) return false;
    if (restrictedManager) {
      if (i.staffOnlyExtra) return false;
      if (i.managerModule && !managerNavCanViewModule(user, i.managerModule)) return false;
    }
    return true;
  });
  const fullName = `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() || user?.email || t('nav.profile');
  const avatarSrc = user?.profilePhotoUrl ? filePublicUrl(user.profilePhotoUrl) : '';
  const initials = ((user?.firstName?.[0] ?? '') + (user?.lastName?.[0] ?? '')).toUpperCase() || 'U';

  return (
    <aside
      id="sidebar"
      className={[collapsed ? 'collapsed' : '', mobileOpen ? 'mobile-open' : ''].filter(Boolean).join(' ')}
    >
      <div className="sidebar-logo">
        <div className="brand-lockup">
          <img
            src={LOGO_GITERA_URL}
            alt={t('brand.company')}
            className="logo-gitera"
            width={44}
            height={44}
          />
          <div className="logo-text">
            <h2>{t('brand.product')}</h2>
            <span>{t('brand.tagline')}</span>
          </div>
        </div>
      </div>

      <nav className="nav-section">
        <div className="nav-label">{t('nav.main')}</div>
        {visible.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
            end={item.to === '/app/dashboard'}
          >
            <i className={`fa-solid ${item.icon}`} />
            <span>{t(`nav.${item.labelKey}`)}</span>
            {item.to === '/app/debts' && overdueDebts > 0 && (
              <span
                className="sidebar-nav-badge"
                title={String(overdueDebts)}
                style={{
                  marginLeft: 8,
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '2px 7px',
                  borderRadius: 999,
                  background: '#b91c1c',
                  color: '#fff',
                  lineHeight: 1.2,
                }}
              >
                {overdueDebts > 99 ? '99+' : overdueDebts}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <NavLink to="/app/profile" className="nav-item sidebar-profile-link" style={{ margin: '0 10px' }}>
          {avatarSrc ? (
            <img src={avatarSrc} alt={fullName} className="sidebar-profile-avatar" loading="lazy" />
          ) : (
            <span className="sidebar-profile-avatar sidebar-profile-avatar--fallback">{initials}</span>
          )}
          <span className="sidebar-profile-text">
            <b>{fullName}</b>
            <small>{t('nav.profile')}</small>
          </span>
        </NavLink>
      </div>
    </aside>
  );
}
