export type GatheringCategory = 'sport' | 'esports';
export type GatheringStatus = 'open' | 'full' | 'completed' | 'cancelled';
export type GatheringSort = 'soonest' | 'newest' | 'reliability';
export type UserRole = 'guest' | 'player' | 'host' | 'admin';
export type DemoRole = 'host' | 'player' | 'admin';
export type ComplaintStatus = 'pending' | 'resolved' | 'rejected';

export interface AuthUser {
  id: string;
  displayName: string;
  email: string | null;
  avatarUrl: string | null;
  city: string | null;
  reliabilityIndex: number;
  role: UserRole;
  isBlocked?: boolean;
}

export interface UserProfileSummary {
  id: string;
  displayName: string;
  email?: string | null;
  avatarUrl?: string | null;
  city?: string | null;
  reliabilityIndex: number;
  role: UserRole;
  isBlocked?: boolean;
  createdAt?: string;
}

export interface AuthResponse {
  access_token: string;
  user: AuthUser;
}

export const GUEST_USER: AuthUser = {
  id: '',
  displayName: 'Гость',
  email: null,
  avatarUrl: null,
  city: 'Москва',
  reliabilityIndex: 0,
  role: 'guest',
};

export interface GatheringHost {
  id: string;
  displayName: string;
  reliabilityIndex: number;
}

export interface GatheringMember {
  id: string;
  userId: string;
  status: 'joined' | 'left' | 'kicked';
  joinedAt: string;
  user?: {
    id: string;
    displayName: string;
    reliabilityIndex?: number;
  };
}

export interface Gathering {
  id: string;
  hostId: string;
  category: GatheringCategory;
  discipline: string;
  title: string;
  description: string | null;
  startsAt: string;
  locationText: string | null;
  latitude: number | null;
  longitude: number | null;
  voiceChatUrl: string | null;
  capacity: number;
  status: GatheringStatus;
  requiredRank: string | null;
  createdAt: string;
  host?: GatheringHost;
  memberships?: GatheringMember[];
  _count?: {
    memberships: number;
  };
  remaining_slots?: number;
}

export interface GatheringsResponse {
  items: Gathering[];
  page: number;
  limit: number;
  total: number;
  totalPages?: number;
}

export interface CreateGatheringPayload {
  category: GatheringCategory;
  discipline: string;
  title: string;
  description?: string;
  starts_at: string;
  capacity: number;
  location_text?: string;
  voice_chat_url?: string;
  required_rank?: string;
}

export interface Rating {
  id: string;
  gatheringId: string;
  authorId: string;
  targetUserId: string;
  score: number;
  comment: string | null;
  createdAt: string;
  author?: { id: string; displayName: string };
  gathering?: { id: string; title: string };
}

export interface Complaint {
  id: string;
  gatheringId: string;
  authorId: string;
  targetUserId: string;
  reason: string;
  comment: string | null;
  status: ComplaintStatus;
  moderatorId: string | null;
  createdAt: string;
  resolvedAt: string | null;
  author?: {
    id: string;
    displayName: string;
    email?: string | null;
    reliabilityIndex?: number;
    role?: UserRole;
  };
  targetUser?: {
    id: string;
    displayName: string;
    email?: string | null;
    city?: string | null;
    reliabilityIndex?: number;
    role?: UserRole;
    isBlocked?: boolean;
    createdAt?: string;
  };
  moderator?: {
    id: string;
    displayName: string;
    email?: string | null;
  } | null;
  gathering?: {
    id: string;
    title: string;
    category?: GatheringCategory;
    discipline?: string;
    startsAt?: string;
    locationText?: string | null;
    status?: GatheringStatus;
  };
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  detailsJson: Record<string, unknown>;
  createdAt: string;
  actor?: {
    id: string;
    displayName: string;
    role: UserRole;
  };
}

export interface ComplaintDetails extends Complaint {
  targetStats: {
    totalComplaints: number;
    resolvedComplaints: number;
    pendingComplaints: number;
    otherComplaints: Array<{
      id: string;
      reason: string;
      status: ComplaintStatus;
      createdAt: string;
      gathering?: { title: string };
    }>;
  };
  auditLogs: AuditLogEntry[];
}

export interface LocalNotification {
  id: string;
  kind: 'event' | 'system';
  category?: GatheringCategory;
  severity?: 'info' | 'warning' | 'danger';
  title: string;
  text: string;
  href?: string;
  time: string;
  read?: boolean;
}

export interface MessagePeer {
  id: string;
  displayName: string;
  avatarUrl?: string | null;
  city?: string | null;
  isBlocked?: boolean;
}

export interface DirectMessageDto {
  id: string;
  senderId: string;
  recipientId: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export interface MessageThreadDto {
  peerId: string;
  peer: MessagePeer;
  lastMessage: DirectMessageDto;
  unreadCount: number;
}

export interface MessageThreadsResponse {
  items: MessageThreadDto[];
  unreadTotal: number;
}

export interface ConversationResponse {
  peer: MessagePeer;
  messages: DirectMessageDto[];
}

export interface SendMessageResponse extends DirectMessageDto {
  peer: MessagePeer;
}

export const DEMO_PROFILES: Array<{
  role: DemoRole;
  displayName: string;
  subtitle: string;
  email: string;
}> = [
  {
    role: 'host',
    displayName: 'Alex Host',
    subtitle: 'Участник (есть сборы) • 100%',
    email: 'host@plusodin.ru',
  },
  {
    role: 'player',
    displayName: 'Ivan Player',
    subtitle: 'Участник • 80%',
    email: 'player@plusodin.ru',
  },
  {
    role: 'admin',
    displayName: 'Admin Moderator',
    subtitle: 'Администратор • Модерация',
    email: 'admin@plusodin.ru',
  },
];

export const DISCIPLINES: Record<GatheringCategory, string[]> = {
  sport: ['Футбол', 'Баскетбол', 'Теннис', 'Волейбол'],
  esports: ['Dota 2', 'CS2', 'Valorant', 'Apex Legends'],
};

export const DISCIPLINE_RANKS: Record<string, string[]> = {
  CS2: [
    'Premier < 10k',
    'Premier 10–15k',
    'Premier 15–20k',
    'Premier 20k+',
    'Faceit 1–4',
    'Faceit 5–7',
    'Faceit 8–10',
  ],
  'Dota 2': [
    'Рекрут / Страж',
    'Рыцарь / Герой',
    'Легенда / Властелин',
    'Божество',
    'Титан',
  ],
  Valorant: [
    'Железо – Серебро',
    'Золото – Платина',
    'Алмаз – Расцвет',
    'Бессмертный – Радиант',
  ],
  'Apex Legends': [
    'Бронза – Золото',
    'Платина',
    'Алмаз',
    'Мастер / Хищник',
  ],
  Футбол: ['Любой уровень', 'Начинающий', 'Любитель', 'Уверенный (ЛФЛ)', 'Продвинутый / КМС+'],
  Баскетбол: ['Любой уровень', 'Начинающий', 'Любитель (стритбол)', 'Уверенный (МЛБЛ)', 'Продвинутый'],
  Волейбол: ['Любой уровень', 'Начинающий', 'Любитель (лайт)', 'Медиум / Хард', 'Продвинутый'],
  Теннис: ['Любой уровень', 'NTRP 1.5–2.5', 'NTRP 3.0–3.5', 'NTRP 4.0–4.5', 'NTRP 5.0+'],
};

export const CATEGORY_QUICK_RANKS: Record<GatheringCategory, string[]> = {
  esports: ['Faceit', 'Premier', 'Титан', 'Алмаз', 'Платина'],
  sport: ['Любитель', 'Уверенный', 'Продвинутый', 'NTRP'],
};

export const DISCIPLINE_IMAGES: Record<string, string> = {
  Футбол: 'https://images.unsplash.com/photo-1579952363873-27f3bade9f55?auto=format&fit=crop&w=900&q=80',
  Баскетбол: 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=900&q=80',
  Теннис: 'https://images.unsplash.com/photo-1554068865-24cecd4e34b8?auto=format&fit=crop&w=900&q=80',
  Волейбол: 'https://images.unsplash.com/photo-1612872087720-bb876e2e67d1?auto=format&fit=crop&w=900&q=80',
  CS2: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=900&q=80',
  'Dota 2': 'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?auto=format&fit=crop&w=900&q=80',
  Valorant: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=900&q=80',
  'Apex Legends': 'https://images.unsplash.com/photo-1552820728-8b83bb6b773f?auto=format&fit=crop&w=900&q=80',
};

export interface BackendNotification {
  id: string;
  type: string;
  payloadJson?: Record<string, unknown> | null;
  readAt?: string | null;
  createdAt: string;
}

export interface NotificationsResponse {
  items: BackendNotification[];
  unreadCount?: number;
}