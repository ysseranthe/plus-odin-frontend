import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Check, ChevronDown, LogIn, LogOut, User } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEMO_PROFILES, type DemoRole } from '../types';

const ROLE_NAMES: Record<string, string> = {
  host: 'Участник',
  player: 'Участник',
  guest: 'Гость',
  admin: 'Администратор',
};

export function UserMenu({ compact = false }: { compact?: boolean }) {
  const { currentUser, isDemoSession, demoLogin, logout } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [switching, setSwitching] = useState<DemoRole | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isGuest = currentUser.role === 'guest';
  const initials = currentUser.displayName
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  async function handleQuickDemo(role: DemoRole) {
    setSwitching(role);
    try {
      await demoLogin(role);
      setOpen(false);
      if (role !== 'admin' && location.pathname.startsWith('/admin')) {
        navigate('/');
      }
    } finally {
      setSwitching(null);
    }
  }

  function handleLogout() {
    logout();
    setOpen(false);
    if (location.pathname.startsWith('/profile') || location.pathname.startsWith('/admin')) {
      navigate('/');
    }
  }

  return (
    <div className="dropdown-wrap" ref={wrapRef}>
      <button
        type="button"
        className="user-switcher"
        onClick={() => setOpen((v) => !v)}
        title="Аккаунт и переключение роли"
      >
        <div className="avatar-ring">{isGuest ? <User size={15} /> : initials}</div>
        <span className="role-label">
          {isGuest
            ? 'Войти'
            : compact
              ? currentUser.displayName
              : `${currentUser.displayName} (${ROLE_NAMES[currentUser.role] ?? currentUser.role})`}
        </span>
        <ChevronDown
          size={14}
          style={{
            transform: open ? 'rotate(180deg)' : 'none',
            transition: 'transform 0.15s',
          }}
        />
      </button>

      {open && (
        <div className="dropdown-menu align-right" style={{ width: 270 }}>
          {!isGuest && (
            <div
              style={{
                padding: '8px 10px 10px',
                borderBottom: '1px solid var(--border)',
                marginBottom: 6,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontWeight: 700, fontSize: 14 }}>{currentUser.displayName}</span>
                {isDemoSession && (
                  <span className="disc-meta" style={{ fontSize: 11, fontWeight: 600 }}>
                    Демо
                  </span>
                )}
              </div>
              <div className="disc-meta">
                {currentUser.email || ROLE_NAMES[currentUser.role]} • Надёжность{' '}
                {Math.round(currentUser.reliabilityIndex)}%
              </div>
            </div>
          )}

          <div className="dropdown-list">
            <button
              type="button"
              className="dropdown-item"
              onClick={() => {
                setOpen(false);
                navigate('/auth');
              }}
            >
              <span className="event-meta-item" style={{ color: 'var(--text)', fontWeight: 600 }}>
                <LogIn size={15} />
                {isGuest ? 'Вход и регистрация' : 'Сменить аккаунт / Регистрация'}
              </span>
            </button>

            <div className="disc-meta" style={{ padding: '6px 10px 2px', fontWeight: 600 }}>
              Демо-профили (JWT)
            </div>

            {DEMO_PROFILES.map((p) => {
              const active = isDemoSession && currentUser.email === p.email;
              return (
                <button
                  key={p.role}
                  type="button"
                  className={`dropdown-item ${active ? 'active' : ''}`}
                  disabled={switching !== null}
                  onClick={() => handleQuickDemo(p.role)}
                >
                  <div>
                    <div className="dropdown-item-title">
                      {switching === p.role ? 'Переключение...' : p.displayName}
                    </div>
                    <div className="dropdown-item-sub">{p.subtitle}</div>
                  </div>
                  {active && <Check size={15} />}
                </button>
              );
            })}

            {!isGuest && (
              <button
                type="button"
                className="dropdown-item"
                style={{
                  marginTop: 4,
                  borderTop: '1px solid var(--border)',
                  borderRadius: '0 0 12px 12px',
                }}
                onClick={handleLogout}
              >
                <span className="event-meta-item" style={{ color: 'var(--danger)', fontWeight: 600 }}>
                  <LogOut size={15} />
                  Выйти (режим гостя)
                </span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}