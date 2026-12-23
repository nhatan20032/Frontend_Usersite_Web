import type {
  AvailabilityStatus,
  EventRsvpStatus,
  FrequencyType,
  SubscriptionTier as EnumSubscriptionTier,
} from '../constants/enums';
export type SubscriptionTier = EnumSubscriptionTier;
export type AccountRole = 'FREE' | 'TRIAL' | 'PREMIUM' | 'FREE_USER' | 'PREMIUM_USER' | 'SUPER_ADMIN';
export type Language = 'vi' | 'en';

export interface User {
  id?: string;
  isLoggedIn: boolean;
  name: string;
  email: string;
  phone?: string;
  birthday?: string; // Format: YYYY-MM-DD
  role: AccountRole;
  subscriptionTier: SubscriptionTier;
  isPremium: boolean;
  planName?: string;
  planExpiresAt?: string;
  features?: string[];
  avatarInitial: string;
  avatarUrl?: string;
}

export interface SubscriptionPlanDto {
  id: string;
  name: string;
  durationMonths: number;
  originalPrice: number;
  featuresJson?: string;
  isPopular: boolean;
  isActive: boolean;
}

export type ThemeName = string;

export type CalendarViewMode = 'day' | 'month' | 'week' | 'agenda';

export type Priority = 'high' | 'medium' | 'low';

export interface CalendarEvent {
  backendId?: string;
  id: number;
  type: 'routine' | 'event';
  title: string;
  time: string;
  endTime?: string;
  reminderMinutesBefore?: number;
  priority: Priority;
  year: number;
  month: number; // 0-11
  day: number;
  streak?: number;
  completed?: boolean;
  isPremium?: boolean;
  frequency?: string;
  seriesId?: string;
  location?: string;
  latitude?: number;
  longitude?: number;
  travelTime?: string;
  alertTime?: string;
  description?: string;
  attendees?: string[];
  hasMeet?: boolean;
  colorTag?: string;
  categoryId?: string;
  status?: AvailabilityStatus;
  subroutines?: SubTask[];
  visibility?: 'private' | 'friends' | 'public';
  isShared?: boolean;
  isMasked?: boolean;
  ownerId?: string;
  ownerName?: string;
  attendeeResponses?: Record<string, EventRsvpStatus>;
  isInvited?: boolean;
  myResponseStatus?: EventRsvpStatus;
  organizerEmail?: string;
  organizerName?: string;
  routineFrequencyType?: FrequencyType;
  routineFrequencyConfig?: { daysOfWeek?: number[]; intervalDays?: number | null } | null;
}

export interface CreateRoutineInput {
  title: string;
  time?: string;
  frequency?: string;
  priority?: Priority;
  subroutines?: string[];
  categoryId?: string;
}

export interface SubTask {
  backendId?: string;
  id: number;
  title: string;
  completed: boolean;
}

export interface CreateTaskInput {
  title: string;
  dueDate?: string;
  priority?: Priority;
  reminders?: string;
  reminderChannels?: string[];
  subtasks?: { title: string; completed?: boolean }[];
  colorTag?: string;
  categoryId?: string;
}

export interface TaskItem {
  backendId?: string;
  description?: string;
  id: number;
  title: string;
  dueDate: string;
  priority: Priority;
  completed: boolean;
  reminders?: string;
  reminderChannels?: string[];
  subtasks: SubTask[];
  colorTag?: string;
  categoryId?: string;
}

export type ToastType = 'info' | 'success' | 'warning' | 'error';

export interface ToastNotification {
  id: string;
  title: string;
  message: string;
  type: ToastType;
  duration?: number;
}

export type ActiveModalType = 'create' | 'detail' | 'checkout' | 'limit' | 'settings' | 'upgrade' | 'recurring-action' | 'appointment-schedule' | 'smart-schedule' | 'edit' | 'focus' | 'analytics' | 'feedback' | null;

/** Khoảng giờ rảnh, tính bằng phút kể từ 00:00 */
export interface TimeRange {
  id: string;
  start: number;
  end: number;
}

export interface DailyAvailabilitySlot {
  id: string;
  dayIndex: number; // 0: Sunday, 1: Monday, ... 6: Saturday
  dayNameVi: string;
  dayNameEn: string;
  isAvailable: boolean;
  ranges: TimeRange[];
  /** @deprecated dùng `ranges` */
  startTime?: string;
  /** @deprecated dùng `ranges` */
  endTime?: string;
}

export interface CalendarCategory {
  id: string;
  name: string;
  color: string;
  isBuiltIn?: boolean;
}

export interface CategoryFilters {
  routine: boolean;
  event: boolean;
  task: boolean;
  [key: string]: boolean;
}

export type RightSidebarTab = 'tasks' | 'notes-routine' | 'contacts';

export interface NoteChecklistItem {
  id: string;
  text: string;
  completed: boolean;
}

export interface KeepNote {
  id: string;
  title: string;
  content?: string;
  isPinned?: boolean;
  color?: 'amber' | 'blue' | 'green' | 'purple';
  tags?: string[];
  checklist?: NoteChecklistItem[];
  updatedAt: string;
}
