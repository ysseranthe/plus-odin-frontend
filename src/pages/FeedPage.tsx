import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { DatePicker } from '../components/DatePicker';
import { DisciplineIcon } from '../components/DisciplineIcon';
import { GatheringCard } from '../components/GatheringCard';
import { StatusPicker, type StatusFilterValue } from '../components/StatusPicker';
import { useApp } from '../context/AppContext';
import {
  CATEGORY_QUICK_RANKS,
  DISCIPLINES,
  DISCIPLINE_RANKS,
  type GatheringSort,
} from '../types';

type DateFilterKey = 'all' | 'today' | 'tomorrow' | 'week' | string; // 'day:YYYY-MM-DD'

const SORT_OPTIONS: Array<{ value: GatheringSort; label: string }> = [
  { value: 'soonest', label: 'Ближайшие' },
  { value: 'newest', label: 'Новые' },
  { value: 'reliability', label: 'Надёжность хоста' },
];

function getUpcomingDayChips() {
  const result: Array<{ key: string; label: string }> = [];
  const now = new Date();
  for (let offset = 2; offset <= 5; offset++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    const pad = (n: number) => String(n).padStart(2, '0');
    const isoDay = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const label = d.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' });
    result.push({ key: `day:${isoDay}`, label });
  }
  return result;
}

function computeDateRange(filterKey: DateFilterKey): { dateFrom?: string; dateTo?: string } {
  if (filterKey === 'all') return {};

  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
  const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

  if (filterKey === 'today') {
    return {
      dateFrom: startOfDay(now).toISOString(),
      dateTo: endOfDay(now).toISOString(),
    };
  }

  if (filterKey === 'tomorrow') {
    const t = new Date(now);
    t.setDate(t.getDate() + 1);
    return {
      dateFrom: startOfDay(t).toISOString(),
      dateTo: endOfDay(t).toISOString(),
    };
  }

  if (filterKey === 'week') {
    const end = new Date(now);
    end.setDate(end.getDate() + 7);
    return {
      dateFrom: startOfDay(now).toISOString(),
      dateTo: endOfDay(end).toISOString(),
    };
  }

  if (filterKey.startsWith('day:')) {
    const [y, m, d] = filterKey.slice(4).split('-').map(Number);
    if (y && m && d) {
      const target = new Date(y, m - 1, d);
      return {
        dateFrom: startOfDay(target).toISOString(),
        dateTo: endOfDay(target).toISOString(),
      };
    }
  }

  return {};
}

export function FeedPage() {
  const { category, currentUser, userScopeKey, city, addNotification } = useApp();
  const queryClient = useQueryClient();

  const [discipline, setDiscipline] = useState<string>('');
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [rankFilter, setRankFilter] = useState<string>('');
  const [onlyMyCity, setOnlyMyCity] = useState(false);
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilterValue>('');
  const [dateFilter, setDateFilter] = useState<DateFilterKey>('all');
  const [minReliability, setMinReliability] = useState<number>(0);
  const [sort, setSort] = useState<GatheringSort>('soonest');
  const [page, setPage] = useState<number>(1);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setDiscipline('');
    setRankFilter('');
    setOnlyMyCity(false);
    setPage(1);
  }, [category]);

  useEffect(() => {
    setFeedback(null);
  }, [currentUser.id, userScopeKey]);

  const upcomingDays = useMemo(() => getUpcomingDayChips(), []);
  const { dateFrom, dateTo } = useMemo(() => computeDateRange(dateFilter), [dateFilter]);

  const customPickerDate = dateFilter.startsWith('day:') ? dateFilter.slice(4) : '';

  const availableRanks = useMemo(() => {
    if (discipline && DISCIPLINE_RANKS[discipline]) {
      return DISCIPLINE_RANKS[discipline].filter((r) => r !== 'Любой уровень');
    }
    return CATEGORY_QUICK_RANKS[category];
  }, [discipline, category]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (discipline) count++;
    if (debouncedSearch) count++;
    if (rankFilter) count++;
    if (category === 'sport' && onlyMyCity) count++;
    if (onlyOpen) count++;
    if (!onlyOpen && statusFilter) count++;
    if (dateFilter !== 'all') count++;
    if (minReliability > 0) count++;
    if (sort !== 'soonest') count++;
    return count;
  }, [
    discipline,
    debouncedSearch,
    rankFilter,
    category,
    onlyMyCity,
    onlyOpen,
    statusFilter,
    dateFilter,
    minReliability,
    sort,
  ]);

  function resetFilters() {
    setDiscipline('');
    setSearchInput('');
    setDebouncedSearch('');
    setRankFilter('');
    setOnlyMyCity(false);
    setOnlyOpen(false);
    setStatusFilter('');
    setDateFilter('all');
    setMinReliability(0);
    setSort('soonest');
    setPage(1);
  }

  const { data, isLoading, isFetching, isError, error } = useQuery({
    queryKey: [
      'gatherings',
      currentUser.id,
      userScopeKey,
      category,
      discipline,
      debouncedSearch,
      rankFilter,
      category === 'sport' && onlyMyCity ? city : '',
      onlyOpen,
      onlyOpen ? '' : statusFilter,
      dateFrom ?? '',
      dateTo ?? '',
      minReliability,
      sort,
      page,
    ],
    queryFn: () =>
      api.getGatherings({
        category,
        discipline: discipline || undefined,
        q: debouncedSearch || undefined,
        rank: rankFilter || undefined,
        city: category === 'sport' && onlyMyCity ? city : undefined,
        onlyOpen: onlyOpen || undefined,
        status: !onlyOpen && statusFilter ? statusFilter : undefined,
        dateFrom,
        dateTo,
        minReliability: minReliability > 0 ? minReliability : undefined,
        sort,
        page,
        limit: 12,
      }),
    placeholderData: (prev) => prev,
  });

  const joinMutation = useMutation({
    mutationFn: (id: string) => api.joinGathering(id),
    onSuccess: (res, id) => {
      queryClient.invalidateQueries({ queryKey: ['gatherings'] });
      queryClient.invalidateQueries({ queryKey: ['gathering', id] });
      setFeedback({
        type: 'success',
        text: `Вы в составе! Осталось мест: ${res.remaining_slots}`,
      });
      addNotification({
        kind: 'event',
        category,
        title: 'Событие',
        text: `Вы присоединились к сбору (свободных мест: ${res.remaining_slots})`,
        href: `/gatherings/${id}`,
      });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Не удалось присоединиться',
      });
    },
  });

  const list = DISCIPLINES[category];
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = data?.totalPages ?? Math.max(Math.ceil(total / (data?.limit ?? 12)), 1);

  return (
    <section>
      <div className="discipline-bar">
        <button
          type="button"
          className={`disc-pill ${discipline === '' ? 'active' : ''}`}
          onClick={() => {
            setDiscipline('');
            setRankFilter('');
            setPage(1);
          }}
        >
          Все
        </button>
        {list.map((item) => (
          <button
            key={item}
            type="button"
            className={`disc-pill ${discipline === item ? 'active' : ''}`}
            onClick={() => {
              setDiscipline(item);
              setRankFilter('');
              setPage(1);
            }}
          >
            <DisciplineIcon discipline={item} category={category} size={15} />
            <span>{item}</span>
          </button>
        ))}
      </div>

      <div className="page-head-row" style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h1 className="page-title" style={{ margin: 0 }}>События</h1>
          {!isLoading && (
            <span className="tag-chip" style={{ fontSize: 12 }}>
              {isFetching ? 'Обновление...' : `Найдено: ${total}`}
            </span>
          )}
        </div>

        <div className="filters-toolbar">
          <div className="search-input-wrap">
            <Search size={15} className="search-input-icon" />
            <input
              type="text"
              className="search-input"
              placeholder="Поиск по названию, городу, хосту..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
            {searchInput && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => setSearchInput('')}
                title="Очистить поиск"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <button
            type="button"
            className={`choice-pill filters-toggle-btn ${filtersOpen ? 'active' : ''}`}
            onClick={() => setFiltersOpen((v) => !v)}
          >
            <SlidersHorizontal size={15} />
            <span>Фильтры</span>
            {activeFiltersCount > 0 && (
              <span className="filter-count-badge">{activeFiltersCount}</span>
            )}
          </button>
        </div>
      </div>

      <div className="quick-filters-row">
        <button
          type="button"
          className={`choice-pill ${onlyOpen ? 'active' : ''}`}
          onClick={() => {
            setOnlyOpen((v) => !v);
            setStatusFilter('');
            setPage(1);
          }}
        >
          Есть места
        </button>

        {category === 'sport' && (
          <button
            type="button"
            className={`choice-pill ${onlyMyCity ? 'active' : ''}`}
            onClick={() => {
              setOnlyMyCity((v) => !v);
              setPage(1);
            }}
          >
            Только {city}
          </button>
        )}

        {(
          [
            { key: 'all', label: 'Любая дата' },
            { key: 'today', label: 'Сегодня' },
            { key: 'tomorrow', label: 'Завтра' },
            { key: 'week', label: 'На неделе' },
          ] as const
        ).map((d) => (
          <button
            key={d.key}
            type="button"
            className={`choice-pill ${dateFilter === d.key ? 'active' : ''}`}
            onClick={() => {
              setDateFilter(d.key);
              setPage(1);
            }}
          >
            {d.label}
          </button>
        ))}

        <span style={{ color: 'var(--border)' }}>|</span>

        {SORT_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            className={`choice-pill ${sort === opt.value ? 'active' : ''}`}
            onClick={() => {
              setSort(opt.value);
              setPage(1);
            }}
          >
            {opt.label}
          </button>
        ))}

        {activeFiltersCount > 0 && (
          <button
            type="button"
            className="btn-outline"
            style={{ padding: '7px 12px', fontSize: 13, marginLeft: 'auto' }}
            onClick={resetFilters}
          >
            <RotateCcw size={14} />
            Сбросить
          </button>
        )}
      </div>

      {filtersOpen && (
        <div className="panel filters-drawer">
          <div className="filters-drawer-grid">
            <div className="field">
              <label>
                {discipline
                  ? `Ранг / уровень (${discipline})`
                  : category === 'esports'
                  ? 'Ранг / платформа (выберите игру выше для точных рангов)'
                  : 'Уровень подготовки'}
              </label>
              <div className="choice-row">
                <button
                  type="button"
                  className={`choice-pill ${rankFilter === '' ? 'active' : ''}`}
                  onClick={() => {
                    setRankFilter('');
                    setPage(1);
                  }}
                >
                  Любой
                </button>
                {availableRanks.map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`choice-pill ${rankFilter === r ? 'active' : ''}`}
                    onClick={() => {
                      setRankFilter(rankFilter === r ? '' : r);
                      setPage(1);
                    }}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label>Конкретная дата</label>
              <DatePicker
                value={customPickerDate}
                onChange={(iso) => {
                  setDateFilter(iso ? `day:${iso}` : 'all');
                  setPage(1);
                }}
              />
              <div className="choice-row" style={{ marginTop: 8 }}>
                {upcomingDays.map((day) => (
                  <button
                    key={day.key}
                    type="button"
                    className={`choice-pill ${dateFilter === day.key ? 'active' : ''}`}
                    onClick={() => {
                      setDateFilter(dateFilter === day.key ? 'all' : day.key);
                      setPage(1);
                    }}
                  >
                    {day.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label>Статус сбора</label>
              <StatusPicker
                value={statusFilter}
                lockedOpen={onlyOpen}
                onChange={(next) => {
                  setStatusFilter(next);
                  setPage(1);
                }}
              />
            </div>

            <div className="field">
              <label>Надёжность организатора</label>
              <div className="choice-row">
                {[0, 70, 85, 95].map((val) => (
                  <button
                    key={val}
                    type="button"
                    className={`choice-pill ${minReliability === val ? 'active' : ''}`}
                    onClick={() => {
                      setMinReliability(val);
                      setPage(1);
                    }}
                  >
                    {val === 0 ? 'Любая' : `от ${val}%`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {feedback && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {feedback.text}
        </div>
      )}

      {isLoading && <div className="panel empty-state">Загрузка ленты сборов...</div>}

      {isError && (
        <div className="alert alert-error">
          Не удалось загрузить сборы:{' '}
          {error instanceof Error ? error.message : 'проверьте, запущен ли бэкенд на порту 3000'}
        </div>
      )}

      {!isLoading && !isError && items.length === 0 && (
        <div className="panel empty-state">
          <p style={{ marginTop: 0 }}>
            В категории «{category === 'sport' ? 'Спорт' : 'Киберспорт'}» нет сборов по выбранным параметрам.
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
            {activeFiltersCount > 0 && (
              <button type="button" className="btn-outline" onClick={resetFilters}>
                <RotateCcw size={15} />
                Сбросить фильтры
              </button>
            )}
            <Link to="/create" className="btn-primary">
              Создать сбор
            </Link>
          </div>
        </div>
      )}

      <div className="cards-list">
        {items.map((g) => (
          <GatheringCard
            key={g.id}
            gathering={g}
            onJoin={(id) => {
              setFeedback(null);
              joinMutation.mutate(id);
            }}
            joiningId={joinMutation.isPending ? joinMutation.variables ?? null : null}
            currentUserId={currentUser.id}
            isGuest={currentUser.role === 'guest'}
          />
        ))}
      </div>

      {!isLoading && totalPages > 1 && (
        <div className="pagination-bar">
          <button
            type="button"
            className="btn-outline"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(p - 1, 1))}
          >
            <ChevronLeft size={16} />
            Назад
          </button>
          <span className="disc-meta">
            Страница <b>{page}</b> из <b>{totalPages}</b>
          </span>
          <button
            type="button"
            className="btn-outline"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
          >
            Вперёд
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </section>
  );
}