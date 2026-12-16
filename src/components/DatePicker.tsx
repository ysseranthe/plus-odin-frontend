import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

function parseIsoDate(iso: string): Date | null {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(y, m - 1, d);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function formatIsoDate(dt: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

interface Props {
  value: string; // 'YYYY-MM-DD' или ''
  onChange: (nextIso: string) => void;
  align?: 'left' | 'right';
}

export function DatePicker({ value, onChange, align = 'left' }: Props) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const selectedDate = useMemo(() => parseIsoDate(value), [value]);
  const today = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const [viewMonth, setViewMonth] = useState<Date>(() => {
    const base = selectedDate ?? today;
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  useEffect(() => {
    if (selectedDate) {
      setViewMonth(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
    }
  }, [selectedDate]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const daysGrid = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7; // 0 = Пн
    const startCell = new Date(year, month, 1 - firstWeekday);

    return Array.from({ length: 42 }, (_, idx) => {
      const date = new Date(startCell.getFullYear(), startCell.getMonth(), startCell.getDate() + idx);
      return {
        date,
        iso: formatIsoDate(date),
        inMonth: date.getMonth() === month,
        isToday: isSameDay(date, today),
        isSelected: selectedDate ? isSameDay(date, selectedDate) : false,
      };
    });
  }, [viewMonth, today, selectedDate]);

  const monthTitle = useMemo(() => {
    const raw = viewMonth.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }, [viewMonth]);

  const formattedTriggerLabel = selectedDate
    ? selectedDate.toLocaleDateString('ru-RU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : 'Выберите дату';

  function shiftMonth(delta: number) {
    setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  }

  return (
    <div className="dropdown-wrap picker-full" ref={wrapRef}>
      <button
        type="button"
        className={`picker-trigger ${open ? 'open' : ''}`}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="picker-trigger-left">
          <CalendarIcon size={15} className="picker-muted-icon" />
          <span className={selectedDate ? '' : 'picker-placeholder'}>
            {formattedTriggerLabel}
          </span>
        </span>

        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {selectedDate && (
            <span
              role="button"
              tabIndex={0}
              className="picker-clear-inline"
              title="Сбросить дату"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation();
                  onChange('');
                }
              }}
            >
              <X size={13} />
            </span>
          )}
          <ChevronDown
            size={15}
            className="picker-muted-icon"
            style={{
              transform: open ? 'rotate(180deg)' : 'none',
              transition: 'transform 0.15s ease',
            }}
          />
        </span>
      </button>

      {open && (
        <div className={`dropdown-menu calendar-popover ${align === 'right' ? 'align-right' : ''}`}>
          <div className="cal-header">
            <button
              type="button"
              className="cal-nav-btn"
              aria-label="Предыдущий месяц"
              onClick={() => shiftMonth(-1)}
            >
              <ChevronLeft size={16} />
            </button>
            <div className="cal-month-label">{monthTitle}</div>
            <button
              type="button"
              className="cal-nav-btn"
              aria-label="Следующий месяц"
              onClick={() => shiftMonth(1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="cal-weekdays">
            {WEEKDAYS.map((wd) => (
              <div key={wd} className="cal-weekday">
                {wd}
              </div>
            ))}
          </div>

          <div className="cal-grid">
            {daysGrid.map((cell) => {
              const cls = [
                'cal-day',
                cell.inMonth ? '' : 'outside',
                cell.isToday ? 'today' : '',
                cell.isSelected ? 'selected' : '',
              ]
                .filter(Boolean)
                .join(' ');

              return (
                <button
                  key={cell.iso}
                  type="button"
                  className={cls}
                  onClick={() => {
                    onChange(cell.iso);
                    setOpen(false);
                  }}
                >
                  <span>{cell.date.getDate()}</span>
                </button>
              );
            })}
          </div>

          <div className="cal-footer">
            <button
              type="button"
              className="cal-link-btn"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
            >
              Очистить
            </button>
            <button
              type="button"
              className="cal-link-btn strong"
              onClick={() => {
                onChange(formatIsoDate(today));
                setViewMonth(new Date(today.getFullYear(), today.getMonth(), 1));
                setOpen(false);
              }}
            >
              Сегодня
            </button>
          </div>
        </div>
      )}
    </div>
  );
}