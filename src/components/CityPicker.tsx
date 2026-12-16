import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Loader2, MapPin, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';

const POPULAR_CITIES = [
  'Москва',
  'Санкт-Петербург',
  'Казань',
  'Новосибирск',
  'Екатеринбург',
  'Нижний Новгород',
  'Краснодар',
  'Самара',
  'Ростов-на-Дону',
  'Уфа',
  'Красноярск',
  'Воронеж',
  'Пермь',
  'Сочи',
];

interface NominatimItem {
  name?: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    state?: string;
  };
}

interface CityOption {
  name: string;
  region?: string;
}

interface Props {
  align?: 'left' | 'right';
  variant?: 'header' | 'sidebar';
}

export function CityPicker({ align = 'right', variant = 'header' }: Props) {
  const { city, setCity } = useApp();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [remoteCities, setRemoteCities] = useState<CityOption[]>([]);
  const [loading, setLoading] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!open || trimmed.length < 2) {
      setRemoteCities([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const url =
          `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1` +
          `&accept-language=ru&countrycodes=ru&limit=7&q=${encodeURIComponent(trimmed)}`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return;
        const data: NominatimItem[] = await res.json();

        const seen = new Set<string>();
        const parsed: CityOption[] = [];

        for (const item of data) {
          const name =
            item.address?.city ||
            item.address?.town ||
            item.address?.village ||
            item.name;
          if (!name || seen.has(name.toLowerCase())) continue;
          seen.add(name.toLowerCase());
          parsed.push({ name, region: item.address?.state });
        }

        setRemoteCities(parsed);
      } catch {
        // ignore aborted or network error
      } finally {
        setLoading(false);
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, open]);

  const trimmed = query.trim().toLowerCase();
  const localMatches: CityOption[] = POPULAR_CITIES
    .filter((name) => !trimmed || name.toLowerCase().includes(trimmed))
    .map((name) => ({ name }));

  const options = trimmed.length >= 2 && remoteCities.length > 0 ? remoteCities : localMatches;

  function selectCity(name: string) {
    setCity(name);
    setOpen(false);
    setQuery('');
  }

  return (
    <div className="dropdown-wrap" ref={wrapRef}>
      <button
        type="button"
        className={variant === 'sidebar' ? 'side-btn' : 'city-trigger-btn'}
        style={variant === 'sidebar' ? { width: '100%' } : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        <MapPin size={variant === 'sidebar' ? 18 : 15} />
        <span>{city}</span>
        <ChevronDown
          size={14}
          style={{
            marginLeft: variant === 'sidebar' ? 'auto' : 0,
            transform: open ? 'rotate(180deg)' : 'none',
            transition: 'transform 0.15s',
          }}
        />
      </button>

      {open && (
        <div className={`dropdown-menu ${align === 'right' ? 'align-right' : ''}`}>
          <div className="dropdown-search">
            <Search size={15} />
            <input
              type="text"
              placeholder="Найти любой город..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
            {loading && <Loader2 size={14} className="spin" />}
          </div>

          <div className="dropdown-list">
            {options.length === 0 && !loading && (
              <div className="dropdown-empty">Город не найден</div>
            )}

            {options.map((opt) => {
              const active = opt.name === city;
              return (
                <button
                  key={`${opt.name}-${opt.region ?? ''}`}
                  type="button"
                  className={`dropdown-item ${active ? 'active' : ''}`}
                  onClick={() => selectCity(opt.name)}
                >
                  <div>
                    <div className="dropdown-item-title">{opt.name}</div>
                    {opt.region && opt.region !== opt.name && (
                      <div className="dropdown-item-sub">{opt.region}</div>
                    )}
                  </div>
                  {active && <Check size={15} />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}