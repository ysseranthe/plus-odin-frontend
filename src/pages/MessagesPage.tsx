import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Search, Send, X } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import type {
  DirectMessageDto,
  MessagePeer,
  MessageThreadDto,
} from '../types';

interface MessageRouteState {
  peerId?: string;
  peerName?: string;
  discipline?: string;
}

interface CandidatePeer {
  id: string;
  name: string;
  city?: string | null;
  discipline?: string;
}

function getInitials(name: string) {
  return name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function normalizeName(name?: string) {
  return (name ?? '').trim().toLowerCase();
}

function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

export function MessagesPage() {
  const { currentUser, userScopeKey, setUnreadMessagesCount } = useApp();
  const location = useLocation();
  const routeState = (location.state as MessageRouteState | null) ?? null;

  const isGuest = currentUser.role === 'guest' || !currentUser.id;

  const [threads, setThreads] = useState<MessageThreadDto[]>([]);
  const [threadsLoading, setThreadsLoading] = useState<boolean>(false);
  const [activePeerId, setActivePeerId] = useState<string>('');
  const [draftPeer, setDraftPeer] = useState<MessagePeer | null>(null);
  const [messages, setMessages] = useState<DirectMessageDto[]>([]);
  const [messagesLoading, setMessagesLoading] = useState<boolean>(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const [peopleQuery, setPeopleQuery] = useState<string>('');
  const [debouncedPeopleQuery, setDebouncedPeopleQuery] = useState<string>('');
  const [peopleDropdownOpen, setPeopleDropdownOpen] = useState<boolean>(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(0);

  const [chatSearchQuery, setChatSearchQuery] = useState<string>('');
  const [draft, setDraft] = useState<string>('');

  const messagesScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedPeopleQuery(peopleQuery.trim());
    }, 200);
    return () => window.clearTimeout(timer);
  }, [peopleQuery]);

  const loadThreads = useCallback(
    async (preferredPeerId?: string) => {
      if (isGuest) {
        setThreads([]);
        setActivePeerId('');
        setDraftPeer(null);
        setMessages([]);
        setUnreadMessagesCount(0);
        return;
      }

      setThreadsLoading(true);
      setErrorText(null);
      try {
        const res = await api.getMessageThreads();
        const items = res.items ?? [];
        setThreads(items);
        setUnreadMessagesCount(Math.max(0, Number(res.unreadTotal ?? 0)));

        setActivePeerId((prev) => {
          if (preferredPeerId) return preferredPeerId;
          if (prev && items.some((t) => t.peerId === prev)) return prev;
          return '';
        });
      } catch (err) {
        setErrorText(err instanceof Error ? err.message : 'Не удалось загрузить диалоги');
      } finally {
        setThreadsLoading(false);
      }
    },
    [isGuest, setUnreadMessagesCount],
  );

  const loadConversation = useCallback(
    async (peerId: string, fallbackPeer?: MessagePeer | null) => {
      if (isGuest || !peerId) {
        setMessages([]);
        return;
      }

      setMessagesLoading(true);
      setErrorText(null);
      try {
        const res = await api.getConversation(peerId);
        setDraftPeer(res.peer ?? fallbackPeer ?? null);
        setMessages(res.messages ?? []);

        setThreads((prev) => {
          const updated = prev.map((t) =>
            t.peerId === peerId ? { ...t, unreadCount: 0 } : t,
          );
          const nextUnread = updated.reduce((acc, t) => acc + Math.max(0, t.unreadCount ?? 0), 0);
          setUnreadMessagesCount(nextUnread);
          return updated;
        });
      } catch (err) {
        setErrorText(err instanceof Error ? err.message : 'Не удалось загрузить переписку');
      } finally {
        setMessagesLoading(false);
      }
    },
    [isGuest, setUnreadMessagesCount],
  );

  useEffect(() => {
    setChatSearchQuery('');
    setPeopleQuery('');
    setDebouncedPeopleQuery('');
    setPeopleDropdownOpen(false);
    setDraft('');
    setDraftPeer(null);
    setMessages([]);
    setActivePeerId('');
    void loadThreads();
  }, [userScopeKey, isGuest, loadThreads]);

  useEffect(() => {
    if (!activePeerId || isGuest) {
      setMessages([]);
      return;
    }
    const existingThread = threads.find((t) => t.peerId === activePeerId);
    void loadConversation(activePeerId, existingThread?.peer ?? draftPeer);
  }, [activePeerId, isGuest, loadConversation]);

  useEffect(() => {
    const el = messagesScrollRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [activePeerId, messages.length]);

  const hasMinSearchChars = debouncedPeopleQuery.length >= 1;

  const { data: dbUsers = [], isLoading: usersLoading } = useQuery({
    queryKey: ['messages-db-users', debouncedPeopleQuery, currentUser.id, userScopeKey],
    queryFn: () => api.searchUsers({ q: debouncedPeopleQuery }),
    enabled: !isGuest && hasMinSearchChars,
    staleTime: 30_000,
  });

  const { data: gatheringsData } = useQuery({
    queryKey: ['messages-people-gatherings', currentUser.id, userScopeKey],
    queryFn: () => api.getGatherings({ page: 1, limit: 50 }),
    enabled: !isGuest && hasMinSearchChars,
    staleTime: 60_000,
  });

  const disciplineByUserId = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of gatheringsData?.items ?? []) {
      if (g.host?.id && !map.has(g.host.id)) {
        map.set(g.host.id, g.discipline);
      }
      for (const m of g.memberships ?? []) {
        if (m.user?.id && !map.has(m.user.id)) {
          map.set(m.user.id, g.discipline);
        }
      }
    }
    return map;
  }, [gatheringsData?.items]);

  const matchedPeople = useMemo<CandidatePeer[]>(() => {
    const q = peopleQuery.trim().toLowerCase();
    if (q.length < 1) return [];

    const seen = new Set<string>();
    const result: CandidatePeer[] = [];

    for (const u of dbUsers) {
      if (!u.id || u.id === currentUser.id || u.isBlocked) continue;
      if (seen.has(u.id)) continue;

      const disc = disciplineByUserId.get(u.id);
      const matches =
        u.displayName.toLowerCase().includes(q) ||
        (u.city ?? '').toLowerCase().includes(q) ||
        (disc ?? '').toLowerCase().includes(q);
      if (!matches) continue;

      seen.add(u.id);
      result.push({
        id: u.id,
        name: u.displayName,
        city: u.city,
        discipline: disc,
      });
    }

    return result.slice(0, 10);
  }, [dbUsers, currentUser.id, peopleQuery, disciplineByUserId]);

  const openPeerDialog = useCallback(
    (peer: CandidatePeer) => {
      if (isGuest) return;
      const cleanId = peer.id.trim();
      const cleanName = peer.name.trim().slice(0, 60);
      if (!cleanId || !cleanName || cleanId === currentUser.id) return;

      setDraftPeer({
        id: cleanId,
        displayName: cleanName,
        city: peer.city ?? null,
      });
      setActivePeerId(cleanId);
      setPeopleQuery('');
      setDebouncedPeopleQuery('');
      setPeopleDropdownOpen(false);
      setHighlightedIndex(0);
    },
    [isGuest, currentUser.id],
  );

  function handlePeopleInputChange(value: string) {
    setPeopleQuery(value);
    setHighlightedIndex(0);
    setPeopleDropdownOpen(value.trim().length >= 1);
  }

  function handlePeopleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!peopleDropdownOpen) return;

    if (e.key === 'ArrowDown' && matchedPeople.length > 0) {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % matchedPeople.length);
    } else if (e.key === 'ArrowUp' && matchedPeople.length > 0) {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + matchedPeople.length) % matchedPeople.length);
    } else if (e.key === 'Enter' && matchedPeople[highlightedIndex]) {
      e.preventDefault();
      openPeerDialog(matchedPeople[highlightedIndex]);
    } else if (e.key === 'Escape') {
      setPeopleDropdownOpen(false);
    }
  }

  function handlePeopleSubmit(e: FormEvent) {
    e.preventDefault();
    const chosen =
      matchedPeople[highlightedIndex] ??
      matchedPeople.find((p) => normalizeName(p.name) === normalizeName(peopleQuery));
    if (chosen) {
      openPeerDialog(chosen);
    }
  }

  useEffect(() => {
    if (isGuest || !routeState?.peerId || !routeState?.peerName) return;
    const cleanPeerId = routeState.peerId.trim();
    const cleanPeerName = routeState.peerName.trim().slice(0, 60);
    if (!cleanPeerId || !cleanPeerName || cleanPeerId === currentUser.id) return;

    openPeerDialog({
      id: cleanPeerId,
      name: cleanPeerName,
      discipline: routeState.discipline,
    });

    window.history.replaceState({}, '');
  }, [
    isGuest,
    routeState?.peerId,
    routeState?.peerName,
    routeState?.discipline,
    currentUser.id,
    openPeerDialog,
  ]);

  const normalizedChatQuery = chatSearchQuery.trim().toLowerCase();

  const filteredThreads = useMemo(() => {
    if (!normalizedChatQuery) return threads;
    return threads.filter((t) => {
      const inName = t.peer.displayName.toLowerCase().includes(normalizedChatQuery);
      const inCity = (t.peer.city ?? '').toLowerCase().includes(normalizedChatQuery);
      const inLast = (t.lastMessage?.body ?? '').toLowerCase().includes(normalizedChatQuery);
      const inCurrentMessages =
        t.peerId === activePeerId &&
        messages.some((m) => m.body.toLowerCase().includes(normalizedChatQuery));
      return inName || inCity || inLast || inCurrentMessages;
    });
  }, [threads, normalizedChatQuery, activePeerId, messages]);

  const activeThread = useMemo(
    () => threads.find((t) => t.peerId === activePeerId) ?? null,
    [threads, activePeerId],
  );

  const activePeer = useMemo<MessagePeer | null>(() => {
    if (!activePeerId) return null;
    if (activeThread) return activeThread.peer;
    if (draftPeer && draftPeer.id === activePeerId) return draftPeer;
    return null;
  }, [activePeerId, activeThread, draftPeer]);

  const sendMutation = useMutation({
    mutationFn: (payload: { recipientId: string; body: string }) => api.sendMessage(payload),
    onSuccess: async (created) => {
      setDraft('');
      setErrorText(null);
      setMessages((prev) => {
        if (prev.some((m) => m.id === created.id)) return prev;
        return [
          ...prev,
          {
            id: created.id,
            senderId: created.senderId,
            recipientId: created.recipientId,
            body: created.body,
            readAt: created.readAt,
            createdAt: created.createdAt,
          },
        ];
      });
      await loadThreads(created.recipientId);
    },
    onError: (err) => {
      setErrorText(err instanceof Error ? err.message : 'Не удалось отправить сообщение');
    },
  });

  const myInitials = getInitials(currentUser.displayName || 'Вы');

  function handleSend(e: FormEvent) {
    e.preventDefault();
    if (isGuest || !activePeerId || sendMutation.isPending) return;
    const cleanText = draft.trim().slice(0, 1000);
    if (!cleanText) return;

    sendMutation.mutate({
      recipientId: activePeerId,
      body: cleanText,
    });
  }

  const showSearchResults =
    !isGuest && peopleDropdownOpen && peopleQuery.trim().length >= 1;

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="page-head-row" style={{ marginBottom: 0 }}>
        <h1 className="page-title" style={{ margin: 0 }}>
          Сообщения
        </h1>
      </div>

      {errorText && (
        <div className="alert alert-error" style={{ marginBottom: 0 }}>
          {errorText}
        </div>
      )}

      {!isGuest && (
        <form
          onSubmit={handlePeopleSubmit}
          className="panel"
          style={{
            padding: '10px 14px',
            position: 'relative',
            zIndex: 25,
            flexShrink: 0,
          }}
        >
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: 14,
                color: 'var(--muted, #6b7280)',
                pointerEvents: 'none',
              }}
            />
            <input
              type="text"
              maxLength={60}
              placeholder="Найти игрока по имени или городу..."
              value={peopleQuery}
              onFocus={() => setPeopleDropdownOpen(peopleQuery.trim().length >= 1)}
              onBlur={() => setTimeout(() => setPeopleDropdownOpen(false), 150)}
              onChange={(e) => handlePeopleInputChange(e.target.value)}
              onKeyDown={handlePeopleKeyDown}
              style={{
                width: '100%',
                padding: '10px 36px 10px 40px',
                borderRadius: 12,
                border: '1px solid var(--border)',
                fontSize: 14,
                outline: 'none',
                background: 'var(--surface, #ffffff)',
              }}
            />
            {peopleQuery && (
              <button
                type="button"
                onClick={() => {
                  setPeopleQuery('');
                  setDebouncedPeopleQuery('');
                  setPeopleDropdownOpen(false);
                }}
                title="Очистить поиск игроков"
                style={{
                  position: 'absolute',
                  right: 10,
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  padding: 4,
                }}
              >
                <X size={15} />
              </button>
            )}
          </div>

          {showSearchResults && (
            <div
              style={{
                position: 'absolute',
                top: 'calc(100% + 6px)',
                left: 0,
                right: 0,
                zIndex: 35,
                maxHeight: 280,
                overflowY: 'auto',
                background: 'var(--surface, #ffffff)',
                border: '1px solid var(--border)',
                borderRadius: 12,
                padding: 6,
                boxShadow: '0 10px 28px rgba(0, 0, 0, 0.12)',
              }}
            >
              {usersLoading ? (
                <div className="disc-meta" style={{ padding: '10px 12px' }}>
                  Поиск в базе пользователей...
                </div>
              ) : matchedPeople.length === 0 ? (
                <div className="disc-meta" style={{ padding: '10px 12px' }}>
                  Пользователь не найден в базе.
                </div>
              ) : (
                matchedPeople.map((peer, idx) => {
                  const active = idx === highlightedIndex;
                  const hasChat = threads.some((t) => t.peerId === peer.id);
                  return (
                    <button
                      key={peer.id}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => openPeerDialog(peer)}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        padding: '9px 12px',
                        borderRadius: 8,
                        border: 'none',
                        background: active ? 'var(--bg, #f3f4f6)' : 'transparent',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                    >
                      <span style={{ fontWeight: 600, fontSize: 14 }}>{peer.name}</span>
                      <span className="disc-meta" style={{ fontSize: 12 }}>
                        {[peer.city, peer.discipline].filter(Boolean).join(' • ')}
                        {(peer.city || peer.discipline) ? ' • ' : ''}
                        {hasChat ? 'Открыть чат' : 'Написать'}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </form>
      )}

      <div
        className="panel"
        style={{
          padding: 0,
          overflow: 'hidden',
          display: 'grid',
          gridTemplateColumns: 'minmax(250px, 310px) 1fr',
          height: 'calc(100dvh - 250px)',
          minHeight: 380,
          maxHeight: 740,
        }}
      >
        <div
          style={{
            borderRight: '1px solid var(--border)',
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            minHeight: 0,
          }}
        >
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', flexShrink: 0 }}>
            <Search
              size={14}
              style={{
                position: 'absolute',
                left: 11,
                color: 'var(--muted, #6b7280)',
                pointerEvents: 'none',
              }}
            />
            <input
              type="text"
              maxLength={80}
              value={chatSearchQuery}
              onChange={(e) => setChatSearchQuery(e.target.value)}
              placeholder="Поиск по чатам и сообщениям..."
              style={{
                width: '100%',
                padding: '8px 30px 8px 32px',
                borderRadius: 10,
                border: '1px solid var(--border)',
                fontSize: 13,
                outline: 'none',
              }}
            />
            {chatSearchQuery && (
              <button
                type="button"
                onClick={() => setChatSearchQuery('')}
                title="Очистить поиск по сообщениям"
                style={{
                  position: 'absolute',
                  right: 8,
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  padding: 2,
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              overflowY: 'auto',
              flex: 1,
              minHeight: 0,
            }}
          >
            {isGuest ? (
              <div className="empty-state" style={{ padding: '18px 10px', fontSize: 13 }}>
                Войдите в аккаунт, чтобы вести личные переписки.
              </div>
            ) : threadsLoading && threads.length === 0 ? (
              <div className="empty-state" style={{ padding: '18px 10px', fontSize: 13 }}>
                Загрузка диалогов...
              </div>
            ) : filteredThreads.length === 0 ? (
              <div className="empty-state" style={{ padding: '18px 10px', fontSize: 13 }}>
                <div>
                  {threads.length === 0
                    ? 'Диалогов пока нет.'
                    : 'Ничего не найдено'}
                </div>
                {chatSearchQuery && (
                  <button
                    type="button"
                    className="btn-outline"
                    style={{ marginTop: 8, padding: '6px 10px', fontSize: 12 }}
                    onClick={() => setChatSearchQuery('')}
                  >
                    Сбросить
                  </button>
                )}
              </div>
            ) : (
              filteredThreads.map((t) => {
                const selected = t.peerId === activePeerId;
                const unread = t.unreadCount ?? 0;
                const peerName = t.peer.displayName;

                return (
                  <button
                    key={t.peerId}
                    type="button"
                    onClick={() => {
                      setDraftPeer(t.peer);
                      setActivePeerId(t.peerId);
                    }}
                    className={`chat-thread-btn ${selected ? 'active' : ''}`}
                  >
                    <div className="chat-avatar chat-avatar-direct">
                      <span>{getInitials(peerName)}</span>
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 6,
                        }}
                      >
                        <span
                          style={{
                            fontWeight: 700,
                            fontSize: 14,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {peerName}
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                          {unread > 0 && (
                            <span
                              style={{
                                minWidth: 18,
                                height: 18,
                                padding: '0 5px',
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
                              {unread > 99 ? '99+' : unread}
                            </span>
                          )}
                        </div>
                      </div>
                      <div
                        className="disc-meta"
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          marginTop: 2,
                          fontWeight: unread > 0 ? 600 : 400,
                          color: unread > 0 ? 'var(--text)' : undefined,
                        }}
                      >
                        {t.lastMessage?.body ?? 'Нет сообщений'}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
          {!isGuest && activePeer ? (
            <>
              <div
                style={{
                  padding: '12px 18px',
                  borderBottom: '1px solid var(--border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexShrink: 0,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div className="chat-avatar chat-avatar-direct">
                    <span>{getInitials(activePeer.displayName)}</span>
                  </div>
                  <div>
                    <Link
                      to={`/users/${activePeer.id}`}
                      state={{ displayName: activePeer.displayName }}
                      style={{ fontWeight: 700, textDecoration: 'underline' }}
                    >
                      {activePeer.displayName}
                    </Link>
                    <div className="disc-meta">
                      {activePeer.city ? `${activePeer.city} • ` : ''}
                      {activePeer.isBlocked ? 'Заблокирован' : 'Личный чат'}
                    </div>
                  </div>
                </div>

                <Link
                  to={`/users/${activePeer.id}`}
                  state={{ displayName: activePeer.displayName }}
                  className="btn-outline"
                  style={{ padding: '6px 12px', fontSize: 12 }}
                >
                  Профиль
                </Link>
              </div>

              <div
                ref={messagesScrollRef}
                style={{
                  flex: 1,
                  minHeight: 0,
                  overflowY: 'auto',
                  padding: 18,
                  background: 'var(--bg)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}
              >
                {messagesLoading && messages.length === 0 ? (
                  <div className="empty-state" style={{ padding: 24 }}>
                    Загрузка сообщений...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="empty-state" style={{ padding: 24 }}>
                    Напишите первое сообщение, чтобы начать диалог.
                  </div>
                ) : (
                  messages.map((m) => {
                    const fromMe = m.senderId === currentUser.id;
                    return (
                      <div
                        key={m.id}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-end',
                          justifyContent: fromMe ? 'flex-end' : 'flex-start',
                          gap: 8,
                          flexShrink: 0,
                        }}
                      >
                        {!fromMe && (
                          <div className="chat-avatar chat-avatar-sm chat-avatar-direct">
                            <span>{getInitials(activePeer.displayName)}</span>
                          </div>
                        )}

                        <div
                          style={{
                            background: fromMe ? 'var(--accent)' : 'var(--surface)',
                            padding: '10px 14px',
                            borderRadius: 14,
                            maxWidth: '72%',
                            border: '1px solid var(--border)',
                            fontSize: 14,
                            overflowWrap: 'anywhere',
                          }}
                        >
                          <div>{m.body}</div>
                          <div className="disc-meta" style={{ textAlign: 'right', marginTop: 4 }}>
                            {formatMessageTime(m.createdAt)}
                          </div>
                        </div>

                        {fromMe && (
                          <div className="chat-avatar chat-avatar-sm chat-avatar-direct">
                            <span>{myInitials}</span>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={handleSend}
                style={{
                  display: 'flex',
                  gap: 8,
                  padding: 12,
                  borderTop: '1px solid var(--border)',
                  background: 'var(--surface)',
                  flexShrink: 0,
                }}
              >
                <input
                  type="text"
                  maxLength={1000}
                  disabled={sendMutation.isPending || Boolean(activePeer.isBlocked)}
                  placeholder={
                    activePeer.isBlocked
                      ? 'Получатель заблокирован'
                      : 'Написать сообщение...'
                  }
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  style={{
                    flex: 1,
                    padding: '10px 14px',
                    borderRadius: 12,
                    border: '1px solid var(--border)',
                    outline: 'none',
                  }}
                />
                <button
                  type="submit"
                  className="btn-primary"
                  style={{ padding: '10px 16px' }}
                  disabled={sendMutation.isPending || Boolean(activePeer.isBlocked)}
                >
                  <Send size={16} />
                </button>
              </form>
            </>
          ) : isGuest ? (
            <div className="empty-state" style={{ margin: 'auto', padding: 24 }}>
              <div style={{ marginBottom: 10 }}>
                Войдите в аккаунт, чтобы отправлять сообщения игрокам.
              </div>
              <Link to="/auth" className="btn-primary" style={{ padding: '8px 16px', fontSize: 13 }}>
                Войти
              </Link>
            </div>
          ) : (
            <div className="empty-state" style={{ margin: 'auto', padding: 24 }}>
              Выберите диалог слева или найдите игрока в поиске выше.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}