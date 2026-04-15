import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as api from '@/api/api';
import type { NotificationResponse } from '@/api/types';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/i18n/I18nContext';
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

export function NotificationBell() {
  const { t, locale } = useI18n();
  const { user } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<NotificationResponse[]>([]);
  const [pulse, setPulse] = useState(false);
  const [toast, setToast] = useState<NotificationResponse | null>(null);
  const prevUnread = useRef(-1);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshUnread = useCallback(() => {
    if (!user?.id) {
      setUnread(0);
      setItems([]);
      setToast(null);
      prevUnread.current = -1;
      return;
    }
    api
      .unreadCount()
      .then((c) => {
        if (prevUnread.current >= 0 && c > prevUnread.current) {
          setPulse(true);
          setTimeout(() => setPulse(false), 1200);
          api.listNotifications({ page: 0, size: 1, filter: 'all' }).then((page) => {
            const first = page.content[0];
            if (first && !first.isRead) {
              setToast(first);
              if (toastTimer.current) clearTimeout(toastTimer.current);
              toastTimer.current = setTimeout(() => setToast(null), 4000);
            }
          });
        }
        prevUnread.current = c;
        setUnread(c);
      })
      .catch(() => setUnread(0));
  }, [user?.id]);

  useEffect(() => {
    setOpen(false);
    setItems([]);
    setToast(null);
    setUnread(0);
    prevUnread.current = -1;
  }, [user?.id]);

  useEffect(() => {
    refreshUnread();
    const id = window.setInterval(refreshUnread, 30000);
    return () => window.clearInterval(id);
  }, [refreshUnread]);

  useEffect(() => {
    if (!open) return;
    api
      .listNotifications({ page: 0, size: 15, filter: 'all' })
      .then((p) => setItems(p.content))
      .catch(() => setItems([]));
  }, [open]);

  async function onItemClick(n: NotificationResponse) {
    try {
      if (!n.isRead) {
        await api.markNotificationsRead([n.id]);
      }
    } catch {
      /* ignore */
    }
    setOpen(false);
    if (n.link) {
      nav(n.link);
    } else {
      nav('/app/notifications');
    }
    refreshUnread();
  }

  async function dismissOne(e: React.MouseEvent, id: number) {
    e.stopPropagation();
    try {
      await api.deleteNotification(id);
      setItems((prev) => prev.filter((x) => x.id !== id));
      refreshUnread();
    } catch {
      /* ignore */
    }
  }

  async function markAll() {
    try {
      await api.markAllRead();
      setItems((prev) => prev.map((x) => ({ ...x, isRead: true })));
      refreshUnread();
    } catch {
      /* ignore */
    }
  }

  return (
    <>
      <div className="notif-bell-wrap">
        <button
          type="button"
          className={`header-icon-btn ${pulse ? 'notif-badge-pulse' : ''}`}
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={t('nav.notifications')}
        >
          <i className="fa-solid fa-bell" />
          {unread > 0 && (
            <span className="notif-badge">{unread > 99 ? '99+' : unread}</span>
          )}
        </button>
        <div className={`notif-panel ${open ? 'open' : ''}`} style={{ right: 0 }}>
          <div className="notif-panel-header">
            <span className="notif-panel-title">{t('notifications.panelTitle')}</span>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => markAll()}>
              {t('notifications.markAllRead')}
            </button>
          </div>
          <div className="notif-panel-body">
            {items.length === 0 ? (
              <div className="notif-empty muted">{t('notifications.empty')}</div>
            ) : (
              items.map((n) => (
                <div
                  key={n.id}
                  role="button"
                  tabIndex={0}
                  className={`notif-item ${priorityClass(n.priority)} ${n.isRead ? 'notif-item--read' : 'notif-item--unread'}`}
                  onClick={() => onItemClick(n)}
                  onKeyDown={(e) => e.key === 'Enter' && onItemClick(n)}
                >
                  <div className="notif-item-icon" aria-hidden>
                    <i className="fa-solid fa-circle-info" />
                  </div>
                  <div className="notif-item-main">
                    <div className="notif-item-top">
                      <span className="notif-item-title">{notificationTitle(n, t)}</span>
                      <span className="notif-item-time">
                        {formatTimeAgo(n.createdAt, locale)}
                      </span>
                    </div>
                    <p className="notif-item-msg">{n.message}</p>
                    {n.link && (
                      <span className="notif-link-chip">{n.link}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="notif-dismiss"
                    aria-label="Dismiss"
                    onClick={(e) => dismissOne(e, n.id)}
                  >
                    ×
                  </button>
                </div>
              ))
            )}
          </div>
          <div className="notif-panel-footer">
            <button
              type="button"
              className="dropdown-item"
              onClick={() => {
                setOpen(false);
                nav('/app/notifications');
              }}
            >
              {t('notifications.viewAll')}
            </button>
          </div>
        </div>
      </div>

      {toast && (
        <button
          type="button"
          className="notif-toast"
          onClick={() => {
            setToast(null);
            if (toast.link) nav(toast.link);
            else nav('/app/notifications');
          }}
        >
          <i className="fa-solid fa-bell" />
          <div>
            <div className="notif-toast-title">{notificationTitle(toast, t)}</div>
            <div className="notif-toast-msg">{toast.message}</div>
          </div>
        </button>
      )}
    </>
  );
}
