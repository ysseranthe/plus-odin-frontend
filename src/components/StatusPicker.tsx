import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Filter } from 'lucide-react';
import type { GatheringStatus } from '../types';

export type StatusFilterValue = GatheringStatus | '';

const STATUS_ITEMS: Array<{
  value: StatusFilterValue;
  label: string;
  dotColor: string;
}> = [
  { value: '', label: 'Все статусы', dotColor: '#9ca3af' },
  { value: 'open', label: 'Открыт набор', dotColor: '#22c55e' },
  { value: 'full', label: 'Укомплектован', dotColor: '#a855f7' },
  { value: 'completed', label: 'Завершён', dotColor: '#3b82f6' },
  { value: 'cancelled', label: 'Отменён', dotColor: '#ef4444' },
];

interface Props {
  value: StatusFilterValue;
  lockedOpen?: boolean;
  onChange: (next: StatusFilterValue) => void;
  align?: 'left' | 'right';
}

export function StatusPicker({
  value,
  lockedOpen = false,
  onChange,
  align = 'left',
}: Props) {
  const [open, setOpen] = useState(false);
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
    if (lockedOpen) setOpen(false);
  }, [lockedOpen]);

  const effectiveValue: StatusFilterValue = lockedOpen ? 'open' : value;
  const current = STATUS_ITEMS.find((s) => s.value === effectiveValue) ?? STATUS_ITEMS[0];

  return (
    <div className="dropdown-wrap picker-full" ref={wrapRef}>
      <button
        type="button"
        disabled={lockedOpen}
        className={`picker-trigger ${open ? 'open' : ''} ${lockedOpen ? 'disabled' : ''}`}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="picker-trigger-left">
          <Filter size={15} className="picker-muted-icon" />
          <span className="status-dot" style={{ backgroundColor: current.dotColor }} />
          <span>{current.label}</span>
        </span>
        <ChevronDown
          size={15}
          className="picker-muted-icon"
          style={{
            transform: open ? 'rotate(180deg)' : 'none',
            transition: 'transform 0.15s ease',
          }}
        />
      </button>

      {open && !lockedOpen && (
        <div className={`dropdown-menu picker-menu ${align === 'right' ? 'align-right' : ''}`}>
          <div className="dropdown-list">
            {STATUS_ITEMS.map((item) => {
              const active = item.value === effectiveValue;
              return (
                <button
                  key={item.value || 'all'}
                  type="button"
                  className={`dropdown-item ${active ? 'active' : ''}`}
                  onClick={() => {
                    onChange(item.value);
                    setOpen(false);
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="status-dot" style={{ backgroundColor: item.dotColor }} />
                    <span className="dropdown-item-title">{item.label}</span>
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