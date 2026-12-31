import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Clock,
  Globe,
  Calendar,
  CalendarOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { apiClient } from '../../api/apiClient';
import { getAssetUrl } from '../../config/apiConfig';
import { useAuth } from '../../context/AuthContext';
import { DateTimePicker } from '../ui/DateTimePicker';

type AvailabilitySlot = {
  dayName: string;
  startTime: string;
  endTime: string;
};

type Availability = {
  title?: string;
  hostName: string;
  timezone: string;
  durationMinutes: number;
  availableSlots: AvailabilitySlot[];
};

export interface BookFriendAppointmentModalProps {
  contact: {
    id: string;
    name: string;
    email: string;
    avatarBg?: string;
    avatarUrl?: string;
    bookingSlug?: string | null;
  } | null;
  onClose: () => void;
}

export const BookFriendAppointmentModal: React.FC<BookFriendAppointmentModalProps> = ({
  contact,
  onClose,
}) => {
  const { currentUser } = useAuth();
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [time, setTime] = useState('');
  const [topic, setTopic] = useState('');
  const [pending, setPending] = useState(false);
  const [bookingId, setBookingId] = useState('');
  const [emailSent, setEmailSent] = useState<boolean | null>(null);

  useEffect(() => {
    if (!contact) return;
    setAvailability(null);
    setLoadError('');
    setSubmitError('');
    setTime('');
    setTopic('');
    setBookingId('');
    setEmailSent(null);
    setPending(false);
    setName(currentUser?.name || '');
    setEmail(currentUser?.email || '');

    if (!contact.bookingSlug) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    apiClient
      .get<Availability>(`/user/appointments/public/${encodeURIComponent(contact.bookingSlug)}`)
      .then((data) => {
        if (active) setAvailability(data);
      })
      .catch((e: Error) => {
        if (active) setLoadError(e.message || 'Không tải được khung giờ rảnh.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [contact, currentUser?.name, currentUser?.email]);

  useEffect(() => {
    if (!contact) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !pending) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [contact, pending, onClose]);

  if (!contact) return null;

  const initials = (contact.name || 'U')
    .trim()
    .split(/\s+/)
    .slice(-1)[0]
    .substring(0, 2)
    .toUpperCase();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contact.bookingSlug || !availability || pending) return;
    if (!time) {
      setSubmitError('Vui lòng chọn thời gian cuộc hẹn.');
      return;
    }
    setPending(true);
    setSubmitError('');
    try {
      const result = await apiClient.post<{ bookingId: string; emailSent?: boolean }>(
        `/user/appointments/public/${encodeURIComponent(contact.bookingSlug)}/book`,
        {
          clientName: name.trim(),
          clientEmail: email.trim(),
          meetingTime: new Date(time).toISOString(),
          durationMinutes: availability.durationMinutes,
          topic: topic.trim(),
        }
      );
      setBookingId(result.bookingId);
      setEmailSent(result.emailSent ?? null);
    } catch (e) {
      setSubmitError((e as Error).message || 'Không thể đặt lịch hẹn. Vui lòng thử lại.');
    } finally {
      setPending(false);
    }
  };

  const inputClass =
    'w-full bg-[var(--surface-container-high)] border border-[var(--border-subtle)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--google-blue)] focus:border-transparent transition-colors';

  const modal = (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !pending) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-friend-modal-title"
    >
      <div className="w-full max-w-lg bg-[var(--surface-container)] border border-[var(--border-grid)] rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--border-grid)] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center text-white text-xs font-semibold shrink-0 overflow-hidden"
              style={{ backgroundColor: contact.avatarBg || '#1A73E8' }}
            >
              {contact.avatarUrl ? (
                <img
                  src={getAssetUrl(contact.avatarUrl)}
                  alt={contact.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                initials
              )}
            </div>
            <div className="min-w-0">
              <h2
                id="book-friend-modal-title"
                className="text-base font-semibold text-[var(--text-primary)] truncate"
              >
                Đặt lịch hẹn với {contact.name}
              </h2>
              <p className="text-xs text-[var(--text-secondary)] truncate">
                {availability?.title || contact.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={onClose}
            aria-label="Đóng"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-container-high)] transition-colors cursor-pointer disabled:opacity-40"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-5">
          {!contact.bookingSlug ? (
            <div className="py-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[var(--surface-container-high)] border border-[var(--border-subtle)] flex items-center justify-center mx-auto text-[var(--text-muted)]">
                <CalendarOff className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Chưa có khung giờ rảnh
                </p>
                <p className="text-xs text-[var(--text-secondary)] max-w-xs mx-auto">
                  {contact.name} chưa thiết lập khung giờ rảnh để nhận lịch hẹn. Hãy nhắc họ bật lịch hẹn trong tài khoản của mình.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="mt-2 px-4 py-2 rounded-lg border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-container-high)] transition-colors cursor-pointer"
              >
                Đóng
              </button>
            </div>
          ) : loading ? (
            <div className="py-10 flex flex-col items-center justify-center gap-3 text-[var(--text-secondary)]">
              <Loader2 className="w-6 h-6 animate-spin text-[var(--google-blue)]" aria-hidden="true" />
              <span className="text-xs">Đang tải khung giờ rảnh của {contact.name}…</span>
            </div>
          ) : loadError ? (
            <div className="space-y-4">
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3 rounded-lg bg-[var(--google-rose)]/15 border border-[var(--google-rose)]/30 text-xs text-[var(--google-rose)]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{loadError}</span>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-container-high)] cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          ) : bookingId ? (
            <div
              role="status"
              className="p-5 bg-[var(--google-green)]/10 border border-[var(--google-green)]/30 rounded-xl space-y-3 text-center"
            >
              <CheckCircle2 className="w-11 h-11 text-[#81C995] mx-auto" aria-hidden="true" />
              <h3 className="text-base font-semibold text-[var(--text-primary)]">
                Đặt lịch thành công!
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Mã xác nhận lịch hẹn của bạn:
              </p>
              <div className="font-mono text-sm font-bold bg-[var(--surface-container-high)] border border-[var(--border-subtle)] py-1.5 px-3.5 rounded-lg inline-block text-[var(--google-blue)] select-all">
                {bookingId}
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                {emailSent === false
                  ? 'Lịch hẹn đã được ghi nhận, nhưng hệ thống chưa gửi được email xác nhận lúc này. Vui lòng lưu lại mã xác nhận ở trên.'
                  : `Thông tin chi tiết đã được gửi đến ${email}.`}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-2 px-5 py-2 rounded-lg bg-[var(--google-blue-primary)] hover:opacity-90 text-white text-xs font-medium cursor-pointer"
              >
                Hoàn tất
              </button>
            </div>
          ) : availability ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Metadata Badges */}
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1.5 bg-[var(--surface-container-high)] px-2.5 py-1 rounded-full border border-[var(--border-subtle)]">
                  <Clock className="w-3.5 h-3.5 text-[var(--google-blue)]" aria-hidden="true" />
                  <span>{availability.durationMinutes} phút</span>
                </span>
                <span className="inline-flex items-center gap-1.5 bg-[var(--surface-container-high)] px-2.5 py-1 rounded-full border border-[var(--border-subtle)]">
                  <Globe className="w-3.5 h-3.5 text-[#81C995]" aria-hidden="true" />
                  <span>Múi giờ: {availability.timezone}</span>
                </span>
              </div>

              {/* Friend's Available Slots */}
              <div className="space-y-2">
                <span className="text-xs font-medium text-[var(--text-secondary)] block">
                  Khung giờ rảnh của {contact.name}:
                </span>
                {availability.availableSlots.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {availability.availableSlots.map((slot, i) => (
                      <span
                        key={`${slot.dayName}-${slot.startTime}-${i}`}
                        className="text-xs font-mono bg-[var(--surface-container-high)] border border-[var(--border-subtle)] text-[var(--text-primary)] px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-[#81C995]" aria-hidden="true" />
                        <span>
                          {slot.dayName}: {slot.startTime} – {slot.endTime}
                        </span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)] bg-[var(--surface-container-high)] border border-[var(--border-subtle)] rounded-lg p-3">
                    Hiện {contact.name} chưa mở khung giờ rảnh nào trong tuần.
                  </p>
                )}
              </div>

              {submitError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3 rounded-lg bg-[var(--google-rose)]/15 border border-[var(--google-rose)]/30 text-xs text-[var(--google-rose)]"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{submitError}</span>
                </div>
              )}

              {/* Time */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--text-secondary)]">
                  Thời gian cuộc hẹn (theo giờ thiết bị của bạn) *
                </label>
                <DateTimePicker
                  required
                  value={time}
                  onChange={setTime}
                  className={inputClass}
                />
              </div>

              {/* Topic */}
              <div className="space-y-1.5">
                <label
                  htmlFor="book-friend-topic"
                  className="block text-xs font-medium text-[var(--text-secondary)]"
                >
                  Chủ đề trao đổi
                </label>
                <input
                  id="book-friend-topic"
                  maxLength={250}
                  placeholder="VD: Trao đổi tiến độ công việc..."
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className={inputClass}
                />
              </div>

              {/* Client Info (pre-filled) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="book-friend-name"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Tên của bạn *
                  </label>
                  <input
                    id="book-friend-name"
                    required
                    maxLength={150}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="book-friend-email"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Email liên hệ *
                  </label>
                  <input
                    id="book-friend-email"
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-grid)]">
                <button
                  type="button"
                  disabled={pending}
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-container-high)] transition-colors cursor-pointer disabled:opacity-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={pending || availability.availableSlots.length === 0}
                  className="px-4 py-2 rounded-lg bg-[var(--google-blue-primary)] hover:opacity-90 text-white text-xs font-medium transition-colors disabled:opacity-50 cursor-pointer inline-flex items-center gap-2"
                >
                  {pending ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Calendar className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{pending ? 'Đang đặt lịch…' : 'Xác nhận đặt lịch hẹn'}</span>
                </button>
              </div>
            </form>
          ) : null}
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
};
