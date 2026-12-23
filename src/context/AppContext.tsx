import { usePreferences } from './PreferencesContext';
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import type {
  CalendarEvent,
  TaskItem,
  CreateTaskInput,
  CreateRoutineInput,
  CalendarViewMode,
  ThemeName,
  CalendarCategory,
  CategoryFilters,
  ToastNotification,
  ToastType,
  ActiveModalType,
  Priority,
  RightSidebarTab,
  KeepNote,
  NoteChecklistItem,
} from '../types';
import { useAuth } from './AuthContext';
import { getVietnamHolidays } from '../utils/vietnamHolidays';
import { eventApi } from '../api/eventApi';
import { routineApi } from '../api/routineApi';
import { taskApi } from '../api/taskApi';
import { eventFromDto, eventPayload, routineFromDto, taskFromDto, priorityToApi } from '../api/calendarMapping';
import { AvailabilityStatus, BookingStatus, FrequencyType, PriorityLevel, ReminderChannel, TaskItemStatus } from '../constants/enums';
import { noteApi } from '../api/noteApi';
import { categoryApi } from '../api/categoryApi';
import { appointmentApi, type AvailabilitySettingDto, type BookingDto } from '../api/appointmentApi';
import { syncHubClient, type SyncHubState } from '../services/syncHubClient';

export type SyncStatus = 'disconnected' | 'connected_syncing' | 'connected_error' | 'synced';

interface AppContextType {
  // Calendar & Events
  eventsData: CalendarEvent[];
  selectedDay: number;
  selectedMonth: number; // 0-indexed (0 = Jan, 11 = Dec)
  selectedYear: number;
  calendarView: CalendarViewMode;
  categories: CalendarCategory[];
  categoryFilters: CategoryFilters;
  searchQuery: string;
  activeEventId: number | null;
  activeEditItem: { id: number, type: 'task' | 'event' } | null;
  addEvent: (
    event: Omit<CalendarEvent, 'id'>,
    options?: {
      clientRequestId?: string;
      payloadOverride?: ReturnType<typeof eventPayload>;
      rethrow?: boolean;
    }
  ) => Promise<boolean>;
  updateEvent: (id: number, updated: Partial<CalendarEvent>) => Promise<boolean>;
  deleteEvent: (id: number, deleteAllSeries?: boolean) => void;
  activeRecurringEvent: CalendarEvent | null;
  recurringActionType: 'delete' | 'edit';
  openRecurringModal: (event: CalendarEvent, action?: 'delete' | 'edit') => void;
  closeRecurringModal: () => void;
  toggleCheckInRoutine: (id: number) => void;
  addRoutine: (input: CreateRoutineInput) => Promise<boolean>;
  addSubroutine: (routineId: number, title: string) => void;
  toggleSubroutine: (routineId: number, subroutineId: number) => void;
  deleteSubroutine: (routineId: number, subroutineId: number) => void;
  setCalendarView: (view: CalendarViewMode) => void;
  selectDate: (day: number, month?: number, year?: number) => void;
  selectToday: () => void;
  prevMonth: () => void;
  nextMonth: () => void;
  addCategory: (name: string, color: string) => void;
  deleteCategory: (id: string) => void;
  setCategoryFilters: React.Dispatch<React.SetStateAction<CategoryFilters>>;
  setSearchQuery: (query: string) => void;

  // Friends Calendar Sharing
  connectedFriends: Array<{ id: string; name: string; email: string; avatarBg: string }>;
  selectedFriendIds: string[];
  toggleFriendCalendar: (friendUserId: string) => void;
  refreshFriends: () => Promise<boolean>;
  respondToEvent: (eventId: number, status: 'ACCEPTED' | 'DECLINED') => Promise<boolean>;
  syncStatus: SyncStatus;
  retrySync: () => Promise<void>;

  // Tasks & Subtasks
  tasksData: TaskItem[];
  addTask: (input: string | CreateTaskInput, priority?: Priority) => Promise<boolean>;
  addSubtask: (taskId: number, title: string) => void;
  deleteSubtask: (taskId: number, subtaskId: number) => void;
  deleteTask: (id: number) => void;
  updateTask: (id: number, updated: Partial<TaskItem>) => Promise<boolean>;
  toggleTask: (id: number) => void;
  toggleSubtask: (taskId: number, subtaskId: number) => void;

  // Layout & Sidebars
  isLeftSidebarOpen: boolean;
  isRightSidebarOpen: boolean;
  toggleLeftSidebar: () => void;
  toggleRightSidebar: () => void;
  rightSidebarTab: RightSidebarTab;
  setRightSidebarTab: (tab: RightSidebarTab) => void;
  openRightSidebarTab: (tab: RightSidebarTab) => void;

  // Keep Notes
  notesData: KeepNote[];
  addNote: (note: Omit<KeepNote, 'id' | 'updatedAt'>) => Promise<boolean>;
  updateNote: (id: string, updated: Partial<Omit<KeepNote, 'id'>>) => Promise<boolean>;
  toggleNotePin: (id: string) => void;
  deleteNote: (id: string) => void;
  toggleNoteChecklistItem: (noteId: string, itemId: string) => void;

  // Day Inspector
  isDayInspectorOpen: boolean;
  openDayInspector: (day?: number) => void;
  closeDayInspector: () => void;

  // Theme
  currentTheme: ThemeName;
  setTheme: (theme: ThemeName) => Promise<boolean>;

  // Modals & Navigation
  activeModal: ActiveModalType;
  settingsInitialTab: string;
  openModal: (modal: ActiveModalType, param?: any) => void;
  closeModal: () => void;
  triggerPremiumFeature: (featureName: string) => void;

  // Appointments
  appointmentSettings: AvailabilitySettingDto | null;
  appointmentBookings: BookingDto[];
  refreshAppointments: () => Promise<void>;
  updateBookingStatus: (id: string, status: BookingStatus) => Promise<boolean>;
  cancelBooking: (id: string, reason: string) => Promise<boolean>;

  // Toast Notifications
  toasts: ToastNotification[];
  showToast: (title: string, message: string, type?: ToastType, duration?: number) => void;
  removeToast: (id: string) => void;
}

const defaultCategories: CalendarCategory[] = [
  { id: 'routine', name: 'Thói quen hằng ngày', color: '#FDD663', isBuiltIn: true },
  { id: 'event', name: 'Sự kiện & Hội thảo', color: '#8AB4F8', isBuiltIn: true },
  { id: 'appointment', name: 'Lịch hẹn đặt trước', color: '#8AB4F8', isBuiltIn: true },
  { id: 'task', name: 'Nhiệm vụ & Deadline', color: '#81C995', isBuiltIn: true },
  { id: 'birthday', name: 'Sinh nhật cá nhân', color: '#FF7597', isBuiltIn: true },
  { id: 'holiday', name: 'Ngày lễ theo khu vực', color: '#C58AF9', isBuiltIn: true },
];

const AppContext = createContext<AppContextType | undefined>(undefined);

// Helpers to map between local KeepNote types and backend KeepNoteDto
const mapDtoToKeepNote = (dto: any): KeepNote => ({
  id: dto.id,
  title: dto.title,
  content: dto.content,
  isPinned: dto.isPinned,
  color: (['amber', 'blue', 'green', 'purple'].includes(dto.color) ? dto.color : 'blue') as KeepNote['color'],
  tags: dto.tags,
  checklist: dto.checklist?.map((c: any) => ({
    id: c.id,
    text: c.text,
    completed: c.isCompleted ?? c.completed ?? false,
  })),
  updatedAt: dto.updatedAt || 'Vừa xong',
});

const mapKeepNoteToDtoChecklist = (items?: NoteChecklistItem[]): any[] | undefined =>
  items?.map((c) => ({
    id: c.id,
    text: c.text,
    completed: c.completed,
  }));

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentRole, currentUser } = useAuth();
  const [hubState, setHubState] = useState<SyncHubState>(() => syncHubClient.getState());
  const [appointmentSettings, setAppointmentSettings] = useState<AvailabilitySettingDto | null>(null);
  const [appointmentBookings, setAppointmentBookings] = useState<BookingDto[]>([]);
  const [dataSyncState, setDataSyncState] = useState<'idle' | 'loading' | 'ok' | 'error'>('idle');
  const loadSeqRef = useRef(0);
  const friendsSeqRef = useRef(0);
  const currentUserIdRef = useRef<string | null>(currentUser?.id ?? null);
  currentUserIdRef.current = currentUser?.id ?? null;
  const loadFnRef = useRef<(() => Promise<void>) | null>(null);

  // Dynamic real system date initialization
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState<number>(() => now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(() => now.getMonth());
  const [selectedDay, setSelectedDay] = useState<number>(() => now.getDate());

  // Dynamic Categories state
  const [categories, setCategories] = useState<CalendarCategory[]>( defaultCategories );


  // Persistent storage for Events and Tasks
  const [eventsData, setEventsData] = useState<CalendarEvent[]>( [] );
  const { preferences, save: savePreferences } = usePreferences();

  // Read-only holidays come from the backend, never saved as user events.
  useEffect(() => {
    if (!currentUser) return;
    let active = true;
    let request = 0;
    const refresh = async () => {
      const id = ++request;
      try {
        const holidays = await getVietnamHolidays(selectedYear, preferences.language);
        if (active && id === request) setEventsData(prev => [...prev.filter(e => e.categoryId !== 'holiday'), ...holidays]);
      } catch (e) {
        if (active && id === request) {
          setEventsData(prev => prev.filter(e => e.categoryId !== 'holiday'));
          if ((e as { status?: number })?.status !== 401) {
            showToast('Chưa tải được ngày lễ', e instanceof Error ? e.message : 'Lỗi kết nối', 'error');
          }
        }
      }
    };
    void refresh();
    const interval = window.setInterval(refresh, 60 * 60 * 1000);
    window.addEventListener('holiday-region-changed', refresh);
    return () => { active = false; clearInterval(interval); window.removeEventListener('holiday-region-changed', refresh); };
  }, [selectedYear, currentUser?.id, preferences.language]);

  // Real-time Personal Birthday Event Sync onto Calendar
  useEffect(() => {
    if (!currentUser?.birthday) {
      setEventsData((prev) => prev.filter((e) => e.id !== 888888 && e.categoryId !== 'birthday'));
      return;
    }

    try {
      const [bYearStr, bMonthStr, bDayStr] = currentUser.birthday.split('-');
      if (!bMonthStr || !bDayStr) return;
      const bMonth = parseInt(bMonthStr, 10) - 1; // 0-indexed
      const bDay = parseInt(bDayStr, 10);
      const bYear = parseInt(bYearStr, 10);
      const age = selectedYear - bYear;

      const birthdayTitle = age > 0
        ? `Sinh nhật ${currentUser.name || 'bạn'} (${age} tuổi)`
        : `Sinh nhật ${currentUser.name || 'bạn'}`;

      const birthdayEvent: CalendarEvent = {
        id: 888888,
        type: 'event',
        title: birthdayTitle,
        time: 'Cả ngày',
        priority: 'high',
        year: selectedYear,
        month: bMonth,
        day: bDay,
        colorTag: '#FF7597',
        categoryId: 'birthday',
        status: AvailabilityStatus.FREE,
        description: `Chúc mừng sinh nhật ${currentUser.name || 'bạn'}. Chúc bạn tuổi mới nhiều sức khỏe, may mắn và hạnh phúc.`,
      };

      setEventsData((prev) => {
        const withoutOld = prev.filter((e) => e.id !== 888888 && e.categoryId !== 'birthday');
        return [birthdayEvent, ...withoutOld];
      });
    } catch (err) {
      console.warn('Lỗi xử lý ngày sinh nhật:', err);
    }
  }, [currentUser?.birthday, currentUser?.name, selectedYear]);

  const [tasksData, setTasksData] = useState<TaskItem[]>( [] );



  const [calendarView, setCalendarViewMode] = useState<CalendarViewMode>('month');
  const currentTheme = preferences.currentTheme;
  const [categoryFilters, setCategoryFilters] = useState<CategoryFilters>(() => {
    const initial: CategoryFilters = { routine: true, event: true, task: true, holiday: true };
    categories.forEach((cat) => {
      initial[cat.id] = true;
    });
    return initial;
  });
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [isLeftSidebarOpen, setIsLeftSidebarOpen] = useState<boolean>(true);
  const [isRightSidebarOpen, setIsRightSidebarOpen] = useState<boolean>(true);
  const [rightSidebarTab, setRightSidebarTab] = useState<RightSidebarTab>('tasks');

  const [notesData, setNotesData] = useState<KeepNote[]>( [] );

  // Friends Calendar Sharing State
  const [connectedFriends, setConnectedFriends] = useState<Array<{ id: string; name: string; email: string; avatarBg: string }>>([]);
  const [selectedFriendIds, setSelectedFriendIds] = useState<string[]>([]);

  const refreshFriends = useCallback(async (): Promise<boolean> => {
    const seq = ++friendsSeqRef.current;
    if (!currentUser) {
      setConnectedFriends([]);
      setSelectedFriendIds([]);
      return true;
    }
    const targetUserId = currentUser.id;
    try {
      const friends = await eventApi.getConnectedFriends();
      if (currentUserIdRef.current !== targetUserId) return false;
      if (friendsSeqRef.current !== seq) return true;
      const colors = ['#8AB4F8', '#81C995', '#FDD663', '#F28B82', '#C58AF9', '#78D9EC'];
      const mapped = friends.map((f, i) => ({
        id: (f as any).friendUserId || f.id,
        name: f.name,
        email: f.email,
        avatarBg: colors[i % colors.length],
      }));
      setConnectedFriends(mapped);

      // Chỉ giữ lại các friendId hợp lệ của user hiện tại và tự động bật hiển thị
      const friendIds = mapped.map((m) => m.id);
      const validSet = new Set(friendIds);
      setSelectedFriendIds((prev) => Array.from(new Set([...prev.filter((id) => validSet.has(id)), ...friendIds])));
      return true;
    } catch (err) {
      console.warn('Lỗi tải danh sách bạn bè:', err);
      return false;
    }
  }, [currentUser]);

  const toggleFriendCalendar = useCallback((friendUserId: string) => {
    setSelectedFriendIds((prev) =>
      prev.includes(friendUserId)
        ? prev.filter((id) => id !== friendUserId)
        : [...prev, friendUserId]
    );
  }, []);

  const respondToEvent = useCallback(async (eventId: number, status: 'ACCEPTED' | 'DECLINED') => {
    const target = eventsData.find((e) => e.id === eventId);
    if (!target?.backendId) return false;
    try {
      const res = await eventApi.respondToEvent(target.backendId, status);
      setEventsData((prev) =>
        prev.map((e) =>
          e.id === eventId
            ? { ...e, myResponseStatus: status, attendeeResponses: res.attendeeResponses }
            : e
        )
      );
      showToast(
        status === 'ACCEPTED' ? 'Đã xác nhận tham gia' : 'Đã từ chối lời mời',
        target.title,
        status === 'ACCEPTED' ? 'success' : 'info'
      );
      return true;
    } catch (err) {
      showToast('Không thể gửi phản hồi', err instanceof Error ? err.message : 'Lỗi kết nối', 'error');
      return false;
    }
  }, [eventsData]);

  useEffect(() => {
    const validIds = selectedFriendIds.filter((id) => connectedFriends.some((f) => f.id === id));
    if (!currentUser || validIds.length === 0) {
      setEventsData((prev) => prev.filter((e) => !e.isShared));
      return;
    }

    let active = true;
    const loadFriendEvents = async () => {
      try {
        const timeZoneId = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
        const allShared = await Promise.all(
          validIds.map((fId) =>
            eventApi.getSharedFriendEvents(fId, selectedYear, selectedMonth + 1, timeZoneId)
          )
        );
        if (!active) return;
        const mappedEvents = allShared.flat().map(eventFromDto);
        setEventsData((prev) => [
          ...prev.filter((e) => !e.isShared),
          ...mappedEvents,
        ]);
      } catch (err) {
        if (active) {
          showToast('Không tải được lịch bạn bè', err instanceof Error ? err.message : 'Lỗi kết nối', 'error');
        }
      }
    };

    void loadFriendEvents();
    return () => {
      active = false;
    };
  }, [currentUser, connectedFriends, selectedFriendIds, selectedYear, selectedMonth]);


  useEffect(() => {
    if (!currentUser?.id) {
      setHubState('disconnected');
      void syncHubClient.stop();
      return;
    }
    void syncHubClient.start();
    return () => {
      void syncHubClient.stop();
    };
  }, [currentUser?.id]);

  useEffect(() => {
    let active = true;
    let needsReconnectReload = false;
    loadSeqRef.current += 1;
    setTasksData([]); setNotesData([]); setCategories(defaultCategories);
    setAppointmentSettings(null); setAppointmentBookings([]);
    setConnectedFriends([]); setSelectedFriendIds([]);
    setEventsData(prev => prev.filter(e => e.categoryId === 'holiday' || (currentUser && e.categoryId === 'birthday')));
    if (!currentUser) {
      loadFnRef.current = null;
      setDataSyncState('idle');
      return;
    }
    const targetUserId = currentUser.id;
    const load = async () => {
      const seq = ++loadSeqRef.current;
      setDataSyncState('loading');
      try {
        const friendsPromise = refreshFriends();
        const [events, routines, tasks, notes, cats, apptSettings, apptBookings] = await Promise.all([
          eventApi.getEvents(), routineApi.getRoutines(), taskApi.getTasks(), noteApi.getNotes(), categoryApi.getCategories(),
          appointmentApi.getAvailability().catch(() => null),
          appointmentApi.getBookings().catch(() => [] as BookingDto[]),
        ]);
        if (!active || loadSeqRef.current !== seq || currentUserIdRef.current !== targetUserId) return;
        setEventsData(prev => [...prev.filter(e => e.categoryId === 'holiday' || e.categoryId === 'birthday' || Boolean(e.isShared)), ...events.map(eventFromDto), ...routines.map(routineFromDto)]);
        setTasksData(tasks.filter(t => !t.parentId).map(taskFromDto));
        setNotesData(notes.map(mapDtoToKeepNote));
        setAppointmentSettings(apptSettings);
        setAppointmentBookings(apptBookings);
        setCategories([...defaultCategories, ...cats.filter(c => !defaultCategories.some(d => d.id === c.id))]);
        setCategoryFilters(prev => ({ ...prev, ...Object.fromEntries(cats.map(c => [c.id, true])) }));
        const friendsOk = await friendsPromise;
        if (!active || loadSeqRef.current !== seq || currentUserIdRef.current !== targetUserId) return;
        if (!friendsOk) {
          setDataSyncState('error');
          showToast('Lỗi đồng bộ danh sách bạn bè', 'Dữ liệu cá nhân đã tải xong, nhưng không tải được danh sách bạn bè.', 'error');
          return;
        }
        setDataSyncState('ok');
      } catch (e) {
        if (!active || loadSeqRef.current !== seq || currentUserIdRef.current !== targetUserId) return;
        setDataSyncState('error');
        if ((e as { status?: number })?.status !== 401) showToast('Không tải được dữ liệu', e instanceof Error ? e.message : 'Lỗi kết nối', 'error');
      }
    };
    loadFnRef.current = load;
    const unsubState = syncHubClient.onStateChange((nextState) => {
      if (!active || currentUserIdRef.current !== targetUserId) return;
      setHubState(nextState);
      if (nextState === 'reconnecting' || nextState === 'disconnected') {
        needsReconnectReload = true;
      } else if (nextState === 'connected' && needsReconnectReload) {
        needsReconnectReload = false;
        void load();
      }
    });
    const unsubData = syncHubClient.onDataChanged(() => { void load(); });
    const unsubNotif = syncHubClient.onNotificationReceived(n => showToast(n.title, n.message, 'info'));
    void load();
    return () => {
      active = false;
      loadFnRef.current = null;
      unsubState();
      unsubData();
      unsubNotif();
    };
  }, [currentUser?.id, refreshFriends]);

  const openRightSidebarTab = (tab: RightSidebarTab) => {
    if (isRightSidebarOpen && rightSidebarTab === tab) {
      setIsRightSidebarOpen(false);
    } else {
      setRightSidebarTab(tab);
      setIsRightSidebarOpen(true);
    }
  };

  const reportError = (e: unknown) => showToast('Không thể lưu', e instanceof Error ? e.message : 'Lỗi kết nối', 'error');
  const addNote = async (note: Omit<KeepNote, 'id' | 'updatedAt'>) => {
    try {
      const saved = await noteApi.createNote({ ...note, checklist: mapKeepNoteToDtoChecklist(note.checklist) });
      if (note.isPinned) { await noteApi.togglePin(saved.id); saved.isPinned = true; }
      setNotesData(prev => [mapDtoToKeepNote(saved), ...prev.filter(n => n.id !== saved.id)]);
      showToast('Đã lưu', 'Đã tạo ghi chú', 'success'); return true;
    } catch (e) { reportError(e); return false; }
  };
  const toggleNotePin = async (id: string) => {
    try { const res = await noteApi.togglePin(id); setNotesData(prev => prev.map(n => n.id === id ? { ...n, isPinned: res.isPinned } : n)); }
    catch (e) { reportError(e); }
  };
  const deleteNote = async (id: string) => {
    try { await noteApi.deleteNote(id); setNotesData(prev => prev.filter(n => n.id !== id)); }
    catch (e) { reportError(e); }
  };
  const updateNote = async (id: string, updated: Partial<Omit<KeepNote, 'id'>>) => {
    const note = notesData.find(n => n.id === id); if (!note) return false;
    try {
      const next = { ...note, ...updated };
      const saved = await noteApi.updateNote(id, { ...next, checklist: mapKeepNoteToDtoChecklist(next.checklist) });
      setNotesData(prev => prev.map(n => n.id === id ? mapDtoToKeepNote(saved) : n)); return true;
    } catch (e) { reportError(e); return false; }
  };
  const toggleNoteChecklistItem = (noteId: string, itemId: string) => {
    const note = notesData.find(n => n.id === noteId);
    if (note) void updateNote(noteId, { checklist: note.checklist?.map(c => c.id === itemId ? { ...c, completed: !c.completed } : c) });
  };

  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);
  const [activeEventId, setActiveEventId] = useState<number | null>(null);
  const [activeEditItem, setActiveEditItem] = useState<{ id: number, type: 'task' | 'event' } | null>(null);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);

  const showToast = (title: string, message: string, type: ToastType = 'info', duration = 3000) => {
    const id = Date.now().toString() + Math.random().toString(36).substring(2, 5);
    setToasts((prev) => [...prev, { id, title, message, type, duration }]);
  };

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const selectDate = (day: number, month?: number, year?: number) => {
    setSelectedDay(day);
    if (month !== undefined) setSelectedMonth(month);
    if (year !== undefined) setSelectedYear(year);
  };

  const selectToday = () => {
    const today = new Date();
    setSelectedDay(today.getDate());
    setSelectedMonth(today.getMonth());
    setSelectedYear(today.getFullYear());
    showToast(
      'Hôm nay',
      `Đã chuyển đến ngày ${today.getDate()}/${today.getMonth() + 1}/${today.getFullYear()}.`,
      'info'
    );
  };

  const prevMonth = () => {
    if (selectedMonth === 0) {
      setSelectedMonth(11);
      setSelectedYear((prev) => prev - 1);
    } else {
      setSelectedMonth((prev) => prev - 1);
    }
  };

  const nextMonth = () => {
    if (selectedMonth === 11) {
      setSelectedMonth(0);
      setSelectedYear((prev) => prev + 1);
    } else {
      setSelectedMonth((prev) => prev + 1);
    }
  };

  const [isDayInspectorOpen, setIsDayInspectorOpen] = useState<boolean>(false);

  const openDayInspector = (day?: number) => {
    if (day !== undefined) setSelectedDay(day);
    setIsDayInspectorOpen(true);
  };

  const closeDayInspector = () => {
    setIsDayInspectorOpen(false);
  };

  const [activeRecurringEvent, setActiveRecurringEvent] = useState<CalendarEvent | null>(null);
  const [recurringActionType, setRecurringActionType] = useState<'delete' | 'edit'>('delete');

  const openRecurringModal = (event: CalendarEvent, action: 'delete' | 'edit' = 'delete') => {
    setActiveRecurringEvent(event);
    setRecurringActionType(action);
    openModal('recurring-action');
  };

  const closeRecurringModal = () => {
    setActiveRecurringEvent(null);
    closeModal();
  };

  const addEvent = async (
    newEvent: Omit<CalendarEvent, 'id'>,
    options?: {
      clientRequestId?: string;
      payloadOverride?: ReturnType<typeof eventPayload>;
      rethrow?: boolean;
    }
  ): Promise<boolean> => {
    if (newEvent.type === 'routine') return saveRoutine(newEvent);
    const year = newEvent.year || selectedYear;
    const month = newEvent.month !== undefined ? newEvent.month : selectedMonth;
    const day = newEvent.day || selectedDay;

    try {
      const payload = options?.payloadOverride ?? eventPayload({
        ...newEvent,
        year,
        month,
        day,
      });
      const savedDto = await eventApi.createEvent({
        ...payload,
        clientRequestId: options?.clientRequestId,
      });
      if (loadFnRef.current) {
        await loadFnRef.current();
      } else {
        const saved = eventFromDto(savedDto);
        setEventsData(prev => [saved, ...prev.filter(e => e.backendId !== saved.backendId)]);
      }
      return true;
    } catch (e) {
      reportError(e);
      if (options?.rethrow) throw e;
      return false;
    }
  };

  const saveRoutine = async (event: Omit<CalendarEvent, 'id'>): Promise<boolean> => {
    try {
      const saved = await routineApi.createRoutine({ title: event.title, targetTime: event.time,
        frequencyType: event.frequency?.includes('tuần') ? FrequencyType.WEEKLY : event.frequency?.includes('3 ngày') ? FrequencyType.CUSTOM_DAYS : FrequencyType.DAILY,
        frequencyValue: event.frequency?.includes('3 ngày') ? 'INTERVAL_3' : undefined, subroutines: event.subroutines });
      const item = routineFromDto(saved);
      setEventsData(prev => [item, ...prev.filter(e => e.backendId !== saved.id)]);
      return true;
    } catch (e) { reportError(e); return false; }
  };
  const deleteEvent = async (id: number, deleteAllSeries = false) => {
    const target = eventsData.find(e => e.id === id); if (!target?.backendId) return;
    try {
      if (target.type === 'routine') {
        await routineApi.deleteRoutine(target.backendId);
        setEventsData(prev => prev.filter(item => item.id !== target.id));
        return;
      }
      const deleteSeries = deleteAllSeries && Boolean(target.seriesId);
      await eventApi.deleteEvent(target.backendId, deleteSeries);
      if (deleteSeries) {
        setEventsData(prev => prev.filter(item => item.seriesId !== target.seriesId));
      } else {
        setEventsData(prev => prev.filter(item => item.id !== target.id));
      }
    } catch (e) { reportError(e); }
  };
  const updateEvent = async (id: number, updated: Partial<CalendarEvent>) => {
    const target = eventsData.find(e => e.id === id); if (!target?.backendId) return false;
    try {
      const next = { ...target, ...updated };
      if (target.type === 'routine') {
        const saved = await routineApi.updateRoutine(target.backendId, { title: next.title, targetTime: next.time, subroutines: next.subroutines, frequencyType: next.frequency?.includes('tuần') ? 1 : next.frequency?.includes('3 ngày') ? 2 : 0, frequencyValue: next.frequency?.includes('3 ngày') ? 'INTERVAL_3' : undefined });
        setEventsData(prev => prev.map(e => e.id === id ? routineFromDto(saved) : e));
      } else {
        const saved = eventFromDto(await eventApi.updateEvent(target.backendId, eventPayload(next)));
        setEventsData(prev => prev.map(e => e.id === id ? saved : e));
      }
      return true;
    } catch (e) { reportError(e); return false; }
  };
  const toggleCheckInRoutine = async (id: number) => {
    const target = eventsData.find(e => e.id === id); if (!target?.backendId) return;
    try {
      const saved = await routineApi.checkIn(target.backendId);
      setEventsData(prev => prev.map(e => e.id === id ? { ...e, completed: true, streak: saved.streakCount, subroutines: e.subroutines?.map(s => ({ ...s, completed: true })) } : e));
    } catch (e) { reportError(e); }
  };
  const addRoutine = (input: CreateRoutineInput) => saveRoutine({ ...input, type: 'routine', time: input.time || '07:00', priority: input.priority || 'medium', year: selectedYear, month: selectedMonth, day: selectedDay,
    subroutines: input.subroutines?.map((title, i) => ({ id: i + 1, title, completed: false })) });
  const reloadRoutine = async (routineId: number) => {
    const target = eventsData.find(e => e.id === routineId); if (!target?.backendId) return;
    const saved = (await routineApi.getRoutines()).find(r => r.id === target.backendId);
    if (saved) setEventsData(prev => prev.map(e => e.id === routineId ? routineFromDto(saved) : e));
  };
  const addSubroutine = async (id: number, title: string) => {
    const target = eventsData.find(e => e.id === id); if (!target?.backendId || !title.trim()) return;
    try { await routineApi.addSubroutine(target.backendId, title); await reloadRoutine(id); } catch (e) { reportError(e); }
  };
  const toggleSubroutine = async (id: number, subId: number) => {
    const target = eventsData.find(e => e.id === id); if (!target?.backendId) return;
    try { await routineApi.toggleSubroutine(target.backendId, subId); await reloadRoutine(id); } catch (e) { reportError(e); }
  };
  const deleteSubroutine = async (id: number, subId: number) => {
    const target = eventsData.find(e => e.id === id); if (!target?.backendId) return;
    try { await routineApi.deleteSubroutine(target.backendId, subId); await reloadRoutine(id); } catch (e) { reportError(e); }
  };
  const reloadTasks = async () => setTasksData((await taskApi.getTasks()).filter(t => !t.parentId).map(taskFromDto));
  const parseReminderMinutes = (raw?: string) => {
    if (!raw || raw === 'none') return undefined;
    if (raw === '1d') return 1440;
    const n = parseInt(raw, 10);
    return Number.isFinite(n) ? n : undefined;
  };
  const addTask = async (input: string | CreateTaskInput, priority: Priority = 'medium') => {
    const data = typeof input === 'string' ? { title: input, priority } : input;
    try {
      const saved = await taskApi.createTask({ title: data.title, priority: priorityToApi(data.priority || 'medium'), dueDate: data.dueDate || undefined, categoryId: data.categoryId, colorTag: data.colorTag, reminderMinutesBefore: parseReminderMinutes(data.reminders), reminderChannels: data.reminderChannels as ReminderChannel[] | undefined });
      await reloadTasks();
      for (const sub of data.subtasks || []) await taskApi.createTask({ title: sub.title, priority: PriorityLevel.MEDIUM, parentId: saved.id });
      await reloadTasks();
      return true;
    } catch (e) { reportError(e); return false; }
  };
  const addSubtask = async (id: number, title: string) => {
    const target = tasksData.find(t => t.id === id); if (!target?.backendId || !title.trim()) return;
    try { await taskApi.createTask({ title, priority: PriorityLevel.MEDIUM, parentId: target.backendId }); await reloadTasks(); } catch (e) { reportError(e); }
  };
  const deleteSubtask = async (taskId: number, subId: number) => {
    const sub = tasksData.find(t => t.id === taskId)?.subtasks.find(s => s.id === subId); if (!sub?.backendId) return;
    try { await taskApi.deleteTask(sub.backendId); await reloadTasks(); } catch (e) { reportError(e); }
  };
  const deleteTask = async (id: number) => {
    const target = tasksData.find(t => t.id === id); if (!target?.backendId) return;
    try { await taskApi.deleteTask(target.backendId); await reloadTasks(); } catch (e) { reportError(e); }
  };
  const updateTask = async (id: number, updated: Partial<TaskItem>) => {
    const target = tasksData.find(t => t.id === id); if (!target?.backendId) return false;
    try {
      const next = { ...target, ...updated };
      await taskApi.updateTask(target.backendId, { title: next.title, description: next.description, priority: priorityToApi(next.priority), status: next.completed ? TaskItemStatus.COMPLETED : TaskItemStatus.PENDING, dueDate: next.dueDate || undefined, categoryId: next.categoryId, colorTag: next.colorTag, reminderMinutesBefore: parseReminderMinutes(next.reminders), reminderChannels: next.reminderChannels as ReminderChannel[] | undefined });
      if (updated.subtasks) {
        for (let i = 0; i < updated.subtasks.length; i++) {
          const sub = updated.subtasks[i]; const old = target.subtasks[i];
          if (old?.backendId) await taskApi.updateTask(old.backendId, { title: sub.title, priority: PriorityLevel.MEDIUM, status: old.completed ? TaskItemStatus.COMPLETED : TaskItemStatus.PENDING });
          else await taskApi.createTask({ title: sub.title, priority: PriorityLevel.MEDIUM, parentId: target.backendId });
        }
        for (const old of target.subtasks.slice(updated.subtasks.length)) if (old.backendId) await taskApi.deleteTask(old.backendId);
      }
      await reloadTasks(); return true;
    } catch (e) { reportError(e); return false; }
  };
  const toggleTask = async (id: number) => {
    const target = tasksData.find(t => t.id === id); if (!target?.backendId) return;
    try { await taskApi.toggleTask(target.backendId); await reloadTasks(); } catch (e) { reportError(e); }
  };
  const toggleSubtask = async (taskId: number, subId: number) => {
    const sub = tasksData.find(t => t.id === taskId)?.subtasks.find(s => s.id === subId); if (!sub?.backendId) return;
    try { await taskApi.toggleTask(sub.backendId); await reloadTasks(); } catch (e) { reportError(e); }
  };
  const addCategory = async (name: string, color: string) => {
    try { const saved = await categoryApi.createCategory({ name, color }); setCategories(prev => [...prev.filter(c => c.id !== saved.id), saved]); setCategoryFilters(prev => ({ ...prev, [saved.id]: true })); }
    catch (e) { reportError(e); }
  };
  const deleteCategory = async (id: string) => {
    if (categories.find(c => c.id === id)?.isBuiltIn) return;
    try { await categoryApi.deleteCategory(id); setCategories(prev => prev.filter(c => c.id !== id)); }
    catch (e) { reportError(e); }
  };

  const toggleLeftSidebar = () => setIsLeftSidebarOpen((prev) => !prev);
  const toggleRightSidebar = () => setIsRightSidebarOpen((prev) => !prev);

  const [settingsInitialTab, setSettingsInitialTab] = useState<string>('profile');

  const openModal = (modal: ActiveModalType, param?: any) => {
    if (modal === 'edit' && param?.type === 'event' && !eventsData.find(e => e.id === param.id)?.backendId) {
      showToast('Lịch chỉ xem', 'Ngày lễ và ngày sinh không phải sự kiện cá nhân trong DB.', 'info');
      return;
    }
    setActiveModal(modal);
    if (modal === 'edit' && param) {
      setActiveEditItem(param);
    } else if (typeof param === 'number') {
      setActiveEventId(param);
    } else if (typeof param === 'string') {
      setSettingsInitialTab(param);
    }
  };

  const closeModal = () => {
    setActiveModal(null);
    setActiveEventId(null);
    setActiveEditItem(null);
  };

  const triggerPremiumFeature = (featureName: string) => {
    if (currentRole === 'PREMIUM_USER') {
      showToast('Tính năng VIP', `[${featureName}] đang hoạt động bình thường.`, 'success');
    } else {
      openModal('limit');
    }
  };

  const syncStatus: SyncStatus =
    hubState === 'disconnected'
      ? 'disconnected'
      : hubState === 'connecting' || hubState === 'reconnecting' || dataSyncState === 'loading' || dataSyncState === 'idle'
        ? 'connected_syncing'
        : dataSyncState === 'error'
          ? 'connected_error'
          : 'synced';

  const retrySync = useCallback(async () => {
    await syncHubClient.start();
    if (loadFnRef.current) {
      await loadFnRef.current();
    }
  }, []);

  return (
    <AppContext.Provider
      value={{
        eventsData,
        selectedDay,
        selectedMonth,
        selectedYear,
        calendarView,
        categories,
        categoryFilters,
        addCategory,
        deleteCategory,
        searchQuery,
        activeEventId,
        activeEditItem,
        addEvent,
        updateEvent,
        deleteEvent,
        toggleCheckInRoutine,
        addRoutine,
        addSubroutine,
        toggleSubroutine,
        deleteSubroutine,
        setCalendarView: setCalendarViewMode,
        selectDate,
        selectToday,
        prevMonth,
        nextMonth,
        setCategoryFilters,
        setSearchQuery,
        tasksData,
        addTask,
        addSubtask,
        deleteSubtask,
        deleteTask,
        updateTask,
        toggleTask,
        toggleSubtask,
        isLeftSidebarOpen,
        isRightSidebarOpen,
        toggleLeftSidebar,
        toggleRightSidebar,
        rightSidebarTab,
        setRightSidebarTab,
        openRightSidebarTab,
        notesData,
        addNote,
        updateNote,
        toggleNotePin,
        deleteNote,
        toggleNoteChecklistItem,
        isDayInspectorOpen,
        openDayInspector,
        closeDayInspector,
        currentTheme,
        setTheme: (theme) => savePreferences({ themeCode: theme }),
        activeModal,
        settingsInitialTab,
        openModal,
        closeModal,
        activeRecurringEvent,
        recurringActionType,
        openRecurringModal,
        closeRecurringModal,
        triggerPremiumFeature,
        toasts,
        showToast,
        removeToast,
        connectedFriends,
        selectedFriendIds,
        toggleFriendCalendar,
        refreshFriends,
        respondToEvent,
        syncStatus,
        retrySync,
        appointmentSettings,
        appointmentBookings,
        refreshAppointments: async () => {
          if (!currentUser) return;
          const [settings, bookings] = await Promise.all([
            appointmentApi.getAvailability().catch(() => null),
            appointmentApi.getBookings().catch(() => [] as BookingDto[]),
          ]);
          if (settings) setAppointmentSettings(settings);
          setAppointmentBookings(bookings);
        },
        updateBookingStatus: async (id: string, status: BookingStatus) => {
          try {
            const res = await appointmentApi.updateBookingStatus(id, status);
            setAppointmentBookings(prev => prev.map(b => (b.id === id ? { ...b, status: res.status } : b)));
            return true;
          } catch (e) {
            showToast('Không cập nhật được lịch hẹn', e instanceof Error ? e.message : 'Lỗi kết nối', 'error');
            return false;
          }
        },
        cancelBooking: async (id: string, reason: string) => {
          try {
            const res = await appointmentApi.cancelBooking(id, reason);
            setAppointmentBookings(prev => prev.map(b => (b.id === id ? { ...b, status: res.status } : b)));
            showToast(
              'Đã hủy lịch hẹn',
              res.emailSent ? 'Đã gửi email thông báo hủy kèm lý do cho khách hàng.' : 'Lịch hẹn đã được hủy.',
              'success'
            );
            return true;
          } catch (e) {
            showToast('Không hủy được lịch hẹn', e instanceof Error ? e.message : 'Lỗi kết nối', 'error');
            return false;
          }
        },
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
