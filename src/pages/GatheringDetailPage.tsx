import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Ban, Clock, Flag, Link2, MapPin, Star, Users, X } from 'lucide-react';
import { api } from '../api';
import { LocationMap } from '../components/LocationMap';
import { useApp } from '../context/AppContext';
import { DISCIPLINE_IMAGES } from '../types';
import { formatUserError } from '../utils/formatUserError';

const SCORE_LABELS: Record<number, string> = {
  1: 'Плохо',
  2: 'Ниже среднего',
  3: 'Нормально',
  4: 'Хорошо',
  5: 'Отлично',
};

const COMPLAINT_REASONS = [
  { value: 'late_cancel', label: 'Поздняя отмена' },
  { value: 'no_show', label: 'Неявка на матч' },
  { value: 'toxic_behavior', label: 'Токсичность' },
  { value: 'wrong_rank', label: 'Не тот ранг' },
];

function isSafeHttpUrl(url: string | null): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function formatEventDateTime(raw: string): string {
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isPastEvent(startsAt: string): boolean {
  const ts = new Date(startsAt).getTime();
  if (Number.isNaN(ts)) return false;
  return ts < Date.now();
}

export function GatheringDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { currentUser, userScopeKey, city, addNotification, refreshUser } = useApp();
  const queryClient = useQueryClient();

  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [showRating, setShowRating] = useState(false);
  const [showComplaint, setShowComplaint] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  const [targetId, setTargetId] = useState('');
  const [score, setScore] = useState(5);
  const [hoverScore, setHoverScore] = useState(0);
  const [ratingComment, setRatingComment] = useState('');
  const [complaintReason, setComplaintReason] = useState('late_cancel');
  const [complaintComment, setComplaintComment] = useState('');

  useEffect(() => {
    setShowRating(false);
    setShowComplaint(false);
    setShowCancelConfirm(false);
    setFeedback(null);
  }, [currentUser.id, userScopeKey, id]);

  const { data: gathering, isLoading, isError, error } = useQuery({
    queryKey: ['gathering', id, currentUser.id, userScopeKey],
    queryFn: () => api.getGathering(id),
    enabled: Boolean(id),
  });

  const joinMutation = useMutation({
    mutationFn: () => api.joinGathering(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['gathering', id] });
      queryClient.invalidateQueries({ queryKey: ['gatherings'] });
      setFeedback({ type: 'success', text: `Вы вступили в сбор. Свободно мест: ${res.remaining_slots}` });
      addNotification({ kind: 'event', title: 'Событие', text: `Вы присоединились к «${gathering?.title}»` });
    },
    onError: (err) =>
      setFeedback({ type: 'error', text: formatUserError(err, 'Не удалось вступить в сбор') }),
  });

  const leaveMutation = useMutation({
    mutationFn: () => api.leaveGathering(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['gathering', id] });
      queryClient.invalidateQueries({ queryKey: ['gatherings'] });
      setFeedback({ type: 'success', text: `Вы вышли из сбора. Свободно мест: ${res.remaining_slots}` });
      addNotification({ kind: 'event', title: 'Событие', text: `Вы покинули сбор «${gathering?.title}»` });
    },
    onError: (err) =>
      setFeedback({ type: 'error', text: formatUserError(err, 'Не удалось выйти из сбора') }),
  });

  const cancelMutation = useMutation({
    mutationFn: () => api.cancelGathering(id),
    onSuccess: (updated) => {
      queryClient.setQueryData(['gathering', id, currentUser.id, userScopeKey], updated);
      queryClient.invalidateQueries({ queryKey: ['gathering', id] });
      queryClient.invalidateQueries({ queryKey: ['gatherings'] });
      setShowCancelConfirm(false);
      setFeedback({ type: 'success', text: 'Сбор отменён. Статус обновлён.' });
      addNotification({
        kind: 'event',
        category: updated.category,
        title: 'Сбор отменён',
        text: `Вы отменили сбор «${updated.title}»`,
        href: `/gatherings/${updated.id}`,
      });
    },
    onError: (err) => {
      setShowCancelConfirm(false);
      setFeedback({ type: 'error', text: formatUserError(err, 'Не удалось отменить сбор') });
    },
  });

  const ratingMutation = useMutation({
    mutationFn: (payload: { target_user_id: string; score: number; comment?: string }) =>
      api.createRating({ gathering_id: id, ...payload }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['ratings'] });
      queryClient.invalidateQueries({ queryKey: ['user-profile'] });
      queryClient.invalidateQueries({ queryKey: ['gathering', id] });
      queryClient.invalidateQueries({ queryKey: ['gatherings'] });
      void refreshUser();
      setShowRating(false);
      setRatingComment('');
      setFeedback({
        type: 'success',
        text: `Оценка сохранена! Новый индекс надёжности участника: ${res.target_reliability_index}%`,
      });
    },
    onError: (err) => {
      setShowRating(false);
      setFeedback({ type: 'error', text: formatUserError(err, 'Не удалось сохранить оценку') });
    },
  });

  const complaintMutation = useMutation({
    mutationFn: (payload: { target_user_id: string; reason: string; comment?: string }) =>
      api.createComplaint({ gathering_id: id, ...payload }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['complaints'] });
      setShowComplaint(false);
      setComplaintComment('');
      setFeedback({ type: 'success', text: 'Жалоба зарегистрирована и передана модератору.' });
      addNotification({ kind: 'system', title: 'Модерация', text: 'Ваша жалоба отправлена администратору' });
    },
    onError: (err) => {
      setShowComplaint(false);
      setFeedback({ type: 'error', text: formatUserError(err, 'Не удалось отправить жалобу') });
    },
  });

  if (isLoading) return <div className="panel empty-state">Загрузка карточки сбора...</div>;
  if (isError || !gathering) {
    return (
      <div className="alert alert-error">
        {formatUserError(error, 'Сбор не найден')}
      </div>
    );
  }

  const isGuest = currentUser.role === 'guest' || !currentUser.id;
  const activeMembers = (gathering.memberships ?? []).filter(
    (m) => String(m.status ?? '').toLowerCase() === 'joined',
  );
  const joinedCount = activeMembers.length;
  const hostCount = gathering.hostId ? 1 : 0;
  const occupiedCount = Math.min(gathering.capacity, hostCount + joinedCount);
  const freeSlots =
    typeof gathering.remaining_slots === 'number'
      ? gathering.remaining_slots
      : Math.max(gathering.capacity - occupiedCount, 0);

  const isHost = !isGuest && gathering.hostId === currentUser.id;

  const isJoined =
    !isGuest &&
    activeMembers.some(
      (m) => m.userId === currentUser.id || m.user?.id === currentUser.id,
    );

  const isCancelled = gathering.status === 'cancelled';
  const isFinishedOrCancelled =
    gathering.status === 'completed' ||
    isCancelled ||
    isPastEvent(gathering.startsAt);
  const canHostCancel = isHost && !isFinishedOrCancelled;

  const coverUrl =
    DISCIPLINE_IMAGES[gathering.discipline] ??
    (gathering.category === 'esports' ? DISCIPLINE_IMAGES.CS2 : DISCIPLINE_IMAGES.Футбол);

  const candidateMap = new Map<string, string>();
  if (gathering.host && gathering.host.id !== currentUser.id) {
    candidateMap.set(gathering.host.id, `${gathering.host.displayName} (организатор)`);
  }
  for (const m of activeMembers) {
    const uid = m.userId || m.user?.id;
    if (uid && uid !== currentUser.id) {
      candidateMap.set(uid, m.user?.displayName ?? uid.slice(0, 8));
    }
  }
  const candidates = Array.from(candidateMap.entries()).map(([uid, name]) => ({
    id: uid,
    displayName: name,
  }));

  const effectiveTarget =
    candidates.some((c) => c.id === targetId) ? targetId : (candidates[0]?.id ?? '');
  const displayedScore = hoverScore || score;

  const badgeText =
    gathering.status === 'cancelled'
      ? 'Отменён'
      : gathering.status === 'completed'
        ? 'Завершён'
        : freeSlots === 0
          ? 'Укомплектован'
          : `Состав ${occupiedCount}/${gathering.capacity}`;

  const statusChipLabel =
    gathering.status === 'open'
      ? 'Открыт'
      : gathering.status === 'full'
        ? 'Укомплектован'
        : gathering.status === 'completed'
          ? 'Завершён'
          : gathering.status === 'cancelled'
            ? 'Отменён'
            : gathering.status;

  const showMap =
    gathering.category === 'sport' && Boolean(gathering.locationText?.trim());
  const hasVoiceLink = isSafeHttpUrl(gathering.voiceChatUrl);

  function handleRateSubmit(e: FormEvent) {
    e.preventDefault();
    if (isGuest || !effectiveTarget) return;
    setFeedback(null);
    ratingMutation.mutate({
      target_user_id: effectiveTarget,
      score,
      comment: ratingComment.trim().slice(0, 500) || undefined,
    });
  }

  function handleComplaintSubmit(e: FormEvent) {
    e.preventDefault();
    if (isGuest || !effectiveTarget) return;
    setFeedback(null);
    complaintMutation.mutate({
      target_user_id: effectiveTarget,
      reason: complaintReason,
      comment: complaintComment.trim().slice(0, 500) || undefined,
    });
  }

  return (
    <section>
      <div style={{ marginBottom: 14 }}>
        <Link to="/" className="btn-outline">
          <ArrowLeft size={16} />
          Назад к ленте
        </Link>
      </div>

      <h1 className="page-title">{isHost ? 'Ваше событие' : gathering.discipline}</h1>

      {feedback && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {feedback.text}
        </div>
      )}

      <div className="panel" style={{ padding: 0, marginBottom: 18 }}>
        <div
          style={{
            height: 220,
            borderRadius: 'var(--radius-lg) var(--radius-lg) 0 0',
            overflow: 'hidden',
            backgroundImage: `linear-gradient(90deg, rgba(255,255,255,0.88) 0%, rgba(255,255,255,0.2) 55%), url(${coverUrl})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            padding: 20,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
          }}
        >
          <span
            className="tag-chip"
            style={{
              background: isCancelled ? '#feecec' : 'var(--accent)',
              color: isCancelled ? '#b42318' : '#111111',
              border: isCancelled ? '1px solid #f7c5c5' : 'none',
            }}
          >
            {statusChipLabel}
          </span>
          <span className="capacity-pill">{badgeText}</span>
        </div>

        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <h2 style={{ margin: '0 0 6px', fontSize: 22 }}>{gathering.title}</h2>
            {isHost && (
              <span className="disc-meta">
                {isCancelled ? 'Вы отменили этот сбор' : 'Вы — организатор этого сбора'}
              </span>
            )}
            {!isHost && isJoined && <span className="disc-meta">Вы в составе этого сбора</span>}
          </div>

          <div className="detail-meta-grid">
            <div className="detail-meta-card">
              <div className="detail-meta-icon">
                <Clock size={17} />
              </div>
              <div>
                <div className="detail-meta-label">Когда</div>
                <div className="detail-meta-value">{formatEventDateTime(gathering.startsAt)}</div>
              </div>
            </div>

            <div className="detail-meta-card">
              <div className="detail-meta-icon">
                <MapPin size={17} />
              </div>
              <div>
                <div className="detail-meta-label">Площадка</div>
                <div className="detail-meta-value">
                  {gathering.locationText || 'Онлайн / площадка уточняется'}
                </div>
              </div>
            </div>

            {hasVoiceLink && (
              <div className="detail-meta-card full">
                <div className="detail-meta-icon">
                  <Link2 size={17} />
                </div>
                <div>
                  <div className="detail-meta-label">Голосовой чат / ссылка</div>
                  <a
                    href={gathering.voiceChatUrl!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="detail-meta-value"
                    style={{ textDecoration: 'underline' }}
                  >
                    {gathering.voiceChatUrl}
                  </a>
                </div>
              </div>
            )}
          </div>

          {showMap && (
            <LocationMap locationText={gathering.locationText!} city={city} />
          )}

          <div className="tags-row">
            <span className="tag-chip">{gathering.discipline}</span>
            {gathering.requiredRank && <span className="tag-chip">Ранг: {gathering.requiredRank}</span>}
            <span className="tag-chip">
              {isCancelled
                ? 'Сбор отменён'
                : freeSlots > 0
                  ? `Свободно: +${freeSlots}`
                  : 'Мест нет'}
            </span>
          </div>

          {gathering.description && (
            <div>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>Описание</div>
              <p style={{ margin: 0, color: 'var(--muted)', lineHeight: 1.5 }}>{gathering.description}</p>
            </div>
          )}

          <div>
            <div style={{ fontWeight: 700, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Users size={16} />
              Состав с учётом организатора ({occupiedCount}/{gathering.capacity})
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {gathering.host && (
                <Link
                  to={`/users/${gathering.host.id}`}
                  state={{
                    displayName: gathering.host.displayName,
                    reliabilityIndex: gathering.host.reliabilityIndex,
                  }}
                  className="tag-chip"
                  style={{ background: 'var(--accent)', borderColor: '#111111' }}
                >
                  {gathering.host.displayName} • Организатор
                </Link>
              )}
              {activeMembers.map((m) => {
                const uid = m.userId || m.user?.id || m.id;
                const memberName = m.user?.displayName ?? uid.slice(0, 8);
                return (
                  <Link
                    key={m.id}
                    to={`/users/${uid}`}
                    state={{
                      displayName: m.user?.displayName,
                      reliabilityIndex: m.user?.reliabilityIndex,
                    }}
                    className="tag-chip"
                    style={{ background: 'var(--accent-soft)' }}
                  >
                    {memberName}
                  </Link>
                );
              })}
              {freeSlots > 0 && !isCancelled && (
                <span className="tag-chip" style={{ borderStyle: 'dashed', color: 'var(--muted)' }}>
                  Свободно: +{freeSlots}
                </span>
              )}
            </div>
          </div>

          {gathering.host && (
            <div
              style={{
                border: '1px solid var(--border)',
                borderRadius: 14,
                padding: 14,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
              }}
            >
              <div>
                <div className="disc-meta">Организатор</div>
                <Link
                  to={`/users/${gathering.host.id}`}
                  state={{
                    displayName: gathering.host.displayName,
                    reliabilityIndex: gathering.host.reliabilityIndex,
                  }}
                  style={{ fontWeight: 700, textDecoration: 'underline' }}
                >
                  {gathering.host.displayName}
                </Link>
              </div>
              <span className="rating-chip">
                <Star size={13} fill="#111111" />
                Индекс: {gathering.host.reliabilityIndex}%
              </span>
            </div>
          )}

          <div className="detail-sticky-bar">
            {isHost ? (
              <>
                <button type="button" className="btn-outline" style={{ flex: 1 }} disabled>
                  {isCancelled
                    ? 'Сбор отменён'
                    : gathering.status === 'completed'
                      ? 'Сбор завершён'
                      : 'Вы — организатор этого сбора'}
                </button>
                {canHostCancel && (
                  <button
                    type="button"
                    className="btn-outline"
                    style={{
                      borderColor: '#f7c5c5',
                      background: '#feecec',
                      color: '#b42318',
                    }}
                    disabled={cancelMutation.isPending}
                    onClick={() => {
                      setFeedback(null);
                      setShowCancelConfirm(true);
                    }}
                  >
                    <Ban size={16} />
                    {cancelMutation.isPending ? 'Отмена...' : 'Отменить сбор'}
                  </button>
                )}
              </>
            ) : isGuest ? (
              <button
                type="button"
                className="btn-primary"
                style={{ flex: 1 }}
                onClick={() => navigate('/auth')}
              >
                Войти, чтобы присоединиться (+1)
              </button>
            ) : isJoined ? (
              isFinishedOrCancelled ? (
                <button type="button" className="btn-outline" style={{ flex: 1 }} disabled>
                  {isCancelled ? 'Сбор отменён' : 'Вы участвовали в сборе'}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-outline"
                  style={{ flex: 1, borderColor: '#111111' }}
                  disabled={leaveMutation.isPending}
                  onClick={() => {
                    setFeedback(null);
                    leaveMutation.mutate();
                  }}
                >
                  {leaveMutation.isPending ? 'Выход...' : 'Покинуть сбор'}
                </button>
              )
            ) : isFinishedOrCancelled ? (
              <button type="button" className="btn-outline" style={{ flex: 1 }} disabled>
                {isCancelled ? 'Сбор отменён' : 'Сбор завершён'}
              </button>
            ) : (
              <button
                type="button"
                className="btn-primary"
                style={{ flex: 1 }}
                disabled={gathering.status !== 'open' || freeSlots === 0 || joinMutation.isPending}
                onClick={() => {
                  setFeedback(null);
                  joinMutation.mutate();
                }}
              >
                {gathering.status !== 'open' || freeSlots === 0
                  ? 'Мест нет'
                  : joinMutation.isPending
                    ? 'Запись...'
                    : 'Присоединиться (+1)'}
              </button>
            )}

            {!isGuest && candidates.length > 0 && (
              <>
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => {
                    setShowRating(true);
                    setShowComplaint(false);
                    setShowCancelConfirm(false);
                  }}
                >
                  <Star size={16} />
                  Оценить участника
                </button>
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => {
                    setShowComplaint(true);
                    setShowRating(false);
                    setShowCancelConfirm(false);
                  }}
                >
                  <Flag size={16} />
                  Пожаловаться
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {isHost &&
        showCancelConfirm &&
        createPortal(
          <div className="modal-backdrop" onClick={() => setShowCancelConfirm(false)}>
            <div
              className="modal-card"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-head">
                <h3>Отменить сбор?</h3>
                <button
                  type="button"
                  className="modal-close"
                  onClick={() => setShowCancelConfirm(false)}
                >
                  <X size={16} />
                </button>
              </div>

              <p style={{ margin: 0, color: 'var(--muted)', lineHeight: 1.5 }}>
                Событие «{gathering.title}» получит статус «Отменён», запись новых игроков
                остановится, а участники получат уведомление. Это действие нельзя отменить.
              </p>

              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-outline"
                  onClick={() => setShowCancelConfirm(false)}
                  disabled={cancelMutation.isPending}
                >
                  Оставить сбор
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ background: '#e5484d', color: '#ffffff' }}
                  disabled={cancelMutation.isPending}
                  onClick={() => cancelMutation.mutate()}
                >
                  {cancelMutation.isPending ? 'Отмена...' : 'Да, отменить сбор'}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {!isGuest &&
        showRating &&
        createPortal(
          <div className="modal-backdrop" onClick={() => setShowRating(false)}>
            <form
              className="modal-card"
              onSubmit={handleRateSubmit}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-head">
                <h3>Оценить участника</h3>
                <button type="button" className="modal-close" onClick={() => setShowRating(false)}>
                  <X size={16} />
                </button>
              </div>

              <div className="field">
                <label>Кого оцениваем</label>
                <div className="choice-row">
                  {candidates.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      className={`choice-pill ${effectiveTarget === u.id ? 'active' : ''}`}
                      onClick={() => setTargetId(u.id)}
                    >
                      {u.displayName}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label>Оценка</label>
                <div className="star-row" onMouseLeave={() => setHoverScore(0)}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`star-btn ${n <= displayedScore ? 'active' : ''}`}
                      onMouseEnter={() => setHoverScore(n)}
                      onClick={() => setScore(n)}
                    >
                      <Star size={20} fill={n <= displayedScore ? '#111111' : 'none'} />
                    </button>
                  ))}
                  <span className="star-caption">{SCORE_LABELS[displayedScore]}</span>
                </div>
              </div>

              <div className="field">
                <label>Комментарий (необязательно)</label>
                <textarea
                  rows={3}
                  maxLength={500}
                  placeholder="Пунктуальный, отлично отыграл в команде..."
                  value={ratingComment}
                  onChange={(e) => setRatingComment(e.target.value)}
                />
              </div>

              <button
                type="submit"
                className="btn-primary"
                style={{ width: '100%' }}
                disabled={ratingMutation.isPending}
              >
                {ratingMutation.isPending ? 'Сохранение...' : 'Отправить оценку'}
              </button>
            </form>
          </div>,
          document.body,
        )}

      {!isGuest &&
        showComplaint &&
        createPortal(
          <div className="modal-backdrop" onClick={() => setShowComplaint(false)}>
            <form
              className="modal-card"
              onSubmit={handleComplaintSubmit}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-head">
                <h3>Отправить жалобу</h3>
                <button type="button" className="modal-close" onClick={() => setShowComplaint(false)}>
                  <X size={16} />
                </button>
              </div>

              <div className="field">
                <label>На кого жалоба</label>
                <div className="choice-row">
                  {candidates.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      className={`choice-pill ${effectiveTarget === u.id ? 'active' : ''}`}
                      onClick={() => setTargetId(u.id)}
                    >
                      {u.displayName}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label>Причина</label>
                <div className="choice-row">
                  {COMPLAINT_REASONS.map((r) => (
                    <button
                      key={r.value}
                      type="button"
                      className={`choice-pill ${complaintReason === r.value ? 'active' : ''}`}
                      onClick={() => setComplaintReason(r.value)}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label>Подробности (необязательно)</label>
                <textarea
                  rows={3}
                  maxLength={500}
                  placeholder="Опишите, что произошло..."
                  value={complaintComment}
                  onChange={(e) => setComplaintComment(e.target.value)}
                />
              </div>

              <button
                type="submit"
                className="btn-primary"
                style={{ width: '100%' }}
                disabled={complaintMutation.isPending}
              >
                {complaintMutation.isPending ? 'Отправка...' : 'Отправить жалобу'}
              </button>
            </form>
          </div>,
          document.body,
        )}
    </section>
  );
}