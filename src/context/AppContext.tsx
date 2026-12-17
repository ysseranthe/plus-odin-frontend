import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, getStoredToken, setStoredToken } from '../api';
import {
  GUEST_USER,
  type AuthUser,
  type BackendNotification,
  type DemoRole,
  type GatheringCategory,
  type LocalNotification,
} from '../types';

interface AppContextValue {
  category: GatheringCategory;
  setCategory: (cat: GatheringCategory) => void;
  currentUser: AuthUser;
  userScopeKey: string;
  authLoading: boolean;
  isDemoSession: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    displayName: string;
    email: string;
    password: string;
    city?: string;
  }) => Promise<void>;
  demoLogin: (role: DemoRole) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  city: string;
  setCity: (city: string) => void;
  notifications: LocalNotification[];
  notificationsLoading: boolean;
  refreshNotifications: () => Promise<void>;
  addNotification: (item: Omit<LocalNotification, 'id' | 'time'>) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  unreadMessagesCount: number;
  setUnreadMessagesCount: (count: number) => void;
  refreshUnreadMessagesCount: () => Promise<void>;
}

const NOTIFICATIONS_STORAGE_PREFIX = 'plus_odin_notifications_v2';
const DEMO_FLAG_STORAGE_KEY = 'plus_odin_demo_session_v1';
const CITY_STORAGE_KEY = 'plus_odin_city_v1';
const LOCAL_NOTIF_PREFIX = 'local-';

function loadSavedCity(): string | null {
  try {
    const val = localStorage.getItem(CITY_STORAGE_KEY)?.trim();
    return val || null;
  } catch {
    return null;
  }
}

function saveCity(value: string) {
  try {
    localStorage.setItem(CITY_STORAGE_KEY, value);
  } catch {
    // ignore storage errors
  }
}

export function buildUserScopeKey(user: AuthUser, isDemo: boolean): string {
  if (user.role === 'guest' || !user.id) {
    return 'guest';
  }
  const cleanId = user.id.trim();
  return isDemo ? `user_${cleanId}_demo` : `user_${cleanId}`;
}

function getUserNotificationsStorageKey(scopeKey: string): string {
  return `${NOTIFICATIONS_STORAGE_PREFIX}:${scopeKey}`;
}

function formatTimeFromIso(iso?: string): string {
  if (!iso) {
    return new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  }
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  }
  return parsed.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

function mapBackendNotification(item: BackendNotification): LocalNotification {
  const payload = item.payloadJson ?? {};
  const rawCategory = payload.category;
  const category: GatheringCategory | undefined =
    rawCategory === 'sport' || rawCategory === 'esports' ? rawCategory : undefined;

  const gatheringIdRaw = payload.gatheringId ?? payload.gathering_id;
  const gatheringId =
    typeof gatheringIdRaw === 'string' && gatheringIdRaw.trim()
      ? gatheringIdRaw.trim()
      : undefined;

  const normalizedType = item.type.toLowerCase();
  const isEvent =
    Boolean(category) ||
    Boolean(gatheringId) ||
    normalizedType.includes('gathering') ||
    normalizedType.includes('event') ||
    normalizedType.includes('member_');

  const rawSeverity = payload.severity;
  const severity: 'info' | 'warning' | 'danger' =
    rawSeverity === 'danger' || rawSeverity === 'warning' || rawSeverity === 'info'
      ? rawSeverity
      : normalizedType.includes('block') || normalizedType.includes('complaint')
        ? 'warning'
        : 'info';

  const remainingSlots =
    typeof payload.remaining_slots === 'number' ? payload.remaining_slots : undefined;

  let defaultTitle = isEvent ? 'Событие' : 'Системное уведомление';
  let defaultText =
    typeof payload.text === 'string' && payload.text.trim()
      ? payload.text.trim()
      : typeof payload.message === 'string' && payload.message.trim()
        ? payload.message.trim()
        : item.type;

  if (normalizedType === 'member_joined') {
    defaultTitle = 'Новый участник в сборе';
    defaultText =
      remainingSlots !== undefined
        ? `К сбору присоединился участник. Свободно мест: ${remainingSlots}`
        : 'К сбору присоединился новый участник';
  } else if (normalizedType === 'member_left') {
    defaultTitle = 'Участник вышел из сбора';
    defaultText =
      remainingSlots !== undefined
        ? `Один из участников покинул сбор. Свободно мест: ${remainingSlots}`
        : 'Один из участников покинул сбор';
  }

  const title =
    typeof payload.title === 'string' && payload.title.trim()
      ? payload.title.trim()
      : defaultTitle;

  const href =
    typeof payload.href === 'string' && payload.href.trim()
      ? payload.href.trim()
      : gatheringId
        ? `/gatherings/${gatheringId}`
        : undefined;

  return {
    id: item.id,
    kind: isEvent ? 'event' : 'system',
    category: isEvent ? (category ?? 'sport') : undefined,
    severity: isEvent ? undefined : severity,
    title,
    text: defaultText,
    href,
    time: formatTimeFromIso(item.createdAt),
    read: Boolean(item.readAt),
  };
}

function createInitialNotifications(scopeKey: string): LocalNotification[] {
  if (scopeKey === 'guest') {
    return [
      {
        id: 'guest-n-1',
        kind: 'system',
        severity: 'info',
        title: 'Гостевой режим',
        text: 'Войдите в аккаунт, чтобы записываться на сборы, создавать события и получать уведомления',
        time: '12:10',
        read: false,
      },
    ];
  }
  return [];
}

function mergeNotifications(
  backendList: LocalNotification[],
  storedList: LocalNotification[],
): LocalNotification[] {
  const backendIds = new Set(backendList.map((n) => n.id));
  const localOnly = storedList.filter(
    (n) => !backendIds.has(n.id) && n.id.startsWith(LOCAL_NOTIF_PREFIX),
  );
  return [...localOnly, ...backendList];
}

function loadDemoFlag(): boolean {
  try {
    return localStorage.getItem(DEMO_FLAG_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function saveDemoFlag(value: boolean) {
  try {
    if (value) {
      localStorage.setItem(DEMO_FLAG_STORAGE_KEY, '1');
    } else {
      localStorage.removeItem(DEMO_FLAG_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function loadUserNotifications(scopeKey: string): LocalNotification[] {
  try {
    const raw = localStorage.getItem(getUserNotificationsStorageKey(scopeKey));
    if (!raw) return createInitialNotifications(scopeKey);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : createInitialNotifications(scopeKey);
  } catch {
    return createInitialNotifications(scopeKey);
  }
}

function saveUserNotifications(scopeKey: string, list: LocalNotification[]) {
  try {
    localStorage.setItem(getUserNotificationsStorageKey(scopeKey), JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [category, setCategory] = useState<GatheringCategory>('sport');
  const [city, setCityState] = useState<string>(() => loadSavedCity() ?? 'Москва');
  const [currentUser, setCurrentUser] = useState<AuthUser>(GUEST_USER);
  const [authLoading, setAuthLoading] = useState<boolean>(() => Boolean(getStoredToken()));
  const [isDemoSession, setIsDemoSession] = useState<boolean>(() => loadDemoFlag());

  const setCity = useCallback((nextCity: string) => {
    const clean = nextCity.trim();
    if (!clean) return;
    setCityState(clean);
    saveCity(clean);
  }, []);

  const userScopeKey = useMemo(
    () => buildUserScopeKey(currentUser, isDemoSession),
    [currentUser, isDemoSession],
  );

  const [notifications, setNotifications] = useState<LocalNotification[]>(() =>
    loadUserNotifications(userScopeKey),
  );
  const [notificationsLoading, setNotificationsLoading] = useState<boolean>(false);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState<number>(0);

  const refreshUnreadMessagesCount = useCallback(async () => {
    const isGuestUser = currentUser.role === 'guest' || !currentUser.id;
    if (isGuestUser || !getStoredToken()) {
      setUnreadMessagesCount(0);
      return;
    }

    try {
      const res = await api.getMessageThreads();
      setUnreadMessagesCount(Math.max(0, Number(res.unreadTotal ?? 0)));
    } catch {
      // ignore transient network errors
    }
  }, [currentUser.id, currentUser.role]);

  const refreshNotifications = useCallback(async () => {
    const isGuestUser = currentUser.role === 'guest' || !currentUser.id;
    const cachedOrFallback = loadUserNotifications(userScopeKey);

    if (isGuestUser || !getStoredToken()) {
      setNotifications(cachedOrFallback);
      setNotificationsLoading(false);
      return;
    }

    setNotificationsLoading(true);
    try {
      const res = await api.getNotifications();
      const mapped = (res.items ?? []).map(mapBackendNotification);
      const merged = mergeNotifications(mapped, loadUserNotifications(userScopeKey));
      setNotifications(merged);
    } catch {
      setNotifications(cachedOrFallback);
    } finally {
      setNotificationsLoading(false);
    }
  }, [currentUser.id, currentUser.role, userScopeKey]);

  useEffect(() => {
    setNotifications(loadUserNotifications(userScopeKey));
    if (!authLoading) {
      void refreshNotifications();
      void refreshUnreadMessagesCount();
    }
  }, [userScopeKey, authLoading, refreshNotifications, refreshUnreadMessagesCount]);

  useEffect(() => {
    saveUserNotifications(userScopeKey, notifications);
  }, [userScopeKey, notifications]);

  useEffect(() => {
    document.documentElement.dataset.theme = category;

    const plusColor = category === 'esports' ? '%23A855F7' : '%23D9FF00';
    const strokeOutline = category === 'esports' ? 'none' : '%23111111';
    const faviconSvg = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cpath d='M32 11v42M11 32h42' stroke='${strokeOutline}' stroke-width='15' stroke-linecap='round'/%3E%3Cpath d='M32 11v42M11 32h42' stroke='${plusColor}' stroke-width='11' stroke-linecap='round'/%3E%3C/svg%3E`;

    let link = document.querySelector<HTMLLinkElement>('link#app-favicon');
    if (!link) {
      link = document.createElement('link');
      link.id = 'app-favicon';
      link.rel = 'icon';
      link.type = 'image/svg+xml';
      document.head.appendChild(link);
    }
    link.href = faviconSvg;
  }, [category]);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setCurrentUser(GUEST_USER);
      setIsDemoSession(false);
      saveDemoFlag(false);
      setAuthLoading(false);
      return;
    }

    try {
      const user = await api.me();
      setCurrentUser(user);
      if (user.city && !loadSavedCity()) {
        setCity(user.city);
      }
    } catch {
      setStoredToken(null);
      setCurrentUser(GUEST_USER);
      setIsDemoSession(false);
      saveDemoFlag(false);
    } finally {
      setAuthLoading(false);
    }
  }, [setCity]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  function applySession(token: string, user: AuthUser, demo: boolean) {
    setStoredToken(token);
    setCurrentUser(user);
    setIsDemoSession(demo);
    saveDemoFlag(demo);
    setUnreadMessagesCount(0);
    if (user.city && !loadSavedCity()) {
      setCity(user.city);
    }
    queryClient.clear();
  }

  async function login(email: string, password: string) {
    const res = await api.login({ email, password });
    applySession(res.access_token, res.user, false);
  }

  async function register(payload: {
    displayName: string;
    email: string;
    password: string;
    city?: string;
  }) {
    const res = await api.register(payload);
    applySession(res.access_token, res.user, false);
  }

  async function demoLogin(role: DemoRole) {
    const res = await api.demoLogin(role);
    applySession(res.access_token, res.user, true);
  }

  function logout() {
    setStoredToken(null);
    setCurrentUser(GUEST_USER);
    setIsDemoSession(false);
    saveDemoFlag(false);
    setUnreadMessagesCount(0);
    queryClient.clear();
  }

  function addNotification(item: Omit<LocalNotification, 'id' | 'time'>) {
    const now = new Date();
    const time = now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    setNotifications((prev) => {
      const next: LocalNotification[] = [
        {
          ...item,
          category: item.kind === 'event' ? (item.category ?? category) : undefined,
          severity: item.kind === 'system' ? (item.severity ?? 'info') : undefined,
          read: false,
          id: `${LOCAL_NOTIF_PREFIX}${crypto.randomUUID()}`,
          time,
        },
        ...prev,
      ];
      saveUserNotifications(userScopeKey, next);
      return next;
    });
  }

  function markNotificationRead(id: string) {
    setNotifications((prev) => {
      const next = prev.map((n) => (n.id === id ? { ...n, read: true } : n));
      saveUserNotifications(userScopeKey, next);
      return next;
    });
    if (
      !id.startsWith(LOCAL_NOTIF_PREFIX) &&
      currentUser.role !== 'guest' &&
      currentUser.id &&
      getStoredToken()
    ) {
      void api.markNotificationRead(id).catch(() => {});
    }
  }

  function markAllNotificationsRead() {
    setNotifications((prev) => {
      const next = prev.map((n) => ({ ...n, read: true }));
      saveUserNotifications(userScopeKey, next);
      return next;
    });
    if (currentUser.role !== 'guest' && currentUser.id && getStoredToken()) {
      void api.markAllNotificationsRead().catch(() => {});
    }
  }

  return (
    <AppContext.Provider
      value={{
        category,
        setCategory,
        currentUser,
        userScopeKey,
        authLoading,
        isDemoSession,
        login,
        register,
        demoLogin,
        logout,
        refreshUser,
        city,
        setCity,
        notifications,
        notificationsLoading,
        refreshNotifications,
        addNotification,
        markNotificationRead,
        markAllNotificationsRead,
        unreadMessagesCount,
        setUnreadMessagesCount,
        refreshUnreadMessagesCount,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp должен вызываться внутри AppProvider');
  return ctx;
}