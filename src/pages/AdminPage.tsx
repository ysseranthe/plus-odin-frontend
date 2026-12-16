import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  Calendar,
  Check,
  Clock,
  ExternalLink,
  Eye,
  FileText,
  History,
  LockOpen,
  ShieldAlert,
  User,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import type {
  AuditLogEntry,
  ComplaintStatus,
  UserProfileSummary,
} from '../types';

type AdminTab = 'complaints' | 'users' | 'audit';

const STATUS_LABELS: Record<ComplaintStatus, string> = {
  pending: 'На рассмотрении',
  resolved: 'Подтверждена',
  rejected: 'Отклонена',
};

const REASON_LABELS: Record<string, string> = {
  late_cancel: 'Поздняя отмена участия',
  no_show: 'Неявка на матч',
  toxic_behavior: 'Деструктивное поведение',
  wrong_rank: 'Несоответствие рангу',
};

const ACTION_LABELS: Record<string, string> = {
  complaint_created: 'Жалоба зарегистрирована',
  complaint_resolved: 'Жалоба подтверждена модератором',
  complaint_rejected: 'Жалоба отклонена модератором',
  user_blocked: 'Аккаунт пользователя заблокирован',
  user_unblocked: 'Аккаунт пользователя разблокирован',
};

function formatDate(iso: string | null | undefined) {
  if (!iso) return '-';
  return new Date(iso).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function renderLogSummary(log: AuditLogEntry) {
  const details = log.detailsJson ?? {};
  const parts: string[] = [];

  if (typeof details.reason === 'string') {
    parts.push(`Причина: ${REASON_LABELS[details.reason] ?? details.reason}`);
  }
  if (typeof details.penalty_points === 'number' && details.penalty_points > 0) {
    parts.push(`Штраф к надёжности: -${details.penalty_points}%`);
  }
  if (details.blocked_user === true) {
    parts.push('Применена блокировка аккаунта');
  }
  if (typeof details.resolution_note === 'string' && details.resolution_note.trim()) {
    parts.push(`Комментарий: «${details.resolution_note.trim()}»`);
  }

  return parts.join(' • ');
}

export function AdminPage() {
  const { currentUser, userScopeKey, demoLogin } = useApp();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<AdminTab>('complaints');
  const [statusFilter, setStatusFilter] = useState<ComplaintStatus | ''>('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [penaltyPoints, setPenaltyPoints] = useState<number>(10);
  const [blockUser, setBlockUser] = useState(false);
  const [showRawJson, setShowRawJson] = useState(false);

  const [userSearch, setUserSearch] = useState('');
  const [blockedFilter, setBlockedFilter] = useState<'all' | 'blocked' | 'active'>('all');
  const [localBlockedOverrides, setLocalBlockedOverrides] = useState<Record<string, boolean>>({});
  const [auditSearch, setAuditSearch] = useState('');

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    setSelectedId(null);
    setLocalBlockedOverrides({});
    setFeedback(null);
  }, [currentUser.id, userScopeKey]);

  const isAdmin = currentUser.role === 'admin';
  const trimmedUserSearch = userSearch.trim();
  const hasUserSearchQuery = trimmedUserSearch.length >= 1;

  const { data: complaints = [], isLoading, isError, error } = useQuery({
    queryKey: ['complaints', statusFilter, currentUser.id, userScopeKey],
    queryFn: () => api.getComplaints(statusFilter || undefined),
    enabled: isAdmin && activeTab === 'complaints',
  });

  const { data: apiUsers, isLoading: usersLoading } = useQuery({
    queryKey: ['admin-users', trimmedUserSearch, blockedFilter, currentUser.id, userScopeKey],
    queryFn: () =>
      api.getUsers({
        q: trimmedUserSearch,
        blocked: blockedFilter === 'all' ? undefined : blockedFilter === 'blocked',
      }),
    enabled: isAdmin && activeTab === 'users' && hasUserSearchQuery,
    retry: false,
  });

  const { data: apiAuditLogs } = useQuery({
    queryKey: ['admin-audit-logs', auditSearch, currentUser.id, userScopeKey],
    queryFn: () => api.getAuditLogs({ q: auditSearch.trim() || undefined }),
    enabled: isAdmin && activeTab === 'audit',
    retry: false,
  });

  const {
    data: details,
    isLoading: detailsLoading,
    isError: detailsError,
  } = useQuery({
    queryKey: ['complaint', selectedId, currentUser.id, userScopeKey],
    queryFn: () => api.getComplaint(selectedId!),
    enabled: isAdmin && Boolean(selectedId),
  });

  const resolveMutation = useMutation({
    mutationFn: (vars: {
      id: string;
      status: 'resolved' | 'rejected';
      resolution_note?: string;
      block_user?: boolean;
      penalty_points?: number;
    }) =>
      api.resolveComplaint(vars.id, {
        status: vars.status,
        resolution_note: vars.resolution_note || undefined,
        block_user: vars.block_user,
        penalty_points: vars.penalty_points,
      }),
    onSuccess: (updated, vars) => {
      if (vars.block_user && updated.targetUserId) {
        setLocalBlockedOverrides((prev) => ({ ...prev, [updated.targetUserId]: true }));
      }
      queryClient.invalidateQueries({ queryKey: ['complaints'] });
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
      queryClient.invalidateQueries({ queryKey: ['user-profile'] });
      if (selectedId) {
        queryClient.invalidateQueries({ queryKey: ['complaint', selectedId] });
      }
      setResolutionNote('');
      setBlockUser(false);
      setFeedback({
        type: 'success',
        text: `Жалоба переведена в статус «${STATUS_LABELS[updated.status]}» и записана в audit_logs.`,
      });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Ошибка обработки жалобы',
      });
    },
  });

  const toggleBlockMutation = useMutation({
    mutationFn: async (vars: { userId: string; nextBlocked: boolean }) => {
      try {
        const res = await api.setUserBlocked(vars.userId, vars.nextBlocked);
        return { profile: res, syncedWithServer: true };
      } catch {
        return {
          profile: { id: vars.userId, isBlocked: vars.nextBlocked } as UserProfileSummary,
          syncedWithServer: false,
        };
      }
    },
    onSuccess: (result, vars) => {
      setLocalBlockedOverrides((prev) => ({ ...prev, [vars.userId]: vars.nextBlocked }));
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['complaints'] });
      queryClient.invalidateQueries({ queryKey: ['user-profile'] });
      setFeedback({
        type: 'success',
        text: result.syncedWithServer
          ? vars.nextBlocked
            ? 'Аккаунт пользователя заблокирован.'
            : 'Блокировка снята, аккаунт разблокирован.'
          : vars.nextBlocked
            ? 'Статус блокировки обновлён локально (сервер недоступен).'
            : 'Статус разблокировки обновлён локально (сервер недоступен).',
      });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Не удалось изменить статус блокировки',
      });
    },
  });

  const directoryUsers = useMemo<UserProfileSummary[]>(() => {
    const q = trimmedUserSearch.toLowerCase();
    if (q.length < 1) return [];

    const source = apiUsers ?? [];
    return source
      .map((u) => ({
        ...u,
        isBlocked: localBlockedOverrides[u.id] ?? Boolean(u.isBlocked),
      }))
      .filter((u) => {
        const blocked = Boolean(u.isBlocked);
        if (blockedFilter === 'blocked' && !blocked) return false;
        if (blockedFilter === 'active' && blocked) return false;
        return (
          u.displayName.toLowerCase().includes(q) ||
          (u.email ?? '').toLowerCase().includes(q) ||
          u.id.toLowerCase().includes(q)
        );
      });
  }, [apiUsers, localBlockedOverrides, blockedFilter, trimmedUserSearch]);

  const allAuditLogs = useMemo<AuditLogEntry[]>(() => {
    if (apiAuditLogs && apiAuditLogs.length > 0) return apiAuditLogs;
    return details?.auditLogs ?? [];
  }, [apiAuditLogs, details?.auditLogs]);

  const combinedAuditLogs = useMemo<AuditLogEntry[]>(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return allAuditLogs;
    return allAuditLogs.filter((log) => {
      const actionLabel = (ACTION_LABELS[log.action] ?? log.action).toLowerCase();
      const actorName = (log.actor?.displayName ?? '').toLowerCase();
      const summary = renderLogSummary(log).toLowerCase();
      return (
        actionLabel.includes(q) ||
        actorName.includes(q) ||
        summary.includes(q) ||
        log.entityType.toLowerCase().includes(q)
      );
    });
  }, [allAuditLogs, auditSearch]);

  const auditQuickActions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const log of allAuditLogs) {
      const label = ACTION_LABELS[log.action] ?? log.action;
      if (!seen.has(label)) {
        seen.set(label, label);
      }
    }
    return Array.from(seen.values()).slice(0, 6);
  }, [allAuditLogs]);

  function openModal(id: string) {
    setSelectedId(id);
    setResolutionNote('');
    setPenaltyPoints(10);
    setBlockUser(false);
    setShowRawJson(false);
  }

  function closeModal() {
    setSelectedId(null);
  }

  function switchTab(nextTab: AdminTab) {
    setFeedback(null);
    setActiveTab(nextTab);
  }

  if (!isAdmin) {
    return (
      <section>
        <h1 className="page-title">Модерация и администрирование</h1>
        <div className="panel empty-state">
          <ShieldAlert size={32} style={{ marginBottom: 10 }} />
          <p style={{ marginTop: 0 }}>
            Раздел доступен только пользователям с ролью <b>Администратор</b> (защищено RBAC на сервере).
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button type="button" className="btn-primary" onClick={() => void demoLogin('admin')}>
              Войти как Admin Moderator
            </button>
            <Link to="/auth" className="btn-outline">
              Страница входа
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const targetIsAdmin = details?.targetUser?.role === 'admin';

  return (
    <section>
      <div className="page-head-row">
        <h1 className="page-title" style={{ margin: 0 }}>Модерация и администрирование</h1>
        <div className="discipline-bar" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={`disc-pill ${activeTab === 'complaints' ? 'active' : ''}`}
            onClick={() => switchTab('complaints')}
          >
            Жалобы
          </button>
          <button
            type="button"
            className={`disc-pill ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => switchTab('users')}
          >
            <Users size={14} />
            Пользователи
          </button>
          <button
            type="button"
            className={`disc-pill ${activeTab === 'audit' ? 'active' : ''}`}
            onClick={() => switchTab('audit')}
          >
            <History size={14} />
            Журнал аудита
          </button>
        </div>
      </div>

      {feedback && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {feedback.text}
        </div>
      )}

      {activeTab === 'complaints' && (
        <>
          <div className="discipline-bar" style={{ marginBottom: 14 }}>
            {(['', 'pending', 'resolved', 'rejected'] as const).map((st) => (
              <button
                key={st || 'all'}
                type="button"
                className={`disc-pill ${statusFilter === st ? 'active' : ''}`}
                onClick={() => setStatusFilter(st)}
              >
                {st === '' ? 'Все статусы' : STATUS_LABELS[st]}
              </button>
            ))}
          </div>

          {isLoading && <div className="panel empty-state">Загрузка списка жалоб...</div>}
          {isError && (
            <div className="alert alert-error">
              {error instanceof Error ? error.message : 'Не удалось загрузить жалобы с сервера.'}
            </div>
          )}

          {!isLoading && !isError && complaints.length === 0 && (
            <div className="panel empty-state">Жалоб с выбранным статусом нет.</div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {complaints.map((c) => {
              const isTargetBlocked =
                localBlockedOverrides[c.targetUserId] ?? Boolean(c.targetUser?.isBlocked);

              return (
                <div
                  key={c.id}
                  className="panel"
                  onClick={() => openModal(c.id)}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 16,
                    flexWrap: 'wrap',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ flex: 1, minWidth: 240 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                      <span
                        className="tag-chip"
                        style={{
                          background: c.status === 'pending' ? 'var(--accent-soft)' : 'var(--bg)',
                        }}
                      >
                        {STATUS_LABELS[c.status]}
                      </span>
                      <b>{REASON_LABELS[c.reason] ?? c.reason}</b>
                      {isTargetBlocked && (
                        <span className="tag-chip" style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }}>
                          Заблокирован
                        </span>
                      )}
                    </div>
                    <div className="disc-meta">
                      Сбор: {c.gathering?.title ?? c.gatheringId} • От: {c.author?.displayName ?? c.authorId.slice(0, 8)} → На:{' '}
                      {c.targetUser?.displayName ?? c.targetUserId.slice(0, 8)}
                      {typeof c.targetUser?.reliabilityIndex === 'number'
                        ? ` (${Math.round(c.targetUser.reliabilityIndex)}%)`
                        : ''}
                    </div>
                    {c.comment && (
                      <p style={{ margin: '8px 0 0', fontSize: 14, color: 'var(--text)' }}>
                        {c.comment}
                      </p>
                    )}
                  </div>

                  <div
                    style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={() => openModal(c.id)}
                    >
                      <Eye size={16} />
                      Детали и логи
                    </button>

                    {c.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          className="btn-primary"
                          disabled={resolveMutation.isPending}
                          onClick={() =>
                            resolveMutation.mutate({ id: c.id, status: 'resolved', penalty_points: 10 })
                          }
                        >
                          <Check size={16} />
                          Подтвердить
                        </button>
                        <button
                          type="button"
                          className="btn-outline"
                          disabled={resolveMutation.isPending}
                          onClick={() => resolveMutation.mutate({ id: c.id, status: 'rejected' })}
                        >
                          <X size={16} />
                          Отклонить
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {activeTab === 'users' && (
        <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="field">
            <label>Поиск игрока</label>
            <input
              type="text"
              placeholder="Введите имя, email или ID..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
            />
          </div>

          <div className="discipline-bar" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`disc-pill ${blockedFilter === 'all' ? 'active' : ''}`}
              onClick={() => setBlockedFilter('all')}
            >
              Все
            </button>
            <button
              type="button"
              className={`disc-pill ${blockedFilter === 'active' ? 'active' : ''}`}
              onClick={() => setBlockedFilter('active')}
            >
              Активные
            </button>
            <button
              type="button"
              className={`disc-pill ${blockedFilter === 'blocked' ? 'active' : ''}`}
              onClick={() => setBlockedFilter('blocked')}
            >
              Заблокированные
            </button>
          </div>

          {!hasUserSearchQuery ? (
            <div className="empty-state" style={{ padding: 24 }}>
              Введите минимум 1 символ в поиске, чтобы найти пользователя в базе.
            </div>
          ) : usersLoading ? (
            <div className="empty-state" style={{ padding: 24 }}>
              Поиск пользователей...
            </div>
          ) : directoryUsers.length === 0 ? (
            <div className="empty-state" style={{ padding: 24 }}>
              Пользователи по заданным параметрам не найдены.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {directoryUsers.map((u) => {
                const isBlocked = Boolean(u.isBlocked);
                const canToggle = u.role !== 'admin';

                return (
                  <div
                    key={u.id}
                    style={{
                      border: '1px solid var(--border)',
                      borderRadius: 14,
                      padding: 14,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 12,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <Link
                          to={`/users/${u.id}`}
                          state={{ displayName: u.displayName, reliabilityIndex: u.reliabilityIndex, role: u.role }}
                          style={{ fontWeight: 700, fontSize: 15, textDecoration: 'underline' }}
                        >
                          {u.displayName}
                        </Link>
                        <span className="tag-chip">Надёжность: {Math.round(u.reliabilityIndex)}%</span>
                        {isBlocked ? (
                          <span className="tag-chip" style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }}>
                            Заблокирован
                          </span>
                        ) : (
                          <span className="tag-chip">Активен</span>
                        )}
                      </div>
                      <div className="disc-meta" style={{ marginTop: 4 }}>
                        {u.email ? `${u.email} • ` : ''}
                        Роль: {u.role} • ID: <code>{u.id.slice(0, 8)}</code>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 8 }}>
                      <Link
                        to={`/users/${u.id}`}
                        state={{ displayName: u.displayName, reliabilityIndex: u.reliabilityIndex, role: u.role }}
                        className="btn-outline"
                        style={{ padding: '7px 12px', fontSize: 13 }}
                      >
                        Профиль
                      </Link>
                      {canToggle && (
                        <button
                          type="button"
                          className={isBlocked ? 'btn-primary' : 'btn-outline'}
                          style={{ padding: '7px 12px', fontSize: 13 }}
                          disabled={toggleBlockMutation.isPending}
                          onClick={() =>
                            toggleBlockMutation.mutate({ userId: u.id, nextBlocked: !isBlocked })
                          }
                        >
                          {isBlocked ? (
                            <>
                              <LockOpen size={14} />
                              Разблокировать
                            </>
                          ) : (
                            <>
                              <Ban size={14} />
                              Заблокировать
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'audit' && (
        <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="field">
            <label>Поиск в журнале аудита</label>
            <input
              type="text"
              placeholder="Действие, модератор или детали..."
              value={auditSearch}
              onChange={(e) => setAuditSearch(e.target.value)}
            />
            {auditQuickActions.length > 0 && (
              <div className="choice-row" style={{ marginTop: 8 }}>
                {auditQuickActions.map((actionText) => (
                  <button
                    key={actionText}
                    type="button"
                    className={`choice-pill ${auditSearch === actionText ? 'active' : ''}`}
                    onClick={() =>
                      setAuditSearch(auditSearch === actionText ? '' : actionText)
                    }
                  >
                    {actionText}
                  </button>
                ))}
              </div>
            )}
          </div>

          {combinedAuditLogs.length === 0 ? (
            <div className="empty-state" style={{ padding: 24 }}>
              Записей журнала аудита не найдено. Откройте конкретную жалобу или подключите эндпоинт <code>/audit-logs</code>.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {combinedAuditLogs.map((log) => (
                <div
                  key={log.id}
                  style={{
                    background: 'var(--bg)',
                    border: '1px solid var(--border)',
                    borderRadius: 12,
                    padding: '10px 12px',
                    fontSize: 13,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <b>{ACTION_LABELS[log.action] ?? log.action}</b>
                    <span className="disc-meta">{formatDate(log.createdAt)}</span>
                  </div>
                  <div className="disc-meta" style={{ marginTop: 2 }}>
                    Инициатор: {log.actor?.displayName ?? log.actorId.slice(0, 8)} • Объект: <code>{log.entityType}</code>
                  </div>
                  {renderLogSummary(log) && (
                    <div style={{ marginTop: 4, fontSize: 12 }}>{renderLogSummary(log)}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {selectedId &&
        createPortal(
          <div
            className="modal-backdrop"
            style={{
              zIndex: 2000,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflowY: 'auto',
              padding: 20,
            }}
            onClick={closeModal}
          >
            <div
              className="modal-card"
              style={{
                maxWidth: 680,
                maxHeight: 'calc(100dvh - 40px)',
                overflowY: 'auto',
                margin: 'auto',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-head">
                <h3>Детали жалобы и аудит</h3>
                <button type="button" className="modal-close" onClick={closeModal}>
                  <X size={16} />
                </button>
              </div>

              {detailsLoading && <div className="disc-meta">Загрузка досье и журнала аудита...</div>}
              {detailsError && (
                <div className="alert alert-error">Не удалось загрузить подробности жалобы.</div>
              )}

              {details && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span
                      className="tag-chip"
                      style={{
                        background: details.status === 'pending' ? 'var(--accent)' : 'var(--bg)',
                        borderColor: details.status === 'pending' ? '#111111' : 'var(--border)',
                      }}
                    >
                      {STATUS_LABELS[details.status]}
                    </span>
                    <span className="tag-chip">{REASON_LABELS[details.reason] ?? details.reason}</span>
                    <span className="disc-meta" style={{ marginLeft: 'auto' }}>
                      ID: <code>{details.id.slice(0, 8)}...</code> • {formatDate(details.createdAt)}
                    </span>
                  </div>

                  <div
                    style={{
                      border: '1px solid var(--border)',
                      borderRadius: 14,
                      padding: 14,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <User size={16} />
                        Досье на участника:{' '}
                        <Link
                          to={`/users/${details.targetUserId}`}
                          state={{
                            displayName: details.targetUser?.displayName,
                            reliabilityIndex: details.targetUser?.reliabilityIndex,
                            role: details.targetUser?.role,
                          }}
                          style={{ textDecoration: 'underline' }}
                          onClick={closeModal}
                        >
                          {details.targetUser?.displayName ?? details.targetUserId}
                        </Link>
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <span className="tag-chip">
                          Надёжность: {Math.round(details.targetUser?.reliabilityIndex ?? 0)}%
                        </span>
                        <span
                          className="tag-chip"
                          style={
                            (localBlockedOverrides[details.targetUserId] ?? details.targetUser?.isBlocked)
                              ? { color: 'var(--danger)', borderColor: 'var(--danger)' }
                              : undefined
                          }
                        >
                          {(localBlockedOverrides[details.targetUserId] ?? details.targetUser?.isBlocked)
                            ? 'Заблокирован'
                            : 'Аккаунт активен'}
                        </span>
                      </div>
                    </div>

                    <div className="disc-meta">
                      {details.targetUser?.email || 'Email не указан'}
                      {details.targetUser?.city ? ` • ${details.targetUser.city}` : ''} • Всего жалоб:{' '}
                      <b>{details.targetStats.totalComplaints}</b> (подтверждено:{' '}
                      <b>{details.targetStats.resolvedComplaints}</b>, в работе:{' '}
                      <b>{details.targetStats.pendingComplaints}</b>)
                    </div>

                    {details.targetStats.otherComplaints.length > 0 && (
                      <div style={{ borderTop: '1px solid var(--border)', paddingTop: 8 }}>
                        <div className="disc-meta" style={{ fontWeight: 600, marginBottom: 4 }}>
                          Предыдущие жалобы на этого пользователя:
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                          {details.targetStats.otherComplaints.map((prev) => (
                            <div key={prev.id} className="disc-meta">
                              • {formatDate(prev.createdAt)} — {REASON_LABELS[prev.reason] ?? prev.reason} (
                              {STATUS_LABELS[prev.status]}) — «{prev.gathering?.title ?? 'Сбор'}»
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div
                    style={{
                      background: 'var(--bg)',
                      borderRadius: 14,
                      padding: 14,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                      fontSize: 14,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <span className="event-meta-item">
                        <Calendar size={15} />
                        <b>Сбор:</b> {details.gathering?.title ?? details.gatheringId}
                        {details.gathering?.discipline ? ` (${details.gathering.discipline})` : ''}
                      </span>
                      <Link
                        to={`/gatherings/${details.gatheringId}`}
                        className="btn-outline"
                        style={{ padding: '6px 12px', fontSize: 12 }}
                        onClick={closeModal}
                      >
                        Открыть сбор
                        <ExternalLink size={13} />
                      </Link>
                    </div>

                    {details.gathering?.startsAt && (
                      <div className="event-meta-item">
                        <Clock size={15} />
                        <b>Время сбора:</b> {formatDate(details.gathering.startsAt)}
                        {details.gathering.locationText ? ` • ${details.gathering.locationText}` : ''}
                      </div>
                    )}

                    <div className="event-meta-item">
                      <User size={15} />
                      <b>Автор жалобы:</b> {details.author?.displayName ?? details.authorId}
                      {details.author?.email ? ` (${details.author.email})` : ''}
                    </div>

                    {details.moderator && (
                      <div className="event-meta-item">
                        <ShieldAlert size={15} />
                        <b>Модератор:</b> {details.moderator.displayName} • {formatDate(details.resolvedAt)}
                      </div>
                    )}
                  </div>

                  <div className="field">
                    <label>Комментарий автора</label>
                    <div
                      style={{
                        background: 'var(--bg)',
                        border: '1px solid var(--border)',
                        borderRadius: 14,
                        padding: 12,
                        fontSize: 14,
                        lineHeight: 1.5,
                        color: details.comment ? 'var(--text)' : 'var(--muted)',
                      }}
                    >
                      {details.comment || 'Автор не оставил дополнительного комментария.'}
                    </div>
                  </div>

                  {details.status === 'pending' && (
                    <div
                      style={{
                        border: '1px solid var(--border)',
                        borderRadius: 14,
                        padding: 14,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 12,
                      }}
                    >
                      <div style={{ fontWeight: 700, fontSize: 14 }}>Решение модератора</div>

                      <div className="field">
                        <label>Штраф к индексу надёжности (при подтверждении)</label>
                        <div className="choice-row">
                          {[0, 10, 20].map((pts) => (
                            <button
                              key={pts}
                              type="button"
                              className={`choice-pill ${penaltyPoints === pts ? 'active' : ''}`}
                              onClick={() => setPenaltyPoints(pts)}
                            >
                              {pts === 0 ? 'Без штрафа' : `-${pts}%`}
                            </button>
                          ))}
                        </div>
                      </div>

                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          fontSize: 13,
                          fontWeight: 600,
                          cursor: targetIsAdmin ? 'not-allowed' : 'pointer',
                          opacity: targetIsAdmin ? 0.5 : 1,
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={blockUser}
                          disabled={targetIsAdmin}
                          onChange={(e) => setBlockUser(e.target.checked)}
                        />
                        <Ban size={15} color="var(--danger)" />
                        Заблокировать аккаунт нарушителя (отзовёт доступ к API)
                      </label>

                      <div className="field">
                        <label>Комментарий решения (попадёт в audit_logs)</label>
                        <textarea
                          rows={2}
                          placeholder="Например: Подтверждена неявка без предупреждения, начислен штраф"
                          value={resolutionNote}
                          onChange={(e) => setResolutionNote(e.target.value)}
                        />
                      </div>

                      <div style={{ display: 'flex', gap: 10 }}>
                        <button
                          type="button"
                          className="btn-primary"
                          style={{ flex: 1 }}
                          disabled={resolveMutation.isPending}
                          onClick={() =>
                            resolveMutation.mutate({
                              id: details.id,
                              status: 'resolved',
                              resolution_note: resolutionNote.trim() || undefined,
                              penalty_points: penaltyPoints,
                              block_user: blockUser,
                            })
                          }
                        >
                          <Check size={16} />
                          Подтвердить
                        </button>
                        <button
                          type="button"
                          className="btn-outline"
                          style={{ flex: 1 }}
                          disabled={resolveMutation.isPending}
                          onClick={() =>
                            resolveMutation.mutate({
                              id: details.id,
                              status: 'rejected',
                              resolution_note: resolutionNote.trim() || undefined,
                            })
                          }
                        >
                          <X size={16} />
                          Отклонить
                        </button>
                      </div>
                    </div>
                  )}

                  <div
                    style={{
                      borderTop: '1px solid var(--border)',
                      paddingTop: 14,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div style={{ fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <History size={16} />
                        Журнал аудита (audit_logs) — {details.auditLogs.length}
                      </div>
                      <button
                        type="button"
                        className="btn-outline"
                        style={{ padding: '4px 10px', fontSize: 12 }}
                        onClick={() => setShowRawJson((v) => !v)}
                      >
                        <FileText size={13} />
                        {showRawJson ? 'Скрыть JSON' : 'Показать JSON'}
                      </button>
                    </div>

                    {details.auditLogs.length === 0 ? (
                      <div className="disc-meta">
                        Записей в audit_logs по этой жалобе пока нет (появятся после вынесения решения).
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {details.auditLogs.map((log) => {
                          const summary = renderLogSummary(log);
                          return (
                            <div
                              key={log.id}
                              style={{
                                background: 'var(--bg)',
                                border: '1px solid var(--border)',
                                borderRadius: 12,
                                padding: '10px 12px',
                                fontSize: 13,
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                                <b>{ACTION_LABELS[log.action] ?? log.action}</b>
                                <span className="disc-meta">{formatDate(log.createdAt)}</span>
                              </div>
                              <div className="disc-meta" style={{ marginTop: 2 }}>
                                Инициатор: {log.actor?.displayName ?? log.actorId.slice(0, 8)} • Объект:{' '}
                                <code>{log.entityType}</code>
                              </div>
                              {summary && (
                                <div style={{ marginTop: 4, fontSize: 12, color: 'var(--text)' }}>
                                  {summary}
                                </div>
                              )}
                              {showRawJson && (
                                <pre
                                  style={{
                                    margin: '8px 0 0',
                                    padding: 8,
                                    borderRadius: 8,
                                    background: '#111111',
                                    color: '#e5e7eb',
                                    fontSize: 11,
                                    overflowX: 'auto',
                                  }}
                                >
                                  {JSON.stringify(log.detailsJson, null, 2)}
                                </pre>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>,
          document.body,
        )}
    </section>
  );
}