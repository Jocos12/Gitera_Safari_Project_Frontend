import { useEffect, useState } from 'react';
import * as api from '@/api/api';
import type {
  CustomerProfileResponse,
  SupplierResponse,
  UserResponse,
  WoodProductResponse,
} from '@/api/types';
import { useI18n } from '@/i18n/I18nContext';

export type ReportExtraFiltersState = {
  productId: string;
  customerId: string;
  supplierId: string;
  userId: string;
  movementType: string;
  paymentMethod: string;
  orderStatus: string;
  role: string;
  sortBy: string;
  sortDirection: string;
};

const EMPTY: ReportExtraFiltersState = {
  productId: '',
  customerId: '',
  supplierId: '',
  userId: '',
  movementType: '',
  paymentMethod: '',
  orderStatus: '',
  role: '',
  sortBy: '',
  sortDirection: 'ASC',
};

export const defaultReportExtraFilters = (): ReportExtraFiltersState => ({ ...EMPTY });

type SortOpt = { value: string; labelKey: string };

function sortOptionsForCategory(category: string): SortOpt[] {
  const common: SortOpt[] = [
    { value: 'date', labelKey: 'reports.sort.col.date' },
    { value: '', labelKey: 'reports.sort.default' },
  ];
  switch (category) {
    case 'stock-movements':
      return [
        { value: 'date', labelKey: 'reports.sort.col.date' },
        { value: 'product', labelKey: 'reports.sort.col.product' },
        { value: 'type', labelKey: 'reports.sort.col.type' },
        { value: 'reference', labelKey: 'reports.sort.col.reference' },
        { value: '', labelKey: 'reports.sort.default' },
      ];
    case 'payments':
      return [
        { value: 'date', labelKey: 'reports.sort.col.date' },
        { value: 'customer', labelKey: 'reports.sort.col.customer' },
        { value: 'amount', labelKey: 'reports.sort.col.amount' },
        { value: 'method', labelKey: 'reports.sort.col.method' },
        { value: '', labelKey: 'reports.sort.default' },
      ];
    case 'sales-orders':
      return [
        { value: 'date', labelKey: 'reports.sort.col.date' },
        { value: 'customer', labelKey: 'reports.sort.col.customer' },
        { value: 'netTotal', labelKey: 'reports.sort.col.amount' },
        { value: 'status', labelKey: 'reports.sort.col.status' },
        { value: 'orderNo', labelKey: 'reports.sort.col.orderNo' },
        { value: '', labelKey: 'reports.sort.default' },
      ];
    case 'stock-batches':
      return [
        { value: 'date', labelKey: 'reports.sort.col.date' },
        { value: 'product', labelKey: 'reports.sort.col.product' },
        { value: 'supplier', labelKey: 'reports.sort.col.supplier' },
        { value: 'batchNo', labelKey: 'reports.sort.col.batchNo' },
        { value: '', labelKey: 'reports.sort.default' },
      ];
    case 'deliveries':
      return [
        { value: 'date', labelKey: 'reports.sort.col.date' },
        { value: 'customer', labelKey: 'reports.sort.col.customer' },
        { value: 'status', labelKey: 'reports.sort.col.status' },
        { value: 'deliveryNo', labelKey: 'reports.sort.col.deliveryNo' },
        { value: '', labelKey: 'reports.sort.default' },
      ];
    case 'customer-debts':
      return [
        { value: 'customerName', labelKey: 'reports.sort.col.customer' },
        { value: 'outstandingDebt', labelKey: 'reports.sort.col.outstanding' },
        { value: 'date', labelKey: 'reports.sort.col.date' },
        { value: '', labelKey: 'reports.sort.default' },
      ];
    case 'suppliers':
      return [
        { value: 'supplierName', labelKey: 'reports.sort.col.supplier' },
        { value: 'totalValue', labelKey: 'reports.sort.col.amount' },
        { value: 'date', labelKey: 'reports.sort.col.date' },
        { value: '', labelKey: 'reports.sort.default' },
      ];
    case 'products':
      return [
        { value: 'productName', labelKey: 'reports.sort.col.product' },
        { value: 'currentStock', labelKey: 'reports.sort.col.qty' },
        { value: 'date', labelKey: 'reports.sort.col.date' },
        { value: '', labelKey: 'reports.sort.default' },
      ];
    case 'user-activity':
      return [
        { value: 'userName', labelKey: 'reports.sort.col.userName' },
        { value: 'role', labelKey: 'reports.sort.col.role' },
        { value: 'email', labelKey: 'reports.sort.col.email' },
        { value: 'date', labelKey: 'reports.sort.col.date' },
        { value: '', labelKey: 'reports.sort.default' },
      ];
    case 'user-activity-by-role':
      return [
        { value: 'role', labelKey: 'reports.sort.col.role' },
        { value: 'totalActions', labelKey: 'reports.sort.col.totalActions' },
        { value: 'userCount', labelKey: 'reports.sort.col.userCount' },
        { value: '', labelKey: 'reports.sort.default' },
      ];
    case 'invoices':
      return [
        { value: 'issueDate', labelKey: 'reports.sort.col.date' },
        { value: 'customer', labelKey: 'reports.sort.col.customer' },
        { value: 'netTotal', labelKey: 'reports.sort.col.amount' },
        { value: '', labelKey: 'reports.sort.default' },
      ];
    default:
      return common;
  }
}

const MOVEMENT_TYPES = ['IN', 'OUT', 'ADJUSTMENT', 'RETURN', 'DAMAGED', 'LOST'] as const;

const ORDER_STATUSES = [
  'PENDING',
  'PRE_ORDER',
  'AWAITING_STOCK',
  'CONFIRMED',
  'IN_PROGRESS',
  'READY_FOR_DELIVERY',
  'DELIVERED',
  'COMPLETED',
  'CANCELLED',
  'REFUNDED',
] as const;

const PAYMENT_METHODS = [
  'CASH',
  'MOBILE_MONEY',
  'BANK_TRANSFER',
  'CHEQUE',
  'CREDIT',
] as const;

const ROLES = ['ADMIN', 'MANAGER', 'CUSTOMER'] as const;

export function ReportAdvancedFilters({
  category,
  value,
  onChange,
}: {
  category: string;
  value: ReportExtraFiltersState;
  onChange: (next: ReportExtraFiltersState) => void;
}) {
  const { t } = useI18n();
  const [products, setProducts] = useState<WoodProductResponse[]>([]);
  const [customers, setCustomers] = useState<CustomerProfileResponse[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierResponse[]>([]);
  const [users, setUsers] = useState<UserResponse[]>([]);

  const patch = (p: Partial<ReportExtraFiltersState>) => onChange({ ...value, ...p });

  useEffect(() => {
    let cancelled = false;
    const needProducts =
      category === 'stock-movements' ||
      category === 'stock-batches' ||
      category === 'products' ||
      category === 'price-changes';
    const needCustomers =
      category === 'payments' ||
      category === 'sales-orders' ||
      category === 'customer-debts' ||
      category === 'deliveries' ||
      category === 'invoices';
    const needSuppliers =
      category === 'stock-batches' || category === 'suppliers' || category === 'stock-movements';
    const needUsers = category === 'user-activity';

    (async () => {
      try {
        if (needProducts && !cancelled) {
          const page = await api.listWoodProducts({ page: 0, size: 500 });
          setProducts(page.content ?? []);
        }
        if (needCustomers && !cancelled) {
          const list = await api.listManagerCustomers();
          setCustomers(list ?? []);
        }
        if (needSuppliers && !cancelled) {
          const page = await api.listSuppliers(0, 300);
          setSuppliers(page.content ?? []);
        }
        if (needUsers && !cancelled) {
          const page = await api.listUsers({ page: 0, size: 200 });
          setUsers(page.content ?? []);
        }
      } catch {
        /* keep empty */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [category]);

  const sortOpts = sortOptionsForCategory(category);

  return (
    <section className="reports-advanced-filters" aria-label={t('reports.filter.advancedTitle')}>
      <header className="reports-advanced-filters__head">
        <h4 className="reports-advanced-filters__title">{t('reports.filter.advancedTitle')}</h4>
        <p className="reports-advanced-filters__subtitle">{t('reports.filter.advancedSubtitle')}</p>
      </header>
      <div className="reports-advanced-filters__grid">
        {category === 'stock-movements' && (
          <>
            <div className="reports-advanced-filters__field">
              <label>{t('reports.filter.product')}</label>
              <select
                value={value.productId}
                onChange={(e) => patch({ productId: e.target.value })}
              >
                <option value="">{t('reports.filter.allProducts')}</option>
                {products.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="reports-advanced-filters__field">
              <label>{t('reports.filter.supplier')}</label>
              <select
                value={value.supplierId}
                onChange={(e) => patch({ supplierId: e.target.value })}
              >
                <option value="">{t('reports.filter.allSuppliers')}</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="reports-advanced-filters__field">
              <label>{t('reports.filter.movementType')}</label>
              <select
                value={value.movementType}
                onChange={(e) => patch({ movementType: e.target.value })}
              >
                <option value="">{t('reports.filter.allTypes')}</option>
                {MOVEMENT_TYPES.map((mt) => (
                  <option key={mt} value={mt}>
                    {mt}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}

        {(category === 'payments' || category === 'sales-orders' || category === 'customer-debts' || category === 'deliveries' || category === 'invoices') && (
          <div className="reports-advanced-filters__field">
            <label>{t('reports.filter.customer')}</label>
            <select
              value={value.customerId}
              onChange={(e) => patch({ customerId: e.target.value })}
            >
              <option value="">{t('reports.filter.allCustomers')}</option>
              {customers.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.companyName ?? `#${c.id}`}
                </option>
              ))}
            </select>
          </div>
        )}

        {(category === 'payments' || category === 'sales-orders') && (
          <div className="reports-advanced-filters__field">
            <label>{t('reports.filter.paymentMethod')}</label>
            <select
              value={value.paymentMethod}
              onChange={(e) => patch({ paymentMethod: e.target.value })}
            >
              <option value="">{t('reports.filter.allMethods')}</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
        )}

        {category === 'sales-orders' && (
          <div className="reports-advanced-filters__field">
            <label>{t('reports.filter.orderStatus')}</label>
            <select
              value={value.orderStatus}
              onChange={(e) => patch({ orderStatus: e.target.value })}
            >
              <option value="">{t('reports.filter.allStatuses')}</option>
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
        )}

        {(category === 'stock-batches' || category === 'suppliers') && (
          <>
            <div className="reports-advanced-filters__field">
              <label>{t('reports.filter.supplier')}</label>
              <select
                value={value.supplierId}
                onChange={(e) => patch({ supplierId: e.target.value })}
              >
                <option value="">{t('reports.filter.allSuppliers')}</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            {category === 'stock-batches' && (
              <div className="reports-advanced-filters__field">
                <label>{t('reports.filter.product')}</label>
                <select
                  value={value.productId}
                  onChange={(e) => patch({ productId: e.target.value })}
                >
                  <option value="">{t('reports.filter.allProducts')}</option>
                  {products.map((p) => (
                    <option key={p.id} value={String(p.id)}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </>
        )}

        {category === 'products' && (
          <div className="reports-advanced-filters__field">
            <label>{t('reports.filter.product')}</label>
            <select
              value={value.productId}
              onChange={(e) => patch({ productId: e.target.value })}
            >
              <option value="">{t('reports.filter.allProducts')}</option>
              {products.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {category === 'price-changes' && (
          <div className="reports-advanced-filters__field">
            <label>{t('reports.filter.product')}</label>
            <select
              value={value.productId}
              onChange={(e) => patch({ productId: e.target.value })}
            >
              <option value="">{t('reports.filter.allProducts')}</option>
              {products.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {(category === 'user-activity' || category === 'user-activity-by-role') && (
          <div className="reports-advanced-filters__field">
            <label>{t('reports.filter.role')}</label>
            <select value={value.role} onChange={(e) => patch({ role: e.target.value })}>
              <option value="">{t('reports.filter.allRoles')}</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {t(`header.roles.${r}`)}
                </option>
              ))}
            </select>
          </div>
        )}

        {category === 'user-activity' && (
          <div className="reports-advanced-filters__field">
            <label>{t('reports.filter.user')}</label>
            <select value={value.userId} onChange={(e) => patch({ userId: e.target.value })}>
              <option value="">{t('reports.filter.allUsers')}</option>
              {users.map((u) => {
                const name = `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || u.email;
                return (
                  <option key={u.id} value={String(u.id)}>
                    {name}
                  </option>
                );
              })}
            </select>
          </div>
        )}

        <div className="reports-advanced-filters__field">
          <label>{t('reports.sort.sortBy')}</label>
          <select
            value={value.sortBy}
            onChange={(e) => patch({ sortBy: e.target.value })}
          >
            {sortOpts.map((o) => (
              <option key={o.value || '_default'} value={o.value}>
                {t(o.labelKey)}
              </option>
            ))}
          </select>
        </div>
        <div className="reports-advanced-filters__field">
          <label>{t('reports.sort.sortDirection')}</label>
          <select
            value={value.sortDirection}
            onChange={(e) => patch({ sortDirection: e.target.value })}
          >
            <option value="ASC">{t('reports.sort.asc')}</option>
            <option value="DESC">{t('reports.sort.desc')}</option>
          </select>
        </div>
      </div>
    </section>
  );
}
