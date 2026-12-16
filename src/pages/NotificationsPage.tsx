import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  CheckCheck,
  Gamepad2,
  Info,
  RefreshCw,
  ShieldAlert,
  Trophy,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { LocalNotification } from '../types';

type TabKey = 'all' | 'sport' | 'esports' | 'system';

function getNotifMeta(item: LocalNotification) {
  if (item.kind === 'event' && item.category === 'esports') {
    return {
      variant: 'esports',
      badge: 'Онлайн · Киберспорт',
      icon: <Gamepad2 size={18} />,
    };
  }
  if (item.kind === 'event') {
    return {
      variant: 'sport',
      badge: 'Офлайн · Спорт',
      icon: <Trophy size={18} />,
    };
  }
  if (item.severity === 'danger') {
    return {
      variant: 'danger',
      badge: 'Важно · Модерация',
      icon: <ShieldAlert size={18} />,
    };
  }
  if (item.severity === 'warning') {
    return {
      variant: 'warning',
      badge: 'Модерация',
      icon: <ShieldAlert size={18} />,
    };
  }
  return {
    variant: 'system',
    badge: 'Системное',
    icon: <Info size={18} />,
  };
}

export function NotificationsPage() {
  const {
    currentUser,
    notifications,
    notificationsLoading,
    refreshNotifications,
    markNotificationRead,
    markAllNotificationsRead,
  } = useApp();
  const navigate = useNavigate();
  const [tab, setTab] = useState<TabKey>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const isGuest = currentUser.role === 'guest' || !currentUser.id;
  const unreadCount = notifications.filter((n) => !n.read).length;
  const sportUnread = notifications.filter(
    (n) => !n.read && n.kind === 'event' && n.category !== 'esports',
  ).length;
  const esportsUnread = notifications.filter(
    (n) => !n.read && n.kind === 'event' && n.category === 'esports',
  ).length;
  const systemUnread = notifications.filter((n) => !n.read && n.kind === 'system').length;

  const filtered = notifications.filter((n) => {
    if (tab === 'all') return true;
    if (tab === 'system') return n.kind === 'system';
    if (tab === 'sport') return n.kind === 'event' && n.category !== 'esports';
    return n.kind === 'event' && n.category === 'esports';
  });

  function handleOpenNotification(item: LocalNotification) {
    setExpandedId((prev) => (prev === item.id ? null : item.id));
    if (!item.read) {
      markNotificationRead(item.id);
    }
  }

  return (
    <section>
      <div className="page-head-row">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h1 className="page-title" style={{ margin: 0 }}>Уведомления</h1>
          {unreadCount > 0 && (
            <span className="tag-chip" style={{ background: 'var(--accent)', borderColor: '#111111' }}>
              Новых: {unreadCount}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div className="discipline-bar" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`disc-pill ${tab === 'all' ? 'active' : ''}`}
              onClick={() => setTab('all')}
            >
              Все{unreadCount > 0 ? ` (${unreadCount})` : ''}
            </button>
            <button
              type="button"
              className={`disc-pill ${tab === 'sport' ? 'active' : ''}`}
              onClick={() => setTab('sport')}
            >
              Спорт{sportUnread > 0 ? ` (${sportUnread})` : ''}
            </button>
            <button
              type="button"
              className={`disc-pill ${tab === 'esports' ? 'active' : ''}`}
              onClick={() => setTab('esports')}
            >
              Киберспорт{esportsUnread > 0 ? ` (${esportsUnread})` : ''}
            </button>
            <button
              type="button"
              className={`disc-pill ${tab === 'system' ? 'active' : ''}`}
              onClick={() => setTab('system')}
            >
              Системные{systemUnread > 0 ? ` (${systemUnread})` : ''}
            </button>
          </div>

          {!isGuest && (
            <button
              type="button"
              className="btn-outline"
              style={{ padding: '7px 12px', fontSize: 13 }}
              disabled={notificationsLoading}
              onClick={() => void refreshNotifications()}
              title="Обновить уведомления с сервера"
            >
              <RefreshCw size={14} />
              {notificationsLoading ? 'Обновление...' : 'Обновить'}
            </button>
          )}

          {unreadCount > 0 && (
            <button
              type="button"
              className="btn-outline"
              style={{ padding: '7px 12px', fontSize: 13 }}
              onClick={() => markAllNotificationsRead()}
            >
              <CheckCheck size={15} />
              Прочитать все
            </button>
          )}
        </div>
      </div>

      <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {notificationsLoading && filtered.length === 0 ? (
          <div className="empty-state" style={{ padding: 24 }}>
            Загрузка уведомлений...
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-state" style={{ padding: 24 }}>
            Уведомлений в этой категории пока нет.
          </div>
        ) : (
          filtered.map((item) => {
            const meta = getNotifMeta(item);
            const read = Boolean(item.read);
            const expanded = expandedId === item.id;

            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => handleOpenNotification(item)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleOpenNotification(item);
                  }
                }}
                className={`notif-card notif-${meta.variant} ${read ? '' : 'notif-unread'}`}
                style={{ cursor: 'pointer', flexDirection: 'column', alignItems: 'stretch' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                    <div className={`notif-icon notif-icon-${meta.variant}`}>
                      {meta.icon}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, fontSize: 15 }}>{item.title}</span>
                        <span className={`notif-badge notif-badge-${meta.variant}`}>{meta.badge}</span>
                        {!read && <span className="notif-unread-dot" title="Непрочитанное" />}
                      </div>
                      <div className="disc-meta" style={{ marginTop: 3 }}>{item.text}</div>
                    </div>
                  </div>
                  <span className="disc-meta" style={{ flexShrink: 0 }}>{item.time}</span>
                </div>

                {expanded && (
                  <div
                    style={{
                      marginTop: 10,
                      paddingTop: 10,
                      borderTop: '1px solid var(--border)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="disc-meta">
                      Статус: {read ? 'Прочитано' : 'Новое'} • Раздел: {item.kind === 'event' ? 'События' : 'Система'}
                    </span>
                    {item.href && (
                      <button
                        type="button"
                        className="btn-outline"
                        style={{ padding: '6px 12px', fontSize: 12 }}
                        onClick={() => navigate(item.href!)}
                      >
                        Перейти
                        <ArrowUpRight size={14} />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}