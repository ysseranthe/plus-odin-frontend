import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  Calendar,
  Gamepad2,
  MessageSquare,
  Plus,
  ShieldAlert,
  Trophy,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CityPicker } from './CityPicker';
import { UserMenu } from './UserMenu';

function formatBadgeCount(count: number) {
  if (count <= 0) return null;
  return count > 99 ? '99+' : String(count);
}

export function Layout() {
  const { category, setCategory, currentUser, notifications, unreadMessagesCount } = useApp();
  const navigate = useNavigate();

  const unreadCount = notifications.filter((n) => !n.read).length;
  const unreadBadge = formatBadgeCount(unreadCount);
  const unreadMessagesBadge = formatBadgeCount(unreadMessagesCount);
  const canModerate = currentUser.role === 'admin';

  function handleCategorySwitch(next: 'sport' | 'esports') {
    setCategory(next);
    navigate('/');
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <NavLink to="/" className="brand-logo">
            <span className="brand-plus">+</span>
            <span>ОДИН</span>
          </NavLink>
          <p className="brand-sub">
            Найди себе команду.
            <br />
            Играй. Побеждай.
          </p>
        </div>

        <div className="side-group">
          <button
            type="button"
            className={`side-btn ${category === 'sport' ? 'active' : ''}`}
            onClick={() => handleCategorySwitch('sport')}
          >
            <Trophy size={18} />
            Спорт
          </button>
          <button
            type="button"
            className={`side-btn ${category === 'esports' ? 'active-esports' : ''}`}
            onClick={() => handleCategorySwitch('esports')}
          >
            <Gamepad2 size={18} />
            Киберспорт
          </button>
        </div>

        <div className="side-group" style={{ borderBottom: 'none' }}>
          <CityPicker align="left" variant="sidebar" />
          <NavLink
            to="/"
            end
            className={({ isActive }) => `side-btn ${isActive ? 'active' : ''}`}
          >
            <Calendar size={18} />
            События
          </NavLink>
          <NavLink
            to="/messages"
            className={({ isActive }) => `side-btn ${isActive ? 'active' : ''}`}
            style={{ justifyContent: 'space-between' }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
              <MessageSquare size={18} />
              Сообщения
            </span>
            {unreadMessagesBadge && (
              <span
                style={{
                  minWidth: 20,
                  height: 20,
                  padding: '0 6px',
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'var(--accent)',
                  color: '#111111',
                  border: '1px solid #111111',
                }}
              >
                {unreadMessagesBadge}
              </span>
            )}
          </NavLink>
          <NavLink
            to="/notifications"
            className={({ isActive }) => `side-btn ${isActive ? 'active' : ''}`}
            style={{ justifyContent: 'space-between' }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
              <Bell size={18} />
              Уведомления
            </span>
            {unreadBadge && (
              <span
                style={{
                  minWidth: 20,
                  height: 20,
                  padding: '0 6px',
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'var(--accent)',
                  color: '#111111',
                  border: '1px solid #111111',
                }}
              >
                {unreadBadge}
              </span>
            )}
          </NavLink>
          <NavLink
            to="/profile"
            className={({ isActive }) => `side-btn ${isActive ? 'active' : ''}`}
          >
            <User size={18} />
            Профиль
          </NavLink>
          {canModerate && (
            <NavLink
              to="/admin"
              className={({ isActive }) => `side-btn ${isActive ? 'active' : ''}`}
            >
              <ShieldAlert size={18} />
              Модерация
            </NavLink>
          )}
        </div>

        <button type="button" className="side-cta" onClick={() => navigate('/create')}>
          <Plus size={18} />
          Создать событие
        </button>
      </aside>

      <main className="main-area">
        <div className="mobile-brand-row">
          <div>
            <NavLink to="/" className="brand-logo" style={{ fontSize: 22 }}>
              <span className="brand-plus">+</span>
              <span>ОДИН</span>
            </NavLink>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
              <CityPicker align="left" variant="header" />
            </div>
          </div>
          <UserMenu compact />
        </div>

        <header className="top-bar">
          <div className="segment-switch">
            <button
              type="button"
              className={`segment-btn ${category === 'sport' ? 'active-sport' : ''}`}
              onClick={() => handleCategorySwitch('sport')}
            >
              <Trophy size={18} />
              Спорт
            </button>
            <button
              type="button"
              className={`segment-btn ${category === 'esports' ? 'active-esports' : ''}`}
              onClick={() => handleCategorySwitch('esports')}
            >
              <Gamepad2 size={18} />
              Киберспорт
            </button>
          </div>

          <div className="top-right desktop-top-right">
            <div className="city-block">
              <CityPicker align="right" variant="header" />
              <div className="online-badge">
                <span className="online-dot" />
                Онлайн: 12 429
              </div>
            </div>

            <UserMenu />
          </div>
        </header>

        <Outlet />
      </main>

      <nav className="bottom-nav">
        <NavLink to="/" end className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}>
          <Calendar size={18} />
          События
        </NavLink>
        <NavLink to="/create" className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}>
          <Plus size={18} />
          Создать
        </NavLink>
        <NavLink
          to="/messages"
          className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}
          style={{ position: 'relative' }}
        >
          <span style={{ position: 'relative', display: 'inline-flex' }}>
            <MessageSquare size={18} />
            {unreadMessagesBadge && (
              <span
                style={{
                  position: 'absolute',
                  top: -5,
                  right: -8,
                  minWidth: 16,
                  height: 16,
                  padding: '0 4px',
                  borderRadius: 999,
                  fontSize: 10,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'var(--accent)',
                  color: '#111111',
                  border: '1px solid #111111',
                }}
              >
                {unreadMessagesBadge}
              </span>
            )}
          </span>
          Чаты
        </NavLink>
        <NavLink
          to="/notifications"
          className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}
          style={{ position: 'relative' }}
        >
          <span style={{ position: 'relative', display: 'inline-flex' }}>
            <Bell size={18} />
            {unreadBadge && (
              <span
                style={{
                  position: 'absolute',
                  top: -5,
                  right: -8,
                  minWidth: 16,
                  height: 16,
                  padding: '0 4px',
                  borderRadius: 999,
                  fontSize: 10,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'var(--accent)',
                  color: '#111111',
                  border: '1px solid #111111',
                }}
              >
                {unreadBadge}
              </span>
            )}
          </span>
          Увед.
        </NavLink>
        <NavLink to="/profile" className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}>
          <User size={18} />
          Профиль
        </NavLink>
        {canModerate && (
          <NavLink
            to="/admin"
            className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}
          >
            <ShieldAlert size={18} />
            Модер.
          </NavLink>
        )}
      </nav>
    </div>
  );
}