import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Clock, Minus, Plus } from 'lucide-react';
import { api } from '../api';
import { DatePicker } from '../components/DatePicker';
import { DisciplineIcon } from '../components/DisciplineIcon';
import { LocationMap } from '../components/LocationMap';
import { PlaceAutocomplete } from '../components/PlaceAutocomplete';
import { useApp } from '../context/AppContext';
import {
  DISCIPLINES,
  DISCIPLINE_IMAGES,
  DISCIPLINE_RANKS,
  type GatheringCategory,
} from '../types';
import { formatUserError } from '../utils/formatUserError';

const DRAFT_KEY_PREFIX = 'plus_odin_create_draft_v2';
const QUICK_TIMES = ['18:00', '19:00', '20:00', '21:00', '22:00'];
const QUICK_SLOTS = [1, 2, 3, 4, 5];

function getDraftStorageKey(scopeKey: string) {
  return `${DRAFT_KEY_PREFIX}:${scopeKey}`;
}

function defaultDateIso() {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function CreateGatheringPage() {
  const { category, setCategory, currentUser, userScopeKey, city, addNotification } = useApp();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const isGuest = currentUser.role === 'guest' || !currentUser.id;
  const draftKey = getDraftStorageKey(userScopeKey);

  const [formCategory, setFormCategory] = useState<GatheringCategory>(category);
  const [discipline, setDiscipline] = useState<string>(DISCIPLINES[category][0]);
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState(defaultDateIso);
  const [startTime, setStartTime] = useState('20:00');
  const [locationText, setLocationText] = useState('');
  const [debouncedLocation, setDebouncedLocation] = useState('');
  const [voiceChatUrl, setVoiceChatUrl] = useState('');
  const [capacity, setCapacity] = useState(2);
  const [selectedRank, setSelectedRank] = useState<string>(
    DISCIPLINE_RANKS[DISCIPLINES[category][0]]?.[0] ?? '',
  );
  const [rankNote, setRankNote] = useState('');
  const [description, setDescription] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    setErrorText(null);
    const saved = localStorage.getItem(draftKey);
    if (!saved) {
      setTitle('');
      setDescription('');
      setLocationText('');
      setDebouncedLocation('');
      return;
    }
    try {
      const parsed = JSON.parse(saved);
      setTitle(parsed.title ? String(parsed.title).slice(0, 120) : '');
      setDescription(parsed.description ? String(parsed.description).slice(0, 1000) : '');
      const restoredLoc = parsed.locationText ? String(parsed.locationText).slice(0, 200) : '';
      setLocationText(restoredLoc);
      setDebouncedLocation(restoredLoc.trim());
    } catch {
      setTitle('');
      setDescription('');
      setLocationText('');
      setDebouncedLocation('');
    }
  }, [draftKey]);

  useEffect(() => {
    try {
      localStorage.setItem(
        draftKey,
        JSON.stringify({ title, description, locationText }),
      );
    } catch {
      // ignore storage errors
    }
  }, [draftKey, title, description, locationText]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedLocation(locationText.trim());
    }, 350);
    return () => window.clearTimeout(timer);
  }, [locationText]);

  function selectDiscipline(nextDisc: string) {
    setErrorText(null);
    setDiscipline(nextDisc);
    const presets = DISCIPLINE_RANKS[nextDisc] ?? [];
    setSelectedRank(presets[0] ?? '');
    setRankNote('');
  }

  function switchFormCategory(next: GatheringCategory) {
    setErrorText(null);
    setFormCategory(next);
    setCategory(next);
    const firstDisc = DISCIPLINES[next][0];
    selectDiscipline(firstDisc);
  }

  const createMutation = useMutation({
    mutationFn: () => {
      const trimmedLocation = locationText.trim().slice(0, 200);
      const finalLocation =
        formCategory === 'sport'
          ? (trimmedLocation || (city ? `${city}, площадка` : undefined))?.slice(0, 200)
          : undefined;

      const baseRank = selectedRank === 'Любой уровень' ? '' : selectedRank;
      const extra = rankNote.trim();
      const finalRank = [baseRank, extra].filter(Boolean).join(' • ').slice(0, 60) || undefined;

      const parsedDate = new Date(`${startDate}T${startTime || '20:00'}`);
      if (Number.isNaN(parsedDate.getTime())) {
        throw new Error('Некорректная дата или время начала.');
      }

      return api.createGathering({
        category: formCategory,
        discipline: discipline.slice(0, 50),
        title: title.trim().slice(0, 120),
        starts_at: parsedDate.toISOString(),
        capacity: Number(capacity),
        location_text: finalLocation,
        voice_chat_url:
          formCategory === 'esports' && voiceChatUrl.trim()
            ? voiceChatUrl.trim().slice(0, 500)
            : undefined,
        required_rank: finalRank,
        description: description.trim().slice(0, 1000) || undefined,
      });
    },
    onSuccess: (created) => {
      try {
        localStorage.removeItem(draftKey);
      } catch {
        // ignore storage errors
      }
      queryClient.invalidateQueries({ queryKey: ['gatherings'] });
      addNotification({
        kind: 'event',
        category: created.category,
        title: 'Событие опубликовано',
        text: `Создан сбор «${created.title}»`,
        href: `/gatherings/${created.id}`,
      });
      navigate(`/gatherings/${created.id}`);
    },
    onError: (err) => {
      setErrorText(formatUserError(err, 'Не удалось создать сбор'));
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorText(null);

    if (isGuest) {
      setErrorText('Войдите в аккаунт, чтобы создать сбор.');
      return;
    }
    if (!title.trim() || !startDate || !startTime) {
      setErrorText('Заполните обязательные поля: название события, дату и время начала.');
      return;
    }
    createMutation.mutate();
  }

  const previewImg = DISCIPLINE_IMAGES[discipline] ?? DISCIPLINE_IMAGES.Футбол;
  const rankPresets = DISCIPLINE_RANKS[discipline] ?? [];

  return (
    <section>
      <h1 className="page-title">Создать событие</h1>

      {isGuest && (
        <div
          className="alert alert-error"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}
        >
          <span>Гости могут только просматривать ленту. Войдите в аккаунт, чтобы опубликовать сбор.</span>
          <Link to="/auth" className="btn-primary" style={{ padding: '8px 14px', fontSize: 13 }}>
            Войти
          </Link>
        </div>
      )}

      {errorText && <div className="alert alert-error">{errorText}</div>}

      <form className="panel" onSubmit={handleSubmit}>
        <div
          style={{
            height: 150,
            borderRadius: 16,
            marginBottom: 18,
            backgroundImage: `linear-gradient(90deg, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0.08) 65%), url(${previewImg})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            border: '1px solid var(--border)',
          }}
        />

        <div className="discipline-bar" style={{ marginBottom: 18 }}>
          <button
            type="button"
            className={`disc-pill ${formCategory === 'sport' ? 'active' : ''}`}
            onClick={() => switchFormCategory('sport')}
          >
            Спорт
          </button>
          <button
            type="button"
            className={`disc-pill ${formCategory === 'esports' ? 'active' : ''}`}
            onClick={() => switchFormCategory('esports')}
          >
            Киберспорт
          </button>
          <span style={{ color: 'var(--border)' }}>|</span>
          {DISCIPLINES[formCategory].map((d) => (
            <button
              key={d}
              type="button"
              className={`disc-pill ${discipline === d ? 'active' : ''}`}
              onClick={() => selectDiscipline(d)}
            >
              <DisciplineIcon discipline={d} category={formCategory} size={15} />
              <span>{d}</span>
            </button>
          ))}
        </div>

        <div className="form-grid">
          <div className="field full">
            <label>Название матча *</label>
            <input
              type="text"
              maxLength={120}
              placeholder={
                formCategory === 'sport'
                  ? 'Например: Ищу игроков в футбол 6x6 на сегодня'
                  : `Например: ${discipline} добор +1 в команду`
              }
              value={title}
              onChange={(e) => {
                if (errorText) setErrorText(null);
                setTitle(e.target.value);
              }}
              required
            />
          </div>

          <div className="field">
            <label>Дата начала *</label>
            <DatePicker
              value={startDate}
              onChange={(iso) => {
                if (errorText) setErrorText(null);
                if (iso) setStartDate(iso);
              }}
            />
          </div>

          <div className="field">
            <label>Время начала *</label>
            <div className="time-row">
              <div className="time-input-wrap">
                <Clock size={15} className="picker-muted-icon" />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={5}
                  placeholder="20:00"
                  value={startTime}
                  onChange={(e) => {
                    if (errorText) setErrorText(null);
                    const cleaned = e.target.value.replace(/[^\d:]/g, '');
                    setStartTime(cleaned);
                  }}
                  onBlur={() => {
                    const match = /^(\d{1,2}):?(\d{2})$/.exec(startTime.trim());
                    if (match) {
                      const hh = Math.min(Number(match[1]), 23);
                      const mm = Math.min(Number(match[2]), 59);
                      setStartTime(`${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`);
                    } else {
                      setStartTime('20:00');
                    }
                  }}
                />
              </div>
              <div className="choice-row">
                {QUICK_TIMES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={`choice-pill ${startTime === t ? 'active' : ''}`}
                    onClick={() => {
                      if (errorText) setErrorText(null);
                      setStartTime(t);
                    }}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="field full">
            <label>Сколько нужно игроков (+N) *</label>
            <div className="slots-picker-row">
              <div className="stepper-box">
                <button
                  type="button"
                  className="stepper-btn"
                  aria-label="Уменьшить количество игроков"
                  disabled={capacity <= 1}
                  onClick={() => setCapacity((c) => Math.max(1, c - 1))}
                >
                  <Minus size={15} />
                </button>
                <input
                  type="number"
                  min={1}
                  max={22}
                  className="stepper-input"
                  value={capacity}
                  onChange={(e) => {
                    const raw = Number(e.target.value);
                    if (!Number.isNaN(raw)) {
                      setCapacity(Math.max(1, Math.min(22, raw)));
                    }
                  }}
                  required
                />
                <button
                  type="button"
                  className="stepper-btn"
                  aria-label="Увеличишить количество игроков"
                  disabled={capacity >= 22}
                  onClick={() => setCapacity((c) => Math.min(22, c + 1))}
                >
                  <Plus size={15} />
                </button>
              </div>

              <div className="choice-row">
                {QUICK_SLOTS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`choice-pill ${capacity === n ? 'active' : ''}`}
                    onClick={() => setCapacity(n)}
                  >
                    +{n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {formCategory === 'sport' ? (
            <div className="field full">
              <label>Город или площадка (поиск по любому городу)</label>
              <PlaceAutocomplete
                city={city}
                value={locationText}
                onChange={(val) => setLocationText(val.slice(0, 200))}
              />
              <span className="disc-meta">
                Можно ввести любой город и адрес (например: «Казань, парк Горького») или кликнуть прямо на карте, чтобы поставить метку. Если оставить пустым — подставится {city}.
              </span>
              <div style={{ marginTop: 8 }}>
                <LocationMap
                  locationText={debouncedLocation}
                  city={city}
                  selectable
                  onSelectLocation={(pickedAddress) => {
                    setDebouncedLocation(pickedAddress);
                    setLocationText(pickedAddress);
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="field full">
              <label>Ссылка на Discord / голосовой чат</label>
              <input
                type="url"
                maxLength={500}
                placeholder="https://discord.gg/plusodin"
                value={voiceChatUrl}
                onChange={(e) => setVoiceChatUrl(e.target.value)}
              />
            </div>
          )}

          <div className="field full">
            <label>
              {formCategory === 'esports'
                ? `Требуемый ранг в ${discipline}`
                : `Уровень подготовки (${discipline})`}
            </label>
            <div className="choice-row" style={{ marginBottom: 8 }}>
              {rankPresets.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`choice-pill ${selectedRank === r ? 'active' : ''}`}
                  onClick={() => setSelectedRank(selectedRank === r ? '' : r)}
                >
                  {r}
                </button>
              ))}
            </div>
            <input
              type="text"
              maxLength={60}
              placeholder={
                formCategory === 'esports'
                  ? 'Уточнение при необходимости (например: от 2200 Elo, роль саппорт)'
                  : 'Уточнение при необходимости (например: вратарь, играем в манишках)'
              }
              value={rankNote}
              onChange={(e) => setRankNote(e.target.value)}
            />
          </div>

          <div className="field full">
            <label>Описание (необязательно)</label>
            <textarea
              rows={3}
              maxLength={1000}
              placeholder="Расскажите подробнее о формате игры, инвентаре или требованиях..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
        </div>

        <div style={{ marginTop: 18 }}>
          <button
            type="submit"
            className="btn-primary"
            style={{ width: '100%' }}
            disabled={createMutation.isPending || isGuest}
          >
            <Plus size={18} />
            {createMutation.isPending ? 'Публикация...' : 'Создать событие'}
          </button>
        </div>
      </form>
    </section>
  );
}