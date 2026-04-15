import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import * as api from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import type { OtpActivationRequestResponse, OtpLogEntry, PaymentMethod, Role, UserResponse, UserStatus } from '@/api/types';
import { PasswordRequirements } from '@/components/auth/PasswordRequirements';
import { ModalAlertBanner } from '@/components/modal/ModalAlertBanner';
import { useAuth } from '@/context/AuthContext';
import { isPasswordStrong } from '@/lib/passwordValidation';
import { useI18n } from '@/i18n/I18nContext';
import { formatCurrencyAmount, formatDateLocale } from '@/i18n/formatLocale';
import '@/styles/suppliers.css';
import '@/styles/users.css';

const PAGE_SIZES = [10, 25, 50] as const;
const ROLES: Role[] = ['ADMIN', 'MANAGER', 'CUSTOMER'];
const STATUSES: UserStatus[] = ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'PENDING_VERIFICATION', 'PENDING_APPROVAL'];
const PAYMENT_METHODS: PaymentMethod[] = [
  'CASH',
  'BANK_TRANSFER',
  'MOBILE_MONEY',
  'CHEQUE',
  'CREDIT',
];

function statusBadgeClass(s: UserStatus): string {
  switch (s) {
    case 'ACTIVE':
      return 'badge badge-green';
    case 'INACTIVE':
      return 'badge badge-gray';
    case 'SUSPENDED':
      return 'badge badge-red';
    case 'PENDING_VERIFICATION':
      return 'badge badge-blue';
    case 'PENDING_APPROVAL':
      return 'badge badge-orange';
    default:
      return 'badge';
  }
}

function logUsed(log: OtpLogEntry): boolean {
  if (log.used !== undefined) return Boolean(log.used);
  return Boolean(log.isUsed);
}

/** Jackson serializes the DTO field as {@code emailVerified}, not {@code isEmailVerified}. */
function userEmailVerified(u: UserResponse): boolean {
  if (typeof u.emailVerified === 'boolean') return u.emailVerified;
  if (typeof u.isEmailVerified === 'boolean') return u.isEmailVerified;
  return false;
}

function UserTableAvatar({ user }: { user: UserResponse }) {
  const [broken, setBroken] = useState(false);
  const initials = `${user.firstName?.[0] ?? ''}${user.lastName?.[0] ?? ''}`.toUpperCase() || '?';
  const raw = user.profilePhotoUrl;
  const src = raw && !broken ? api.filePublicUrl(raw) : '';
  if (src) {
    return (
      <span
        className="users-name-avatar users-name-avatar--photo"
        title={user.profilePhotoOriginalName ?? undefined}
      >
        <img src={src} alt="" onError={() => setBroken(true)} />
      </span>
    );
  }
  return <span className="users-name-avatar">{initials}</span>;
}

export function UsersPage() {
  const { t, locale } = useI18n();
  const { user: currentUser } = useAuth();

  const [rows, setRows] = useState<UserResponse[]>([]);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<Role | ''>('');
  const [statusFilter, setStatusFilter] = useState<UserStatus | ''>('');

  const [err, setErr] = useState('');
  const [toast, setToast] = useState('');
  const [loading, setLoading] = useState(true);

  const [editUser, setEditUser] = useState<UserResponse | null>(null);
  const [editForm, setEditForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    role: 'CUSTOMER' as Role,
    status: 'ACTIVE' as UserStatus,
  });
  const [editErr, setEditErr] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    role: 'CUSTOMER' as Role,
    companyName: '',
    tinNumber: '',
    preferredPaymentMethod: 'CASH' as PaymentMethod,
  });
  const [createErr, setCreateErr] = useState('');
  const [createSaving, setCreateSaving] = useState(false);

  const [suspendUser, setSuspendUser] = useState<UserResponse | null>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [suspendErr, setSuspendErr] = useState('');
  const [suspendSaving, setSuspendSaving] = useState(false);

  const [activityFor, setActivityFor] = useState<UserResponse | null>(null);
  const [activityRows, setActivityRows] = useState<OtpLogEntry[]>([]);
  const [activityErr, setActivityErr] = useState('');
  const [activityLoading, setActivityLoading] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<UserResponse | null>(null);
  const [deleteErr, setDeleteErr] = useState('');
  const [deleteSaving, setDeleteSaving] = useState(false);

  const [detailUser, setDetailUser] = useState<UserResponse | null>(null);
  const [otpRequests, setOtpRequests] = useState<OtpActivationRequestResponse[]>([]);
  const [otpRequestsLoading, setOtpRequestsLoading] = useState(false);
  const [otpRequestsErr, setOtpRequestsErr] = useState('');
  const [otpAdminNotes, setOtpAdminNotes] = useState<Record<number, string>>({});

  /** Bumps when the list should reload regardless of page (e.g. after creating a user while page stays 0). */
  const [listVersion, setListVersion] = useState(0);

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 350);
    return () => window.clearTimeout(id);
  }, [searchInput]);

  useEffect(() => {
    setPage(0);
  }, [debouncedSearch, roleFilter, statusFilter, pageSize]);

  const load = useCallback(() => {
    setLoading(true);
    setErr('');
    const kw = debouncedSearch;
    const req = kw
      ? api.searchUsers(kw, page, pageSize)
      : api.listUsers({
          page,
          size: pageSize,
          role: roleFilter || undefined,
          status: statusFilter || undefined,
        });
    req
      .then((p) => {
        setRows(p.content);
        setTotalPages(p.totalPages);
        setTotalElements(p.totalElements);
      })
      .catch((e) => setErr(apiErrorMessage(e)))
      .finally(() => setLoading(false));
  }, [page, pageSize, debouncedSearch, roleFilter, statusFilter, listVersion]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(''), 4000);
    return () => window.clearTimeout(id);
  }, [toast]);

  const loadOtpRequests = useCallback(() => {
    setOtpRequestsLoading(true);
    setOtpRequestsErr('');
    api
      .listPendingOtpActivationRequests()
      .then(setOtpRequests)
      .catch((e) => setOtpRequestsErr(apiErrorMessage(e)))
      .finally(() => setOtpRequestsLoading(false));
  }, []);

  useEffect(() => {
    loadOtpRequests();
  }, [loadOtpRequests]);

  useEffect(() => {
    if (!activityFor) return;
    setActivityLoading(true);
    setActivityErr('');
    api
      .getUserActivity(activityFor.id)
      .then(setActivityRows)
      .catch((e) => setActivityErr(apiErrorMessage(e)))
      .finally(() => setActivityLoading(false));
  }, [activityFor]);

  function openEdit(u: UserResponse) {
    setEditErr('');
    setEditUser(u);
    setEditForm({
      firstName: u.firstName,
      lastName: u.lastName,
      phone: u.phone,
      role: u.role,
      status: u.status,
    });
  }

  async function submitEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editUser) return;
    setEditErr('');
    setEditSaving(true);
    try {
      await api.adminUpdateUser(editUser.id, {
        firstName: editForm.firstName.trim(),
        lastName: editForm.lastName.trim(),
        phone: editForm.phone.trim(),
        role: editForm.role,
        status: editForm.status,
      });
      setToast(t('users.saved'));
      setEditUser(null);
      load();
    } catch (ex) {
      setEditErr(apiErrorMessage(ex));
    } finally {
      setEditSaving(false);
    }
  }

  async function submitCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreateErr('');
    if (!isPasswordStrong(createForm.password)) {
      setCreateErr(t('auth.passwordPolicy'));
      return;
    }
    setCreateSaving(true);
    try {
      const body: Record<string, unknown> = {
        firstName: createForm.firstName.trim(),
        lastName: createForm.lastName.trim(),
        email: createForm.email.trim(),
        phone: createForm.phone.trim(),
        password: createForm.password,
        role: createForm.role,
        preferredPaymentMethod: createForm.preferredPaymentMethod,
      };
      if (createForm.role === 'CUSTOMER') {
        body.companyName = createForm.companyName.trim();
        body.tinNumber = createForm.tinNumber.trim();
      }
      await api.register(body);
      setToast(t('users.created'));
      setCreateOpen(false);
      setCreateForm({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        password: '',
        role: 'CUSTOMER',
        companyName: '',
        tinNumber: '',
        preferredPaymentMethod: 'CASH',
      });
      setPage(0);
      setSearchInput('');
      setDebouncedSearch('');
      setListVersion((v) => v + 1);
    } catch (ex) {
      setCreateErr(apiErrorMessage(ex));
    } finally {
      setCreateSaving(false);
    }
  }

  async function submitSuspend(e: React.FormEvent) {
    e.preventDefault();
    if (!suspendUser) return;
    setSuspendErr('');
    setSuspendSaving(true);
    try {
      await api.suspendUser(suspendUser.id, suspendReason.trim() || undefined);
      setToast(t('users.suspended'));
      setSuspendUser(null);
      setSuspendReason('');
      load();
    } catch (ex) {
      setSuspendErr(apiErrorMessage(ex));
    } finally {
      setSuspendSaving(false);
    }
  }

  async function confirmDelete(e: React.FormEvent) {
    e.preventDefault();
    if (!deleteTarget) return;
    if (deleteTarget.id === currentUser?.id) {
      setDeleteErr(t('users.deleteSelf'));
      return;
    }
    setDeleteErr('');
    setDeleteSaving(true);
    try {
      await api.deleteUser(deleteTarget.id);
      setToast(t('users.deleted'));
      setDeleteTarget(null);
      load();
    } catch (ex) {
      setDeleteErr(apiErrorMessage(ex));
    } finally {
      setDeleteSaving(false);
    }
  }

  async function runActivate(id: number) {
    try {
      await api.activateUser(id);
      setToast(t('users.activated'));
      load();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  async function runDeactivate(id: number) {
    try {
      await api.deactivateUser(id);
      setToast(t('users.deactivated'));
      load();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  async function runApproveCustomer(id: number) {
    try {
      await api.approveCustomer(id);
      setToast(t('common.approve') + ' — ' + t('users.activated'));
      load();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  async function runRejectCustomer(id: number) {
    try {
      await api.rejectCustomer(id);
      setToast(t('common.reject') + ' — done');
      load();
    } catch (ex) {
      setErr(apiErrorMessage(ex));
    }
  }

  async function approveOtpRequest(id: number, action: 'RESEND_OTP' | 'MANUAL_ACTIVATION') {
    try {
      await api.approveOtpActivationRequest(id, {
        action,
        adminNote: otpAdminNotes[id]?.trim() || undefined,
      });
      setToast(
        action === 'RESEND_OTP'
          ? t('users.otpRequests.approvedOtpSent')
          : t('users.otpRequests.approvedAccountActivated'),
      );
      setOtpAdminNotes((prev) => ({ ...prev, [id]: '' }));
      loadOtpRequests();
      load();
    } catch (ex) {
      setOtpRequestsErr(apiErrorMessage(ex));
    }
  }

  async function rejectOtpRequest(id: number) {
    try {
      await api.rejectOtpActivationRequest(id, otpAdminNotes[id]?.trim() || undefined);
      setToast(t('users.otpRequests.rejectedEmailSent'));
      setOtpAdminNotes((prev) => ({ ...prev, [id]: '' }));
      loadOtpRequests();
    } catch (ex) {
      setOtpRequestsErr(apiErrorMessage(ex));
    }
  }

  const searchActive = debouncedSearch.length > 0;
  const lastPageIndex = totalPages > 0 ? totalPages - 1 : 0;

  return (
    <>
      <div className="page-header suppliers-page-header">
        <div className="page-title">
          <h1>{t('users.title')}</h1>
          <p>{t('users.subtitle')}</p>
        </div>
        <div className="suppliers-header-actions" style={{ flexWrap: 'wrap', gap: 8 }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}>
            <i className="fa-solid fa-plus" aria-hidden /> {t('users.addUser')}
          </button>
        </div>
      </div>

      {toast && (
        <p className="badge badge-green" style={{ marginBottom: 12, display: 'inline-block', padding: '8px 12px' }}>
          {toast}
        </p>
      )}
      {err && <p className="err">{err}</p>}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="form-grid" style={{ gridTemplateColumns: '1fr auto auto auto', alignItems: 'end', gap: 12 }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>{t('users.search')}</label>
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t('users.searchPlaceholder')}
              autoComplete="off"
            />
            {searchActive && <p className="muted" style={{ fontSize: 12, marginTop: 6 }}>{t('users.searchHint')}</p>}
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>{t('users.filterRole')}</label>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter((e.target.value || '') as Role | '')}
              disabled={searchActive}
            >
              <option value="">{t('users.all')}</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {t(`header.roles.${r}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>{t('users.filterStatus')}</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter((e.target.value || '') as UserStatus | '')}
              disabled={searchActive}
            >
              <option value="">{t('users.all')}</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t(`users.status.${s}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>{t('users.pageSize')}</label>
            <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))}>
              {PAGE_SIZES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="users-table-head">
          <h3 className="users-table-title">{t('users.otpRequests.title')}</h3>
          <span className="users-table-count">{otpRequests.length}</span>
        </div>
        {otpRequestsErr && <p className="err">{otpRequestsErr}</p>}
        {otpRequestsLoading ? (
          <p className="muted">{t('users.loading')}</p>
        ) : otpRequests.length === 0 ? (
          <p className="muted">{t('users.otpRequests.empty')}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t('users.otpRequests.columns.user')}</th>
                  <th>{t('users.otpRequests.columns.email')}</th>
                  <th>{t('users.otpRequests.columns.type')}</th>
                  <th>{t('users.otpRequests.columns.reason')}</th>
                  <th>{t('users.otpRequests.columns.requested')}</th>
                  <th>{t('users.otpRequests.columns.decision')}</th>
                </tr>
              </thead>
              <tbody>
                {otpRequests.map((r) => (
                  <tr key={r.id}>
                    <td>{r.userName || '—'}</td>
                    <td>{r.userEmail}</td>
                    <td>{r.requestType}</td>
                    <td>{r.reason || '—'}</td>
                    <td>{r.createdAt ? formatDateLocale(locale, r.createdAt) : '—'}</td>
                    <td style={{ minWidth: 280 }}>
                      <textarea
                        rows={2}
                        placeholder={t('users.otpRequests.adminNotePlaceholder')}
                        value={otpAdminNotes[r.id] ?? ''}
                        onChange={(e) => setOtpAdminNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
                        style={{ width: '100%', marginBottom: 8 }}
                      />
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => approveOtpRequest(r.id, 'RESEND_OTP')}>
                          {t('users.otpRequests.approveSendOtp')}
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => approveOtpRequest(r.id, 'MANUAL_ACTIVATION')}>
                          {t('users.otpRequests.approveActivate')}
                        </button>
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => rejectOtpRequest(r.id)}>
                          {t('users.otpRequests.reject')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <div className="users-table-head">
          <h3 className="users-table-title">{t('users.title')}</h3>
          <span className="users-table-count">{totalElements}</span>
        </div>
        {loading ? (
          <p className="muted">{t('users.loading')}</p>
        ) : rows.length === 0 ? (
          <p className="muted">{t('users.noRows')}</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t('users.name')}</th>
                  <th>{t('users.email')}</th>
                  <th>{t('users.colPhone')}</th>
                  <th>{t('users.role')}</th>
                  <th>{t('users.userStatus')}</th>
                  <th>{t('users.colLocale')}</th>
                  <th>{t('users.colVerified')}</th>
                  <th>{t('users.colLastLogin')}</th>
                  <th>{t('users.colCredit')}</th>
                  <th>{t('users.colDebt')}</th>
                  <th scope="col" className="users-actions-th" aria-label={t('users.actions')}>
                    <i className="fa-solid fa-sliders" style={{ opacity: 0.75 }} aria-hidden />
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => (
                  <tr key={u.id} className="users-row">
                    <td>
                      <div className="users-name-cell">
                        <UserTableAvatar user={u} />
                        <span>
                          {u.firstName} {u.lastName}
                        </span>
                      </div>
                    </td>
                    <td>{u.email}</td>
                    <td>{u.phone || '—'}</td>
                    <td>{t(`header.roles.${u.role}`)}</td>
                    <td>
                      <span className={statusBadgeClass(u.status)}>{t(`users.status.${u.status}`)}</span>
                    </td>
                    <td>{u.locale && u.locale.length > 0 ? u.locale : '—'}</td>
                    <td>{userEmailVerified(u) ? t('users.yes') : t('users.no')}</td>
                    <td>{u.lastLoginAt ? formatDateLocale(locale, u.lastLoginAt) : '—'}</td>
                    <td>
                      {u.role === 'CUSTOMER' && u.customerProfile
                        ? formatCurrencyAmount(locale, u.customerProfile.creditBalance)
                        : '—'}
                    </td>
                    <td>
                      {u.role === 'CUSTOMER' && u.customerProfile
                        ? formatCurrencyAmount(locale, u.customerProfile.outstandingDebt ?? u.customerProfile.totalDebt)
                        : '—'}
                    </td>
                    <td>
                      <div className="users-actions-wrap users-actions-icons">
                        {u.role === 'CUSTOMER' && u.customerProfile && (
                          <Link
                            to={`/app/admin/customers/${u.customerProfile.id}`}
                            className="btn btn-outline btn-sm btn-icon-action"
                            title={t('users.customerCredit')}
                            aria-label={t('users.customerCredit')}
                          >
                            <i className="fa-solid fa-wallet" aria-hidden />
                          </Link>
                        )}
                        <button
                          type="button"
                          className="btn btn-outline btn-sm btn-icon-action"
                          title={t('users.openDetails')}
                          aria-label={t('users.openDetails')}
                          onClick={() => setDetailUser(u)}
                        >
                          <i className="fa-solid fa-eye" aria-hidden />
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm btn-icon-action"
                          title={t('users.editUser')}
                          aria-label={t('users.editUser')}
                          onClick={() => openEdit(u)}
                        >
                          <i className="fa-solid fa-pen-to-square" aria-hidden />
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm btn-icon-action"
                          title={t('users.activity')}
                          aria-label={t('users.activity')}
                          onClick={() => setActivityFor(u)}
                        >
                          <i className="fa-solid fa-clock-rotate-left" aria-hidden />
                        </button>
                        {u.status === 'PENDING_APPROVAL' && (
                          <>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm btn-icon-action"
                              title={t('common.approve')}
                              aria-label={t('common.approve')}
                              onClick={() => runApproveCustomer(u.id)}
                              style={{ background: '#16a34a', borderColor: '#16a34a' }}
                            >
                              <i className="fa-solid fa-check" aria-hidden />
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm btn-icon-action"
                              title={t('common.reject')}
                              aria-label={t('common.reject')}
                              onClick={() => runRejectCustomer(u.id)}
                              style={{ color: 'var(--danger, #b91c1c)' }}
                            >
                              <i className="fa-solid fa-xmark" aria-hidden />
                            </button>
                          </>
                        )}
                        {u.status !== 'ACTIVE' && u.status !== 'PENDING_APPROVAL' && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm btn-icon-action"
                            title={t('users.activate')}
                            aria-label={t('users.activate')}
                            onClick={() => runActivate(u.id)}
                          >
                            <i className="fa-solid fa-circle-check" aria-hidden />
                          </button>
                        )}
                        {u.status === 'ACTIVE' && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm btn-icon-action"
                            title={t('users.deactivate')}
                            aria-label={t('users.deactivate')}
                            onClick={() => runDeactivate(u.id)}
                          >
                            <i className="fa-solid fa-toggle-off" aria-hidden />
                          </button>
                        )}
                        {u.status !== 'SUSPENDED' && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm btn-icon-action"
                            title={t('users.suspend')}
                            aria-label={t('users.suspend')}
                            onClick={() => setSuspendUser(u)}
                          >
                            <i className="fa-solid fa-ban" aria-hidden />
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-outline btn-sm btn-icon-action"
                          style={{ color: 'var(--danger, #b91c1c)' }}
                          title={t('users.delete')}
                          aria-label={t('users.delete')}
                          onClick={() => {
                            setDeleteErr('');
                            setDeleteTarget(u);
                          }}
                          disabled={u.id === currentUser?.id}
                        >
                          <i className="fa-solid fa-trash-can" aria-hidden />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && totalElements > 0 && (
          <div className="suppliers-pagination users-pagination" style={{ marginTop: 16 }}>
            <button type="button" className="users-page-btn" disabled={page <= 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
              {t('users.prev')}
            </button>
            <span className="muted users-page-meta" style={{ margin: '0 12px' }}>
              {t('users.pageNav', { current: page + 1, total: Math.max(1, totalPages) })}
              {totalElements > 0 && (
                <span className="muted" style={{ marginLeft: 8 }}>
                  ({totalElements})
                </span>
              )}
            </span>
            <button
              type="button"
              className="users-page-btn"
              disabled={totalPages === 0 ? true : page >= lastPageIndex}
              onClick={() => setPage((p) => (totalPages === 0 ? p : Math.min(lastPageIndex, p + 1)))}
            >
              {t('users.next')}
            </button>
          </div>
        )}
      </div>

      {editUser && (
        <div
          className="modal-overlay open"
          style={{ zIndex: 400 }}
          onClick={() => !editSaving && setEditUser(null)}
        >
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="inventory-modal__accent" />
            <div className="inventory-modal__head">
              <h2>{t('users.editUser')}</h2>
              <p className="muted">{editUser.email}</p>
            </div>
            <form onSubmit={submitEdit} className="inventory-modal__body">
              <ModalAlertBanner error={editErr} success={toast} />
              <div className="form-group">
                <label>{t('profile.firstName')}</label>
                <input
                  value={editForm.firstName}
                  onChange={(e) => setEditForm((f) => ({ ...f, firstName: e.target.value }))}
                  required
                />
              </div>
              <div className="form-group">
                <label>{t('profile.lastName')}</label>
                <input
                  value={editForm.lastName}
                  onChange={(e) => setEditForm((f) => ({ ...f, lastName: e.target.value }))}
                  required
                />
              </div>
              <div className="form-group">
                <label>{t('profile.phone')}</label>
                <input
                  value={editForm.phone}
                  onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))}
                  required
                />
              </div>
              <div className="form-group">
                <label>{t('users.role')}</label>
                <select value={editForm.role} onChange={(e) => setEditForm((f) => ({ ...f, role: e.target.value as Role }))}>
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {t(`header.roles.${r}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>{t('users.userStatus')}</label>
                <select
                  value={editForm.status}
                  onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value as UserStatus }))}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {t(`users.status.${s}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="inventory-modal__footer" style={{ border: 'none', marginTop: 0, paddingTop: 0 }}>
                <button type="button" className="btn btn-outline" disabled={editSaving} onClick={() => setEditUser(null)}>
                  {t('common.cancel')}
                </button>
                <button type="submit" className="btn btn-primary" disabled={editSaving}>
                  {editSaving ? <i className="fa-solid fa-spinner fa-spin" aria-hidden /> : null} {t('common.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {createOpen && (
        <div
          className="modal-overlay open"
          style={{ zIndex: 400 }}
          onClick={() => !createSaving && setCreateOpen(false)}
        >
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <div className="inventory-modal__head">
              <h2>{t('users.createTitle')}</h2>
              <p className="muted">{t('users.createNote')}</p>
            </div>
            <form onSubmit={submitCreate} className="inventory-modal__body">
              <ModalAlertBanner error={createErr} success={toast} />
              <div className="form-group">
                <label>{t('users.role')}</label>
                <select
                  value={createForm.role}
                  onChange={(e) => setCreateForm((f) => ({ ...f, role: e.target.value as Role }))}
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {t(`header.roles.${r}`)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-grid">
                <div className="form-group">
                  <label>{t('profile.firstName')}</label>
                  <input
                    value={createForm.firstName}
                    onChange={(e) => setCreateForm((f) => ({ ...f, firstName: e.target.value }))}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>{t('profile.lastName')}</label>
                  <input
                    value={createForm.lastName}
                    onChange={(e) => setCreateForm((f) => ({ ...f, lastName: e.target.value }))}
                    required
                  />
                </div>
              </div>
              <div className="form-group">
                <label>{t('auth.email')}</label>
                <input
                  type="email"
                  value={createForm.email}
                  onChange={(e) => setCreateForm((f) => ({ ...f, email: e.target.value }))}
                  required
                />
              </div>
              <div className="form-group">
                <label>{t('profile.phone')}</label>
                <input
                  value={createForm.phone}
                  onChange={(e) => setCreateForm((f) => ({ ...f, phone: e.target.value }))}
                  required
                />
              </div>
              <div className="form-group">
                <label>{t('auth.passwordMin')}</label>
                <input
                  type="password"
                  value={createForm.password}
                  onChange={(e) => setCreateForm((f) => ({ ...f, password: e.target.value }))}
                  minLength={8}
                  maxLength={200}
                  required
                  autoComplete="new-password"
                />
                <PasswordRequirements password={createForm.password} idPrefix="admin-users-pw" />
              </div>
              <div className="form-group">
                <label>{t('auth.preferredPayment')}</label>
                <select
                  value={createForm.preferredPaymentMethod}
                  onChange={(e) =>
                    setCreateForm((f) => ({ ...f, preferredPaymentMethod: e.target.value as PaymentMethod }))
                  }
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              {createForm.role === 'CUSTOMER' && (
                <>
                  <div className="form-group">
                    <label>{t('auth.companyName')}</label>
                    <input
                      value={createForm.companyName}
                      onChange={(e) => setCreateForm((f) => ({ ...f, companyName: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>{t('auth.tinNumber')}</label>
                    <input
                      value={createForm.tinNumber}
                      onChange={(e) => setCreateForm((f) => ({ ...f, tinNumber: e.target.value }))}
                      required
                    />
                  </div>
                </>
              )}
              <div className="inventory-modal__footer" style={{ border: 'none', marginTop: 0, paddingTop: 0 }}>
                <button type="button" className="btn btn-outline" disabled={createSaving} onClick={() => setCreateOpen(false)}>
                  {t('common.cancel')}
                </button>
                <button type="submit" className="btn btn-primary" disabled={createSaving}>
                  {createSaving ? <i className="fa-solid fa-spinner fa-spin" aria-hidden /> : null} {t('users.createSubmit')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {suspendUser && (
        <div
          className="modal-overlay open"
          style={{ zIndex: 400 }}
          onClick={() => !suspendSaving && setSuspendUser(null)}
        >
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="inventory-modal__head">
              <h2>{t('users.suspendTitle')}</h2>
              <p className="muted">
                {suspendUser.firstName} {suspendUser.lastName} · {suspendUser.email}
              </p>
            </div>
            <form onSubmit={submitSuspend} className="inventory-modal__body">
              <ModalAlertBanner error={suspendErr} success={toast} />
              <div className="form-group">
                <label>{t('users.suspendReason')}</label>
                <textarea rows={3} value={suspendReason} onChange={(e) => setSuspendReason(e.target.value)} />
              </div>
              <div className="inventory-modal__footer" style={{ border: 'none', marginTop: 0, paddingTop: 0 }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={suspendSaving}
                  onClick={() => {
                    setSuspendUser(null);
                    setSuspendReason('');
                  }}
                >
                  {t('common.cancel')}
                </button>
                <button type="submit" className="btn btn-primary" disabled={suspendSaving}>
                  {suspendSaving ? <i className="fa-solid fa-spinner fa-spin" aria-hidden /> : null} {t('users.suspend')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activityFor && (
        <div className="modal-overlay open" style={{ zIndex: 400 }} onClick={() => setActivityFor(null)}>
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 640 }}>
            <div className="inventory-modal__head">
              <h2>{t('users.activityTitle')}</h2>
              <p className="muted">
                {activityFor.firstName} {activityFor.lastName} · {activityFor.email}
              </p>
            </div>
            <div className="inventory-modal__body">
              <ModalAlertBanner error={activityErr} success={toast} />
              {activityLoading ? (
                <p className="muted">{t('users.loading')}</p>
              ) : activityRows.length === 0 ? (
                <p className="muted">{t('users.activityEmpty')}</p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>{t('users.activityPurpose')}</th>
                        <th>{t('users.activityExpires')}</th>
                        <th>{t('users.activityUsed')}</th>
                        <th>{t('users.activityIp')}</th>
                        <th>{t('users.activityCreated')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activityRows.map((log, i) => (
                        <tr key={log.id ?? i}>
                          <td>{log.purpose ?? '—'}</td>
                          <td>{log.expiresAt ? formatDateLocale(locale, log.expiresAt) : '—'}</td>
                          <td>{logUsed(log) ? t('users.yes') : t('users.no')}</td>
                          <td>{log.ipAddress ?? '—'}</td>
                          <td>{log.createdAt ? formatDateLocale(locale, log.createdAt) : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="inventory-modal__footer" style={{ border: 'none', marginTop: 12 }}>
                <button type="button" className="btn btn-outline" onClick={() => setActivityFor(null)}>
                  {t('common.close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {detailUser && (
        <div className="modal-overlay open" style={{ zIndex: 400 }} onClick={() => setDetailUser(null)}>
          <div
            className="modal inventory-modal"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 560, maxHeight: '90vh', overflow: 'auto' }}
          >
            <div className="inventory-modal__head">
              <h2>{t('users.detailTitle')}</h2>
              <p className="muted">
                {detailUser.firstName} {detailUser.lastName} · {detailUser.email}
              </p>
            </div>
            <div className="inventory-modal__body">
              <h3 className="muted" style={{ fontSize: 13, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                {t('users.detailSectionUser')}
              </h3>
              {detailUser.profilePhotoUrl ? (
                <div style={{ marginBottom: 12 }}>
                  <img
                    src={api.filePublicUrl(detailUser.profilePhotoUrl)}
                    alt=""
                    style={{ width: 96, height: 96, borderRadius: 12, objectFit: 'cover' }}
                  />
                </div>
              ) : null}
              <div className="form-grid" style={{ gap: 8 }}>
                <p>
                  <span className="muted">{t('users.detailUserId')}: </span>
                  {detailUser.id}
                </p>
                <p>
                  <span className="muted">{t('profile.firstName')}: </span>
                  {detailUser.firstName}
                </p>
                <p>
                  <span className="muted">{t('profile.lastName')}: </span>
                  {detailUser.lastName}
                </p>
                <p>
                  <span className="muted">{t('auth.email')}: </span>
                  {detailUser.email}
                </p>
                <p>
                  <span className="muted">{t('profile.phone')}: </span>
                  {detailUser.phone || '—'}
                </p>
                <p>
                  <span className="muted">{t('users.role')}: </span>
                  {t(`header.roles.${detailUser.role}`)}
                </p>
                <p>
                  <span className="muted">{t('users.userStatus')}: </span>
                  {t(`users.status.${detailUser.status}`)}
                </p>
                <p>
                  <span className="muted">{t('users.colLocale')}: </span>
                  {detailUser.locale || '—'}
                </p>
                <p>
                  <span className="muted">{t('users.colVerified')}: </span>
                  {userEmailVerified(detailUser) ? t('users.yes') : t('users.no')}
                </p>
                <p>
                  <span className="muted">{t('users.colLastLogin')}: </span>
                  {detailUser.lastLoginAt ? formatDateLocale(locale, detailUser.lastLoginAt) : '—'}
                </p>
                <p>
                  <span className="muted">{t('users.detailPhotoUrl')}: </span>
                  {detailUser.profilePhotoUrl || '—'}
                </p>
                <p>
                  <span className="muted">{t('users.detailPhotoOriginal')}: </span>
                  {detailUser.profilePhotoOriginalName || '—'}
                </p>
              </div>

              {detailUser.customerProfile && (
                <>
                  <h3
                    className="muted"
                    style={{
                      fontSize: 13,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      marginTop: 20,
                    }}
                  >
                    {t('users.detailSectionCustomer')}
                  </h3>
                  <div className="form-grid" style={{ gap: 8 }}>
                    <p>
                      <span className="muted">{t('auth.companyName')}: </span>
                      {detailUser.customerProfile.companyName || '—'}
                    </p>
                    <p>
                      <span className="muted">{t('auth.tinNumber')}: </span>
                      {detailUser.customerProfile.tinNumber || '—'}
                    </p>
                    <p>
                      <span className="muted">{t('users.detailAddress')}: </span>
                      {detailUser.customerProfile.address || '—'}
                    </p>
                    <p>
                      <span className="muted">{t('auth.preferredPayment')}: </span>
                      {detailUser.customerProfile.preferredPaymentMethod ?? '—'}
                    </p>
                    <p>
                      <span className="muted">{t('users.colCredit')}: </span>
                      {formatCurrencyAmount(locale, detailUser.customerProfile.creditBalance)}
                    </p>
                    <p>
                      <span className="muted">{t('users.colDebt')}: </span>
                      {formatCurrencyAmount(
                        locale,
                        detailUser.customerProfile.outstandingDebt ?? detailUser.customerProfile.totalDebt,
                      )}
                    </p>
                    <p>
                      <span className="muted">{t('users.detailPendingDebts')}: </span>
                      {detailUser.customerProfile.pendingDebtsCount ?? '—'}
                    </p>
                    <p>
                      <span className="muted">{t('users.detailCreatedAt')}: </span>
                      {detailUser.customerProfile.createdAt
                        ? formatDateLocale(locale, detailUser.customerProfile.createdAt)
                        : '—'}
                    </p>
                    <p>
                      <span className="muted">{t('users.detailUpdatedAt')}: </span>
                      {detailUser.customerProfile.updatedAt
                        ? formatDateLocale(locale, detailUser.customerProfile.updatedAt)
                        : '—'}
                    </p>
                    <p>
                      <span className="muted">{t('users.detailCreatedBy')}: </span>
                      {detailUser.customerProfile.createdByUsername || '—'}
                    </p>
                    <p>
                      <span className="muted">{t('users.detailUpdatedBy')}: </span>
                      {detailUser.customerProfile.updatedByUsername || '—'}
                    </p>
                  </div>
                </>
              )}
              <div className="inventory-modal__footer" style={{ border: 'none', marginTop: 16, paddingTop: 0 }}>
                <button type="button" className="btn btn-outline" onClick={() => setDetailUser(null)}>
                  {t('common.close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          className="modal-overlay open"
          style={{ zIndex: 400 }}
          onClick={() => !deleteSaving && setDeleteTarget(null)}
        >
          <div className="modal inventory-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="inventory-modal__head">
              <h2>{t('users.delete')}</h2>
              <p className="muted">
                {deleteTarget.firstName} {deleteTarget.lastName} · {deleteTarget.email}
              </p>
              <p>{t('users.deleteConfirm')}</p>
            </div>
            <form onSubmit={confirmDelete} className="inventory-modal__body">
              <ModalAlertBanner error={deleteErr} success={toast} />
              <div className="inventory-modal__footer" style={{ border: 'none', marginTop: 0, paddingTop: 0 }}>
                <button type="button" className="btn btn-outline" disabled={deleteSaving} onClick={() => setDeleteTarget(null)}>
                  {t('common.cancel')}
                </button>
                <button type="submit" className="btn btn-primary" disabled={deleteSaving || deleteTarget.id === currentUser?.id}>
                  {deleteSaving ? <i className="fa-solid fa-spinner fa-spin" aria-hidden /> : null} {t('users.delete')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
