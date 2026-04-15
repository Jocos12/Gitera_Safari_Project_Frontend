import type { NotificationResponse } from '@/api/types';

/** Resolve display title using eventKey + params, else title. */
export function notificationTitle(
  n: NotificationResponse,
  t: (key: string, params?: Record<string, string | number>) => string,
): string {
  if (n.eventKey) {
    const key = n.eventKey.startsWith('notifications.')
      ? n.eventKey
      : `notifications.events.${n.eventKey}`;
    const out = t(key, (n.params ?? undefined) as Record<string, string | number> | undefined);
    if (out !== key) return out;
  }
  return n.title || t('notifications.fallbackTitle');
}

export function formatTimeAgo(iso: string | null | undefined, locale: string): string {
  if (!iso) return '';
  const then = new Date(iso).getTime();
  const s = Math.floor((Date.now() - then) / 1000);
  if (s < 60) return locale === 'fr' ? 'à l’instant' : 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return locale === 'fr' ? `il y a ${m} min` : `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return locale === 'fr' ? `il y a ${h} h` : `${h}h ago`;
  const d = Math.floor(h / 24);
  return locale === 'fr' ? `il y a ${d} j` : `${d}d ago`;
}
