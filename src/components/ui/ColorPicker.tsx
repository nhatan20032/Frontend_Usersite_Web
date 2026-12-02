import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HexColorPicker } from 'react-colorful';

export interface ColorPickerProps {
  value: string;
  onChange: (color: string) => void;
  title?: string;
  className?: string;
  children?: React.ReactNode;
}

export const ColorPicker: React.FC<ColorPickerProps> = ({
  value,
  onChange,
  title,
  className = '',
  children,
}) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<React.CSSProperties>({});
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const updatePos = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const width = 216;
    const left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8);
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const top = spaceBelow >= 240 ? rect.bottom + 6 : Math.max(8, rect.top - 246);
    setPos({ position: 'fixed', top, left, width, zIndex: 10000 });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePos();
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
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

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        title={title}
        onClick={() => setOpen((prev) => !prev)}
        className={className}
      >
        {children}
      </button>

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            style={pos}
            className="rounded-xl bg-[var(--surface-container)] border border-[var(--border-subtle)] shadow-2xl p-3 space-y-2.5"
          >
            <HexColorPicker
              color={value}
              onChange={onChange}
              style={{ width: '100%', height: 150 }}
            />
            <div className="flex items-center gap-2">
              <span
                className="w-5 h-5 rounded-md border border-[var(--border-subtle)] shrink-0"
                style={{ backgroundColor: value }}
              />
              <input
                type="text"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                maxLength={7}
                className="w-full px-2 py-1 text-xs font-mono rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--google-blue)]"
              />
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
