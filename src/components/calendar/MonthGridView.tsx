import React, { useState, useEffect, useMemo } from 'react';
import { useCalendarData, useUIState } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { isEventOnDate, isRecurringEvent } from '../../api/calendarMapping';
import type { CalendarEvent, TaskItem } from '../../types';
import type { DailyAvailabilitySlotDto, BookingDto } from '../../api/appointmentApi';
import { AppointmentPopover, type AppointmentPopoverTarget } from './AppointmentPopover';
import { Popconfirm } from '../ui/Popconfirm';
import { CalendarClock, CalendarCheck } from 'lucide-react';
import {
  X,
  Pencil,
  Trash2,
  Bell,
  Calendar as CalendarIcon,
  Clock,
  MapPin,
  Navigation,
  Users,
  Flame,
  Repeat,
  CheckCircle2,
  Circle,
  AlignLeft,
  Globe,
  Lock,
  ExternalLink,
} from 'lucide-react';

interface GridPreviewItem {
  id: number;
  title: string;
  itemType: 'event' | 'routine' | 'task';
  time?: string;
  colorTag?: string;
  readOnly?: boolean;
  alertTime?: string;
  description?: string;
  isInvited?: boolean;
  myResponseStatus?: 'PENDING' | 'ACCEPTED' | 'DECLINED';
  organizerName?: string;
  organizerEmail?: string;
  rawEvent?: CalendarEvent;
  rawTask?: TaskItem;
}

const monthNamesShortEn = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const EMPTY_ITEMS: GridPreviewItem[] = [];
const EMPTY_SLOTS: DailyAvailabilitySlotDto[] = [];
const EMPTY_BOOKINGS: BookingDto[] = [];

export const MonthGridView: React.FC = () => {
  const {
    eventsData,
    tasksData,
    deleteEvent,
    deleteTask,
    respondToEvent,
    toggleTask,
    appointmentSettings,
    appointmentBookings,
  } = useCalendarData();
  const {
    categoryFilters,
    searchQuery,
    selectedDay,
    selectedMonth,
    selectedYear,
    selectDate,
    openModal,
    openDayInspector,
    closeDayInspector,
    openRecurringModal,
  } = useUIState();
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const { language, t } = useLanguage();
  const { currentUser } = useAuth();

  const [popoverState, setPopoverState] = useState<{ day: number; x: number; y: number; items: GridPreviewItem[] } | null>(null);
  const [itemDetailPopover, setItemDetailPopover] = useState<{ item: GridPreviewItem; x: number; y: number; day: number; month: number; year: number } | null>(null);
  const [apptPopover, setApptPopover] = useState<AppointmentPopoverTarget | null>(null);

  useEffect(() => {
    if (!popoverState && !itemDetailPopover) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setItemDetailPopover(null);
        setPopoverState(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [popoverState, itemDetailPopover]);

  const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
  const firstDayIndex = (new Date(selectedYear, selectedMonth, 1).getDay() + 6) % 7; // 0 = Monday
  const prevMonthDaysCount = new Date(selectedYear, selectedMonth, 0).getDate();

  const leadingPadding = Array.from(
    { length: firstDayIndex },
    (_, i) => prevMonthDaysCount - firstDayIndex + 1 + i
  );
  const currentMonthDays = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const totalCells = leadingPadding.length + currentMonthDays.length;
  const trailingPaddingCount = (7 - (totalCells % 7)) % 7;
  const trailingPadding = Array.from({ length: trailingPaddingCount }, (_, i) => i + 1);

  const prevMonthIndex = selectedMonth === 0 ? 11 : selectedMonth - 1;
  const prevYear = selectedMonth === 0 ? selectedYear - 1 : selectedYear;
  const nextMonthIndex = selectedMonth === 11 ? 0 : selectedMonth + 1;
  const nextYear = selectedMonth === 11 ? selectedYear + 1 : selectedYear;

  const weekdayHeaders = [
    t('calendar.mon'),
    t('calendar.tue'),
    t('calendar.wed'),
    t('calendar.thu'),
    t('calendar.fri'),
    t('calendar.sat'),
    t('calendar.sun'),
  ];

  const handleCellClick = (day: number, month: number, year: number) => {
    selectDate(day, month, year);
    closeDayInspector();
    openModal('create');
  };

  const handleInspectDay = (e: React.MouseEvent, day: number, month: number, year: number) => {
    e.stopPropagation();
    selectDate(day, month, year);
    openDayInspector(day);
  };

  const realToday = useMemo(() => {
    const d = new Date();
    return { d: d.getDate(), m: d.getMonth(), y: d.getFullYear() };
  }, []);

  const showAppt = categoryFilters['appointment'] !== false;

  const itemsByDay = useMemo(() => {
    const map = new Map<string, GridPreviewItem[]>();
    const push = (key: string, item: GridPreviewItem) => {
      let arr = map.get(key);
      if (!arr) {
        arr = [];
        map.set(key, arr);
      }
      arr.push(item);
    };

    for (const e of eventsData) {
      const catId = e.categoryId || e.type;
      if (categoryFilters[catId] === false) continue;
      if (normalizedQuery) {
        const titleMatch = e.title.toLowerCase().includes(normalizedQuery);
        const descMatch = e.description?.toLowerCase().includes(normalizedQuery);
        if (!titleMatch && !descMatch) continue;
      }

      const preview: GridPreviewItem = {
        id: e.id,
        title: e.isShared && e.ownerName ? `[${e.ownerName}] ${e.title}` : e.title,
        itemType: e.type,
        time: e.time,
        colorTag: e.colorTag,
        readOnly: !e.backendId || e.isShared || e.isInvited,
        alertTime: e.alertTime,
        description: e.description,
        isInvited: e.isInvited,
        myResponseStatus: e.myResponseStatus,
        organizerName: e.organizerName,
        organizerEmail: e.organizerEmail,
        rawEvent: e,
      };

      if (e.type !== 'routine') {
        if (e.year === selectedYear && e.month === selectedMonth) {
          push(`${e.year}-${e.month}-${e.day}`, preview);
        }
      } else {
        for (let d = 1; d <= daysInMonth; d++) {
          if (isEventOnDate(e, selectedYear, selectedMonth, d)) {
            push(`${selectedYear}-${selectedMonth}-${d}`, preview);
          }
        }
      }
    }

    for (const tk of tasksData) {
      const catId = tk.categoryId || 'task';
      if (categoryFilters[catId] === false) continue;
      if (normalizedQuery) {
        const titleMatch = tk.title.toLowerCase().includes(normalizedQuery);
        const descMatch = tk.description?.toLowerCase().includes(normalizedQuery);
        if (!titleMatch && !descMatch) continue;
      }

      let taskY = -1;
      let taskM = -1;
      let taskD = -1;
      if (tk.dueDate === 'Hôm nay') {
        taskY = realToday.y;
        taskM = realToday.m;
        taskD = realToday.d;
      } else {
        const parsed = new Date(tk.dueDate);
        if (!Number.isNaN(parsed.getTime())) {
          taskY = parsed.getFullYear();
          taskM = parsed.getMonth();
          taskD = parsed.getDate();
        } else if (tk.dueDate?.includes(':')) {
          taskY = realToday.y;
          taskM = realToday.m;
          taskD = realToday.d;
        }
      }

      if (taskY === selectedYear && taskM === selectedMonth) {
        push(`${taskY}-${taskM}-${taskD}`, {
          id: tk.id + 10000,
          title: tk.title,
          itemType: 'task',
          time: tk.dueDate,
          colorTag: tk.colorTag,
          description: tk.description,
          alertTime: tk.reminders,
          rawTask: tk,
        });
      }
    }

    return map;
  }, [eventsData, tasksData, categoryFilters, normalizedQuery, selectedYear, selectedMonth, daysInMonth, realToday]);

  const slotsByDow = useMemo(() => {
    const map = new Map<number, DailyAvailabilitySlotDto[]>();
    if (!showAppt || !appointmentSettings) return map;
    for (const s of appointmentSettings.slots) {
      if (!s.isAvailable) continue;
      let arr = map.get(s.dayIndex);
      if (!arr) {
        arr = [];
        map.set(s.dayIndex, arr);
      }
      arr.push(s);
    }
    return map;
  }, [showAppt, appointmentSettings]);

  const bookingsByDay = useMemo(() => {
    const map = new Map<string, BookingDto[]>();
    if (!showAppt) return map;
    for (const b of appointmentBookings) {
      if (b.status === 'CANCELLED') continue;
      const bd = new Date(b.meetingTime);
      if (Number.isNaN(bd.getTime())) continue;
      const key = `${bd.getFullYear()}-${bd.getMonth()}-${bd.getDate()}`;
      let arr = map.get(key);
      if (!arr) {
        arr = [];
        map.set(key, arr);
      }
      arr.push(b);
    }
    return map;
  }, [showAppt, appointmentBookings]);

  return (
    <div className="w-full h-full flex flex-col select-none overflow-hidden bg-[var(--surface-canvas)] transition-colors duration-200">
      {/* Day of Week Headers */}
      <div className="grid grid-cols-7 border-b border-[var(--border-grid)] text-center text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wide bg-[var(--surface-canvas)] shrink-0">
        {weekdayHeaders.map((name, i) => (
          <div key={i} className="pt-2 pb-1.5 px-1 truncate border-r border-[var(--border-grid)] last:border-r-0">
            {name}
          </div>
        ))}
      </div>

      {/* Dynamic Month Grid (Full Height Liquid Layout) */}
      <div
        className="grid grid-cols-7 flex-1 w-full h-full divide-x divide-y divide-[var(--border-grid)] overflow-hidden relative"
        style={{ gridAutoRows: '1fr' }}
      >
        {/* Leading padding days from previous month */}
        {leadingPadding.map((pad) => (
          <div
            key={`grid-pad-prev-${pad}`}
            onClick={() => handleCellClick(pad, prevMonthIndex, prevYear)}
            title={language === 'vi' ? 'Nhấp để tạo lịch trình mới' : 'Click to create new event'}
            className="p-1 sm:p-1.5 h-full border-r border-[var(--border-grid)] last:border-r-0 bg-[var(--surface-canvas)] hover:bg-[var(--surface-container-low)] transition-colors cursor-pointer flex flex-col justify-start overflow-hidden"
          >
            <div className="flex flex-col items-center mb-1 mt-0.5">
              <span className="min-w-6 h-6 px-1 flex items-center justify-center text-xs font-medium tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                {pad}
              </span>
            </div>
          </div>
        ))}

        {/* Current month dynamic days */}
        {currentMonthDays.map((d) => {
          const dayKey = `${selectedYear}-${selectedMonth}-${d}`;
          const allItems = itemsByDay.get(dayKey) ?? EMPTY_ITEMS;
          const isRealToday = d === realToday.d && selectedMonth === realToday.m && selectedYear === realToday.y;
          const isSelectedDay = d === selectedDay;
          const cellDow = (firstDayIndex + d) % 7; // 0 = Sun, 1 = Mon, ..., 6 = Sat
          const cellApptSlots = slotsByDow.get(cellDow) ?? EMPTY_SLOTS;
          const cellBookings = bookingsByDay.get(dayKey) ?? EMPTY_BOOKINGS;

          return (
            <div
              key={d}
              onClick={() => handleCellClick(d, selectedMonth, selectedYear)}
              title={language === 'vi' ? 'Nhấp để tạo sự kiện, nhấp số ngày để xem chi tiết' : 'Click to create event, click date number to inspect'}
              className="p-1 sm:p-1.5 h-full border-r border-[var(--border-grid)] last:border-r-0 bg-[var(--surface-canvas)] hover:bg-[var(--surface-container-low)] transition-colors cursor-pointer flex flex-col justify-start overflow-hidden"
            >
              {/* Day Header: Date Number (Click to inspect day) */}
              <div className="flex flex-col items-center mb-1 mt-0.5">
                <button
                  type="button"
                  onClick={(e) => handleInspectDay(e, d, selectedMonth, selectedYear)}
                  title={language === 'vi' ? `Xem chi tiết ngày ${d}` : `Inspect day ${d}`}
                  className={`flex items-center justify-center rounded-full transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                    isRealToday
                      ? 'w-6 h-6 bg-[var(--google-blue-primary)] text-white font-semibold text-xs hover:brightness-110'
                      : isSelectedDay
                      ? 'min-w-6 h-6 px-1.5 text-xs font-semibold bg-[var(--google-blue-primary)] text-white'
                      : 'min-w-6 h-6 px-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-container-highest)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {isRealToday
                    ? d
                    : d === 1
                    ? language === 'vi'
                      ? `1 thg ${selectedMonth + 1}`
                      : `1 ${monthNamesShortEn[selectedMonth]}`
                    : d}
                </button>
              </div>

              {/* Event & Task Chips List */}
              <div className="flex-1 flex flex-col justify-start overflow-hidden gap-[2px]">
                {cellApptSlots.slice(0, 1).map((slot, idx) => (
                  <div
                    key={`appt-slot-${d}-${idx}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      const rect = e.currentTarget.getBoundingClientRect();
                      setApptPopover({ kind: 'availability', slot, settings: appointmentSettings!, x: rect.right, y: rect.top });
                    }}
                    className="text-[11px] px-1.5 py-0.5 rounded-[3px] font-medium truncate bg-[#8AB4F8]/12 hover:bg-[#8AB4F8]/20 border border-[#8AB4F8]/35 border-l-2 border-l-[#8AB4F8] text-[#e8eaed] flex items-center gap-1 cursor-pointer"
                    title={`${appointmentSettings?.title || 'Lịch hẹn đặt trước'} · ${slot.startTime}–${slot.endTime}`}
                  >
                    <CalendarClock className="w-3 h-3 text-[#8AB4F8] shrink-0" />
                    <span className="truncate">{appointmentSettings?.title || 'Lịch hẹn'}</span>
                  </div>
                ))}
                {cellBookings.slice(0, 2).map((b) => (
                  <div
                    key={`appt-bk-${b.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      const rect = e.currentTarget.getBoundingClientRect();
                      setApptPopover({ kind: 'booking', booking: b, x: rect.right, y: rect.top });
                    }}
                    className="text-[11px] px-1.5 py-0.5 rounded-[3px] font-medium truncate bg-[#0D9488] hover:bg-[#0f766e] text-white flex items-center gap-1 cursor-pointer"
                    title={`${b.clientName}${b.topic ? ` • ${b.topic}` : ''}`}
                  >
                    <CalendarCheck className="w-3 h-3 text-white shrink-0" />
                    <span className="truncate">{b.clientName}</span>
                  </div>
                ))}
                {allItems.slice(0, 5).map((item) => {
                  if (item.itemType === 'event' || item.itemType === 'routine') {
                    return (
                      <div
                        key={item.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          const rect = e.currentTarget.getBoundingClientRect();
                          setItemDetailPopover({ item, x: rect.right, y: rect.top, day: d, month: selectedMonth, year: selectedYear });
                        }}
                        className={`text-xs text-[#202124] truncate px-1.5 py-0.5 rounded-[3px] font-medium transition-opacity hover:opacity-90 shadow-none ${
                          'isInvited' in item && 'myResponseStatus' in item && item.isInvited && item.myResponseStatus === 'DECLINED'
                            ? 'line-through opacity-55'
                            : 'isInvited' in item && 'myResponseStatus' in item && item.isInvited && item.myResponseStatus === 'PENDING'
                            ? 'border border-dashed border-white/70'
                            : ''
                        }`}
                        style={{ backgroundColor: item.colorTag || '#8AB4F8' }}
                        title={item.title}
                      >
                        {item.title}
                      </div>
                    );
                  } else {
                    return (
                      <div
                        key={item.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          const rect = e.currentTarget.getBoundingClientRect();
                          setItemDetailPopover({ item, x: rect.right, y: rect.top, day: d, month: selectedMonth, year: selectedYear });
                        }}
                        className="text-xs hover:bg-[#3c4043] truncate px-1.5 py-0.5 rounded-[3px] font-medium transition-colors flex items-center gap-[5px]"
                        style={{ color: item.colorTag || '#8AB4F8' }}
                        title={item.title}
                      >
                        <span
                          className="w-2 h-2 rounded-full border-[1.5px] shrink-0"
                          style={{ borderColor: item.colorTag || '#8AB4F8' }}
                        />
                        <span className="truncate leading-none">{item.title}</span>
                      </div>
                    );
                  }
                })}

                {allItems.length > 5 && (
                  <div
                    onClick={(e) => {
                       e.stopPropagation();
                       const rect = e.currentTarget.getBoundingClientRect();
                       setPopoverState({ day: d, x: rect.left, y: rect.top, items: allItems });
                    }}
                    className="text-xs text-[var(--text-secondary)] hover:bg-[#3c4043] hover:text-[#e8eaed] rounded-[3px] px-1.5 py-0.5 font-medium transition-colors"
                  >
                    {allItems.length - 5} {language === 'vi' ? 'mục khác' : 'more'}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Trailing padding days from next month */}
        {trailingPadding.map((pad) => (
          <div
            key={`grid-pad-next-${pad}`}
            onClick={() => handleCellClick(pad, nextMonthIndex, nextYear)}
            title={language === 'vi' ? 'Nhấp để tạo lịch trình mới' : 'Click to create new event'}
            className="p-1 sm:p-1.5 h-full border-r border-[var(--border-grid)] last:border-r-0 bg-[var(--surface-canvas)] hover:bg-[var(--surface-container-low)] transition-colors cursor-pointer flex flex-col justify-start overflow-hidden"
          >
            <div className="flex flex-col items-center mb-1 mt-0.5">
              <span className="min-w-6 h-6 px-1.5 flex items-center justify-center text-xs font-medium tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                {pad === 1
                  ? language === 'vi'
                    ? `1 thg ${nextMonthIndex + 1}`
                    : `1 ${monthNamesShortEn[nextMonthIndex]}`
                  : pad}
              </span>
            </div>
          </div>
        ))}

        {/* Popover for "X mục khác" */}
        {popoverState && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setPopoverState(null)} />
            <div
              className="fixed z-50 bg-[var(--surface-container-high)] border border-[var(--border-subtle)] rounded-lg shadow-xl w-52 max-w-[calc(100vw-24px)] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200"
              style={{
                top: Math.max(12, Math.min(popoverState.y - 40, window.innerHeight - 350)),
                left: Math.max(12, Math.min(popoverState.x - 20, window.innerWidth - 220))
              }}
            >
              <div className="flex flex-col items-center pt-3 pb-2 relative">
                <span className="text-[11px] text-[var(--text-secondary)] uppercase tracking-wider mb-1">
                  {weekdayHeaders[(firstDayIndex + popoverState.day - 1) % 7]}
                </span>
                <span className="text-xl text-[#202124] font-medium leading-tight h-8 w-8 flex items-center justify-center rounded-full bg-[var(--google-blue-hover)]">
                  {popoverState.day}
                </span>
                <button
                  className="absolute top-2 right-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-container-highest)] rounded-full p-1 transition-colors"
                  onClick={() => setPopoverState(null)}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex flex-col gap-[2px] p-2 max-h-60 overflow-y-auto custom-scrollbar">
                {popoverState.items.map(item => {
                  if (item.itemType === 'event' || item.itemType === 'routine') {
                    return (
                      <div
                        key={item.id}
                        className="text-xs text-[#202124] truncate px-2 py-1 rounded-[3px] font-medium transition-opacity hover:opacity-90 cursor-pointer"
                        style={{ backgroundColor: item.colorTag || '#8AB4F8' }}
                        title={item.title}
                        onClick={(e) => {
                           e.stopPropagation();
                           const rect = e.currentTarget.getBoundingClientRect();
                           setItemDetailPopover({ item, x: rect.right, y: rect.top, day: popoverState.day, month: selectedMonth, year: selectedYear });
                        }}
                      >
                        {item.title}
                      </div>
                    );
                  } else {
                    return (
                      <div
                        key={item.id}
                        className="text-xs hover:bg-[var(--surface-container-highest)] truncate px-2 py-1 rounded-[3px] font-medium transition-colors cursor-pointer flex items-center gap-[5px]"
                        style={{ color: item.colorTag || '#8AB4F8' }}
                        title={item.title}
                        onClick={(e) => {
                           e.stopPropagation();
                           const rect = e.currentTarget.getBoundingClientRect();
                           setItemDetailPopover({ item, x: rect.right, y: rect.top, day: popoverState.day, month: selectedMonth, year: selectedYear });
                        }}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full border-[1.5px] shrink-0"
                          style={{ borderColor: item.colorTag || '#8AB4F8' }}
                        />
                        <span className="truncate leading-none pt-[1px]">{item.title}</span>
                      </div>
                    );
                  }
                })}
              </div>
            </div>
          </>
        )}

        {/* Item Detail Popover */}
        {itemDetailPopover && (() => {
          const { item, day, month, year, x, y } = itemDetailPopover;
          const ev = item.rawEvent;
          const tk = item.rawTask;
          const isTask = item.itemType === 'task';
          const isRoutine = item.itemType === 'routine';
          const priority = ev?.priority || tk?.priority;
          const accentColor = item.colorTag || (isTask ? '#10b981' : isRoutine ? '#d97706' : 'var(--google-blue-primary)');
          const dateText = language === 'vi'
            ? `${weekdayHeaders[(firstDayIndex + day - 1) % 7]}, ${day} tháng ${month + 1}`
            : `${weekdayHeaders[(firstDayIndex + day - 1) % 7]}, ${day} ${monthNamesShortEn[month]}`;
          const timeText = ev
            ? (ev.endTime ? `${ev.time} – ${ev.endTime}` : ev.time)
            : tk?.dueDate;
          const subtaskTotal = tk?.subtasks?.length || 0;
          const subtaskDone = tk?.subtasks?.filter((s) => s.completed).length || 0;
          const reminderText = item.alertTime || (ev?.reminderMinutesBefore ? (language === 'vi' ? `Nhắc trước ${ev.reminderMinutesBefore} phút` : `${ev.reminderMinutesBefore}m before`) : undefined);
          const attendees = ev?.attendees || [];

          return (
            <>
              <div className="fixed inset-0 z-[60]" onClick={(e) => { e.stopPropagation(); setItemDetailPopover(null); }} />
              <div
                role="dialog"
                aria-label={item.title}
                className="fixed z-[70] bg-[var(--surface-container)] border border-[var(--border-subtle)] rounded-2xl shadow-[var(--shadow-modal)] w-[380px] max-w-[calc(100vw-24px)] max-h-[calc(100vh-24px)] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
                style={{
                  top: Math.max(12, Math.min(y - 20, window.innerHeight - 420)),
                  left: Math.max(12, Math.min(x + 10, window.innerWidth - 396))
                }}
              >
                {/* Top Color Accent Strip */}
                <div className="h-1 w-full shrink-0" style={{ backgroundColor: accentColor }} />

                {/* Header Toolbar */}
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-[var(--border-grid)] bg-[var(--surface-container-low)]">
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                        isTask
                          ? 'bg-emerald-500/15 text-[var(--google-green)]'
                          : isRoutine
                          ? 'bg-amber-500/15 text-[var(--google-amber)]'
                          : 'bg-[var(--google-blue-primary)]/15 text-[var(--google-blue)]'
                      }`}
                    >
                      {isTask ? (language === 'vi' ? 'Công việc' : 'Task') : isRoutine ? (language === 'vi' ? 'Thói quen' : 'Routine') : (language === 'vi' ? 'Sự kiện' : 'Event')}
                    </span>

                    {priority && (
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                          priority === 'high'
                            ? 'bg-rose-500/15 text-[var(--google-rose)]'
                            : priority === 'medium'
                            ? 'bg-amber-500/15 text-[var(--google-amber)]'
                            : 'bg-[var(--surface-container-high)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {priority === 'high' ? t('common.high') : priority === 'medium' ? t('common.medium') : t('common.low')}
                      </span>
                    )}

                    {ev?.visibility && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--surface-container-high)] text-[var(--text-secondary)] inline-flex items-center gap-1 font-medium">
                        {ev.visibility === 'public' ? <Globe className="w-3 h-3 text-[var(--google-green)]" /> : ev.visibility === 'friends' ? <Users className="w-3 h-3 text-[var(--google-blue)]" /> : <Lock className="w-3 h-3 text-[var(--google-amber)]" />}
                        <span>{ev.visibility === 'public' ? (language === 'vi' ? 'Công khai' : 'Public') : ev.visibility === 'friends' ? (language === 'vi' ? 'Bạn bè' : 'Friends') : (language === 'vi' ? 'Riêng tư' : 'Private')}</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-container-high)] rounded-full transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--google-blue)]"
                      disabled={item.readOnly}
                      aria-label={t('common.edit') || 'Chỉnh sửa'}
                      title={item.readOnly ? 'Lịch chỉ xem' : t('common.edit') || 'Chỉnh sửa'}
                      onClick={(e) => {
                        e.stopPropagation();
                        selectDate(day, month, year);
                        const type = isTask ? 'task' : 'event';
                        const originalId = isTask ? Number(item.id) - 10000 : item.id;
                        openModal('edit', { id: originalId, type });
                        setItemDetailPopover(null);
                      }}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    {!isTask && isRecurringEvent(item.rawEvent) ? (
                      <button
                        type="button"
                        className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--google-rose)] hover:bg-[var(--surface-container-high)] rounded-full transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--google-blue)]"
                        disabled={item.readOnly}
                        aria-label={t('common.delete') || 'Xóa'}
                        title={item.readOnly ? 'Lịch chỉ xem' : t('common.delete') || 'Xóa'}
                        onClick={(e) => {
                          e.stopPropagation();
                          setItemDetailPopover(null);
                          openRecurringModal(item.rawEvent!, 'delete');
                        }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : (
                      <Popconfirm
                        title={`Xóa "${item.title}"?`}
                        disabled={item.readOnly}
                        onConfirm={() => {
                          if (isTask) {
                            deleteTask(item.id - 10000);
                          } else {
                            deleteEvent(item.id);
                          }
                          setItemDetailPopover(null);
                        }}
                      >
                        <button
                          type="button"
                          className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--google-rose)] hover:bg-[var(--surface-container-high)] rounded-full transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--google-blue)]"
                          disabled={item.readOnly}
                          aria-label={t('common.delete') || 'Xóa'}
                          title={item.readOnly ? 'Lịch chỉ xem' : t('common.delete') || 'Xóa'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </Popconfirm>
                    )}
                    <button
                      type="button"
                      className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-container-high)] rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--google-blue)]"
                      onClick={() => setItemDetailPopover(null)}
                      aria-label={t('common.close') || 'Đóng'}
                      title={t('common.close') || 'Đóng'}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Scrollable Body */}
                <div className="p-4 space-y-3 overflow-y-auto custom-scrollbar text-xs">
                  {/* Title & Date/Time */}
                  <div className="space-y-1.5">
                    <h3 className={`text-base font-bold text-balance text-[var(--text-primary)] leading-snug [overflow-wrap:anywhere] ${tk?.completed ? 'line-through text-[var(--text-muted)]' : ''}`}>
                      {item.title}
                    </h3>
                    <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                      <Clock className="w-3.5 h-3.5 text-[var(--google-blue)] shrink-0" />
                      <span className="font-medium text-[var(--text-primary)]">
                        {dateText}{timeText ? ` · ${timeText}` : ''}
                      </span>
                    </div>
                  </div>

                  {/* Location */}
                  {ev?.location && (
                    <div className="flex items-start gap-2 text-[var(--text-secondary)]">
                      <MapPin className="w-3.5 h-3.5 text-[var(--google-green)] shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1 flex items-center justify-between gap-2">
                        <span className="text-[var(--text-primary)] truncate" title={ev.location}>{ev.location}</span>
                        <a
                          href={
                            ev.latitude != null && ev.longitude != null
                              ? `https://www.google.com/maps/dir/?api=1&destination=${ev.latitude},${ev.longitude}`
                              : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ev.location)}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--google-blue)] hover:underline"
                        >
                          <span>Maps</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  )}

                  {/* Reminder & Travel Time */}
                  {(reminderText || ev?.travelTime) && (
                    <div className="flex items-center flex-wrap gap-2">
                      {reminderText && (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--surface-container-low)] border border-[var(--border-grid)] text-[11px] text-[var(--text-primary)]">
                          <Bell className="w-3.5 h-3.5 text-[var(--google-amber)] shrink-0" />
                          <span>{reminderText}</span>
                        </div>
                      )}
                      {ev?.travelTime && (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--surface-container-low)] border border-[var(--border-grid)] text-[11px] text-[var(--google-green)] font-medium font-mono">
                          <Navigation className="w-3 h-3 shrink-0" />
                          <span>{ev.travelTime}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Routine Streak & Frequency */}
                  {isRoutine && ev && (
                    <div className="flex items-center flex-wrap gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] font-semibold text-[var(--google-amber)]">
                        <Flame className="w-3.5 h-3.5 shrink-0" />
                        <span>{ev.streak || 1} {t('common.days')}</span>
                      </span>
                      {ev.frequency && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--surface-container-low)] border border-[var(--border-grid)] text-[11px] text-[var(--text-secondary)]">
                          <Repeat className="w-3 h-3 shrink-0" />
                          <span>{ev.frequency}</span>
                        </span>
                      )}
                    </div>
                  )}

                  {/* Task Subtasks Progress */}
                  {isTask && tk && subtaskTotal > 0 && (
                    <div className="bg-[var(--surface-container-low)] border border-[var(--border-grid)] rounded-xl p-2.5 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-[var(--text-secondary)]">{language === 'vi' ? 'Tiến độ việc con' : 'Subtasks progress'}</span>
                        <span className="font-mono font-semibold text-[var(--google-blue)]">{subtaskDone}/{subtaskTotal}</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[var(--surface-container-high)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--google-blue-primary)] transition-[width] duration-200"
                          style={{ width: `${Math.round((subtaskDone / subtaskTotal) * 100)}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Attendees */}
                  {attendees.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] font-medium">
                        <Users className="w-3.5 h-3.5 text-[var(--google-blue)] shrink-0" />
                        <span>{attendees.length} {language === 'vi' ? 'người tham gia' : 'attendees'}</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {attendees.slice(0, 3).map((email) => {
                          const status = ev?.attendeeResponses?.[email];
                          const dotColor = status === 'ACCEPTED' ? 'bg-[var(--google-green)]' : status === 'DECLINED' ? 'bg-[var(--google-rose)]' : 'bg-[var(--text-muted)]';
                          return (
                            <span key={email} className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[var(--surface-container-low)] border border-[var(--border-grid)] text-[11px] text-[var(--text-primary)] max-w-[160px] truncate">
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />
                              <span className="truncate">{email}</span>
                            </span>
                          );
                        })}
                        {attendees.length > 3 && (
                          <span className="px-2 py-0.5 rounded-md bg-[var(--surface-container-high)] text-[11px] text-[var(--text-secondary)] font-medium">
                            +{attendees.length - 3}
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Description / Notes */}
                  {item.description && (
                    <div className="flex items-start gap-2 bg-[var(--surface-container-low)] border border-[var(--border-grid)] rounded-xl p-2.5">
                      <AlignLeft className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 mt-0.5" />
                      <p className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap break-words max-h-24 overflow-y-auto custom-scrollbar leading-relaxed flex-1">
                        {item.description}
                      </p>
                    </div>
                  )}

                  {/* Organizer / Owner */}
                  <div className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)] pt-0.5">
                    <CalendarIcon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {item.isInvited
                        ? `${language === 'vi' ? 'Lời mời từ' : 'Invited by'}: ${item.organizerName || item.organizerEmail}`
                        : item.readOnly
                        ? (language === 'vi' ? 'Lịch chỉ xem • nguồn bên ngoài hoặc ngày sinh' : 'Read-only calendar')
                        : currentUser?.name || (language === 'vi' ? 'Người dùng' : 'User')}
                    </span>
                  </div>
                </div>

                {/* Footer Actions */}
                {(item.isInvited || (isTask && tk) || (!isTask && ev)) && (
                  <div className="px-3.5 py-2.5 border-t border-[var(--border-grid)] bg-[var(--surface-container-low)] flex items-center justify-between gap-2">
                    {item.isInvited ? (
                      <>
                        <span className="text-xs font-medium text-[var(--text-secondary)]">
                          {language === 'vi' ? 'Tham gia?' : 'Going?'}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await respondToEvent(item.id, 'ACCEPTED');
                              if (ok) {
                                setItemDetailPopover((prev) =>
                                  prev ? { ...prev, item: { ...prev.item, myResponseStatus: 'ACCEPTED' } } : null
                                );
                              }
                            }}
                            className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                              item.myResponseStatus === 'ACCEPTED'
                                ? 'bg-[#15803d] text-white border-[#15803d]'
                                : 'bg-transparent text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-[var(--surface-container-high)]'
                            }`}
                          >
                            {language === 'vi' ? 'Có' : 'Yes'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await respondToEvent(item.id, 'DECLINED');
                              if (ok) {
                                setItemDetailPopover((prev) =>
                                  prev ? { ...prev, item: { ...prev.item, myResponseStatus: 'DECLINED' } } : null
                                );
                              }
                            }}
                            className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                              item.myResponseStatus === 'DECLINED'
                                ? 'bg-[#D93025] text-white border-[#D93025]'
                                : 'bg-transparent text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-[var(--surface-container-high)]'
                            }`}
                          >
                            {language === 'vi' ? 'Không' : 'No'}
                          </button>
                        </div>
                      </>
                    ) : isTask && tk ? (
                      <button
                        type="button"
                        onClick={() => {
                          toggleTask(tk.id);
                          setItemDetailPopover((prev) =>
                            prev && prev.item.rawTask
                              ? { ...prev, item: { ...prev.item, rawTask: { ...prev.item.rawTask, completed: !prev.item.rawTask.completed } } }
                              : null
                          );
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-[var(--surface-container)] hover:bg-[var(--surface-container-high)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer"
                      >
                        {tk.completed ? <CheckCircle2 className="w-3.5 h-3.5 text-[var(--google-green)]" /> : <Circle className="w-3.5 h-3.5 text-[var(--text-secondary)]" />}
                        <span>{tk.completed ? (language === 'vi' ? 'Đã hoàn thành' : 'Completed') : (language === 'vi' ? 'Đánh dấu hoàn thành' : 'Mark complete')}</span>
                      </button>
                    ) : ev ? (
                      <button
                        type="button"
                        onClick={() => {
                          setItemDetailPopover(null);
                          openModal('detail', ev.id);
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-[var(--google-blue-primary)] hover:bg-[var(--google-blue-hover)] text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <span>{language === 'vi' ? 'Xem chi tiết đầy đủ' : 'View full details'}</span>
                      </button>
                    ) : null}
                  </div>
                )}
              </div>
            </>
          );
        })()}
        <AppointmentPopover target={apptPopover} onClose={() => setApptPopover(null)} />
      </div>
    </div>
  );
};
