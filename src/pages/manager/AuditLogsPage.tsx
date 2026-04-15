import { useCallback, useEffect, useState } from 'react';
import * as api from '@/api/api';
import type { AuditLogResponse, UserResponse } from '@/api/types';
import { apiErrorMessage } from '@/api/client';
import { useI18n } from '@/i18n/I18nContext';
import '@/styles/suppliers.css';
import '@/styles/auditlogs.css';

function formatDateTime(iso: string | null | undefined, localeFr: boolean): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return new Intl.DateTimeFormat(localeFr ? 'fr-FR' : 'en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function relativeTime(iso: string | null | undefined, localeFr: boolean): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const diffMs = Date.now() - d.getTime();
  const mins = Math.round(diffMs / 60000);
  const rtf = new Intl.RelativeTimeFormat(localeFr ? 'fr' : 'en', { numeric: 'auto' });
  if (Math.abs(mins) < 60) return rtf.format(-mins, 'minute');
  const hrs = Math.round(mins / 60);
  if (Math.abs(hrs) < 24) return rtf.format(-hrs, 'hour');
  const days = Math.round(hrs / 24);
  return rtf.format(-days, 'day');
}

function cleanAction(raw: string): string {
  const method = raw?.includes('.') ? raw.substring(raw.lastIndexOf('.') + 1) : raw;
  const u = (method || '').toUpperCase();
  if (/(CREATE|SAVE|ADD|RECEIVE)/.test(u)) return 'CREATE';
  if (/(UPDATE|EDIT|MODIFY|PATCH|ADJUST)/.test(u)) return 'UPDATE';
  if (/(DELETE|REMOVE|DEACTIVATE)/.test(u)) return 'DELETE';
  if (/(GENERATE|EXPORT|GETOVERVIEW)/.test(u)) return 'GENERATE';
  if (/(LOGIN|AUTHENTICATE)/.test(u)) return 'LOGIN';
  if (/(SEND|REMINDER)/.test(u)) return 'SEND';
  if (/(CONFIRM|APPROVE)/.test(u)) return 'CONFIRM';
  if (/(CANCEL|REJECT)/.test(u)) return 'CANCEL';
  return method || 'ACTION';
}

function actionBadgeClass(action: string): string {
  return {
    CREATE: 'is-create',
    UPDATE: 'is-update',
    DELETE: 'is-delete',
    GENERATE: 'is-generate',
    LOGIN: 'is-login',
    SEND: 'is-send',
    CONFIRM: 'is-confirm',
    CANCEL: 'is-cancel',
  }[action] ?? 'is-default';
}

function entityFromAction(raw: string): string {
  if (!raw) return '—';
  const cls = raw.split('.').at(-2) ?? raw;
  const s = cls.replace('ServiceImpl', '').replace('Service', '');
  if (!s) return '—';
  return s.replace(/([a-z])([A-Z])/g, '$1 $2');
}

export function AuditLogsPage() {
  const { t, locale } = useI18n();
  const localeFr = locale === 'fr';
  const [page, setPage] = useState(0);
  const [size] = useState(25);
  const [rows, setRows] = useState<AuditLogResponse[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');
  const [entityFilter, setEntityFilter] = useState('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [userNames, setUserNames] = useState<Record<number, { name: string; email?: string }>>({});
  const [recentLogins, setRecentLogins] = useState<UserResponse[]>([]);

  const load = useCallback(() => {
    setLoading(true);
    setErr('');
    api
      .listAuditLogs({ page, size })
      .then((p) => {
        setRows(p.content);
        setTotalPages(p.totalPages);
        setTotalElements(p.totalElements);
      })
      .catch((e) => setErr(apiErrorMessage(e)))
      .finally(() => setLoading(false));
  }, [page, size]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    let alive = true;
    api
      .listUsers({ page: 0, size: 200 })
      .then((res) => {
        if (!alive) return;
        const map: Record<number, { name: string; email?: string }> = {};
        for (const u of res.content) {
          map[u.id] = {
            name: `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || u.email,
            email: u.email,
          };
        }
        setUserNames(map);
      })
      .catch(() => {
        if (!alive) return;
        setUserNames({});
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    api
      .listRecentLogins(10)
      .then((items) => {
        if (!alive) return;
        setRecentLogins(items);
      })
      .catch(() => {
        if (!alive) return;
        setRecentLogins([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  const filtered = rows.filter((r) => {
    const action = cleanAction(r.action);
    const entity = entityFromAction(r.action);
    const actor = r.actorUserId != null ? userNames[r.actorUserId]?.name ?? '' : '';
    const email = r.actorEmail ?? '';
    const summary = r.summary ?? '';
    const q = search.trim().toLowerCase();
    const textOk =
      !q ||
      action.toLowerCase().includes(q) ||
      entity.toLowerCase().includes(q) ||
      actor.toLowerCase().includes(q) ||
      email.toLowerCase().includes(q) ||
      summary.toLowerCase().includes(q);
    const actionOk = actionFilter === 'ALL' || action === actionFilter;
    const entityOk = entityFilter === 'ALL' || entity === entityFilter;
    const d = r.createdAt ? new Date(r.createdAt) : null;
    const fromOk = !fromDate || (d && d >= new Date(`${fromDate}T00:00:00`));
    const toOk = !toDate || (d && d <= new Date(`${toDate}T23:59:59`));
    return textOk && actionOk && entityOk && !!fromOk && !!toOk;
  });

  const actionOptions = Array.from(new Set(rows.map((r) => cleanAction(r.action))));
  const entityOptions = Array.from(new Set(rows.map((r) => entityFromAction(r.action))));

  return (
    <>
      <div className="page-header suppliers-page-header">
        <div className="page-title">
          <h1>{t('auditLogs.title')}</h1>
          <p>{t('auditLogs.subtitle')}</p>
        </div>
      </div>

      {err && <p className="err">{err}</p>}

      <div className="card auditlog-recent">
        <div className="auditlog-recent__head">
          <h3>{t('auditLogs.recentLoginsTitle')}</h3>
          <p>{t('auditLogs.recentLoginsSubtitle')}</p>
        </div>
        {recentLogins.length === 0 ? (
          <p className="muted">{t('auditLogs.recentLoginsEmpty')}</p>
        ) : (
          <div className="auditlog-recent__list">
            {recentLogins.map((u) => (
              <div key={u.id} className="auditlog-recent__item">
                <div>
                  <div className="auditlog-user-name">
                    {`${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() || u.email}
                  </div>
                  <div className="auditlog-user-sub">{u.email}</div>
                </div>
                <div className="auditlog-recent__time">{formatDateTime(u.lastLoginAt ?? null, localeFr)}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card auditlog-filters">
        <div className="auditlog-filters-grid">
          <input
            className="auditlog-input"
            placeholder={t('auditLogs.searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select className="auditlog-input" value={actionFilter} onChange={(e) => setActionFilter(e.target.value)}>
            <option value="ALL">{t('auditLogs.filters.allActions')}</option>
            {actionOptions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <select className="auditlog-input" value={entityFilter} onChange={(e) => setEntityFilter(e.target.value)}>
            <option value="ALL">{t('auditLogs.filters.allEntities')}</option>
            {entityOptions.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </select>
          <input className="auditlog-input" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          <input className="auditlog-input" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
        </div>
      </div>

      <div className="card">
        {loading && <p className="muted">{t('common.loading')}</p>}
        {!loading && filtered.length === 0 && <p className="muted">{t('auditLogs.empty')}</p>}
        {!loading && filtered.length > 0 && (
          <div className="suppliers-table-wrap table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{t('auditLogs.when')}</th>
                  <th>{t('auditLogs.actor')}</th>
                  <th>{t('auditLogs.action')}</th>
                  <th>{t('auditLogs.details')}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => {
                  const humanAction = cleanAction(r.action);
                  const badgeClass = actionBadgeClass(humanAction);
                  const entity = entityFromAction(r.action);
                  const actor = r.actorUserId != null ? userNames[r.actorUserId] : undefined;
                  const details = r.summary ?? '—';
                  const isLong = details.length > 150;
                  const isExpanded = !!expanded[r.id];
                  return (
                  <tr key={r.id} className="suppliers-row">
                    <td style={{ whiteSpace: 'nowrap' }} title={relativeTime(r.createdAt ?? null, localeFr)}>
                      {formatDateTime(r.createdAt ?? null, localeFr)}
                    </td>
                    <td>
                      <div className="auditlog-user-name">{actor?.name ?? (r.actorEmail ?? '—')}</div>
                      <div className="muted auditlog-user-sub">
                        {actor?.email ?? r.actorEmail ?? '—'} {r.actorUserId != null ? `• #${r.actorUserId}` : ''}
                      </div>
                    </td>
                    <td style={{ maxWidth: 240 }}>
                      <div className={`auditlog-action-badge ${badgeClass}`}>{humanAction}</div>
                      <div className="muted auditlog-entity">{entity}</div>
                    </td>
                    <td>
                      <div className={`auditlog-details ${isExpanded ? 'expanded' : ''}`}>{details}</div>
                      {isLong && (
                        <button
                          type="button"
                          className="auditlog-more"
                          onClick={() => setExpanded((prev) => ({ ...prev, [r.id]: !prev[r.id] }))}
                        >
                          {isExpanded ? t('auditLogs.showLess') : t('auditLogs.showMore')}
                        </button>
                      )}
                    </td>
                  </tr>
                );})}
              </tbody>
            </table>
          </div>
        )}

        {!loading && totalPages > 1 && (
          <div className="suppliers-pagination" style={{ marginTop: 16 }} role="navigation" aria-label={t('auditLogs.pagination')}>
            <span className="muted">
              {t('auditLogs.pageInfo', { current: page + 1, total: totalPages, count: totalElements })}
            </span>
            <div className="suppliers-pagination-pages">
              <button type="button" disabled={page <= 0} onClick={() => setPage((p) => Math.max(0, p - 1))} aria-label={t('auditLogs.prev')}>
                «
              </button>
              <button
                type="button"
                disabled={page >= totalPages - 1}
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                aria-label={t('auditLogs.next')}
              >
                »
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
