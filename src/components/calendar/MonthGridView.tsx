import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { isEventOnDate } from '../../api/calendarMapping';
import { X, Pencil, Trash2, Bell, Calendar as CalendarIcon } from 'lucide-react';

const monthNamesShortEn = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export const MonthGridView: React.FC = () => {
  const { eventsData, tasksData, categoryFilters, searchQuery, selectedDay, selectedMonth, selectedYear, selectDate, openModal, openDayInspector, closeDayInspector, deleteEvent, deleteTask, respondToEvent } = useApp();
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const { language, t } = useLanguage();
  const { currentUser } = useAuth();

  const [popoverState, setPopoverState] = useState<{ day: number, x: number, y: number, items: any[] } | null>(null);
  const [itemDetailPopover, setItemDetailPopover] = useState<{ item: any, x: number, y: number, day: number, month: number, year: number } | null>(null);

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

  const getRealToday = () => {
    const d = new Date();
    return { d: d.getDate(), m: d.getMonth(), y: d.getFullYear() };
  };
  const realToday = getRealToday();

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
          const dayEvents = eventsData.filter((e) => {
            if (!isEventOnDate(e, selectedYear, selectedMonth, d)) return false;
            const catId = e.categoryId || e.type;
            if (categoryFilters[catId] === false) return false;
            if (normalizedQuery) {
              const titleMatch = e.title.toLowerCase().includes(normalizedQuery);
              const descMatch = e.description?.toLowerCase().includes(normalizedQuery);
              if (!titleMatch && !descMatch) return false;
            }
            return true;
          });

          const dayTasks = tasksData.filter((t) => {
            const catId = t.categoryId || 'task';
            if (categoryFilters[catId] === false) return false;
            if (normalizedQuery) {
              const titleMatch = t.title.toLowerCase().includes(normalizedQuery);
              const descMatch = t.description?.toLowerCase().includes(normalizedQuery);
              if (!titleMatch && !descMatch) return false;
            }
            const isRealToday = d === realToday.d && selectedMonth === realToday.m && selectedYear === realToday.y;
            if (t.dueDate === 'Hôm nay' && isRealToday) return true;
            const taskDate = new Date(t.dueDate);
            if (!isNaN(taskDate.getTime())) {
              return taskDate.getDate() === d && taskDate.getMonth() === selectedMonth && taskDate.getFullYear() === selectedYear;
            }
            if (t.dueDate?.includes(':') && isRealToday) return true;
            return false;
          });

          const allItems = [
            ...dayEvents.map(e => ({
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
            })),
            ...dayTasks.map(t => ({ id: t.id + 10000, title: t.title, itemType: 'task', time: t.dueDate, colorTag: t.colorTag }))
          ];

          const isRealToday = d === realToday.d && selectedMonth === realToday.m && selectedYear === realToday.y;
          const isSelectedDay = d === selectedDay;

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
                      ? 'w-6 h-6 bg-[var(--google-blue)] text-[#041e49] font-semibold text-xs hover:brightness-105'
                      : isSelectedDay
                      ? 'min-w-6 h-6 px-1.5 text-xs font-semibold bg-[var(--google-blue)]/20 text-[var(--google-blue)] ring-1 ring-[var(--google-blue)]'
                      : 'min-w-6 h-6 px-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--surface-container-highest)] hover:text-white'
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
                        className={`text-[11px] text-[#202124] truncate px-1.5 py-0.5 rounded-[3px] font-medium transition-opacity hover:opacity-90 shadow-none ${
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
                        className="text-[11px] hover:bg-[#3c4043] truncate px-1.5 py-0.5 rounded-[3px] font-medium transition-colors flex items-center gap-[5px]"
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
                    className="text-[11px] text-[var(--text-secondary)] hover:bg-[#3c4043] hover:text-[#e8eaed] rounded-[3px] px-1.5 py-0.5 font-medium transition-colors"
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
                        className="text-[11px] text-[#202124] truncate px-2 py-1 rounded-[3px] font-medium transition-opacity hover:opacity-90 cursor-pointer"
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
                        className="text-[11px] hover:bg-[var(--surface-container-highest)] truncate px-2 py-1 rounded-[3px] font-medium transition-colors cursor-pointer flex items-center gap-[5px]"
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
        {itemDetailPopover && (
          <>
            <div className="fixed inset-0 z-[60]" onClick={(e) => { e.stopPropagation(); setItemDetailPopover(null); }} />
            <div
              className="fixed z-[70] bg-[var(--surface-container-high)] border border-[var(--border-subtle)] rounded-lg shadow-xl w-[350px] max-w-[calc(100vw-24px)] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200"
              style={{
                top: Math.max(12, Math.min(itemDetailPopover.y - 20, window.innerHeight - 250)),
                left: Math.max(12, Math.min(itemDetailPopover.x + 10, window.innerWidth - 370))
              }}
            >
              {/* Header Actions */}
              <div className="flex items-center justify-end p-1.5 bg-[var(--surface-container-highest)] rounded-t-lg">
                <button
                  className="p-2 text-[var(--text-secondary)] hover:bg-white/10 rounded-full transition-colors"
                  disabled={itemDetailPopover.item.readOnly}
                  title={itemDetailPopover.item.readOnly ? 'Lịch chỉ xem' : t('common.edit') || 'Chỉnh sửa'}
                  onClick={(e) => {
                    e.stopPropagation();
                    selectDate(itemDetailPopover.day, itemDetailPopover.month, itemDetailPopover.year);
                    const type = itemDetailPopover.item.itemType === 'task' ? 'task' : 'event';
                    const originalId = type === 'task' ? Number(itemDetailPopover.item.id) - 10000 : itemDetailPopover.item.id;
                    openModal('edit', { id: originalId, type });
                    setItemDetailPopover(null);
                  }}
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  className="p-2 text-[var(--text-secondary)] hover:bg-white/10 rounded-full transition-colors"
                  disabled={itemDetailPopover.item.readOnly}
                  title={itemDetailPopover.item.readOnly ? 'Lịch chỉ xem' : t('common.delete') || 'Xóa'}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (itemDetailPopover.item.itemType === 'task') {
                      deleteTask(itemDetailPopover.item.id - 10000);
                    } else {
                      deleteEvent(itemDetailPopover.item.id);
                    }
                    setItemDetailPopover(null);
                  }}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  className="p-2 text-[var(--text-secondary)] hover:bg-white/10 rounded-full transition-colors ml-1"
                  onClick={() => setItemDetailPopover(null)}
                  title={t('common.close') || 'Đóng'}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Content */}
              <div className="p-4 flex flex-col gap-4 bg-[var(--surface-container-high)] rounded-b-lg">
                <div className="flex gap-4 items-start">
                  <div className="mt-1.5 shrink-0">
                    <div
                      className="w-[14px] h-[14px] rounded-[3px]"
                      style={{ backgroundColor: itemDetailPopover.item.colorTag || '#8AB4F8' }}
                    />
                  </div>
                  <div className="flex flex-col">
                    <h3 className="text-[22px] text-[var(--text-primary)] font-normal leading-tight mb-1">
                      {itemDetailPopover.item.title}
                    </h3>
                    <p className="text-[14px] text-[var(--text-primary)]">
                      {language === 'vi'
                        ? `${weekdayHeaders[(firstDayIndex + itemDetailPopover.day - 1) % 7]}, ${itemDetailPopover.day} tháng ${itemDetailPopover.month + 1}`
                        : `${weekdayHeaders[(firstDayIndex + itemDetailPopover.day - 1) % 7]}, ${itemDetailPopover.day} ${monthNamesShortEn[itemDetailPopover.month]}`
                      }
                    </p>
                  </div>
                </div>

                <div className="flex gap-4 items-center">
                  <div className="shrink-0 flex justify-center w-[14px]">
                    <Bell className="w-5 h-5 text-[var(--text-secondary)]" />
                  </div>
                  <p className="text-[14px] text-[var(--text-primary)]">
                    {itemDetailPopover.item.alertTime || (language === 'vi' ? 'Không có lời nhắc' : 'No reminder')}
                  </p>
                </div>

                <div className="flex gap-4 items-center">
                  <div className="shrink-0 flex justify-center w-[14px]">
                    <CalendarIcon className="w-5 h-5 text-[var(--text-secondary)]" />
                  </div>
                  <p className="text-[14px] text-[var(--text-primary)]">
                    {itemDetailPopover.item.isInvited
                      ? `${language === 'vi' ? 'Lời mời từ' : 'Invited by'}: ${itemDetailPopover.item.organizerName || itemDetailPopover.item.organizerEmail}`
                      : itemDetailPopover.item.readOnly
                      ? 'Lịch chỉ xem • nguồn bên ngoài hoặc ngày sinh hồ sơ'
                      : currentUser?.name || 'Người dùng'}
                  </p>
                </div>
                {itemDetailPopover.item.description && <p className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap break-words">{itemDetailPopover.item.description}</p>}

                {/* Thanh Phản hồi Lời mời (RSVP) chuẩn Google Calendar */}
                {itemDetailPopover.item.isInvited && (
                  <div className="pt-3 mt-1 border-t border-[var(--border-grid)] flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">
                      {language === 'vi' ? 'Tham gia?' : 'Going?'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await respondToEvent(itemDetailPopover.item.id, 'ACCEPTED');
                          if (ok) {
                            setItemDetailPopover((prev) =>
                              prev ? { ...prev, item: { ...prev.item, myResponseStatus: 'ACCEPTED' } } : null
                            );
                          }
                        }}
                        className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                          itemDetailPopover.item.myResponseStatus === 'ACCEPTED'
                            ? 'bg-[#1E8E3E] text-white border-[#1E8E3E]'
                            : 'bg-transparent text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-white/10'
                        }`}
                      >
                        {language === 'vi' ? 'Có' : 'Yes'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await respondToEvent(itemDetailPopover.item.id, 'DECLINED');
                          if (ok) {
                            setItemDetailPopover((prev) =>
                              prev ? { ...prev, item: { ...prev.item, myResponseStatus: 'DECLINED' } } : null
                            );
                          }
                        }}
                        className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                          itemDetailPopover.item.myResponseStatus === 'DECLINED'
                            ? 'bg-[#D93025] text-white border-[#D93025]'
                            : 'bg-transparent text-[var(--text-primary)] border-[var(--border-subtle)] hover:bg-white/10'
                        }`}
                      >
                        {language === 'vi' ? 'Không' : 'No'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
