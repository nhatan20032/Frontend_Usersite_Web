import React, { useEffect, useState } from 'react';
import { CalendarClock, CalendarCheck, Copy, ExternalLink, Pencil, X, Mail, Phone, Clock } from 'lucide-react';
import type { AvailabilitySettingDto, BookingDto, DailyAvailabilitySlotDto } from '../../api/appointmentApi';
import { useApp } from '../../context/AppContext';
import { BookingStatus } from '../../constants/enums';
import { CancelBookingModal } from '../appointments/CancelBookingModal';

export type AppointmentPopoverTarget =
  | { kind: 'availability'; slot: DailyAvailabilitySlotDto; settings: AvailabilitySettingDto; x: number; y: number }
  | { kind: 'booking'; booking: BookingDto; x: number; y: number };

export const AppointmentPopover: React.FC<{
  target: AppointmentPopoverTarget | null;
  onClose: () => void;
}> = ({ target, onClose }) => {
  const { openModal, showToast, updateBookingStatus, cancelBooking } = useApp();
  const [cancelTarget, setCancelTarget] = useState<BookingDto | null>(null);

  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !cancelTarget) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, cancelTarget, onClose]);

  if (!target) return null;

  const left = Math.min(Math.max(12, target.x + 8), window.innerWidth - 336);
  const top = Math.min(Math.max(12, target.y), window.innerHeight - 280);

  return (
    <div className="fixed inset-0 z-50" onClick={() => { if (!cancelTarget) onClose(); }}>
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        style={{ left, top }}
        className="fixed w-[320px] rounded-2xl bg-[var(--surface-container-high)] border border-[var(--border-subtle)] shadow-2xl p-4 text-[var(--text-primary)] space-y-3 animate-in fade-in zoom-in-95 duration-150"
      >
        {target.kind === 'availability' ? (
          <>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#8AB4F8]/15 border border-[#8AB4F8]/30 grid place-items-center text-[#8AB4F8] shrink-0">
                  <CalendarClock className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold truncate">
                    {target.settings.title || 'Lịch hẹn đặt trước'}
                  </h4>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {target.slot.dayName} · {target.slot.startTime} – {target.slot.endTime}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng"
                className="w-7 h-7 rounded-full grid place-items-center text-[var(--text-secondary)] hover:bg-[#3c4043] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
              <Clock className="w-3.5 h-3.5 text-[#8AB4F8]" />
              <span>Mỗi cuộc hẹn {target.settings.defaultDurationMinutes} phút · {target.settings.timezone}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-grid)]">
              {target.settings.publicBookingUrl && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(target.settings.publicBookingUrl!);
                      showToast('Đã sao chép', 'Đã sao chép đường liên kết đặt lịch.', 'info');
                    }}
                    className="h-8 px-3 rounded-full bg-[#8AB4F8] hover:bg-[#aecbfa] text-[#202124] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Sao chép link
                  </button>
                  <a
                    href={`/book/${encodeURIComponent(target.settings.bookingSlug)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="h-8 px-3 rounded-full bg-[#303134] hover:bg-[#3c4043] text-[#e8eaed] text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Mở trang đặt lịch
                  </a>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  openModal('appointment-schedule');
                }}
                className="h-8 px-3 rounded-full bg-[#303134] hover:bg-[#3c4043] text-[#e8eaed] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                Chỉnh sửa
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#0D9488]/20 border border-[#0D9488]/40 grid place-items-center text-[#2DD4BF] shrink-0">
                  <CalendarCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold truncate">{target.booking.clientName}</h4>
                  <p className="text-xs text-[var(--text-secondary)] truncate">
                    {target.booking.topic || 'Cuộc hẹn đã đặt'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng"
                className="w-7 h-7 rounded-full grid place-items-center text-[var(--text-secondary)] hover:bg-[#3c4043] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5 text-xs text-[var(--text-secondary)]">
              <div className="flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-[#2DD4BF]" />
                <span>
                  {new Date(target.booking.meetingTime).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' })} · {target.booking.durationMinutes} phút
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-[#2DD4BF]" />
                <span className="truncate">{target.booking.clientEmail}</span>
              </div>
              {target.booking.clientPhone && (
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-[#2DD4BF]" />
                  <span>{target.booking.clientPhone}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[var(--border-grid)]">
              <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                target.booking.status === 'CONFIRMED' ? 'bg-[#0D9488]/20 text-[#2DD4BF]' :
                target.booking.status === 'CANCELLED' ? 'bg-[#f28b82]/20 text-[#f28b82]' :
                'bg-[#FDD663]/20 text-[#FDD663]'
              }`}>
                {target.booking.status}
              </span>
              {target.booking.status !== 'CANCELLED' && (
                <div className="flex items-center gap-1.5">
                  {target.booking.status === BookingStatus.PENDING && (
                    <button
                      type="button"
                      onClick={async () => {
                        await updateBookingStatus(target.booking.id, BookingStatus.CONFIRMED);
                        onClose();
                      }}
                      className="h-7 px-2.5 rounded-full bg-[#0D9488] hover:bg-[#0f766e] text-white text-xs font-medium cursor-pointer"
                    >
                      Xác nhận
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setCancelTarget(target.booking)}
                    className="h-7 px-2.5 rounded-full bg-[#f28b82]/15 hover:bg-[#f28b82]/25 text-[#f28b82] text-xs font-medium cursor-pointer"
                  >
                    Hủy hẹn
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>
      <CancelBookingModal
        open={cancelTarget !== null}
        clientName={cancelTarget?.clientName ?? ''}
        onClose={() => setCancelTarget(null)}
        onConfirm={async (reason) => {
          if (!cancelTarget) return false;
          const ok = await cancelBooking(cancelTarget.id, reason);
          if (ok) onClose();
          return ok;
        }}
      />
    </div>
  );
};
