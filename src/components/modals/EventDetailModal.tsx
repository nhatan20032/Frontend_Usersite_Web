import React, { Suspense } from 'react';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { eventApi } from '../../api/eventApi';
import { isRecurringEvent } from '../../api/calendarMapping';
const OsmLocationMap = React.lazy(() =>
  import('../ui/OsmLocationMap').then((m) => ({ default: m.OsmLocationMap }))
);
import { Popconfirm } from '../ui/Popconfirm';
import {
  X,
  Clock,
  Flame,
  MapPin,
  Navigation,
  Bell,
  Trash2,
  Users,
  Lock,
  Globe,
} from 'lucide-react';

const monthNamesVi = [
  'tháng 1', 'tháng 2', 'tháng 3', 'tháng 4',
  'tháng 5', 'tháng 6', 'tháng 7', 'tháng 8',
  'tháng 9', 'tháng 10', 'tháng 11', 'tháng 12',
];

const monthNamesEn = [
  'Jan', 'Feb', 'Mar', 'Apr',
  'May', 'Jun', 'Jul', 'Aug',
  'Sep', 'Oct', 'Nov', 'Dec',
];

const renderDescriptionWithLinks = (text: string) => {
  const parts = text.split(/(https?:\/\/[^\s]+)/g);
  return parts.map((part, idx) =>
    /^https?:\/\//.test(part) ? (
      <a
        key={idx}
        href={part}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[var(--google-blue)] hover:underline break-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--google-blue)] rounded-xs"
      >
        {part}
      </a>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
};

export const EventDetailModal: React.FC = () => {
  const { activeModal, activeEventId, closeModal, eventsData, deleteEvent, openRecurringModal, selectedMonth, respondToEvent, retrySync, showToast } = useApp();
  const { language, t } = useLanguage();
  const [travelMinutes, setTravelMinutes] = React.useState<number>(30);
  const [savingTravelAlert, setSavingTravelAlert] = React.useState(false);

  const monthNames = language === 'vi' ? monthNamesVi : monthNamesEn;

  React.useEffect(() => {
    if (activeModal !== 'detail') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeModal, closeModal]);

  if (activeModal !== 'detail' || !activeEventId) return null;

  const event = eventsData.find((e) => e.id === activeEventId);
  if (!event) return null;

  const isRoutine = event.type === 'routine';

  const handleDelete = () => {
    deleteEvent(event.id);
    closeModal();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={event.title}
        className="bg-[var(--surface-container)] border border-[var(--border-subtle)] max-w-md w-full max-h-[85vh] overflow-y-auto custom-scrollbar rounded-2xl p-6 space-y-4 relative shadow-2xl text-[var(--text-primary)]"
      >
        <button
          onClick={closeModal}
          aria-label={language === 'vi' ? 'Đóng chi tiết sự kiện' : 'Close event details'}
          className="absolute top-4 right-4 text-[var(--text-secondary)] hover:text-[var(--text-primary)] p-1.5 rounded-full hover:bg-[var(--surface-container-high)] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--google-blue)]"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="space-y-1.5 border-b border-[var(--border-grid)] pb-3 pr-8">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold shadow-xs ${
                isRoutine
                  ? 'bg-[#b45309] text-white'
                  : 'bg-[var(--google-blue-primary)] text-white'
              }`}
            >
              {isRoutine ? (language === 'vi' ? 'THÓI QUEN' : 'ROUTINE') : (language === 'vi' ? 'SỰ KIỆN' : 'EVENT')}
            </span>
            <span
              className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                event.priority === 'high'
                  ? 'bg-[#D93025] text-white'
                  : event.priority === 'medium'
                  ? 'bg-[#b45309] text-white'
                  : 'bg-[var(--surface-container-high)] text-[var(--text-secondary)] border border-[var(--border-subtle)]'
              }`}
            >
              {event.priority === 'high' ? t('common.high') : event.priority === 'medium' ? t('common.medium') : t('common.low')}
            </span>

            {/* Visibility Badge */}
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--surface-container-high)] text-[var(--text-secondary)] border border-[var(--border-subtle)] flex items-center gap-1 font-medium">
              {event.visibility === 'public' ? (
                <>
                  <Globe className="w-3 h-3 text-[#81C995]" />
                  <span>{language === 'vi' ? 'Công khai' : 'Public'}</span>
                </>
              ) : event.visibility === 'friends' ? (
                <>
                  <Users className="w-3 h-3 text-[var(--google-blue)]" />
                  <span>{language === 'vi' ? 'Bạn bè' : 'Friends'}</span>
                </>
              ) : (
                <>
                  <Lock className="w-3 h-3 text-[#FDD663]" />
                  <span>{language === 'vi' ? 'Riêng tư' : 'Private'}</span>
                </>
              )}
            </span>
          </div>
          <h3 className="text-base font-bold text-balance text-[var(--text-primary)] pt-0.5 leading-snug [overflow-wrap:anywhere]">{event.title}</h3>
        </div>

        {/* Event Details Content */}
        <div className="space-y-3 text-xs text-[var(--text-primary)]">
          {event.isShared && (
            <div className="bg-[var(--google-blue-primary)]/15 border border-[var(--google-blue-primary)]/30 rounded-xl p-2.5 text-xs text-[var(--google-blue)] flex items-center gap-2 font-medium">
              <Users className="w-4 h-4 shrink-0" />
              <span>
                {language === 'vi'
                  ? `Lịch được chia sẻ bởi ${event.ownerName || 'Bạn bè'}`
                  : `Shared calendar from ${event.ownerName || 'Friend'}`}
              </span>
            </div>
          )}

          {event.isInvited && (
            <div className="bg-[#8AB4F8]/10 border border-[#8AB4F8]/30 rounded-xl p-2.5 text-xs text-[#8AB4F8] flex items-center justify-between gap-2 font-medium">
              <span className="flex items-center gap-2">
                <Users className="w-4 h-4 shrink-0" />
                <span>
                  {language === 'vi'
                    ? `Lời mời từ ${event.organizerName || event.organizerEmail}`
                    : `Invited by ${event.organizerName || event.organizerEmail}`}
                </span>
              </span>
            </div>
          )}

          <div className="flex items-center gap-2.5 text-[var(--text-secondary)]">
            <Clock className="w-4 h-4 text-[var(--google-blue)] shrink-0" />
            <span className="text-[var(--text-primary)]">
              {language === 'vi'
                ? `Thời gian: ${event.time} (Ngày ${event.day} ${monthNames[selectedMonth]})`
                : `Time: ${event.time} (${monthNames[selectedMonth]} ${event.day})`}
            </span>
          </div>

          {isRoutine ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <Flame className="w-4 h-4 text-[#FDD663] shrink-0" />
                <span>
                  {language === 'vi' ? 'Chuỗi kỷ luật Streak: ' : 'Discipline Streak: '}
                  <b className="text-[#FDD663] font-mono">{event.streak || 1} {t('common.days')}</b>
                </span>
              </div>
              {event.frequency && (
                <div className="text-[11px] text-[var(--text-secondary)] bg-[var(--surface-container-low)] border border-[var(--border-grid)] p-2 rounded-lg">
                  {language === 'vi' ? 'Tần suất lặp lại:' : 'Frequency:'} <span className="text-[var(--text-primary)] font-medium">{event.frequency}</span>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {event.location && (
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#81C995] shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <span className="min-w-0 [overflow-wrap:anywhere] block">
                      {t('modals.detail.location')}: <b className="text-[var(--text-primary)]">{event.location}</b>
                    </span>
                    <a
                      href={
                        event.latitude != null && event.longitude != null
                          ? `https://www.google.com/maps/dir/?api=1&destination=${event.latitude},${event.longitude}`
                          : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.location)}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--google-blue)] hover:underline"
                    >
                      <Navigation className="w-3 h-3" />
                      <span>{language === 'vi' ? 'Chỉ đường (Google Maps)' : 'Directions (Google Maps)'}</span>
                    </a>
                  </div>
                </div>
              )}

              {event.latitude != null && event.longitude != null && (
                <Suspense fallback={<div className="h-[150px] rounded-xl bg-[var(--surface-container-low)] border border-[var(--border-subtle)] animate-pulse" />}>
                  <OsmLocationMap lat={event.latitude} lng={event.longitude} height={150} />
                </Suspense>
              )}

              {(event.travelTime || event.alertTime) && (
                <div className="bg-[#161718] border border-[var(--border-grid)] p-3 rounded-xl space-y-2 text-xs text-[var(--text-secondary)]">
                  {event.travelTime && (
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1.5">
                        <Navigation className="w-3.5 h-3.5 text-[var(--google-blue)]" />
                        <span>{language === 'vi' ? 'Thời gian di chuyển ước tính' : 'Estimated Travel Time'}</span>
                      </span>
                      <span className="font-semibold text-[#81C995] font-mono">{event.travelTime}</span>
                    </div>
                  )}
                  {event.alertTime && (
                    <div className="text-[11px] text-[var(--text-primary)] bg-[#242527] border border-[var(--border-subtle)] p-2.5 rounded-lg flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                        <Bell className="w-3.5 h-3.5 text-[#FDD663]" />
                        <span>{t('modals.detail.reminder')}</span>
                      </span>
                      <span className="font-medium text-[#FDD663]">{event.alertTime}</span>
                    </div>
                  )}
                </div>
              )}

              {event.backendId && (
                <div className="bg-[#161718] border border-[var(--border-grid)] p-2.5 rounded-xl flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                    <Navigation className="w-3.5 h-3.5 text-[#FDD663]" />
                    <span>{language === 'vi' ? 'Nhắc di chuyển (PRO)' : 'Travel Alert (PRO)'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={travelMinutes}
                      onChange={(e) => setTravelMinutes(Number(e.target.value))}
                      className="h-7 px-2 rounded-lg bg-[#242527] border border-[var(--border-subtle)] text-[11px] text-[var(--text-primary)]"
                    >
                      <option value={15}>15 phút</option>
                      <option value={30}>30 phút</option>
                      <option value={45}>45 phút</option>
                      <option value={60}>60 phút</option>
                    </select>
                    <button
                      type="button"
                      disabled={savingTravelAlert}
                      onClick={async () => {
                        setSavingTravelAlert(true);
                        try {
                          const res = await eventApi.configureTravelAlert(event.backendId!, travelMinutes);
                          await retrySync();
                          showToast('Cảnh báo di chuyển', res.message || `Đã bật nhắc trước ${travelMinutes} phút`, 'success');
                        } catch {
                          // apiClient handles UPGRADE_REQUIRED -> LimitModal
                        } finally {
                          setSavingTravelAlert(false);
                        }
                      }}
                      className="h-7 px-2.5 rounded-lg bg-[var(--google-blue-primary)] text-white text-[11px] font-medium cursor-pointer disabled:opacity-50"
                    >
                      {savingTravelAlert ? '...' : 'Bật'}
                    </button>
                  </div>
                </div>
              )}

              {event.description && (
                <div className="bg-[var(--surface-container-low)] border border-[var(--border-grid)] p-3 rounded-xl text-xs text-[var(--text-secondary)] space-y-1.5">
                  <span className="text-[11px] text-[var(--text-muted)] uppercase tracking-wide font-semibold block">
                    {language === 'vi' ? 'Ghi chú' : 'Description'}
                  </span>
                  <div className="max-h-48 overflow-y-auto custom-scrollbar pr-1">
                    <p className="text-[var(--text-primary)] whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]">
                      {renderDescriptionWithLinks(event.description)}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Thanh Phản hồi Lời mời (RSVP) */}
        {event.isInvited && (
          <div className="pt-2 border-t border-[var(--border-grid)] space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                {language === 'vi' ? 'Tham gia?' : 'Going?'}
              </span>
              <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void respondToEvent(event.id, 'ACCEPTED')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  event.myResponseStatus === 'ACCEPTED'
                    ? 'bg-[#15803d] text-white border-[#15803d]'
                    : 'bg-transparent text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-white/10'
                }`}
              >
                {language === 'vi' ? 'Có' : 'Yes'}
              </button>
              <button
                type="button"
                onClick={() => void respondToEvent(event.id, 'DECLINED')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  event.myResponseStatus === 'DECLINED'
                    ? 'bg-[#D93025] text-white border-[#D93025]'
                    : 'bg-transparent text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-white/10'
                }`}
              >
                {language === 'vi' ? 'Không' : 'No'}
              </button>
              </div>
            </div>
            {event.seriesId && (
              <p className="text-[11px] text-[var(--text-muted)]">
                {language === 'vi' ? 'Phản hồi áp dụng cho buổi này' : 'Response applies to this occurrence'}
              </p>
            )}
          </div>
        )}

        {/* Modal Actions */}
        <div className="flex gap-2 pt-2 border-t border-[var(--border-grid)]">
          {event.backendId && !event.isShared && !event.isInvited && (
            isRecurringEvent(event) ? (
              <button
                type="button"
                onClick={() => {
                  closeModal();
                  openRecurringModal(event, 'delete');
                }}
                className="bg-[var(--surface-container-high)] hover:bg-[#D93025] text-[#F28B82] hover:text-white border border-[#3A3B3D] hover:border-transparent font-medium px-3.5 py-2 rounded-lg text-xs flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--google-rose)]"
              >
                <Trash2 className="w-4 h-4" />
                <span>{t('common.delete')}</span>
              </button>
            ) : (
              <Popconfirm
                title={`Xóa "${event.title}"?`}
                onConfirm={handleDelete}
              >
                <button
                  type="button"
                  className="bg-[var(--surface-container-high)] hover:bg-[#D93025] text-[#F28B82] hover:text-white border border-[#3A3B3D] hover:border-transparent font-medium px-3.5 py-2 rounded-lg text-xs flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--google-rose)]"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{t('common.delete')}</span>
                </button>
              </Popconfirm>
            )
          )}
          <button
            onClick={closeModal}
            className="flex-1 bg-[var(--surface-container-high)] hover:bg-[var(--border-subtle)] text-[var(--text-primary)] font-semibold py-2 rounded-lg text-xs border border-[#3A3B3D] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--google-blue)]"
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
};
