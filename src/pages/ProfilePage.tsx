import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { LogOut, Star } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';

const ROLE_LABELS: Record<string, string> = {
  host: 'Участник',
  player: 'Участник',
  admin: 'Администратор',
  guest: 'Гость',
};

export function ProfilePage() {
  const { currentUser, userScopeKey, refreshUser, logout } = useApp();

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const isGuest = currentUser.role === 'guest' || !currentUser.id;

  const { data: ratings = [], isLoading } = useQuery({
    queryKey: ['ratings', currentUser.id, userScopeKey],
    queryFn: () => api.getUserRatings(currentUser.id),
    enabled: !isGuest && Boolean(currentUser.id),
  });

  const { data: gatheringsData } = useQuery({
    queryKey: ['gatherings', 'profile', currentUser.id, userScopeKey],
    queryFn: () => api.getGatherings({ limit: 50 }),
    enabled: !isGuest && Boolean(currentUser.id),
  });

  const allGatherings = gatheringsData?.items ?? [];
  const hosted = allGatherings.filter((g) => g.hostId === currentUser.id);
  const joined = allGatherings.filter(
    (g) =>
      g.hostId !== currentUser.id &&
      (g.memberships ?? []).some(
        (m) => m.userId === currentUser.id && m.status === 'joined',
      ),
  );

  const avgFive =
    ratings.length > 0
      ? (ratings.reduce((sum, r) => sum + r.score, 0) / ratings.length).toFixed(2)
      : ((currentUser.reliabilityIndex / 100) * 5).toFixed(2);

  const initials = currentUser.displayName
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <section>
      <div className="page-head-row">
        <h1 className="page-title">Профиль</h1>
        {!isGuest && (
          <button type="button" className="btn-outline" onClick={logout}>
            <LogOut size={16} />
            Выйти
          </button>
        )}
      </div>

      {isGuest ? (
        <div className="panel empty-state">
          <p style={{ marginTop: 0 }}>
            Вы просматриваете сервис как <b>Гость</b>. Войдите или зарегистрируйтесь, чтобы видеть свой рейтинг и сборы.
          </p>
          <Link to="/auth" className="btn-primary">
            Войти или зарегистрироваться
          </Link>
        </div>
      ) : (
        <>
          <div
            className="panel"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 18,
              flexWrap: 'wrap',
              marginBottom: 18,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div
                className="avatar-ring"
                style={{ width: 68, height: 68, fontSize: 22, borderWidth: 3 }}
              >
                {initials}
              </div>
              <div>
                <div style={{ fontSize: 20, fontWeight: 700 }}>{currentUser.displayName}</div>
                <div className="disc-meta">
                  {ROLE_LABELS[currentUser.role] ?? currentUser.role}
                  {currentUser.email ? ` • ${currentUser.email}` : ''}
                  {currentUser.city ? ` • ${currentUser.city}` : ''}
                </div>
                <div className="tags-row" style={{ marginTop: 8 }}>
                  <span className="tag-chip">Футбол</span>
                  <span className="tag-chip">CS2</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <div className="panel" style={{ padding: '12px 18px', textAlign: 'center' }}>
                <div style={{ fontSize: 20, fontWeight: 800 }}>
                  {Math.round(currentUser.reliabilityIndex)}%
                </div>
                <div className="disc-meta">Надёжность</div>
              </div>
              <div className="panel" style={{ padding: '12px 18px', textAlign: 'center' }}>
                <div style={{ fontSize: 20, fontWeight: 800 }}>{hosted.length + joined.length}</div>
                <div className="disc-meta">Всего сборов</div>
              </div>
              <div className="panel" style={{ padding: '12px 18px', textAlign: 'center' }}>
                <div style={{ fontSize: 20, fontWeight: 800, display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Star size={16} fill="var(--accent)" />
                  {avgFive}
                </div>
                <div className="disc-meta">Рейтинг ({ratings.length})</div>
              </div>
            </div>
          </div>

          <div className="panel" style={{ marginBottom: 18 }}>
            <h3 style={{ marginTop: 0 }}>Полученные оценки</h3>
            {isLoading && <div className="disc-meta">Загрузка оценок...</div>}
            {!isLoading && ratings.length === 0 && (
              <div className="disc-meta">Оценок пока нет.</div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {ratings.map((r) => (
                <div
                  key={r.id}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 14,
                    padding: 14,
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>
                      {r.gathering?.title ?? 'Сбор'} — от {r.author?.displayName ?? 'Участник'}
                    </div>
                    {r.comment && <div className="disc-meta" style={{ marginTop: 4 }}>{r.comment}</div>}
                  </div>
                  <span className="rating-chip" style={{ height: 'fit-content' }}>
                    <Star size={12} fill="#111111" />
                    {r.score}/5
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="panel" style={{ marginBottom: 18 }}>
            <h3 style={{ marginTop: 0 }}>События, в которых вы участвуете</h3>
            {joined.length === 0 ? (
              <div className="disc-meta">Вы пока не записаны ни на один сбор.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {joined.map((g) => (
                  <Link
                    key={g.id}
                    to={`/gatherings/${g.id}`}
                    style={{
                      border: '1px solid var(--border)',
                      borderRadius: 14,
                      padding: 14,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700 }}>{g.title}</div>
                      <div className="disc-meta">
                        {g.discipline} • {new Date(g.startsAt).toLocaleString('ru-RU')}
                      </div>
                    </div>
                    <span className="tag-chip">Участник</span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="panel">
            <h3 style={{ marginTop: 0 }}>Созданные вами события</h3>
            {hosted.length === 0 ? (
              <div className="disc-meta">Вы ещё не создавали события.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {hosted.map((g) => (
                  <Link
                    key={g.id}
                    to={`/gatherings/${g.id}`}
                    style={{
                      border: '1px solid var(--border)',
                      borderRadius: 14,
                      padding: 14,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700 }}>{g.title}</div>
                      <div className="disc-meta">
                        {g.discipline} • {new Date(g.startsAt).toLocaleString('ru-RU')}
                      </div>
                    </div>
                    <span className="tag-chip">{g.status}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}