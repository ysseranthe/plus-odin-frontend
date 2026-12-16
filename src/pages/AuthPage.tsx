import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Gamepad2,
  LogIn,
  ShieldCheck,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEMO_PROFILES, type DemoRole } from '../types';

export function AuthPage() {
  const { login, register, demoLogin, logout, city } = useApp();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [regCity, setRegCity] = useState(city);
  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState<DemoRole | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isLeaving, setIsLeaving] = useState(false);

  const exitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
    };
  }, []);

  function clearFeedback() {
    if (errorText) setErrorText(null);
  }

  function smoothExit(to = '/') {
    if (isLeaving) return;
    setIsLeaving(true);
    exitTimerRef.current = window.setTimeout(() => {
      navigate(to);
    }, 200);
  }

  function handleBackLink(e: MouseEvent<HTMLAnchorElement>, to = '/') {
    e.preventDefault();
    smoothExit(to);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorText(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await register({
          displayName: displayName.trim(),
          email: email.trim(),
          password,
          city: regCity.trim() || 'Москва',
        });
      }
      smoothExit('/');
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Ошибка авторизации');
    } finally {
      setBusy(false);
    }
  }

  async function handleDemo(demoRole: DemoRole) {
    setErrorText(null);
    setDemoBusy(demoRole);
    try {
      await demoLogin(demoRole);
      smoothExit('/');
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : 'Не удалось войти в демо-профиль');
    } finally {
      setDemoBusy(null);
    }
  }

  return (
    <div className={`auth-fullscreen ${isLeaving ? 'is-leaving' : ''}`}>
      <aside className="auth-hero">
        <div className="auth-hero-top">
          <Link to="/" onClick={(e) => handleBackLink(e, '/')} className="auth-back-link">
            <ArrowLeft size={16} />
            На главную
          </Link>

          <div className="auth-hero-brand">
            <div className="auth-hero-logo">
              <span className="brand-plus">+</span>
              <span>ОДИН</span>
            </div>
            <h1 className="auth-hero-headline">
              Найди себе команду.
              <br />
              Играй. Побеждай.
            </h1>
            <p className="auth-hero-desc">
              Платформа быстрого добора игроков в любительский спорт и киберспортивные лобби.
              Проверенные участники, индекс надёжности и защита от неявок.
            </p>
          </div>
        </div>

        <div className="auth-hero-features">
          <div className="auth-feature-item">
            <div className="auth-feature-icon">
              <Trophy size={18} />
            </div>
            <div>
              <div className="auth-feature-title">Спорт рядом с тобой</div>
              <div className="auth-feature-text">Футбол, баскетбол, волейбол и теннис на площадках города</div>
            </div>
          </div>

          <div className="auth-feature-item">
            <div className="auth-feature-icon">
              <Gamepad2 size={18} />
            </div>
            <div>
              <div className="auth-feature-title">Киберспорт по рангу</div>
              <div className="auth-feature-text">Добор +1 в CS2, Dota 2, Valorant и Apex с фильтром по MMR/Faceit</div>
            </div>
          </div>

          <div className="auth-feature-item">
            <div className="auth-feature-icon">
              <ShieldCheck size={18} />
            </div>
            <div>
              <div className="auth-feature-title">Индекс надёжности</div>
              <div className="auth-feature-text">Взаимные оценки после игр и модерация жалоб с журналом аудита</div>
            </div>
          </div>
        </div>
      </aside>

      <main className="auth-panel-wrap">
        <div className="auth-panel-inner">
          <div className="auth-mobile-logo">
            <Link
              to="/"
              onClick={(e) => handleBackLink(e, '/')}
              className="brand-logo"
              style={{ fontSize: 24 }}
            >
              <span className="brand-plus">+</span>
              <span>ОДИН</span>
            </Link>
            <Link
              to="/"
              onClick={(e) => handleBackLink(e, '/')}
              className="btn-outline"
              style={{ padding: '6px 12px', fontSize: 13 }}
            >
              <ArrowLeft size={14} />
              Лента
            </Link>
          </div>

          <div>
            <h2 className="auth-form-title">
              {mode === 'login' ? 'С возвращением' : 'Создать аккаунт'}
            </h2>
            <p className="disc-meta" style={{ margin: '4px 0 0' }}>
              {mode === 'login'
                ? 'Войдите, чтобы записываться на сборы и создавать свои события'
                : 'Один аккаунт даёт доступ и к участию в играх, и к созданию сборов'}
            </p>
          </div>

          <div className="segment-switch auth-mode-switch">
            <button
              type="button"
              className={`segment-btn ${mode === 'login' ? 'active' : ''}`}
              onClick={() => {
                setMode('login');
                clearFeedback();
              }}
            >
              <LogIn size={16} />
              Вход
            </button>
            <button
              type="button"
              className={`segment-btn ${mode === 'register' ? 'active' : ''}`}
              onClick={() => {
                setMode('register');
                clearFeedback();
              }}
            >
              <UserPlus size={16} />
              Регистрация
            </button>
          </div>

          {errorText && (
            <div className="alert alert-error" style={{ marginBottom: 0 }}>
              {errorText}
            </div>
          )}

          <form key={mode} onSubmit={handleSubmit} className="auth-form" style={{ gap: 14 }}>
            {mode === 'register' && (
              <div className="field">
                <label>Отображаемое имя *</label>
                <input
                  type="text"
                  autoComplete="name"
                  placeholder="Например: Павел"
                  value={displayName}
                  onChange={(e) => {
                    clearFeedback();
                    setDisplayName(e.target.value);
                  }}
                  minLength={2}
                  maxLength={50}
                  required
                />
              </div>
            )}

            <div className="field">
              <label>Email *</label>
              <input
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => {
                  clearFeedback();
                  setEmail(e.target.value);
                }}
                required
              />
            </div>

            <div className="field">
              <label>Пароль *</label>
              <input
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder={mode === 'register' ? 'Минимум 8 символов, буквы и цифры' : 'Введите пароль'}
                value={password}
                onChange={(e) => {
                  clearFeedback();
                  setPassword(e.target.value);
                }}
                minLength={mode === 'register' ? 8 : 1}
                required
              />
              {mode === 'register' && (
                <span className="disc-meta">Минимум 8 символов, хотя бы одна буква и одна цифра</span>
              )}
            </div>

            {mode === 'register' && (
              <div className="field">
                <label>Город</label>
                <input
                  type="text"
                  autoComplete="address-level2"
                  placeholder="Москва"
                  value={regCity}
                  onChange={(e) => {
                    clearFeedback();
                    setRegCity(e.target.value);
                  }}
                />
              </div>
            )}

            <button type="submit" className="btn-primary" style={{ width: '100%' }} disabled={busy}>
              {busy ? 'Проверка...' : mode === 'login' ? 'Войти в аккаунт' : 'Создать аккаунт'}
            </button>
          </form>

          <div className="auth-demo-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontWeight: 700, fontSize: 13 }}>Демо-вход (JWT)</span>
              <span className="disc-meta">Для быстрой проверки ролей</span>
            </div>

            <div className="demo-grid">
              {DEMO_PROFILES.map((p) => (
                <button
                  key={p.role}
                  type="button"
                  className="demo-card"
                  disabled={demoBusy !== null}
                  onClick={() => handleDemo(p.role)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700 }}>
                    {p.role === 'admin' ? (
                      <ShieldCheck size={15} />
                    ) : p.role === 'host' ? (
                      <Users size={15} />
                    ) : (
                      <UserCheck size={15} />
                    )}
                    <span>{demoBusy === p.role ? 'Вход...' : p.displayName}</span>
                  </div>
                  <div className="disc-meta">{p.subtitle}</div>
                </button>
              ))}
            </div>

            <button
              type="button"
              className="btn-outline"
              style={{ width: '100%', marginTop: 10 }}
              onClick={() => {
                logout();
                smoothExit('/');
              }}
            >
              Продолжить как гость (только просмотр)
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}