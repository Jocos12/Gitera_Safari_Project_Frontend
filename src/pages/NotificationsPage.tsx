import { useCallback, useEffect, useState } from 'react';
import * as api from '@/api/api';
import type { NotificationFilter, NotificationResponse } from '@/api/types';
import { apiErrorMessage } from '@/api/client';
import { useI18n } from '@/i18n/I18nContext';
import { useAuth } from '@/context/AuthContext';
import { notificationTitle, formatTimeAgo } from '@/utils/notificationText';

function priorityClass(p: string | null | undefined): string {
  switch (p) {
    case 'URGENT':
      return 'notif-item--urgent';
    case 'WARNING':
      return 'notif-item--warning';
    case 'SUCCESS':
      return 'notif-item--success';
    case 'SYSTEM':
      return 'notif-item--system';
    default:
      return 'notif-item--info';
  }
}

const TAB_FILTERS: { key: NotificationFilter; labelKey: string }[] = [
  { key: 'all', labelKey: 'notifications.tabs.all' },
  { key: 'unread', labelKey: 'notifications.tabs.unread' },
  { key: 'orders', labelKey: 'notifications.tabs.orders' },
  { key: 'payments', labelKey: 'notifications.tabs.payments' },
  { key: 'inventory', labelKey: 'notifications.tabs.inventory' },
  { key: 'deliveries', labelKey: 'notifications.tabs.deliveries' },
  { key: 'system', labelKey: 'notifications.tabs.system' },
];

export function NotificationsPage() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const [filter, setFilter] = useState<NotificationFilter>('all');
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<NotificationResponse[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [err, setErr] = useState('');

  const load = useCallback(() => {
    setErr('');
    api
      .listNotifications({ page, size: 20, filter })
      .then((p) => {
        setRows(p.content);
        setTotalPages(p.totalPages);
      })
      .catch((e) => setErr(apiErrorMessage(e)));
  }, [page, filter, user?.id]);

  useEffect(() => {
    setPage(0);
    setRows([]);
    setErr('');
  }, [user?.id]);

  useEffect(() => {
    load();
  }, [load]);

  async function markRead(id: number) {
    try {
      await api.markNotificationsRead([id]);
      setRows((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
      );
      load();
    } catch (e) {
      setErr(apiErrorMessage(e));
    }
  }

  async function markAll() {
    try {
      await api.markAllRead();
      setRows((prev) => prev.map((n) => ({ ...n, isRead: true })));
      load();
    } catch (e) {
      setErr(apiErrorMessage(e));
    }
  }

  async function deleteRead() {
    try {
      await api.deleteAllReadNotifications();
      setRows((prev) => prev.filter((n) => !n.isRead));
      load();
    } catch (e) {
      setErr(apiErrorMessage(e));
    }
  }

  async function dismissOne(id: number) {
    try {
      await api.deleteNotification(id);
      load();
    } catch (e) {
      setErr(apiErrorMessage(e));
    }
  }

  return (
    <>
      <div className="page-header notif-page-header">
        <div className="page-title notif-title-wrap">
          <h1>{t('nav.notifications')}</h1>
          <p>{t('notifications.subtitle')}</p>
        </div>
        <div className="notif-header-actions">
          <button type="button" className="btn btn-outline btn-sm notif-action-btn" onClick={markAll}>
            <i className="fa-solid fa-check-double" aria-hidden />
            {t('notifications.markAllRead')}
          </button>
          <button type="button" className="btn btn-outline btn-sm notif-action-btn" onClick={deleteRead}>
            <i className="fa-regular fa-trash-can" aria-hidden />
            {t('notifications.deleteRead')}
          </button>
        </div>
      </div>

      <div className="card notif-toolbar-card">
        <div className="notif-tabs" role="tablist" aria-label={t('notifications.filterTabsAria')}>
          {TAB_FILTERS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`notif-tab ${filter === tab.key ? 'active' : ''}`}
              onClick={() => {
                setPage(0);
                setFilter(tab.key);
              }}
            >
              {t(tab.labelKey)}
            </button>
          ))}
        </div>
      </div>

      {err && <p className="err">{err}</p>}

      <div className="card">
        {rows.length === 0 ? (
          <div className="notif-empty-state">
            <i className="fa-regular fa-bell-slash" style={{ fontSize: 36, opacity: 0.5 }} />
            <p>{t('notifications.emptyTab')}</p>
          </div>
        ) : (
          rows.map((n) => (
            <div
              key={n.id}
              className={`notif-item notif-item--full ${priorityClass(n.priority)} ${n.isRead ? 'notif-item--read' : 'notif-item--unread'}`}
            >
              <div className="notif-item-icon" aria-hidden>
                <i className="fa-solid fa-circle-info" />
              </div>
              <div className="notif-item-main">
                <div className="notif-item-top">
                  <span className="notif-item-title">{notificationTitle(n, t)}</span>
                  <span className="notif-item-time">{formatTimeAgo(n.createdAt, locale)}</span>
                </div>
                <p className="notif-item-msg">{n.message}</p>
                {n.link && <span className="notif-link-chip">{n.link}</span>}
                {!n.isRead && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    style={{ marginTop: 8 }}
                    onClick={() => markRead(n.id)}
                  >
                    {t('notifications.markRead')}
                  </button>
                )}
              </div>
              <button
                type="button"
                className="notif-dismiss"
                aria-label={t('notifications.dismiss')}
                onClick={() => dismissOne(n.id)}
              >
                ×
              </button>
            </div>
          ))
        )}
      </div>

      {totalPages > 1 && (
        <div className="notif-pagination" aria-label={t('notifications.paginationAria')}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={page <= 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
          >
            ‹
          </button>
          <span className="muted notif-pagination-info">
            {page + 1} / {totalPages}
          </span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={page >= totalPages - 1}
            onClick={() => setPage((p) => p + 1)}
          >
            ›
          </button>
        </div>
      )}
    </>
  );
}
