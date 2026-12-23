import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

const HOST_QUICK_REASONS = [
  { label: 'Bận lịch đột xuất', value: 'Bận lịch họp đột xuất' },
  { label: 'Dời khung giờ khác', value: 'Cần dời sang khung giờ khác' },
  { label: 'Không thể tham dự', value: 'Không thể tham dự cuộc hẹn này' },
];

export interface CancelBookingModalProps {
  open: boolean;
  clientName: string;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<boolean>;
}

export const CancelBookingModal: React.FC<CancelBookingModalProps> = ({
  open,
  clientName,
  onClose,
  onConfirm,
}) => {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => textareaRef.current?.focus(), 0);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !pending) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, pending, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      setError('Vui lòng nhập lý do hủy (tối thiểu 3 ký tự).');
      return;
    }
    setError('');
    setPending(true);
    const ok = await onConfirm(trimmed);
    setPending(false);
    if (ok) {
      setReason('');
      onClose();
    } else {
      setError('Không thể hủy lịch hẹn lúc này. Vui lòng xem chi tiết lỗi và thử lại.');
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[10001] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-booking-modal-title"
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget && !pending) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-[var(--surface-container)] border border-[var(--border-subtle)] rounded-2xl p-5 shadow-2xl space-y-4 text-[var(--text-primary)]"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 id="cancel-booking-modal-title" className="text-base font-semibold">
              Xác nhận hủy lịch hẹn
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              Khách hàng <strong>{clientName}</strong> sẽ nhận email thông báo hủy.
            </p>
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={onClose}
            aria-label="Đóng"
            className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--surface-container-highest)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <label htmlFor="host-cancel-reason" className="block text-xs font-medium text-[var(--text-secondary)]">
            Lý do hủy <span className="text-[var(--google-rose)]">*</span>
          </label>
          <div className="flex flex-wrap gap-1.5">
            {HOST_QUICK_REASONS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => {
                  setReason(chip.value);
                  if (error) setError('');
                }}
                className="cursor-pointer px-2.5 py-1 rounded-full text-xs bg-[var(--surface-container-high)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                {chip.label}
              </button>
            ))}
          </div>
          <textarea
            ref={textareaRef}
            id="host-cancel-reason"
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError('');
            }}
            placeholder="Nhập lý do hủy gửi tới khách hàng..."
            className="w-full bg-[var(--surface-container-high)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--google-blue)] resize-none"
          />
          {error && (
            <p role="alert" className="text-xs text-[var(--google-rose)]">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={pending}
            onClick={onClose}
            className="cursor-pointer px-3.5 py-2 rounded-lg bg-[var(--surface-container-high)] hover:bg-[var(--surface-container-highest)] text-xs font-medium text-[var(--text-primary)]"
          >
            Giữ lại
          </button>
          <button
            type="submit"
            disabled={pending}
            className="cursor-pointer px-4 py-2 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold disabled:opacity-60"
          >
            {pending ? 'Đang hủy…' : 'Xác nhận hủy & gửi email'}
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
};
