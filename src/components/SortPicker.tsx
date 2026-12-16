import { useEffect, useRef, useState } from 'react';
import { ArrowUpDown, Check, ChevronDown } from 'lucide-react';
import type { GatheringSort } from '../types';

const SORT_OPTIONS: Array<{ value: GatheringSort; label: string }> = [
  { value: 'soonest', label: 'Сначала ближайшие' },
  { value: 'newest', label: 'Сначала новые' },
  { value: 'reliability', label: 'По надёжности хоста' },
];

interface Props {
  value: GatheringSort;
  onChange: (next: GatheringSort) => void;
  align?: 'left' | 'right';
}

export function SortPicker({ value, onChange, align = 'right' }: Props) {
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

  const currentLabel = SORT_OPTIONS.find((o) => o.value === value)?.label ?? 'Сортировка';

  return (
    <div className="dropdown-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`sort-trigger-btn ${open ? 'open' : ''}`}
        onClick={() => setOpen((v) => !v)}
      >
        <ArrowUpDown size={14} />
        <span>{currentLabel}</span>
        <ChevronDown
          size={14}
          style={{
            transform: open ? 'rotate(180deg)' : 'none',
            transition: 'transform 0.15s',
          }}
        />
      </button>

      {open && (
        <div className={`dropdown-menu sort-dropdown-menu ${align === 'right' ? 'align-right' : ''}`}>
          <div className="dropdown-list">
            {SORT_OPTIONS.map((opt) => {
              const active = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  className={`dropdown-item ${active ? 'active' : ''}`}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                >
                  <div className="dropdown-item-title">{opt.label}</div>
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