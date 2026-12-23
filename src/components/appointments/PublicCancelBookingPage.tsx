import React, { useState } from 'react';
import { AlertTriangle, CalendarX, CheckCircle2, Mail, Bell } from 'lucide-react';
import { appointmentApi } from '../../api/appointmentApi';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const QUICK_REASONS = [
  { label: 'Bận đột xuất', value: 'Bận công việc đột xuất' },
  { label: 'Thay đổi kế hoạch', value: 'Thay đổi kế hoạch cá nhân' },
  { label: 'Đặt nhầm khung giờ', value: 'Đặt nhầm khung giờ, sẽ đặt lại sau' },
  { label: 'Không còn nhu cầu', value: 'Không còn nhu cầu trao đổi' },
];

export const PublicCancelBookingPage: React.FC = () => {
  const [bookingId, setBookingId] = useState('');
  const [reason, setReason] = useState('');
  const [idError, setIdError] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [serverError, setServerError] = useState('');
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{
    bookingId: string;
    reason: string;
    emailSent: boolean;
    notificationSent: boolean;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;

    const trimmedId = bookingId.trim();
    const trimmedReason = reason.trim();
    let valid = true;

    if (!UUID_RE.test(trimmedId)) {
      setIdError('Vui lòng nhập đúng định dạng Mã cuộc hẹn (UUID).');
      valid = false;
    } else {
      setIdError('');
    }

    if (trimmedReason.length < 3) {
      setReasonError('Vui lòng nhập lý do hủy (tối thiểu 3 ký tự).');
      valid = false;
    } else {
      setReasonError('');
    }

    if (!valid) return;

    setPending(true);
    setServerError('');
    try {
      const res = await appointmentApi.publicCancelBooking(trimmedId, trimmedReason);
      setResult({
        bookingId: res.bookingId,
        reason: res.reason,
        emailSent: res.emailSent,
        notificationSent: res.notificationSent,
      });
    } catch (err) {
      setServerError((err as Error).message || 'Không thể hủy cuộc hẹn lúc này.');
    } finally {
      setPending(false);
    }
  };

  return (
    <main className="min-h-screen bg-[var(--surface-canvas)] text-[var(--text-primary)] p-4 sm:p-8 flex items-center justify-center">
      <div className="w-full max-w-xl bg-[var(--surface-container)] border border-[var(--border-grid)] rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6 animate-in fade-in duration-200">
        <div className="border-b border-[var(--border-grid)] pb-5 flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[var(--google-rose)]/15 border border-[var(--google-rose)]/30 flex items-center justify-center text-[var(--google-rose)] shrink-0">
            <CalendarX className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-medium text-[var(--google-rose)]">Quản lý lịch hẹn</span>
            <h1 className="text-xl sm:text-2xl font-semibold text-[var(--text-primary)]">
              Hủy cuộc hẹn đã đặt
            </h1>
          </div>
        </div>

        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3 rounded-lg bg-[var(--google-rose)]/15 border border-[var(--google-rose)]/30 text-xs text-[var(--google-rose)]"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        {result ? (
          <div
            role="status"
            className="p-6 bg-[var(--surface-container-low)] border border-[var(--border-subtle)] rounded-xl space-y-4 text-center"
          >
            <div className="w-12 h-12 rounded-full bg-[var(--google-rose)]/15 text-[var(--google-rose)] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-[var(--text-primary)]">Đã hủy lịch hẹn thành công</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Chủ lịch đã được thông báo hủy kèm lý do của bạn.
              </p>
            </div>

            <div className="text-left bg-[var(--surface-container)] border border-[var(--border-grid)] rounded-xl p-3.5 space-y-2 text-xs">
              <div className="flex justify-between gap-3">
                <span className="text-[var(--text-muted)] shrink-0">Mã cuộc hẹn:</span>
                <span className="font-mono font-semibold text-[var(--google-blue)] break-all text-right">
                  {result.bookingId}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[var(--text-muted)] shrink-0">Lý do:</span>
                <span className="text-[var(--text-primary)] text-right">{result.reason}</span>
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-2 text-xs">
              {result.emailSent && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--google-green)]/15 text-[#81C995]">
                  <Mail className="w-3.5 h-3.5" />
                  <span>Đã gửi email cho chủ lịch</span>
                </span>
              )}
              {result.notificationSent && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--google-green)]/15 text-[#81C995]">
                  <Bell className="w-3.5 h-3.5" />
                  <span>Đã gửi thông báo trên app</span>
                </span>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="cancel-booking-id" className="block text-xs font-medium text-[var(--text-secondary)]">
                Mã cuộc hẹn (Booking ID) <span className="text-[var(--google-rose)]">*</span>
              </label>
              <input
                id="cancel-booking-id"
                type="text"
                value={bookingId}
                onChange={(e) => {
                  setBookingId(e.target.value);
                  if (idError) setIdError('');
                }}
                placeholder="VD: 8816dd73-fe9b-4025-9f09-a8fe6e1a3862"
                className="w-full bg-[var(--surface-container-high)] border border-[var(--border-subtle)] rounded-lg px-3 py-2.5 text-sm font-mono text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--google-blue)] focus:border-transparent transition-colors"
              />
              {idError && (
                <p role="alert" className="text-xs text-[var(--google-rose)]">
                  {idError}
                </p>
              )}
              <p className="text-xs text-[var(--text-muted)]">
                Bạn có thể sao chép mã này trong email xác nhận đặt lịch hẹn.
              </p>
            </div>

            <div className="space-y-2">
              <label htmlFor="cancel-booking-reason" className="block text-xs font-medium text-[var(--text-secondary)]">
                Lý do hủy cuộc hẹn <span className="text-[var(--google-rose)]">*</span>
              </label>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_REASONS.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => {
                      setReason(chip.value);
                      if (reasonError) setReasonError('');
                    }}
                    className="cursor-pointer px-2.5 py-1 rounded-full text-xs bg-[var(--surface-container-high)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--google-blue)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--google-blue)]"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
              <textarea
                id="cancel-booking-reason"
                rows={3}
                maxLength={500}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (reasonError) setReasonError('');
                }}
                placeholder="Nhập lý do để chủ lịch nắm được thông tin..."
                className="w-full bg-[var(--surface-container-high)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--google-blue)] focus:border-transparent transition-colors resize-none"
              />
              <div className="flex items-center justify-between text-xs">
                {reasonError && (
                  <p role="alert" className="text-[var(--google-rose)]">
                    {reasonError}
                  </p>
                )}
                <span className="text-[var(--text-muted)] font-mono ml-auto">{reason.length}/500</span>
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--google-rose)]/10 border border-[var(--google-rose)]/30 text-xs text-[var(--text-secondary)]">
              <AlertTriangle className="w-4 h-4 text-[var(--google-rose)] shrink-0 mt-0.5" />
              <span>
                Hành động này không thể hoàn tác. Chủ lịch sẽ nhận được email và thông báo trên ứng dụng ngay lập tức.
              </span>
            </div>

            <button
              type="submit"
              disabled={pending}
              className="w-full bg-[#dc2626] hover:bg-[#b91c1c] text-white font-medium py-3 px-4 rounded-lg text-sm transition-colors disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--google-blue)]"
            >
              <CalendarX className="w-4 h-4" />
              <span>{pending ? 'Đang xử lý hủy lịch…' : 'Xác nhận hủy lịch hẹn'}</span>
            </button>
          </form>
        )}
      </div>
    </main>
  );
};
