import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ManagerPermissionsDashboardResponse } from '@/api/types';
import { MANAGER_PERMISSION_MODULES } from '@/constants/managerModules';
import { useI18n } from '@/i18n/I18nContext';

const FILL_LEGACY = '#f9a825';
const FILL_SCORE = '#2e7d32';
const FILL_MODULE = '#1565c0';
const FILL_AUDIT = '#6a1b9a';

type Props = {
  data: ManagerPermissionsDashboardResponse | null;
  loading: boolean;
  error: string;
  auditDays: number;
  onAuditDaysChange: (days: number) => void;
};

function truncateLabel(s: string, max = 20): string {
  const t = s.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1)}…`;
}

export function ManagerCredentialsDashboard({
  data,
  loading,
  error,
  auditDays,
  onAuditDaysChange,
}: Props) {
  const { t } = useI18n();

  const scoreRows = useMemo(() => {
    if (!data) return [];
    return [...data.managers]
      .sort((a, b) => b.permissionScore - a.permissionScore)
      .map((m) => ({
        key: String(m.managerId),
        name: truncateLabel(m.fullName),
        score: m.permissionScore,
        legacy: m.legacyFullAccess,
        views: m.viewableModuleCount,
      }));
  }, [data]);

  const moduleRows = useMemo(() => {
    if (!data) return [];
    const map = new Map(data.moduleVisibility.map((v) => [v.module, v.managerCountWithView]));
    return MANAGER_PERMISSION_MODULES.map((mod) => ({
      key: mod,
      label: truncateLabel(t(`managerCredentials.modules.${mod}`), 24),
      count: map.get(mod) ?? 0,
    }));
  }, [data, t]);

  const auditRows = useMemo(() => {
    if (!data) return [];
    return [...data.managers]
      .filter((m) => m.recentAuditActions > 0)
      .sort((a, b) => b.recentAuditActions - a.recentAuditActions)
      .map((m) => ({
        key: String(m.managerId),
        name: truncateLabel(m.fullName),
        audit: m.recentAuditActions,
      }));
  }, [data]);

  const scoreHeight = Math.min(520, Math.max(200, scoreRows.length * 34));
  const auditHeight = Math.min(420, Math.max(160, auditRows.length * 32 || 120));

  return (
    <div className="card" style={{ marginBottom: 20, background: '#f8fcf9', border: '1px solid #c8e6c9' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 12,
          marginBottom: 16,
          borderBottom: '1px solid #e8f5e9',
          paddingBottom: 12,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: '1.15rem', color: '#1b5e20' }}>{t('managerCredentials.dashboardTitle')}</h2>
          <p className="muted" style={{ margin: '6px 0 0', maxWidth: 720, fontSize: 14 }}>
            {t('managerCredentials.dashboardSubtitle')}
          </p>
        </div>
        <div className="form-group" style={{ marginBottom: 0, minWidth: 200 }}>
          <label htmlFor="mgr-dash-audit">{t('managerCredentials.auditWindow')}</label>
          <select
            id="mgr-dash-audit"
            value={auditDays}
            onChange={(e) => onAuditDaysChange(Number(e.target.value))}
          >
            <option value={7}>7</option>
            <option value={30}>30</option>
            <option value={90}>90</option>
          </select>
        </div>
      </div>

      {error && <p className="err">{error}</p>}
      {loading && (
        <p className="muted">
          <i className="fa-solid fa-spinner fa-spin" aria-hidden /> {t('managerCredentials.dashboardLoading')}
        </p>
      )}

      {!loading && data && (
        <>
          <p className="muted" style={{ fontSize: 12, marginTop: 0 }}>
            {t('managerCredentials.auditWindow')}: {data.auditWindowDays} · {data.auditWindowStart?.slice(0, 10)}
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))', gap: 16 }}>
            <div className="card" style={{ margin: 0, minHeight: 280 }}>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>{t('managerCredentials.chartScoreTitle')}</div>
              <p className="muted" style={{ fontSize: 12, margin: '0 0 8px' }}>
                {t('managerCredentials.chartScoreHint')}
              </p>
              {scoreRows.length === 0 ? (
                <p className="muted">{t('managerCredentials.noManagers')}</p>
              ) : (
                <ResponsiveContainer width="100%" height={scoreHeight}>
                  <BarChart layout="vertical" data={scoreRows} margin={{ left: 4, right: 12, top: 4, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border, #e0e0e0)" />
                    <XAxis type="number" tick={{ fontSize: 10 }} />
                    <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 10 }} />
                    <Tooltip
                      content={({ active, payload: items }) => {
                        if (!active || !items?.length) return null;
                        const p = items[0].payload as { score: number; legacy?: boolean; views?: number };
                        return (
                          <div
                            style={{
                              background: '#fff',
                              border: '1px solid #e0e0e0',
                              borderRadius: 8,
                              padding: '8px 12px',
                              fontSize: 12,
                              boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                              maxWidth: 280,
                              lineHeight: 1.45,
                            }}
                          >
                            <div>
                              <strong>{t('managerCredentials.colScore')}</strong>: {p.score}
                              {p.legacy ? (
                                <>
                                  {' '}
                                  <span style={{ color: '#b45309', fontWeight: 600 }}>({t('managerCredentials.legacyBadge')})</span>
                                </>
                              ) : null}
                            </div>
                            {p.views != null && (
                              <div style={{ marginTop: 4 }}>
                                <strong>{t('managerCredentials.colViews')}</strong>: {p.views}
                              </div>
                            )}
                            {p.legacy ? (
                              <p style={{ margin: '8px 0 0', fontSize: 11, color: '#64748b' }}>
                                {t('managerCredentials.legacyTooltipNote')}
                              </p>
                            ) : null}
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="score" radius={[0, 4, 4, 0]} name={t('managerCredentials.colScore')}>
                      {scoreRows.map((r) => (
                        <Cell key={r.key} fill={r.legacy ? FILL_LEGACY : FILL_SCORE} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="card" style={{ margin: 0, minHeight: 280 }}>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>{t('managerCredentials.chartModulesTitle')}</div>
              <p className="muted" style={{ fontSize: 12, margin: '0 0 8px' }}>
                {t('managerCredentials.chartModulesHint')}
              </p>
              <ResponsiveContainer width="100%" height={Math.min(440, Math.max(240, moduleRows.length * 28))}>
                <BarChart layout="vertical" data={moduleRows} margin={{ left: 4, right: 12, top: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border, #e0e0e0)" />
                  <XAxis type="number" tick={{ fontSize: 10 }} allowDecimals={false} />
                  <YAxis type="category" dataKey="label" width={150} tick={{ fontSize: 9 }} />
                  <Tooltip
                    content={({ active, payload: items }) => {
                      if (!active || !items?.length) return null;
                      const v = items[0].value;
                      return (
                        <div
                          style={{
                            background: '#fff',
                            border: '1px solid #e0e0e0',
                            borderRadius: 8,
                            padding: '8px 12px',
                            fontSize: 12,
                            boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                          }}
                        >
                          <strong>{t('managerCredentials.colViews')}</strong>: {v ?? '—'}
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="count" fill={FILL_MODULE} radius={[0, 4, 4, 0]} name={t('managerCredentials.colViews')} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card" style={{ margin: '16px 0 0', minHeight: 200 }}>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>{t('managerCredentials.chartAuditTitle')}</div>
            <p className="muted" style={{ fontSize: 12, margin: '0 0 8px' }}>
              {t('managerCredentials.chartAuditHint')}
            </p>
            {auditRows.length === 0 ? (
              <p className="muted">—</p>
            ) : (
              <ResponsiveContainer width="100%" height={auditHeight}>
                <BarChart layout="vertical" data={auditRows} margin={{ left: 4, right: 12, top: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border, #e0e0e0)" />
                  <XAxis type="number" tick={{ fontSize: 10 }} allowDecimals={false} />
                  <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 10 }} />
                  <Tooltip
                    content={({ active, payload: items }) => {
                      if (!active || !items?.length) return null;
                      const v = items[0].value;
                      return (
                        <div
                          style={{
                            background: '#fff',
                            border: '1px solid #e0e0e0',
                            borderRadius: 8,
                            padding: '8px 12px',
                            fontSize: 12,
                            boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                          }}
                        >
                          <strong>{t('managerCredentials.colAudit')}</strong>: {v ?? '—'}
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="audit" fill={FILL_AUDIT} radius={[0, 4, 4, 0]} name={t('managerCredentials.colAudit')} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </>
      )}
    </div>
  );
}
