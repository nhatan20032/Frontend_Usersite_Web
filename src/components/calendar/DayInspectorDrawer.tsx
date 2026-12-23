import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { isEventOnDate, isRecurringEvent } from '../../api/calendarMapping';
import type { CalendarEvent } from '../../types';
import { Popconfirm } from '../ui/Popconfirm';
import {
  X,
  CalendarCheck2,
  Plus,
  Flame,
  Check,
  MapPin,
  Clock,
  Navigation,
  Trash2,
  RefreshCw,
} from 'lucide-react';

const monthNamesVi = [
  'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4',
  'Tháng 5', 'Tháng 6', 'Tháng 7', 'Tháng 8',
  'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12',
];

const monthNamesEn = [
  'January', 'February', 'March', 'April',
  'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December',
];

export const DayInspectorDrawer: React.FC = () => {
  const { isPremium } = useAuth();
  const {
    eventsData,
    selectedDay,
    selectedMonth,
    selectedYear,
    categoryFilters,
    isDayInspectorOpen,
    closeDayInspector,
    toggleCheckInRoutine,
    deleteEvent,
    openRecurringModal,
    openModal,
    triggerPremiumFeature,
  } = useApp();
  const { language, t } = useLanguage();

  React.useEffect(() => {
    if (!isDayInspectorOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDayInspector();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDayInspectorOpen, closeDayInspector]);

  if (!isDayInspectorOpen) return null;

  const monthNames = language === 'vi' ? monthNamesVi : monthNamesEn;
  const targetDate = new Date(selectedYear, selectedMonth, selectedDay);
  const weekdayName = targetDate.toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US', { weekday: 'long' });

  const dayEvents = eventsData.filter((e) => {
    if (!isEventOnDate(e, selectedYear, selectedMonth, selectedDay)) return false;
    const catId = e.categoryId || e.type;
    if (categoryFilters[catId] === false) return false;
    return true;
  });

  const handleDeleteItem = (targetEvent: CalendarEvent) => {
    if (isRecurringEvent(targetEvent)) {
      openRecurringModal(targetEvent, 'delete');
    } else {
      deleteEvent(Number(targetEvent.id));
    }
  };

  return (
    <div className="fixed inset-0 z-40 bg-black/75 flex justify-end animate-in fade-in duration-200">
      {/* Click outside backdrop to close */}
      <div className="flex-1" onClick={closeDayInspector} />

      {/* Drawer Container */}
        <div
          role="dialog"
          aria-modal="true"
          aria-label={language === 'vi' ? 'Ngăn chi tiết ngày' : 'Day Inspector Drawer'}
          className="w-full max-w-md bg-[var(--surface-container)] border-l border-[var(--border-grid)] shadow-2xl h-full flex flex-col p-5 space-y-4 animate-in slide-in-from-right duration-250 z-50 select-none"
        >
          {/* Header */}
          <div className="flex items-start justify-between border-b border-[var(--border-grid)] pb-3">
            <div className="space-y-0.5">
              <span className="text-[11px] font-semibold text-[var(--google-blue)] flex items-center gap-1.5 uppercase tracking-wider">
                <CalendarCheck2 className="w-3.5 h-3.5" />
                <span>{weekdayName}</span>
              </span>
              <h3 className="text-lg font-bold text-[var(--text-primary)]">
                {language === 'vi'
                  ? `Ngày ${selectedDay} ${monthNames[selectedMonth]}, ${selectedYear}`
                  : `${monthNames[selectedMonth]} ${selectedDay}, ${selectedYear}`}
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                {dayEvents.length > 0
                  ? `${dayEvents.length} ${language === 'vi' ? 'lịch trình & thói quen' : 'events & routines'}`
                  : (language === 'vi' ? 'Chưa có lịch trình cho ngày này' : 'No schedules for this day')}
              </p>
            </div>

            <button
              onClick={closeDayInspector}
              aria-label={language === 'vi' ? 'Đóng ngăn chi tiết ngày' : 'Close day inspector'}
              className="p-1.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-container-high)] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Quick Action Button */}
          <button
            onClick={() => {
              openModal('create');
            }}
            className="w-full bg-[var(--google-blue-primary)] hover:bg-[#1B66CA] text-white font-semibold py-2 px-4 rounded-lg shadow-sm text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{t('sidebar.addSchedule')} ({selectedDay}/{selectedMonth + 1})</span>
          </button>

          {/* Day's Event and Routine List */}
          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 custom-scrollbar">
            {dayEvents.length === 0 ? (
              <div className="bg-[var(--surface-container-low)] border border-[var(--border-grid)] p-8 text-center rounded-xl space-y-2.5 my-auto">
                <div className="w-10 h-10 rounded-full bg-[var(--surface-container-high)] text-[var(--text-secondary)] flex items-center justify-center mx-auto border border-[var(--border-subtle)]">
                  <CalendarCheck2 className="w-4 h-4" strokeWidth={1.5} />
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  {language === 'vi' ? 'Không có thói quen hoặc sự kiện nào trong ngày này.' : 'No habits or events scheduled for this day.'}
                </p>
                <button
                  onClick={() => openModal('create')}
                  className="text-xs text-[var(--google-blue)] hover:text-[#AECBFA] font-semibold hover:underline cursor-pointer"
                >
                  + {language === 'vi' ? 'Thêm lịch trình hoặc thói quen ngay' : 'Add event or habit now'}
                </button>
              </div>
            ) : (
              dayEvents.map((ev) => {
                const isRoutine = ev.type === 'routine';

                return (
                  <div
                    key={ev.id}
                    className="bg-[#242527] border border-[var(--border-subtle)] hover:border-[#3A3B3D] p-3.5 rounded-xl space-y-2 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${isRoutine ? 'bg-[var(--google-amber)]' : 'bg-[var(--google-blue)]'}`} aria-hidden="true" />
                          <span className="font-mono text-xs font-bold text-[#FDD663]">
                            {ev.time || '08:00 AM'}
                          </span>
                          <h4 className="font-semibold text-sm text-[var(--text-primary)] truncate">{ev.title}</h4>
                          {ev.priority === 'high' && (
                            <span className="text-[11px] bg-[#D93025] text-white font-bold px-1.5 py-0.5 rounded shadow-xs">
                              {t('common.high')}
                            </span>
                          )}
                        </div>

                        {ev.frequency && (
                          <p className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1.5">
                            <RefreshCw className="w-3.5 h-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
                            <span>{ev.frequency}</span>
                          </p>
                        )}
                      </div>

                      {isRecurringEvent(ev) ? (
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(ev)}
                          className="p-1 text-[var(--text-muted)] hover:text-[#F28B82] hover:bg-[var(--surface-container-high)] rounded-lg transition-colors cursor-pointer"
                          title="Xóa"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : (
                        <Popconfirm
                          title={`Xóa "${ev.title}"?`}
                          onConfirm={() => deleteEvent(Number(ev.id))}
                        >
                          <button
                            type="button"
                            className="p-1 text-[var(--text-muted)] hover:text-[#F28B82] hover:bg-[var(--surface-container-high)] rounded-lg transition-colors cursor-pointer"
                            title="Xóa"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </Popconfirm>
                      )}
                    </div>

                    {/* Location & Travel if event */}
                    {ev.location && (
                      <div className="bg-[#1A1B1D] border border-[var(--border-grid)] p-2 rounded-lg text-xs space-y-1">
                        <div className="flex items-center gap-1.5 font-medium text-[#81C995]">
                          <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
                          <span className="truncate">{ev.location}</span>
                        </div>
                        {ev.travelTime && (
                          <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)] pt-1 border-t border-[var(--border-grid)]">
                            <span className="flex items-center gap-1">
                              <Navigation className="w-3 h-3 text-[var(--google-blue)]" />
                              <span>Di chuyển: {ev.travelTime}</span>
                            </span>
                            {ev.alertTime && (
                              <span className="flex items-center gap-1 text-[#FDD663]">
                                <Clock className="w-3 h-3" />
                                <span>Nhắc: {ev.alertTime}</span>
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Checkin Action for Routines */}
                    {isRoutine && (
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] font-medium text-[#FDD663] flex items-center gap-1 font-mono">
                          <Flame className="w-3.5 h-3.5 text-[#FDD663]" />
                          <span>Streak: {ev.streak || 0} {t('common.days')}</span>
                        </span>

                        {ev.isPremium && !isPremium ? (
                          <button
                            onClick={() => triggerPremiumFeature(ev.title)}
                            className="bg-[#FDD663]/15 text-[#FDD663] border border-[#FDD663]/30 px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer"
                          >
                            Mở khóa
                          </button>
                        ) : (
                          <button
                            onClick={() => toggleCheckInRoutine(Number(ev.id))}
                            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${ev.completed
                                ? 'bg-[var(--google-green)]/15 text-[var(--google-green)] border border-[var(--google-green)]/30'
                                : 'bg-[var(--google-blue-primary)] hover:bg-[#1B66CA] text-white shadow-xs'
                              }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{ev.completed ? (language === 'vi' ? 'Đã điểm danh' : 'Checked In') : (language === 'vi' ? 'Điểm danh' : 'Check In')}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
      );
};
