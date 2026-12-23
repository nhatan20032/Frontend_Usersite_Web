import type { CalendarEvent, TaskItem } from '../types';
import { AvailabilityStatus, PriorityLevel, ReminderChannel, TaskItemStatus } from '../constants/enums';
import type { EventDto } from './eventApi';
import type { RoutineDto } from './routineApi';
import type { TaskDto } from './taskApi';

// Numeric UI keys stay stable while API operations always use the original UUID.
const ids = new Map<string, number>();
let nextId = 1000000000;
export const uiId = (id: string): number => {
  if (!ids.has(id)) ids.set(id, nextId++);
  return ids.get(id)!;
};
export const priorityToApi = (priority: string): PriorityLevel =>
  priority === 'high' ? PriorityLevel.HIGH : priority === 'low' ? PriorityLevel.LOW : PriorityLevel.MEDIUM;

const priorityToUi = (p: PriorityLevel | number | undefined): 'low' | 'medium' | 'high' => {
  if (p === PriorityLevel.HIGH || p === PriorityLevel.URGENT || Number(p) >= 2) return 'high';
  if (p === PriorityLevel.LOW || p === 0) return 'low';
  return 'medium';
};

const normalizeChannel = (ch: ReminderChannel | number | string): ReminderChannel | null => {
  if (ch === 0 || String(ch).toUpperCase() === ReminderChannel.PUSH) return ReminderChannel.PUSH;
  if (ch === 2 || String(ch).toUpperCase() === ReminderChannel.EMAIL) return ReminderChannel.EMAIL;
  if (ch === 4 || String(ch).toUpperCase() === ReminderChannel.IN_APP || String(ch).toUpperCase() === 'INAPP') return ReminderChannel.IN_APP;
  return null;
};

export const taskFromDto = (t: TaskDto): TaskItem => {
  const channels = (t.reminders || [])
    .map(r => normalizeChannel(r.channel))
    .filter((c): c is ReminderChannel => Boolean(c));
  const uniqueChannels = channels.length > 0 ? Array.from(new Set(channels)) : (t.reminderChannels?.length ? t.reminderChannels : [ReminderChannel.PUSH]);
  return {
    id: uiId(t.id), backendId: t.id, title: t.title, description: t.description,
    dueDate: t.dueDate || '', priority: priorityToUi(t.priority),
    completed: t.status === TaskItemStatus.COMPLETED || t.status === 1, categoryId: t.categoryId, colorTag: t.colorTag,
    reminders: t.reminderMinutesBefore == null ? undefined : (t.reminderMinutesBefore === 1440 ? '1d' : `${t.reminderMinutesBefore}m`),
    reminderChannels: uniqueChannels,
    subtasks: (t.subTasks || []).map(s => ({ id: uiId(s.id), backendId: s.id, title: s.title, completed: s.status === TaskItemStatus.COMPLETED || s.status === 1 })),
  };
};
export const recurrenceRuleFromFrequency = (frequency?: string): string | undefined => {
  if (!frequency) return undefined;
  const f = frequency.trim().toLowerCase();
  if (f.includes('hàng ngày') || f.includes('daily')) return 'DAILY';
  if (f.includes('thứ 2') || f.includes('weekday') || f.includes('mon - fri') || f.includes('trong tuần')) return 'WEEKDAYS';
  if (f.includes('hàng tuần') || f.includes('weekly')) return 'WEEKLY';
  if (f.includes('3 ngày') || f.includes('3 days') || f.includes('interval')) return 'INTERVAL_3';
  if (f.includes('hàng tháng') || f.includes('monthly')) return 'MONTHLY';
  return undefined;
};

export const frequencyFromRecurrenceRule = (rule?: string): string | undefined => {
  switch (rule?.trim().toUpperCase()) {
    case 'DAILY': return 'Hàng ngày';
    case 'WEEKDAYS': return 'Trong tuần (Thứ 2 - Thứ 6)';
    case 'WEEKLY': return 'Hàng tuần';
    case 'INTERVAL_3': return 'Mỗi 3 ngày';
    case 'MONTHLY': return 'Hàng tháng';
    default: return undefined;
  }
};

export const eventFromDto = (e: EventDto): CalendarEvent => {
  const start = new Date(e.startTime);
  return { id: uiId(e.id), backendId: e.id, type: 'event', title: e.title,
    time: start.toTimeString().slice(0, 5), endTime: new Date(e.endTime).toTimeString().slice(0, 5),
    year: start.getFullYear(), month: start.getMonth(), day: start.getDate(), priority: priorityToUi(e.priority),
    categoryId: e.categoryId, attendees: e.attendees, status: e.availabilityStatus ? (String(e.availabilityStatus).toUpperCase() === AvailabilityStatus.FREE ? AvailabilityStatus.FREE : AvailabilityStatus.BUSY) : undefined, reminderMinutesBefore: e.alertTime ? Math.round((start.getTime() - new Date(e.alertTime).getTime()) / 60000) : undefined,
    alertTime: e.alertTime ? new Date(e.alertTime).toLocaleString() : undefined,
    location: e.locationText, latitude: e.latitude, longitude: e.longitude, travelTime: e.travelTimeText, description: e.description, colorTag: e.colorTag, seriesId: e.seriesId,
    frequency: frequencyFromRecurrenceRule(e.recurrenceRule),
    visibility: e.visibility, isMasked: e.isMasked, ownerId: e.ownerId, ownerName: e.ownerName, isShared: !!e.ownerId,
    attendeeResponses: e.attendeeResponses, isInvited: e.isInvited, myResponseStatus: e.myResponseStatus,
    organizerEmail: e.organizerEmail, organizerName: e.organizerName,
  };
};
const normalizeRoutineFrequency = (ft: number | string): 'DAILY' | 'WEEKLY' | 'CUSTOM_DAYS' => {
  if (ft === 1 || String(ft).toUpperCase() === 'WEEKLY') return 'WEEKLY';
  if (ft === 2 || String(ft).toUpperCase() === 'CUSTOM_DAYS') return 'CUSTOM_DAYS';
  return 'DAILY';
};

export const routineFromDto = (r: RoutineDto): CalendarEvent => {
  const parsed = r.createdAt ? new Date(r.createdAt) : new Date();
  const anchor = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const freqType = normalizeRoutineFrequency(r.frequencyType);
  return {
    id: uiId(r.id),
    backendId: r.id,
    type: 'routine',
    title: r.title,
    time: r.targetTime || '07:00',
    year: anchor.getFullYear(),
    month: anchor.getMonth(),
    day: anchor.getDate(),
    priority: 'medium',
    categoryId: 'routine',
    colorTag: '#FDD663',
    streak: r.streakCount,
    completed: r.completedToday || false,
    frequency: freqType === 'WEEKLY' ? 'Hàng tuần' : freqType === 'CUSTOM_DAYS' ? 'Tùy chỉnh' : 'Hàng ngày',
    routineFrequencyType: freqType,
    routineFrequencyConfig: r.frequencyConfig ?? null,
    subroutines: r.subroutines || [],
  };
};

export const isEventOnDate = (e: CalendarEvent, year: number, month: number, day: number): boolean => {
  if (e.type !== 'routine') {
    return e.year === year && e.month === month && e.day === day;
  }
  const anchorMs = Date.UTC(e.year, e.month, e.day);
  const targetMs = Date.UTC(year, month, day);
  const diffDays = Math.round((targetMs - anchorMs) / 86400000);
  if (diffDays < 0) return false;

  switch (e.routineFrequencyType || 'DAILY') {
    case 'WEEKLY': {
      const days = e.routineFrequencyConfig?.daysOfWeek;
      if (days && days.length > 0) {
        const iso = ((new Date(year, month, day).getDay() + 6) % 7) + 1;
        return days.includes(iso);
      }
      return diffDays % 7 === 0;
    }
    case 'CUSTOM_DAYS': {
      const interval =
        e.routineFrequencyConfig?.intervalDays && e.routineFrequencyConfig.intervalDays > 0
          ? e.routineFrequencyConfig.intervalDays
          : 3;
      return diffDays % interval === 0;
    }
    default:
      return true;
  }
};
export const eventPayload = (e: Omit<CalendarEvent, 'id'>) => {
  const dateAt = (time: string) => {
    const match = time.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    if (!match) throw new Error('Giờ không hợp lệ');
    let hour = Number(match[1]);
    if (match[3] && hour <= 12) hour = hour % 12 + (match[3].toUpperCase() === 'PM' ? 12 : 0);
    return new Date(e.year, e.month, e.day, hour, Number(match[2]));
  };
  const start = dateAt(e.time);
  const end = e.endTime ? dateAt(e.endTime) : new Date(start.getTime() + 3600000);
  if (end <= start) throw new Error('Giờ kết thúc phải sau giờ bắt đầu');
  const timeZoneId = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  return {
    title: e.title,
    description: e.description,
    locationText: e.location,
    latitude: e.latitude,
    longitude: e.longitude,
    travelTimeText: e.travelTime,
    startTime: start.toISOString(),
    endTime: end.toISOString(),
    recurrenceRule: recurrenceRuleFromFrequency(e.frequency),
    timeZoneId,
    colorTag: e.colorTag,
    seriesId: e.seriesId,
    categoryId: e.categoryId,
    attendees: e.attendees,
    priority: priorityToApi(e.priority),
    availabilityStatus: e.status && String(e.status).toUpperCase() === AvailabilityStatus.FREE ? AvailabilityStatus.FREE : AvailabilityStatus.BUSY,
    reminderMinutesBefore: e.reminderMinutesBefore,
    visibility: e.visibility || 'private',
  };
};

export const isRecurringEvent = (
  e?: Pick<CalendarEvent, 'type' | 'seriesId' | 'frequency'> | null
): boolean =>
  Boolean(e && e.type === 'event' && (e.seriesId || (e.frequency && e.frequency !== 'Một lần')));
