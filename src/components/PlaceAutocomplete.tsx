import { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin } from 'lucide-react';

interface NominatimPlace {
  place_id: number;
  display_name: string;
}

interface Props {
  city: string;
  value: string;
  onChange: (next: string) => void;
}

export function PlaceAutocomplete({ city, value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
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
    const trimmed = value.trim();
    if (!open || trimmed.length < 3) {
      setSuggestions([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const hasComma = trimmed.includes(',');
        const searchQuery = hasComma ? trimmed : `${city}, ${trimmed}`;
        const url =
          `https://nominatim.openstreetmap.org/search?format=json&accept-language=ru` +
          `&countrycodes=ru&limit=6&q=${encodeURIComponent(searchQuery)}`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) return;
        const data: NominatimPlace[] = await res.json();

        const formatted = data.map((item) =>
          item.display_name
            .split(',')
            .slice(0, 3)
            .map((part) => part.trim())
            .join(', '),
        );
        setSuggestions(Array.from(new Set(formatted)));
      } catch {
        // ignore abort/network error
      } finally {
        setLoading(false);
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, city, open]);

  return (
    <div className="dropdown-wrap picker-full" ref={wrapRef}>
      <div className="input-with-icon" style={{ width: '100%' }}>
        <input
          type="text"
          style={{ width: '100%' }}
          placeholder={`${city}, парк или адрес площадки`}
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
        />
        {loading && <Loader2 size={15} className="input-loader spin" />}
      </div>

      {open && suggestions.length > 0 && (
        <div className="dropdown-menu" style={{ width: '100%' }}>
          <div className="dropdown-list">
            {suggestions.map((place) => (
              <button
                key={place}
                type="button"
                className="dropdown-item"
                onClick={() => {
                  onChange(place);
                  setOpen(false);
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <MapPin size={14} style={{ flexShrink: 0 }} />
                  <span className="dropdown-item-title">{place}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}