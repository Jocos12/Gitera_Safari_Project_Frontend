import { useCallback, useEffect, useMemo, useState } from 'react';
import * as api from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import type {
  ManagerPermissionModule,
  ManagerPermissionRow,
  ManagerPermissionsDashboardResponse,
  UserResponse,
} from '@/api/types';
import { ManagerCredentialsDashboard } from '@/components/dashboard/ManagerCredentialsDashboard';
import { MANAGER_PERMISSION_MODULES } from '@/constants/managerModules';
import { useI18n } from '@/i18n/I18nContext';

const MODULE_ORDER = MANAGER_PERMISSION_MODULES;

function defaultRows(): ManagerPermissionRow[] {
  return MODULE_ORDER.map((module) => ({
    module,
    canView: false,
    canAdd: false,
    canEdit: false,
    canDelete: false,
  }));
}

function syncAddEditDelete(rows: ManagerPermissionRow[]): ManagerPermissionRow[] {
  return rows.map((r) => {
    const v = r.canView;
    return {
      ...r,
      canAdd: v && r.canAdd,
      canEdit: v && r.canEdit,
      canDelete: v && r.canDelete,
    };
  });
}

export function ManagerCredentialsPage() {
  const { t } = useI18n();
  const [managers, setManagers] = useState<UserResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState('');
  const [modalUser, setModalUser] = useState<UserResponse | null>(null);
  const [rows, setRows] = useState<ManagerPermissionRow[]>(defaultRows);
  const [modalLoading, setModalLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [auditDays, setAuditDays] = useState(30);
  const [dash, setDash] = useState<ManagerPermissionsDashboardResponse | null>(null);
  const [dashLoading, setDashLoading] = useState(true);
  const [dashErr, setDashErr] = useState('');

  const title = useMemo(() => t('managerCredentials.title'), [t]);

  const loadManagers = useCallback(async () => {
    setLoadErr('');
    setLoading(true);
    try {
      const first = await api.listUsers({ page: 0, size: 1, role: 'MANAGER' });
      const total = first.totalElements;
      const size = 200;
      const pages = Math.max(1, Math.ceil(total / size));
      const acc: UserResponse[] = [];
      for (let p = 0; p < pages; p++) {
        const r = await api.listUsers({ page: p, size, role: 'MANAGER' });
        acc.push(...r.content);
      }
      setManagers(acc.filter((u) => u.status === 'ACTIVE'));
    } catch (e) {
      setLoadErr(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDashboard = useCallback(async () => {
    setDashErr('');
    setDashLoading(true);
    try {
      const d = await api.getManagerPermissionsDashboard(auditDays);
      setDash(d);
    } catch (e) {
      setDashErr(apiErrorMessage(e) || t('managerCredentials.dashboardError'));
      setDash(null);
    } finally {
      setDashLoading(false);
    }
  }, [auditDays, t]);

  useEffect(() => {
    void loadManagers();
  }, [loadManagers]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(id);
  }, [toast]);

  async function openModal(u: UserResponse) {
    setModalUser(u);
    setModalLoading(true);
    setRows(defaultRows());
    try {
      const data = await api.getManagerPermissions(u.id);
      const byMod = new Map(data.map((d) => [d.module, d]));
      setRows(
        syncAddEditDelete(
          MODULE_ORDER.map((module) => {
            const x = byMod.get(module);
            return (
              x ?? {
                module,
                canView: false,
                canAdd: false,
                canEdit: false,
                canDelete: false,
              }
            );
          }),
        ),
      );
    } catch (e) {
      setToast({ type: 'err', text: t('managerCredentials.loadError') });
      setModalUser(null);
    } finally {
      setModalLoading(false);
    }
  }

  function setCell(mod: ManagerPermissionModule, key: keyof ManagerPermissionRow, value: boolean) {
    setRows((prev) => {
      const next = prev.map((r) => {
        if (r.module !== mod) return r;
        if (key === 'canView' && !value) {
          return { ...r, canView: false, canAdd: false, canEdit: false, canDelete: false };
        }
        return { ...r, [key]: value } as ManagerPermissionRow;
      });
      return syncAddEditDelete(next);
    });
  }

  async function saveModal() {
    if (!modalUser) return;
    setSaving(true);
    try {
      await api.putManagerPermissions(modalUser.id, rows);
      const name = `${modalUser.firstName} ${modalUser.lastName}`.trim() || modalUser.email;
      setToast({ type: 'ok', text: t('managerCredentials.saveSuccess', { name }) });
      setModalUser(null);
      void loadManagers();
      void loadDashboard();
    } catch (e) {
      setToast({ type: 'err', text: t('managerCredentials.saveError') });
    } finally {
      setSaving(false);
    }
  }

  function moduleLabel(mod: ManagerPermissionModule): string {
    return t(`managerCredentials.modules.${mod}`);
  }

  return (
    <>
      <div className="page-header">
        <div className="page-title">
          <h1>{title}</h1>
          <p>{t('managerCredentials.subtitle')}</p>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            top: 72,
            right: 24,
            zIndex: 9999,
            padding: '12px 18px',
            borderRadius: 10,
            maxWidth: 360,
            boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
            background: toast.type === 'ok' ? '#e8f5e9' : '#ffebee',
            color: toast.type === 'ok' ? '#1b5e20' : '#b71c1c',
            fontWeight: 600,
            fontSize: 14,
          }}
        >
          {toast.text}
        </div>
      )}

      {loadErr && <p className="err">{loadErr}</p>}

      <ManagerCredentialsDashboard
        data={dash}
        loading={dashLoading}
        error={dashErr}
        auditDays={auditDays}
        onAuditDaysChange={setAuditDays}
      />

      <div className="card" style={{ background: '#f1f8f4', border: '1px solid #c8e6c9' }}>
        {loading ? (
          <p className="muted">
            <i className="fa-solid fa-spinner fa-spin" aria-hidden /> {t('managerCredentials.loading')}
          </p>
        ) : managers.length === 0 ? (
          <p className="muted">{t('managerCredentials.noManagers')}</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '1px solid #c8e6c9' }}>
                  <th style={{ padding: '12px 8px' }}>{t('managerCredentials.colName')}</th>
                  <th style={{ padding: '12px 8px' }}>{t('managerCredentials.colEmail')}</th>
                  <th style={{ padding: '12px 8px', width: 200 }}>{t('managerCredentials.colAction')}</th>
                </tr>
              </thead>
              <tbody>
                {managers.map((u) => (
                  <tr key={u.id} style={{ borderBottom: '1px solid #e8f5e9' }}>
                    <td style={{ padding: '12px 8px' }}>
                      <strong>
                        {u.firstName} {u.lastName}
                      </strong>
                    </td>
                    <td style={{ padding: '12px 8px' }}>{u.email}</td>
                    <td style={{ padding: '12px 8px' }}>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => void openModal(u)}>
                        {t('managerCredentials.manage')}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalUser && (
        <div
          className="modal-overlay"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 40, 25, 0.45)',
            zIndex: 8000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="mgr-cred-title"
          onClick={() => !saving && setModalUser(null)}
        >
          <div
            className="card"
            style={{
              maxWidth: 980,
              width: '100%',
              maxHeight: '90vh',
              overflow: 'auto',
              background: '#fff',
              border: '1px solid #c8e6c9',
              boxShadow: '0 16px 48px rgba(0,0,0,0.15)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: '20px 22px', borderBottom: '1px solid #e8f5e9' }}>
              <h2 id="mgr-cred-title" style={{ margin: 0, color: '#1b5e20' }}>
                {t('managerCredentials.modalTitle', {
                  name: `${modalUser.firstName} ${modalUser.lastName}`.trim() || modalUser.email,
                })}
              </h2>
              <p className="muted" style={{ margin: '8px 0 0', fontSize: 14 }}>
                {t('managerCredentials.modalHint')}
              </p>
            </div>

            <div style={{ padding: 16 }}>
              {modalLoading ? (
                <p className="muted">
                  <i className="fa-solid fa-spinner fa-spin" aria-hidden /> …
                </p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                    <thead>
                      <tr style={{ background: '#e8f5e9', color: '#1b5e20' }}>
                        <th style={{ padding: 10, textAlign: 'left' }}>{t('managerCredentials.colModule')}</th>
                        <th style={{ padding: 10, textAlign: 'center' }}>VIEW</th>
                        <th style={{ padding: 10, textAlign: 'center' }}>ADD</th>
                        <th style={{ padding: 10, textAlign: 'center' }}>EDIT</th>
                        <th style={{ padding: 10, textAlign: 'center' }}>DELETE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.module} style={{ borderBottom: '1px solid #f0f0f0' }}>
                          <td style={{ padding: 10, fontWeight: 600 }}>{moduleLabel(r.module)}</td>
                          {(['canView', 'canAdd', 'canEdit', 'canDelete'] as const).map((k) => (
                            <td key={k} style={{ padding: 10, textAlign: 'center' }}>
                              <input
                                type="checkbox"
                                checked={Boolean(r[k])}
                                disabled={(k !== 'canView' && !r.canView) || saving}
                                onChange={(e) => setCell(r.module, k, e.target.checked)}
                                aria-label={`${moduleLabel(r.module)} ${k}`}
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div
              style={{
                padding: '16px 22px',
                borderTop: '1px solid #e8f5e9',
                display: 'flex',
                gap: 12,
                justifyContent: 'flex-end',
              }}
            >
              <button type="button" className="btn btn-outline" disabled={saving} onClick={() => setModalUser(null)}>
                {t('managerCredentials.cancel')}
              </button>
              <button type="button" className="btn btn-primary" disabled={saving || modalLoading} onClick={() => void saveModal()}>
                {saving ? <i className="fa-solid fa-spinner fa-spin" aria-hidden /> : null}{' '}
                {t('managerCredentials.save')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
