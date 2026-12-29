import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface PopconfirmProps {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  disabled?: boolean;
  onConfirm: () => void;
  children: React.ReactElement<{ onClick?: (e: React.MouseEvent) => void; disabled?: boolean }>;
}

export const Popconfirm: React.FC<PopconfirmProps> = ({
  title,
  description,
  confirmLabel = 'Xóa',
  cancelLabel = 'Hủy',
  disabled = false,
  onConfirm,
  children,
}) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top?: number; bottom?: number }>({ left: 12, top: 12 });
  const triggerRef = useRef<HTMLSpanElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const updatePos = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const width = 248;
    const left = Math.min(Math.max(12, rect.right - width), window.innerWidth - width - 12);
    const placeBelow = rect.top < 120;
    if (placeBelow) {
      setPos({ left, top: rect.bottom + 8 });
    } else {
      setPos({ left, bottom: window.innerHeight - rect.top + 8 });
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePos();
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current && !triggerRef.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    let rafId: number | null = null;
    const scheduleUpdatePos = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        updatePos();
      });
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('scroll', scheduleUpdatePos, { capture: true, passive: true });
    window.addEventListener('resize', scheduleUpdatePos, { passive: true });
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('scroll', scheduleUpdatePos, true);
      window.removeEventListener('resize', scheduleUpdatePos);
    };
  }, [open, updatePos]);

  const handleTriggerClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled) return;
    setOpen((prev) => !prev);
  };

  return (
    <span ref={triggerRef} className="inline-flex">
      {React.cloneElement(children, { onClick: handleTriggerClick, disabled })}
      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="alertdialog"
            aria-modal="true"
            aria-label={title}
            onClick={(e) => e.stopPropagation()}
            style={{ position: 'fixed', left: pos.left, top: pos.top, bottom: pos.bottom, zIndex: 10050 }}
            className="w-[248px] rounded-xl bg-[var(--surface-container-high)] border border-[var(--border-subtle)] shadow-2xl p-3 space-y-2.5 text-[var(--text-primary)] animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="space-y-1">
              <p className="text-xs font-medium leading-snug [overflow-wrap:anywhere]">{title}</p>
              {description && (
                <p className="text-[11px] text-[var(--text-secondary)] leading-snug">{description}</p>
              )}
            </div>
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                autoFocus
                onClick={() => setOpen(false)}
                className="h-7 px-2.5 rounded-lg border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-container)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--google-blue)]"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onConfirm();
                }}
                className="h-7 px-2.5 rounded-lg bg-red-500 hover:bg-red-600 text-white text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
              >
                {confirmLabel}
              </button>
            </div>
          </div>,
          document.body
        )}
    </span>
  );
};
