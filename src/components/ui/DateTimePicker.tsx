import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DayPicker } from 'react-day-picker';
import { format, isValid, parse } from 'date-fns';
import { vi } from 'date-fns/locale';
import { Calendar as CalendarIcon, Clock } from 'lucide-react';
import { Select } from './Select';
import 'react-day-picker/style.css';

export interface DateTimePickerProps {
  value: string; // YYYY-MM-DDTHH:mm
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
  disabled?: boolean;
}

const HOUR_OPTIONS = Array.from({ length: 24 }, (_, i) => {
  const v = String(i).padStart(2, '0');
  return { value: v, label: v };
});

const MINUTE_OPTIONS = Array.from({ length: 60 }, (_, i) => {
  const v = String(i).padStart(2, '0');
  return { value: v, label: v };
});

function parseDateTime(value: string): Date | undefined {
  if (!value) return undefined;
  const parsed = parse(value, "yyyy-MM-dd'T'HH:mm", new Date());
  return isValid(parsed) ? parsed : undefined;
}

export const DateTimePicker: React.FC<DateTimePickerProps> = ({
  value,
  onChange,
  placeholder = 'Chọn ngày & giờ...',
  required = false,
  className = '',
  disabled = false,
}) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<React.CSSProperties>({});
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const selectedDate = parseDateTime(value);
  const [month, setMonth] = useState<Date>(() => selectedDate ?? new Date());
  const currentHour = selectedDate ? format(selectedDate, 'HH') : '09';
  const currentMinute = selectedDate ? format(selectedDate, 'mm') : '00';

  const updatePos = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const width = 308;
    const left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8);
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const top = spaceBelow >= 430 ? rect.bottom + 6 : Math.max(8, rect.top - 436);
    setPos({ position: 'fixed', top, left, width, zIndex: 9999 });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePos();
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      // Do not close if clicking inside a portaled Select dropdown
      if ((e.target as HTMLElement)?.closest?.('[role="listbox"]')) {
        return;
      }
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', updatePos);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', updatePos);
    };
  }, [open, updatePos]);

  const handleDaySelect = (day: Date | undefined) => {
    if (!day) return;
    const datePart = format(day, 'yyyy-MM-dd');
    onChange(`${datePart}T${currentHour}:${currentMinute}`);
  };

  const handleTimeChange = (hour: string, minute: string) => {
    const baseDate = selectedDate ?? new Date();
    onChange(`${format(baseDate, 'yyyy-MM-dd')}T${hour}:${minute}`);
  };

  const handleSelectToday = () => {
    const today = new Date();
    setMonth(today);
    onChange(`${format(today, 'yyyy-MM-dd')}T${currentHour}:${currentMinute}`);
  };

  const handleToggleOpen = () => {
    if (disabled) return;
    setOpen((prev) => {
      const next = !prev;
      if (next && selectedDate) setMonth(selectedDate);
      return next;
    });
  };

  return (
    <div className="relative">
      {required && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          required
          value={value}
          onChange={() => {}}
          className="sr-only"
        />
      )}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={handleToggleOpen}
        className={`flex items-center justify-between gap-2 text-left cursor-pointer ${className}`}
      >
        <span className={selectedDate ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}>
          {selectedDate ? format(selectedDate, 'dd/MM/yyyy HH:mm') : placeholder}
        </span>
        <CalendarIcon className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
      </button>

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            style={pos}
            className="rounded-xl bg-[var(--surface-container)] border border-[var(--border-subtle)] shadow-2xl p-3.5 text-[var(--text-primary)] space-y-3"
          >
            <DayPicker
              mode="single"
              month={month}
              onMonthChange={setMonth}
              selected={selectedDate}
              onSelect={handleDaySelect}
              locale={vi}
              formatters={{
                formatCaption: (m) => `Tháng ${m.getMonth() + 1}, ${m.getFullYear()}`,
              }}
              className="rdp-custom text-xs"
            />
            <div className="pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                <Clock className="w-3.5 h-3.5 text-[var(--google-blue)]" />
                <span>Giờ hẹn</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Select
                  value={currentHour}
                  options={HOUR_OPTIONS}
                  onChange={(h) => handleTimeChange(h, currentMinute)}
                  isMono
                  buttonClassName="px-2.5 py-1 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-container-high)] text-[var(--text-primary)] hover:border-[var(--google-blue)] transition-colors"
                  menuClassName="!z-[10000]"
                />
                <span className="text-xs font-bold text-[var(--text-secondary)]">:</span>
                <Select
                  value={currentMinute}
                  options={MINUTE_OPTIONS}
                  onChange={(m) => handleTimeChange(currentHour, m)}
                  isMono
                  buttonClassName="px-2.5 py-1 text-xs rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-container-high)] text-[var(--text-primary)] hover:border-[var(--google-blue)] transition-colors"
                  menuClassName="!z-[10000]"
                />
              </div>
            </div>
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={handleSelectToday}
                className="cursor-pointer text-xs font-medium text-[var(--google-blue)] hover:underline px-1.5 py-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--google-blue)]"
              >
                Hôm nay
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="cursor-pointer px-3 py-1 rounded-lg bg-[var(--google-blue-primary)] hover:bg-[var(--google-blue-hover)] text-white text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--google-blue)]"
              >
                Xong
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
