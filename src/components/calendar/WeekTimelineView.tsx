import React, { useMemo, useState } from 'react';
import { CalendarClock, CalendarCheck } from 'lucide-react';
import { useCalendarData, useUIState } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { isEventOnDate } from '../../api/calendarMapping';
import { parseFlexibleTime } from '../../utils/appointmentTime';
import type { CalendarEvent } from '../../types';
import type { DailyAvailabilitySlotDto, BookingDto } from '../../api/appointmentApi';
import { AppointmentPopover, type AppointmentPopoverTarget } from './AppointmentPopover';

const hours = [
  '06:00', '07:00', '08:00', '09:00', '10:00', '11:00',
  '12:00', '13:00', '14:00', '15:00', '16:00', '17:00',
  '18:00', '19:00', '20:00', '21:00', '22:00', '23:00',
];

const EMPTY_EVENTS: CalendarEvent[] = [];
const EMPTY_SLOTS: DailyAvailabilitySlotDto[] = [];
const EMPTY_BOOKINGS: BookingDto[] = [];

const extractEventHour = (evTime: string): number | null => {
  if (!evTime) return null;
  const match = evTime.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!match) {
    const fallback = parseInt(evTime.slice(0, 2), 10);
    return Number.isNaN(fallback) ? null : fallback;
  }
  let h = parseInt(match[1], 10);
  const period = match[3]?.toUpperCase();
  if (period === 'PM' && h < 12) h += 12;
  if (period === 'AM' && h === 12) h = 0;
  return h;
};

export const WeekTimelineView: React.FC<{ singleDay?: boolean }> = ({ singleDay = false }) => {
  const { eventsData, appointmentSettings, appointmentBookings } = useCalendarData();
  const { categoryFilters, searchQuery, selectedDay, selectedMonth, selectedYear, openModal, selectDate } = useUIState();
  const [apptPopover, setApptPopover] = useState<AppointmentPopoverTarget | null>(null);
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const { t } = useLanguage();

  const today = new Date();
  const todayDay = today.getDate();
  const todayMonth = today.getMonth();
  const todayYear = today.getFullYear();

  const weekDays = useMemo(() => {
    const selectedDate = new Date(selectedYear, selectedMonth, selectedDay);
    const dayOfWeek = selectedDate.getDay(); // 0 is Sunday
    const startOfWeek = new Date(selectedDate);
    startOfWeek.setDate(selectedDate.getDate() - (dayOfWeek + 6) % 7);

    const shortNames = [
      t('calendar.sunShort'),
      t('calendar.monShort'),
      t('calendar.tueShort'),
      t('calendar.wedShort'),
      t('calendar.thuShort'),
      t('calendar.friShort'),
      t('calendar.satShort'),
    ];

    return singleDay
      ? [{
          date: selectedDate,
          day: selectedDate.getDate(),
          month: selectedDate.getMonth(),
          year: selectedDate.getFullYear(),
          dow: selectedDate.getDay(),
          dayName: shortNames[selectedDate.getDay()],
        }]
      : Array.from({ length: 7 }, (_, i) => {
          const d = new Date(startOfWeek);
          d.setDate(startOfWeek.getDate() + i);
          return {
            date: d,
            day: d.getDate(),
            month: d.getMonth(),
            year: d.getFullYear(),
            dow: d.getDay(),
            dayName: shortNames[d.getDay()],
          };
        });
  }, [selectedYear, selectedMonth, selectedDay, singleDay, t]);

  const showAppt = categoryFilters['appointment'] !== false;

  const eventsByDayHour = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    const push = (key: string, ev: CalendarEvent) => {
      let arr = map.get(key);
      if (!arr) {
        arr = [];
        map.set(key, arr);
      }
      arr.push(ev);
    };

    for (const e of eventsData) {
      const catId = e.categoryId || e.type;
      if (categoryFilters[catId] === false) continue;
      if (normalizedQuery) {
        const titleMatch = e.title.toLowerCase().includes(normalizedQuery);
        const descMatch = e.description?.toLowerCase().includes(normalizedQuery);
        if (!titleMatch && !descMatch) continue;
      }
      const evHour = extractEventHour(e.time);
      if (evHour === null) continue;

      if (e.type !== 'routine') {
        push(`${e.year}-${e.month}-${e.day}-${evHour}`, e);
      } else {
        for (const wd of weekDays) {
          if (isEventOnDate(e, wd.year, wd.month, wd.day)) {
            push(`${wd.year}-${wd.month}-${wd.day}-${evHour}`, e);
          }
        }
      }
    }
    return map;
  }, [eventsData, categoryFilters, normalizedQuery, weekDays]);

  const slotsByDowHour = useMemo(() => {
    const map = new Map<string, DailyAvailabilitySlotDto[]>();
    if (!showAppt || !appointmentSettings) return map;
    for (const s of appointmentSettings.slots) {
      if (!s.isAvailable) continue;
      const startMin = parseFlexibleTime(s.startTime);
      if (Number.isNaN(startMin)) continue;
      const key = `${s.dayIndex}-${Math.floor(startMin / 60)}`;
      let arr = map.get(key);
      if (!arr) {
        arr = [];
        map.set(key, arr);
      }
      arr.push(s);
    }
    return map;
  }, [showAppt, appointmentSettings]);

  const bookingsByDayHour = useMemo(() => {
    const map = new Map<string, BookingDto[]>();
    if (!showAppt) return map;
    for (const b of appointmentBookings) {
      if (b.status === 'CANCELLED') continue;
      const d = new Date(b.meetingTime);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${d.getHours()}`;
      let arr = map.get(key);
      if (!arr) {
        arr = [];
        map.set(key, arr);
      }
      arr.push(b);
    }
    return map;
  }, [showAppt, appointmentBookings]);

  const gridColsClass = singleDay ? 'grid-cols-[64px_1fr]' : 'grid-cols-[64px_repeat(7,1fr)]';

  return (
    <div className="w-full h-full flex flex-col bg-[var(--surface-canvas)] select-none overflow-hidden">
      {/* 1. Sticky Week Day Column Headers */}
      <div className={`grid ${gridColsClass} border-b border-[var(--border-grid)] bg-[var(--surface-canvas)] shrink-0 z-20`}>
        <div className="py-2.5 px-2 text-center text-[11px] font-mono font-medium text-[var(--text-muted)] border-r border-[var(--border-grid)] flex items-center justify-center">
          GMT+7
        </div>
        {weekDays.map((wd) => {
          const isSelected =
            wd.day === selectedDay && wd.month === selectedMonth && wd.year === selectedYear;
          const isToday =
            wd.day === todayDay && wd.month === todayMonth && wd.year === todayYear;

          return (
            <div
              key={`hdr-${wd.day}-${wd.month}`}
              onClick={() => selectDate(wd.day, wd.month, wd.year)}
              className={`py-2 px-1 text-center cursor-pointer transition-colors border-r border-[var(--border-grid)] last:border-r-0 ${
                isSelected ? 'bg-[var(--google-blue-primary)]/10' : 'hover:bg-[#1C1D1F]'
              }`}
            >
              <span className="text-[11px] font-medium text-[var(--text-secondary)] uppercase tracking-wider block">
                {wd.dayName}
              </span>
              <div className="mt-0.5 flex items-center justify-center">
                {isToday ? (
                  <span className="w-6 h-6 rounded-full bg-[var(--google-blue-primary)] text-white font-bold text-xs flex items-center justify-center shadow-xs">
                    {wd.day}
                  </span>
                ) : (
                  <span className={`text-xs font-semibold ${isSelected ? 'w-6 h-6 rounded-full bg-[var(--google-blue-primary)] text-white flex items-center justify-center' : 'text-[var(--text-primary)]'}`}>
                    {wd.day}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 2. Scrollable Timeline Grid */}
      <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-grid)]/60 custom-scrollbar">
        {hours.map((h) => {
          const targetHour = parseInt(h.split(':')[0], 10);
          return (
            <div key={h} className={`grid ${gridColsClass} min-h-[52px] group`}>
              {/* Time Label Column */}
              <div className="py-1 px-1.5 text-center text-[11px] font-mono text-[var(--text-muted)] border-r border-[var(--border-grid)] flex items-start justify-center pt-2 select-none">
                {h}
              </div>

              {/* 7 Day Columns */}
              {weekDays.map((wd) => {
                const cellKey = `${wd.year}-${wd.month}-${wd.day}-${targetHour}`;
                const daySlots = slotsByDowHour.get(`${wd.dow}-${targetHour}`) ?? EMPTY_SLOTS;
                const dayBookings = bookingsByDayHour.get(cellKey) ?? EMPTY_BOOKINGS;
                const dayHourEvents = eventsByDayHour.get(cellKey) ?? EMPTY_EVENTS;

                return (
                  <div
                    key={`${h}-${wd.day}-${wd.month}`}
                    onClick={() => {
                      selectDate(wd.day, wd.month, wd.year);
                      if (dayHourEvents.length === 0 && daySlots.length === 0 && dayBookings.length === 0) {
                        openModal('create');
                      }
                    }}
                    className="p-1 border-r border-[var(--border-grid)] last:border-r-0 transition-colors hover:bg-[#161719] flex flex-col gap-1 cursor-pointer overflow-hidden min-h-[52px]"
                  >
                    {daySlots.map((slot, idx) => (
                      <div
                        key={`slot-${slot.dayIndex}-${idx}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          const rect = e.currentTarget.getBoundingClientRect();
                          setApptPopover({ kind: 'availability', slot, settings: appointmentSettings!, x: rect.right, y: rect.top });
                        }}
                        className="px-1.5 py-1 rounded text-xs bg-[#8AB4F8]/12 hover:bg-[#8AB4F8]/20 border border-[#8AB4F8]/35 border-l-[3px] border-l-[#8AB4F8] text-[#e8eaed] font-medium truncate cursor-pointer transition-colors"
                        title={`${appointmentSettings?.title || 'Lịch hẹn đặt trước'} (${slot.startTime} – ${slot.endTime})`}
                      >
                        <div className="flex items-center gap-1 min-w-0">
                          <CalendarClock className="w-3 h-3 text-[#8AB4F8] shrink-0" />
                          <span className="truncate">{appointmentSettings?.title || 'Lịch hẹn'}</span>
                        </div>
                      </div>
                    ))}
                    {dayBookings.map((b) => (
                      <div
                        key={`booking-${b.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          const rect = e.currentTarget.getBoundingClientRect();
                          setApptPopover({ kind: 'booking', booking: b, x: rect.right, y: rect.top });
                        }}
                        className="px-1.5 py-1 rounded text-xs bg-[#0D9488] hover:bg-[#0f766e] text-white font-medium truncate shadow-xs cursor-pointer transition-colors"
                        title={`${b.clientName}${b.topic ? ` • ${b.topic}` : ''}`}
                      >
                        <div className="flex items-center gap-1 min-w-0">
                          <CalendarCheck className="w-3 h-3 text-white shrink-0" />
                          <span className="truncate">{b.clientName}</span>
                        </div>
                      </div>
                    ))}
                    {dayHourEvents.map((ev) => {
                      const isRoutine = ev.type === 'routine';
                      const chipBg = isRoutine
                        ? 'bg-[#b45309] hover:bg-[#92400e]'
                        : 'bg-[var(--google-blue-primary)] hover:bg-[#1B66CA]';

                      return (
                        <div
                          key={ev.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            openModal('detail', ev.id);
                          }}
                          className={`px-1.5 py-1 rounded text-xs text-white font-medium truncate shadow-xs transition-colors cursor-pointer ${chipBg}`}
                          title={`${ev.time ? ev.time + ' - ' : ''}${ev.title}`}
                        >
                          <div className="flex items-center gap-1 min-w-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-white/90 shrink-0" />
                            <span className="font-semibold text-xs text-white shrink-0 font-mono">
                              {ev.time ? ev.time.split(' ')[0] : ''}
                            </span>
                            <span className="truncate">{ev.title}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      <AppointmentPopover target={apptPopover} onClose={() => setApptPopover(null)} />
    </div>
  );
};
