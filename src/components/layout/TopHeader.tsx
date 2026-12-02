import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { UserProfileDropdown } from './UserProfileDropdown';
import { getAssetUrl } from '../../config/apiConfig';
import { Select } from '../ui/Select';
import { DatePicker } from '../ui/DatePicker';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Search,
  Settings,
  Bell,
  Menu,
  X,
} from 'lucide-react';
import { notificationApi } from '../../api/notificationApi';
import { syncHubClient } from '../../services/syncHubClient';

export const TopHeader: React.FC = () => {
  const { currentUser } = useAuth();
  const {
    showToast,
    searchQuery,
    setSearchQuery,
    openModal,
    selectedDay,
    selectedMonth,
    selectedYear,
    selectToday,
    selectDate,
    prevMonth,
    nextMonth,
    calendarView,
    setCalendarView,
    toggleLeftSidebar,
  } = useApp();
  const { t, language } = useLanguage();
  const [isDropdownOpen, setIsDropdownOpen] = useState<boolean>(false);
  const [isNotifOpen, setIsNotifOpen] = useState<boolean>(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState<boolean>(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const [notifications, setNotifications] = useState<Array<{
    id: string;
    type: string;
    title: string;
    desc: string;
    imageUrl?: string;
    time: string;
    read: boolean;
  }>>([]);
  const notifSeqRef = useRef(0);
  const pendingMutationsRef = useRef(0);
  const mutationEpochRef = useRef(0);
  const inFlightSignalRRef = useRef<Map<number, typeof notifications>>(new Map());
  const currentUserIdRef = useRef<string | null>(currentUser?.id ?? null);
  currentUserIdRef.current = currentUser?.id ?? null;
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;
  const lastVisibilityFetchRef = useRef(0);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const loadNotifications = useCallback(async () => {
    const targetUserId = currentUserIdRef.current;
    if (!targetUserId) return;
    const seq = ++notifSeqRef.current;
    const startMutationEpoch = mutationEpochRef.current;
    inFlightSignalRRef.current.set(seq, []);
    try {
      const res = await notificationApi.getNotifications({ page: 1, pageSize: 20 });
      const arrivedDuringFetch = inFlightSignalRRef.current.get(seq) ?? [];
      inFlightSignalRRef.current.delete(seq);
      if (
        notifSeqRef.current !== seq ||
        currentUserIdRef.current !== targetUserId ||
        pendingMutationsRef.current > 0 ||
        mutationEpochRef.current !== startMutationEpoch
      ) {
        return;
      }
      if (res?.data) {
        const fetched = res.data.map((item) => ({
          id: item.id,
          type: item.type || 'info',
          title: item.title,
          desc: item.content || item.title,
          imageUrl: item.imageUrl,
          time: new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          read: item.isRead,
        }));
        const seen = new Set(fetched.map((f) => f.id));
        const extraRealtime = arrivedDuringFetch.filter((r) => !seen.has(r.id));
        setNotifications([...extraRealtime, ...fetched]);
      }
    } catch (e) {
      inFlightSignalRRef.current.delete(seq);
      if (notifSeqRef.current === seq && currentUserIdRef.current === targetUserId) {
        showToastRef.current('Lỗi thông báo', (e as Error).message, 'error');
      }
    }
  }, []);

  useEffect(() => {
    notifSeqRef.current += 1;
    inFlightSignalRRef.current.clear();
    setNotifications([]);
    if (!currentUser) return;

    void loadNotifications();

    let sawDisconnected = false;
    const unsubState = syncHubClient.onStateChange((state) => {
      if (state === 'disconnected' || state === 'reconnecting') {
        sawDisconnected = true;
      } else if (state === 'connected' && sawDisconnected) {
        sawDisconnected = false;
        void loadNotifications();
      }
    });

    const unsub = syncHubClient.onNotificationReceived((evt) => {
      const item = {
        id: evt.id,
        type: evt.type || 'info',
        title: evt.title,
        desc: evt.message,
        imageUrl: evt.imageUrl,
        time: 'Vừa xong',
        read: false,
      };
      for (const list of inFlightSignalRRef.current.values()) {
        if (!list.some((n) => n.id === item.id)) list.unshift(item);
      }
      setNotifications((prev) => (prev.some((n) => n.id === item.id) ? prev : [item, ...prev]));
    });

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastVisibilityFetchRef.current >= 30_000) {
        lastVisibilityFetchRef.current = Date.now();
        void loadNotifications();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      unsubState();
      unsub();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [currentUser?.id, loadNotifications]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setIsNotifOpen(false);
      }
    };
    if (isNotifOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isNotifOpen]);

  const runNotifMutation = async (fn: () => Promise<void>, errorTitle: string) => {
    pendingMutationsRef.current += 1;
    notifSeqRef.current += 1;
    inFlightSignalRRef.current.clear();
    try {
      await fn();
    } catch (e) {
      showToastRef.current(errorTitle, (e as Error).message, 'error');
    } finally {
      pendingMutationsRef.current = Math.max(0, pendingMutationsRef.current - 1);
      mutationEpochRef.current += 1;
      if (pendingMutationsRef.current === 0) {
        void loadNotifications();
      }
    }
  };

  const markAllAsRead = () =>
    runNotifMutation(async () => {
      await notificationApi.markAllAsRead();
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    }, 'Không thể đánh dấu đã đọc');

  const handleReadNotification = (id: string) =>
    runNotifMutation(async () => {
      await notificationApi.markAsRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
    }, 'Không thể đánh dấu đã đọc');

  const clearAllNotifications = () =>
    runNotifMutation(async () => {
      for (const n of notifications) {
        await notificationApi.deleteNotification(n.id);
        setNotifications(prev => prev.filter(item => item.id !== n.id));
      }
    }, 'Không thể xóa thông báo');

  return (
    <header
      id="topHeader"
      className="h-14 border-b border-[var(--border-grid)] bg-[var(--surface-canvas)] px-3 sm:px-4 flex items-center justify-between gap-2 sm:gap-4 flex-shrink-0 z-30 relative select-none transition-colors duration-200"
    >
      {/* 1. Left: Hamburger + Logo & Navigation Controls */}
      <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
        <button
          onClick={toggleLeftSidebar}
          aria-label={language === 'vi' ? 'Mở menu thanh bên' : 'Toggle sidebar menu'}
          className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-container-high)] rounded-full transition-colors cursor-pointer md:hidden"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Calendar Brand Logo */}
        <div className="flex items-center gap-2.5 mr-1 sm:mr-2">
          <div className="w-9 h-9 rounded-lg bg-[var(--google-blue-primary)] text-white flex flex-col items-center justify-center shadow-sm select-none shrink-0">
            <span className="text-[8px] font-bold uppercase tracking-wider text-white/85 leading-none">
              {language === 'vi' ? `T${selectedMonth + 1}` : 'CAL'}
            </span>
            <span className="text-sm font-semibold tabular-nums text-white leading-tight">
              {new Date().getDate()}
            </span>
          </div>
          <span className="hidden xs:inline font-semibold text-base tracking-tight text-[var(--text-primary)]">Lịch</span>
        </div>

          {/* Navigation: Hôm nay + Chevrons + Month/Year Selectors */}
        <div className="flex items-center gap-1 sm:gap-2">
          <button
            onClick={selectToday}
            className="hidden sm:inline-block px-3 py-1 text-xs font-semibold text-[var(--text-primary)] border border-[var(--border-subtle)] hover:bg-[var(--surface-container-high)] rounded-md transition-colors cursor-pointer"
          >
            {t('calendar.todayBtn') || 'Hôm nay'}
          </button>

          <div className="flex items-center">
            <button
              onClick={prevMonth}
              className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-container-high)] rounded-full transition-colors cursor-pointer"
              title={t('calendar.prevMonth')}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={nextMonth}
              className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-container-high)] rounded-full transition-colors cursor-pointer"
              title={t('calendar.nextMonth')}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Quick Month & Year Picker */}
          <DatePicker
            mode="month-year"
            minYear={2020}
            maxYear={Math.max(2035, new Date().getFullYear() + 2)}
            hideIcon
            value={{ day: 1, month: selectedMonth, year: selectedYear }}
            onChange={(val) => {
              const clampedDay = Math.min(selectedDay, new Date(val.year, val.month + 1, 0).getDate());
              selectDate(clampedDay, val.month, val.year);
            }}
            aria-label={language === 'vi' ? 'Chọn tháng và năm' : 'Select month and year'}
            buttonClassName="h-8 px-2 ml-0.5 sm:ml-1 bg-transparent border-transparent hover:bg-[var(--surface-container-high)] text-sm sm:text-base font-medium text-[var(--text-primary)]"
            triggerLabel={
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <span>
                  {new Date(selectedYear, selectedMonth, 1).toLocaleDateString(language === 'vi' ? 'vi-VN' : 'en-US', {
                    month: 'long',
                    year: 'numeric',
                  })}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
              </span>
            }
          />
        </div>
      </div>

      {/* 2. Center: Google Search Pill */}
      <div className="hidden md:flex items-center flex-1 max-w-md mx-2">
        <div className="relative w-full">
          <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('header.searchPlaceholder') || 'Tìm kiếm sự kiện, công việc...'}
            className="w-full bg-[var(--surface-container)] border border-[var(--border-subtle)] focus:border-[var(--google-blue)] text-[var(--text-primary)] rounded-full pl-10 pr-4 py-2 text-xs placeholder-[var(--text-muted)] transition-colors focus:outline-none focus:bg-[var(--surface-container-high)]"
          />
        </div>
      </div>

      {/* 3. Right: View switcher, Settings, Profile */}
      <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
        {/* View Switcher: Compact Select on Mobile, Segmented Control on Desktop */}
        <div className="sm:hidden">
          <Select
            value={calendarView}
            onChange={(val) => setCalendarView(val as 'month' | 'week' | 'agenda')}
            aria-label={language === 'vi' ? 'Chế độ xem lịch' : 'Calendar view'}
            buttonClassName="h-8 px-2 text-[11px] font-medium"
            align="right"
            options={[
              { value: 'month', label: language === 'vi' ? 'Tháng' : 'Month' },
              { value: 'week', label: language === 'vi' ? 'Tuần' : 'Week' },
              { value: 'agenda', label: language === 'vi' ? 'Lịch biểu' : 'Schedule' },
            ]}
          />
        </div>

        <div className="hidden sm:flex items-center bg-[var(--surface-container)] border border-[var(--border-subtle)] rounded-md p-0.5 text-xs">
          <button
            onClick={() => setCalendarView('month')}
            className={`px-2.5 py-1 rounded transition-colors cursor-pointer font-medium ${
              calendarView === 'month'
                ? 'bg-[var(--surface-container-high)] text-[var(--google-blue)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {language === 'vi' ? 'Tháng' : 'Month'}
          </button>
          <button
            onClick={() => setCalendarView('week')}
            className={`px-2.5 py-1 rounded transition-colors cursor-pointer font-medium ${
              calendarView === 'week'
                ? 'bg-[var(--surface-container-high)] text-[var(--google-blue)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {language === 'vi' ? 'Tuần' : 'Week'}
          </button>
          <button
            onClick={() => setCalendarView('agenda')}
            className={`px-2.5 py-1 rounded transition-colors cursor-pointer font-medium ${
              calendarView === 'agenda'
                ? 'bg-[var(--surface-container-high)] text-[var(--google-blue)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {language === 'vi' ? 'Lịch biểu' : 'Schedule'}
          </button>
        </div>

        {/* Mobile Search Toggle */}
        <button
          onClick={() => setIsMobileSearchOpen((prev) => !prev)}
          aria-label={language === 'vi' ? 'Tìm kiếm' : 'Search'}
          aria-expanded={isMobileSearchOpen}
          className={`p-2 rounded-full transition-colors cursor-pointer md:hidden ${
            isMobileSearchOpen || searchQuery
              ? 'text-[var(--google-blue)] bg-[var(--surface-container-high)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-container-high)]'
          }`}
        >
          <Search className="w-4 h-4" />
        </button>

        {/* Notification Center Bell */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => {
              const next = !isNotifOpen;
              setIsNotifOpen(next);
              if (next) void loadNotifications();
            }}
            className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-container-high)] rounded-full transition-colors cursor-pointer relative"
            title="Trung tâm thông báo"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[#EA4335] ring-2 ring-[var(--surface-container)]" />
            )}
          </button>

          {isNotifOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-[var(--surface-container)] border border-[var(--border-subtle)] rounded-xl shadow-2xl p-3 space-y-3 z-50 text-[var(--text-primary)] animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between border-b border-[var(--border-grid)] pb-2">
                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-xs text-[var(--text-primary)]">Thông báo hệ thống</span>
                  {unreadCount > 0 && (
                    <span className="text-[11px] bg-[var(--google-blue-primary)] text-white px-1.5 py-0.2 rounded-full font-bold">
                      {unreadCount} mới
                    </span>
                  )}
                </div>
                {notifications.length > 0 && (
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      onClick={markAllAsRead}
                      className="text-[var(--google-blue)] hover:underline cursor-pointer"
                    >
                      Đã đọc hết
                    </button>
                    <button
                      onClick={clearAllNotifications}
                      className="text-[var(--text-muted)] hover:text-[#F28B82] cursor-pointer"
                      title="Xóa tất cả"
                    >
                      Xóa
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5 custom-scrollbar">
                {notifications.length === 0 ? (
                  <div className="p-4 text-center text-xs text-[var(--text-muted)]">
                    Bạn không có thông báo mới nào
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => handleReadNotification(n.id)}
                      className={`p-2.5 rounded-lg border transition-colors cursor-pointer space-y-1 ${
                        n.read
                          ? 'bg-[#18191A] border-[var(--border-grid)] opacity-75'
                          : 'bg-[#242527] border-[#3A3B3D] hover:border-[var(--google-blue)]/50 shadow-xs'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <span className="font-semibold text-xs text-[var(--text-primary)] flex items-center gap-1.5">
                          {!n.read && <span className="w-1.5 h-1.5 rounded-full bg-[var(--google-blue)]" />}
                          <span>{n.title}</span>
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)] font-mono shrink-0">{n.time}</span>
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">{n.desc}</p>
                      {n.imageUrl && (
                        <img
                          src={n.imageUrl}
                          alt={n.title}
                          className="w-full max-h-28 object-cover rounded-md mt-1 border border-[var(--border-grid)]"
                        />
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Settings Button */}
        <button
          onClick={() => openModal('settings')}
          className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-container-high)] rounded-full transition-colors cursor-pointer"
          title={t('header.settingsTooltip')}
        >
          <Settings className="w-4 h-4" />
        </button>

        {/* User Profile Avatar */}
        <div className="relative ml-1">
          <button
            onClick={() => setIsDropdownOpen((prev) => !prev)}
            className="w-8 h-8 rounded-full bg-[var(--google-blue-primary)] text-white font-bold flex items-center justify-center text-xs ring-2 ring-[var(--border-subtle)] hover:ring-[var(--google-blue)] transition-colors cursor-pointer overflow-hidden"
          >
            {currentUser?.avatarUrl ? <img src={getAssetUrl(currentUser.avatarUrl)} alt={currentUser.name} className="w-full h-full object-cover" /> : <span>{currentUser?.avatarInitial || 'AN'}</span>}
          </button>

          <UserProfileDropdown isOpen={isDropdownOpen} onClose={() => setIsDropdownOpen(false)} />
        </div>
      </div>

      {/* Mobile Slide-Down Search Bar */}
      {isMobileSearchOpen && (
        <div className="absolute top-full left-0 right-0 bg-[var(--surface-canvas)] border-b border-[var(--border-grid)] px-3 py-2 z-40 md:hidden shadow-lg animate-in fade-in slide-in-from-top-1 duration-150">
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('header.searchPlaceholder') || 'Tìm kiếm sự kiện, công việc...'}
              className="w-full bg-[var(--surface-container)] border border-[var(--border-subtle)] focus:border-[var(--google-blue)] text-[var(--text-primary)] rounded-full pl-9 pr-9 py-2 text-xs placeholder-[var(--text-muted)] focus:outline-none focus:bg-[var(--surface-container-high)]"
            />
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setIsMobileSearchOpen(false);
              }}
              aria-label={language === 'vi' ? 'Đóng tìm kiếm' : 'Close search'}
              className="absolute right-2 p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-full cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
