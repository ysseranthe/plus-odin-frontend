import { useQuery } from '@tanstack/react-query';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, MessageSquare, ShieldAlert, Star } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import type { UserProfileSummary } from '../types';

interface LocationState {
  displayName?: string;
  reliabilityIndex?: number;
  role?: UserProfileSummary['role'];
}

export function UserProfilePage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser, userScopeKey } = useApp();

  const state = (location.state as LocationState | null) ?? null;

  const { data: userProfile } = useQuery({
    queryKey: ['user-profile', id, userScopeKey],
    queryFn: () => api.getUserProfile(id),
    enabled: Boolean(id),
    retry: false,
  });

  const { data: ratings = [], isLoading: ratingsLoading } = useQuery({
    queryKey: ['ratings', id, userScopeKey],
    queryFn: () => api.getUserRatings(id),
    enabled: Boolean(id),
  });

  const { data: gatheringsData } = useQuery({
    queryKey: ['gatherings', 'user-profile', id, userScopeKey],
    queryFn: () => api.getGatherings({ limit: 50 }),
    enabled: Boolean(id),
  });

  if (!id) {
    return (
      <section>
        <div className="alert alert-error">Не указан идентификатор игрока.</div>
        <Link to="/" className="btn-outline">
          <ArrowLeft size={16} />
          На главную
        </Link>
      </section>
    );
  }

  if (currentUser.id && id === currentUser.id) {
    return (
      <section>
        <div className="panel">
          <p style={{ marginTop: 0 }}>Это ваш собственный профиль.</p>
          <Link to="/profile" className="btn-primary">
            Открыть мой профиль
          </Link>
        </div>
      </section>
    );
  }

  const isGuest = currentUser.role === 'guest' || !currentUser.id;

  const displayName =
    userProfile?.displayName ??
    state?.displayName ??
    ratings[0]?.author?.displayName ??
    `Игрок ${id.slice(0, 8)}`;

  const reliabilityIndex =
    userProfile?.reliabilityIndex ??
    state?.reliabilityIndex ??
    100;

  const isBlocked = Boolean(userProfile?.isBlocked);
  const hosted = (gatheringsData?.items ?? []).filter((g) => g.hostId === id);

  const avgFive =
    ratings.length > 0
      ? (ratings.reduce((sum, r) => sum + r.score, 0) / ratings.length).toFixed(2)
      : ((reliabilityIndex / 100) * 5).toFixed(2);

  const initials = displayName
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  function handleMessageClick() {
    if (isGuest) {
      navigate('/auth');
      return;
    }
    navigate('/messages', {
      state: { peerId: id, peerName: displayName },
    });
  }

  return (
    <section>
      <div style={{ marginBottom: 14 }}>
        <button type="button" className="btn-outline" onClick={() => navigate(-1)}>
          <ArrowLeft size={16} />
          Назад
        </button>
      </div>

      <h1 className="page-title">Профиль игрока</h1>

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
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 20, fontWeight: 700 }}>{displayName}</span>
              {isBlocked && (
                <span className="notif-badge notif-badge-danger" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <ShieldAlert size={12} />
                  Заблокирован
                </span>
              )}
            </div>
            <div className="disc-meta">
              {userProfile?.city ? `${userProfile.city} • ` : ''}
              ID: {id.slice(0, 8)}
            </div>

            <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn-primary"
                style={{ padding: '8px 14px', fontSize: 13 }}
                onClick={handleMessageClick}
              >
                <MessageSquare size={15} />
                {isGuest ? 'Войти, чтобы написать' : 'Написать сообщение'}
              </button>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <div className="panel" style={{ padding: '12px 18px', textAlign: 'center' }}>
            <div style={{ fontSize: 20, fontWeight: 800 }}>
              {Math.round(reliabilityIndex)}%
            </div>
            <div className="disc-meta">Надёжность</div>
          </div>
          <div className="panel" style={{ padding: '12px 18px', textAlign: 'center' }}>
            <div style={{ fontSize: 20, fontWeight: 800 }}>{hosted.length}</div>
            <div className="disc-meta">Создано сборов</div>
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
        {ratingsLoading && <div className="disc-meta">Загрузка оценок...</div>}
        {!ratingsLoading && ratings.length === 0 && (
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

      <div className="panel">
        <h3 style={{ marginTop: 0 }}>События организатора</h3>
        {hosted.length === 0 ? (
          <div className="disc-meta">Пока нет активных событий.</div>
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
    </section>
  );
}