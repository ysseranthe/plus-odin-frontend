import type {
  AuditLogEntry,
  AuthResponse,
  AuthUser,
  Complaint,
  ComplaintDetails,
  ComplaintStatus,
  ConversationResponse,
  CreateGatheringPayload,
  DemoRole,
  Gathering,
  GatheringCategory,
  GatheringSort,
  GatheringsResponse,
  GatheringStatus,
  MessageThreadsResponse,
  NotificationsResponse,
  Rating,
  SendMessageResponse,
  UserProfileSummary,
  UserRole,
} from './types';
import { formatUserError } from './utils/formatUserError';

const API_BASE =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') ||
  'http://localhost:3000/api/v1';

export const TOKEN_STORAGE_KEY = 'plus_odin_jwt';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function request<T>(
  path: string,
  options: RequestInit & { clearTokenOn401?: boolean } = {},
): Promise<T> {
  const { clearTokenOn401 = false, ...fetchOptions } = options;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(fetchOptions.headers as Record<string, string>),
  };

  const token = getStoredToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...fetchOptions,
      headers,
    });
  } catch (err) {
    throw new Error(formatUserError(err, 'Нет связи с сервером'));
  }

  if (!res.ok) {
    if (res.status === 401 && clearTokenOn401) {
      setStoredToken(null);
    }

    let message = `Ошибка сервера (${res.status})`;
    try {
      const data = await res.json();
      if (Array.isArray(data.message)) {
        message = data.message.join(', ');
      } else if (data.message) {
        message = data.message;
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(formatUserError(new Error(message), `Ошибка сервера (${res.status})`));
  }

  return res.json() as Promise<T>;
}

export const api = {
  register(payload: {
    displayName: string;
    email: string;
    password: string;
    city?: string;
  }) {
    return request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  demoLogin(role: DemoRole) {
    return request<AuthResponse>('/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
  },

  me() {
    return request<AuthUser>('/auth/me', { clearTokenOn401: true });
  },

  getNotifications() {
    return request<NotificationsResponse>('/notifications');
  },

  markNotificationRead(id: string) {
    return request<unknown>(`/notifications/${id}/read`, {
      method: 'PATCH',
    });
  },

  markAllNotificationsRead() {
    return request<{ updatedCount: number; readAt: string }>('/notifications/read-all', {
      method: 'PATCH',
    });
  },

  getMessageThreads() {
    return request<MessageThreadsResponse>('/messages/threads');
  },

  getConversation(peerId: string) {
    const query = new URLSearchParams({ peerId });
    return request<ConversationResponse>(`/messages?${query.toString()}`);
  },

  sendMessage(payload: { recipientId: string; body: string }) {
    return request<SendMessageResponse>('/messages', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getUserProfile(userId: string) {
    return request<UserProfileSummary>(`/users/${userId}`);
  },

  getUsers(params?: { q?: string; role?: UserRole; blocked?: boolean }) {
    const query = new URLSearchParams();
    if (params?.q) query.set('q', params.q);
    if (params?.role) query.set('role', params.role);
    if (typeof params?.blocked === 'boolean') query.set('blocked', String(params.blocked));
    const qs = query.toString();
    return request<UserProfileSummary[]>(`/users${qs ? `?${qs}` : ''}`);
  },

  searchUsers: async (params?: { q?: string }): Promise<UserProfileSummary[]> => {
    const search = new URLSearchParams();
    if (params?.q?.trim()) search.set('q', params.q.trim());
    const qs = search.toString();
    return request<UserProfileSummary[]>(`/users/search${qs ? `?${qs}` : ''}`);
  },

  setUserBlocked(userId: string, isBlocked: boolean, reason?: string) {
    return request<UserProfileSummary>(`/users/${userId}/block`, {
      method: 'PATCH',
      body: JSON.stringify({ isBlocked, reason }),
    });
  },

  getAuditLogs(params?: { q?: string; action?: string }) {
    const query = new URLSearchParams();
    if (params?.q) query.set('q', params.q);
    if (params?.action) query.set('action', params.action);
    const qs = query.toString();
    return request<AuditLogEntry[]>(`/audit-logs${qs ? `?${qs}` : ''}`);
  },

  getGatherings(params: {
    category?: GatheringCategory;
    discipline?: string;
    rank?: string;
    q?: string;
    city?: string;
    status?: GatheringStatus;
    onlyOpen?: boolean;
    dateFrom?: string;
    dateTo?: string;
    minReliability?: number;
    sort?: GatheringSort;
    page?: number;
    limit?: number;
  }) {
    const query = new URLSearchParams();
    if (params.category) query.set('category', params.category);
    if (params.discipline) query.set('discipline', params.discipline);
    if (params.rank) query.set('rank', params.rank);
    if (params.q) query.set('q', params.q);
    if (params.city) query.set('city', params.city);
    if (params.status) query.set('status', params.status);
    if (params.onlyOpen) query.set('onlyOpen', 'true');
    if (params.dateFrom) query.set('dateFrom', params.dateFrom);
    if (params.dateTo) query.set('dateTo', params.dateTo);
    if (params.minReliability && params.minReliability > 0) {
      query.set('minReliability', String(params.minReliability));
    }
    if (params.sort) query.set('sort', params.sort);
    query.set('page', String(params.page ?? 1));
    query.set('limit', String(params.limit ?? 12));
    return request<GatheringsResponse>(`/gatherings?${query.toString()}`);
  },

  getGathering(id: string) {
    return request<Gathering>(`/gatherings/${id}`);
  },

  createGathering(payload: CreateGatheringPayload) {
    return request<Gathering>('/gatherings', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  joinGathering(id: string) {
    return request<{ membership: unknown; remaining_slots: number; gathering_status: string }>(
      `/gatherings/${id}/join`,
      { method: 'POST' },
    );
  },

  leaveGathering(id: string) {
    return request<{ membership: unknown; remaining_slots: number; gathering_status: string }>(
      `/gatherings/${id}/leave`,
      { method: 'POST' },
    );
  },

  cancelGathering(id: string) {
    return request<Gathering>(`/gatherings/${id}/cancel`, {
      method: 'POST',
    });
  },

  createRating(payload: {
    gathering_id: string;
    target_user_id: string;
    score: number;
    comment?: string;
  }) {
    return request<{ rating: Rating; target_reliability_index: number }>('/ratings', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getUserRatings(userId: string) {
    return request<Rating[]>(`/ratings/user/${userId}`);
  },

  createComplaint(payload: {
    gathering_id: string;
    target_user_id: string;
    reason: string;
    comment?: string;
  }) {
    return request<Complaint>('/complaints', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getComplaints(status?: ComplaintStatus) {
    const q = status ? `?status=${status}` : '';
    return request<Complaint[]>(`/complaints${q}`);
  },

  getComplaint(id: string) {
    return request<ComplaintDetails>(`/complaints/${id}`);
  },

  resolveComplaint(
    id: string,
    payload: {
      status: 'resolved' | 'rejected';
      resolution_note?: string;
      block_user?: boolean;
      penalty_points?: number;
    },
  ) {
    return request<Complaint>(`/complaints/${id}/resolve`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
};