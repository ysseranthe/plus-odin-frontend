import { type KeyboardEvent, type MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Clock, MapPin, Star } from 'lucide-react';
import { DISCIPLINE_IMAGES, type Gathering } from '../types';
import { DisciplineIcon } from './DisciplineIcon';

interface Props {
  gathering: Gathering;
  onJoin: (id: string) => void;
  joiningId: string | null;
  currentUserId: string;
  isGuest: boolean;
}

function getInitials(name?: string) {
  if (!name) return '?';
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function GatheringCard({
  gathering,
  onJoin,
  joiningId,
  currentUserId,
  isGuest,
}: Props) {
  const navigate = useNavigate();

  const hasMembershipsArray = Array.isArray(gathering.memberships);
  const activeMembers = hasMembershipsArray
    ? gathering.memberships!.filter((m) => m.status === 'joined')
    : [];
  const joinedCount = hasMembershipsArray
    ? activeMembers.length
    : Math.max(0, gathering._count?.memberships ?? 0);

  const hostCount = gathering.hostId ? 1 : 0;
  const occupiedCount = Math.min(gathering.capacity, hostCount + joinedCount);
  const freeSlots = Math.max(gathering.capacity - occupiedCount, 0);

  const isHost = !isGuest && currentUserId !== '' && gathering.hostId === currentUserId;
  const isJoined =
    !isGuest && currentUserId !== '' && activeMembers.some((m) => m.userId === currentUserId);

  const coverUrl =
    DISCIPLINE_IMAGES[gathering.discipline] ??
    (gathering.category === 'esports' ? DISCIPLINE_IMAGES.CS2 : DISCIPLINE_IMAGES.Футбол);

  const dateStr = new Date(gathering.startsAt).toLocaleString('ru-RU', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

  const ratingFive = gathering.host
    ? ((gathering.host.reliabilityIndex / 100) * 5).toFixed(2)
    : '5.00';

  const isClosed = gathering.status !== 'open' || freeSlots === 0;
  const isBusy = joiningId === gathering.id;

  const hostName = gathering.host?.displayName ?? 'Организатор';

  let capacityBadge = `Состав ${occupiedCount}/${gathering.capacity}`;
  if (gathering.status === 'cancelled') capacityBadge = 'Отменён';
  else if (gathering.status === 'completed') capacityBadge = 'Завершён';
  else if (freeSlots === 0) capacityBadge = 'Укомплектован';
  else if (joinedCount === 0) capacityBadge = `Свободно +${freeSlots}`;

  let slotsCaption = `Состав укомплектован (${occupiedCount}/${gathering.capacity})`;
  if (freeSlots > 0 && joinedCount === 0) {
    slotsCaption = `${hostName} (1/${gathering.capacity}) • свободно +${freeSlots}`;
  } else if (freeSlots > 0) {
    slotsCaption = `В составе ${occupiedCount}/${gathering.capacity} • свободно +${freeSlots}`;
  }

  let buttonText = 'Присоединиться';
  if (isHost) buttonText = 'Вы организатор';
  else if (isJoined) buttonText = 'Вы участвуете';
  else if (gathering.status === 'cancelled') buttonText = 'Сбор отменён';
  else if (gathering.status === 'completed') buttonText = 'Сбор завершён';
  else if (isClosed) buttonText = 'Мест нет';
  else if (isGuest) buttonText = 'Войти (+1)';
  else if (isBusy) buttonText = 'Запись...';

  const buttonDisabled = isHost || isJoined || isClosed || isBusy;

  function openDetail() {
    navigate(`/gatherings/${gathering.id}`);
  }

  function handleCardKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openDetail();
    }
  }

  function openUserProfile(
    e: MouseEvent<HTMLButtonElement>,
    userId: string,
    displayName?: string,
    reliabilityIndex?: number,
    role?: string,
  ) {
    e.stopPropagation();
    if (!userId) return;
    if (!isGuest && currentUserId && userId === currentUserId) {
      navigate('/profile');
      return;
    }
    navigate(`/users/${userId}`, {
      state: {
        displayName,
        reliabilityIndex,
        role,
      },
    });
  }

  function handleHostClick(e: MouseEvent<HTMLButtonElement>) {
    openUserProfile(
      e,
      gathering.hostId,
      hostName,
      gathering.host?.reliabilityIndex ?? 100,
      'host',
    );
  }

  return (
    <article
      className="event-card"
      style={{ cursor: 'pointer' }}
      tabIndex={0}
      role="button"
      aria-label={`Открыть сбор: ${gathering.title}`}
      onClick={openDetail}
      onKeyDown={handleCardKeyDown}
    >
      <div className="event-card-body">
        <div className="event-card-head">
          <div className="disc-badge">
            <DisciplineIcon
              discipline={gathering.discipline}
              category={gathering.category}
              size={20}
            />
          </div>
          <div>
            <div className="disc-name">{gathering.discipline}</div>
            <div className="disc-meta">
              {gathering.requiredRank ? `Ранг: ${gathering.requiredRank}` : 'Любительский'} •{' '}
              <button
                type="button"
                className="inline-link-btn"
                onClick={handleHostClick}
              >
                Хост: {hostName}
              </button>
            </div>
          </div>
        </div>

        <div className="event-title">{gathering.title}</div>

        <div className="event-meta-row">
          <span className="event-meta-item">
            <MapPin size={14} />
            {gathering.locationText || (gathering.voiceChatUrl ? 'Discord / Онлайн' : 'Локация уточняется')}
          </span>
          <span className="event-meta-item">
            <Clock size={14} />
            {dateStr}
          </span>
        </div>

        <div className="slots-row">
          <div className="avatar-chain">
            <button
              type="button"
              className="mini-avatar host-avatar mini-avatar-btn"
              title={`Организатор: ${hostName}`}
              onClick={handleHostClick}
            >
              {getInitials(hostName)}
            </button>
            {activeMembers.slice(0, 3).map((m) => {
              const memberName = m.user?.displayName ?? 'Участник';
              return (
                <button
                  key={m.id}
                  type="button"
                  className="mini-avatar mini-avatar-btn"
                  title={memberName}
                  onClick={(e) =>
                    openUserProfile(
                      e,
                      m.userId,
                      m.user?.displayName,
                      m.user?.reliabilityIndex,
                      'player',
                    )
                  }
                >
                  {getInitials(m.user?.displayName)}
                </button>
              );
            })}
            {freeSlots > 0 && (
              <span className="mini-avatar empty-slot" title={`Свободно мест: ${freeSlots}`}>
                +{freeSlots}
              </span>
            )}
          </div>
          <span className="disc-meta">{slotsCaption}</span>
        </div>

        <div className="tags-row">
          <span className="tag-chip">
            {gathering.category === 'esports' ? 'Киберспорт' : 'Спорт'}
          </span>
          {gathering.requiredRank && <span className="tag-chip">{gathering.requiredRank}</span>}
          <span className="rating-chip">
            <Star size={12} fill="#111111" />
            {ratingFive}
          </span>
        </div>
      </div>

      <div
        className="event-card-media"
        style={{ backgroundImage: `url(${coverUrl})` }}
      >
        <span className="capacity-pill">{capacityBadge}</span>

        <div
          style={{ display: 'flex', gap: 8, position: 'relative', zIndex: 2 }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="card-action-btn secondary"
            onClick={openDetail}
          >
            Открыть
          </button>
          <button
            type="button"
            className="card-action-btn"
            disabled={buttonDisabled}
            onClick={() => {
              if (isGuest) {
                navigate('/auth');
                return;
              }
              onJoin(gathering.id);
            }}
          >
            {isJoined ? <Check size={16} /> : !buttonDisabled && <ArrowRight size={16} />}
            {buttonText}
          </button>
        </div>
      </div>
    </article>
  );
}