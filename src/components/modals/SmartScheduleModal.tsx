import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  CalendarClock,
  Sparkles,
  Clock,
  Check,
  AlertTriangle,
  RefreshCw,
  X,
  ArrowLeft,
  CheckSquare,
  Square,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  aiScheduleApi,
  type ScheduledBlockDto,
  type SmartSchedulePreviewResponse,
} from '../../api/aiScheduleApi';
import { ApiError } from '../../api/apiClient';
import type { Priority } from '../../types';

const PRIORITY_META: Record<
  Priority | number,
  { labelVi: string; labelEn: string; textColor: string; bgColor: string }
> = {
  high: {
    labelVi: 'Cao',
    labelEn: 'High',
    textColor: 'var(--google-amber)',
    bgColor: 'rgba(253, 214, 99, 0.12)',
  },
  medium: {
    labelVi: 'Trung bình',
    labelEn: 'Medium',
    textColor: 'var(--google-blue)',
    bgColor: 'rgba(138, 180, 248, 0.12)',
  },
  low: {
    labelVi: 'Thấp',
    labelEn: 'Low',
    textColor: 'var(--google-green)',
    bgColor: 'rgba(129, 201, 149, 0.12)',
  },
  3: {
    labelVi: 'Khẩn cấp',
    labelEn: 'Urgent',
    textColor: 'var(--google-rose)',
    bgColor: 'rgba(242, 139, 130, 0.14)',
  },
  2: {
    labelVi: 'Cao',
    labelEn: 'High',
    textColor: 'var(--google-amber)',
    bgColor: 'rgba(253, 214, 99, 0.12)',
  },
  1: {
    labelVi: 'Trung bình',
    labelEn: 'Medium',
    textColor: 'var(--google-blue)',
    bgColor: 'rgba(138, 180, 248, 0.12)',
  },
  0: {
    labelVi: 'Thấp',
    labelEn: 'Low',
    textColor: 'var(--google-green)',
    bgColor: 'rgba(129, 201, 149, 0.12)',
  },
};

export const SmartScheduleModal: React.FC = () => {
  const { activeModal, closeModal, openModal, tasksData, retrySync, showToast } = useApp();
  const { language } = useLanguage();
  const isVi = language === 'vi';

  const isOpen = activeModal === 'smart-schedule';
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const [step, setStep] = useState<1 | 2>(1);
  const [days, setDays] = useState<1 | 3 | 7>(3);
  const [workStart, setWorkStart] = useState('08:00');
  const [workEnd, setWorkEnd] = useState('21:00');
  const [avoidLunchBreak, setAvoidLunchBreak] = useState(true);
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [validationError, setValidationError] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [preview, setPreview] = useState<SmartSchedulePreviewResponse | null>(null);
  const [checkedBlockIds, setCheckedBlockIds] = useState<Set<string>>(new Set());

  const pendingTasks = useMemo(
    () => tasksData.filter((t) => !t.completed && Boolean(t.backendId)),
    [tasksData]
  );

  // Initialize state and manage focus when modal opens/closes
  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      setStep(1);
      setValidationError(null);
      setPreview(null);
      setSelectedTaskIds(pendingTasks.slice(0, 10).map((t) => t.backendId!));
      requestAnimationFrame(() => {
        const focusable = dialogRef.current?.querySelector<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        focusable?.focus();
      });
    } else if (previousFocusRef.current) {
      previousFocusRef.current.focus();
      previousFocusRef.current = null;
    }
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleClose = useCallback(() => {
    if (isLoading || isApplying) return;
    closeModal();
  }, [isLoading, isApplying, closeModal]);

  // Focus trap & Escape handling
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleClose]);

  const toggleTask = (id: string) => {
    setValidationError(null);
    setSelectedTaskIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleApiError = (err: unknown, fallbackTitle: string) => {
    if (err instanceof ApiError && (err.isUpgradeRequired || err.status === 403 || err.status === 429)) {
      closeModal();
      openModal('upgrade');
      showToast(
        isVi ? 'Yêu cầu nâng cấp gói' : 'Upgrade required',
        err.message,
        'warning'
      );
      return;
    }
    const message = err instanceof Error ? err.message : fallbackTitle;
    setValidationError(message);
    showToast(fallbackTitle, message, 'error');
  };

  const runPreview = async (forceRefresh = false) => {
    if (selectedTaskIds.length === 0) {
      setValidationError(
        isVi
          ? 'Vui lòng chọn ít nhất 1 công việc cần xếp lịch.'
          : 'Please select at least 1 task to schedule.'
      );
      return;
    }
    if (workStart >= workEnd) {
      setValidationError(
        isVi
          ? 'Giờ bắt đầu phải sớm hơn giờ kết thúc.'
          : 'Start time must be earlier than end time.'
      );
      return;
    }

    setValidationError(null);
    setStep(2);
    setIsLoading(true);
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Ho_Chi_Minh';
      const res = await aiScheduleApi.preview({
        days,
        workStart,
        workEnd,
        avoidLunchBreak,
        timeZoneId: tz,
        taskIds: selectedTaskIds,
        forceRefresh,
      });
      setPreview(res);
      setCheckedBlockIds(new Set(res.blocks.map((b) => b.taskId)));
    } catch (err) {
      setStep(1);
      handleApiError(err, isVi ? 'Không thể tạo lịch AI' : 'Failed to generate schedule');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleBlock = (taskId: string) => {
    setCheckedBlockIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const handleApply = async () => {
    if (!preview) return;
    const selectedBlocks = preview.blocks.filter((b) => checkedBlockIds.has(b.taskId));
    if (selectedBlocks.length === 0) {
      setValidationError(
        isVi
          ? 'Chọn ít nhất 1 khung giờ đề xuất để áp dụng lên lịch.'
          : 'Select at least 1 suggested time block to apply.'
      );
      return;
    }

    setValidationError(null);
    setIsApplying(true);
    try {
      const clientRequestId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `sched-${Date.now()}`;

      const result = await aiScheduleApi.apply({
        clientRequestId,
        blocks: selectedBlocks.map((b) => ({
          taskId: b.taskId,
          title: b.taskTitle,
          startTimeUtc: b.startTimeUtc,
          endTimeUtc: b.endTimeUtc,
          priority: b.priority,
          colorTag: b.suggestedColorTag,
          reason: b.reason,
        })),
      });

      await retrySync();
      showToast(
        isVi ? 'Đã áp dụng lịch trình AI' : 'Smart schedule applied',
        isVi
          ? `Đã thêm ${result.createdCount} khung giờ vào Calendar${result.skippedCount > 0 ? ` (bỏ qua ${result.skippedCount} mục trùng)` : ''}.`
          : `Added ${result.createdCount} blocks to your Calendar.`,
        'success'
      );
      closeModal();
    } catch (err) {
      handleApiError(err, isVi ? 'Không thể áp dụng lịch' : 'Failed to apply schedule');
    } finally {
      setIsApplying(false);
    }
  };

  const groupedBlocks = useMemo(() => {
    if (!preview) return [];
    const groups = new Map<string, { label: string; items: ScheduledBlockDto[] }>();
    const locale = isVi ? 'vi-VN' : 'en-US';
    for (const block of preview.blocks) {
      const d = new Date(block.startTimeUtc);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      if (!groups.has(key)) {
        const label = d.toLocaleDateString(locale, {
          weekday: 'long',
          day: '2-digit',
          month: '2-digit',
        });
        groups.set(key, { label, items: [] });
      }
      groups.get(key)!.items.push(block);
    }
    return Array.from(groups.values());
  }, [preview, isVi]);

  if (!isOpen) return null;

  const selectedBlockCount = preview
    ? preview.blocks.filter((b) => checkedBlockIds.has(b.taskId)).length
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="smart-schedule-title"
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-[var(--surface-container)] border border-[var(--border-subtle)] text-[var(--text-primary)] shadow-[var(--shadow-modal)] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-grid)] flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[var(--google-blue-primary)]/15 text-[var(--google-blue)] flex items-center justify-center">
              <CalendarClock className="w-5 h-5" strokeWidth={1.5} aria-hidden="true" />
            </div>
            <div>
              <h2 id="smart-schedule-title" className="text-base font-semibold leading-tight">
                {isVi ? 'Xếp lịch thông minh AI' : 'AI Smart Scheduling'}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {step === 1
                  ? isVi
                    ? 'Bước 1/2 · Chọn phạm vi & công việc cần phân bổ'
                    : 'Step 1/2 · Select range & tasks to schedule'
                  : isVi
                    ? 'Bước 2/2 · Xem trước khung giờ trống & áp dụng'
                    : 'Step 2/2 · Review proposed slots & apply'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={isVi ? 'Đóng cửa sổ' : 'Close dialog'}
            className="p-2 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-container-high)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {step === 1 && (
            <>
              {/* Range & Working Hours */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-[var(--surface-container-low)] border border-[var(--border-grid)] space-y-2">
                  <span className="block text-xs font-medium text-[var(--text-secondary)]">
                    {isVi ? 'Khoảng thời gian xếp lịch' : 'Scheduling horizon'}
                  </span>
                  <div className="grid grid-cols-3 gap-1.5" role="group" aria-label={isVi ? 'Số ngày' : 'Days'}>
                    {([1, 3, 7] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDays(d)}
                        className={`py-1.5 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer border ${
                          days === d
                            ? 'bg-[var(--google-blue-primary)] text-white border-[var(--google-blue-primary)]'
                            : 'bg-[var(--surface-container)] text-[var(--text-secondary)] border-[var(--border-grid)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {d === 1
                          ? isVi ? 'Hôm nay' : 'Today'
                          : isVi ? `${d} ngày` : `${d} days`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[var(--surface-container-low)] border border-[var(--border-grid)] space-y-2">
                  <span className="block text-xs font-medium text-[var(--text-secondary)]">
                    {isVi ? 'Khung giờ hoạt động' : 'Working hours'}
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      value={workStart}
                      onChange={(e) => setWorkStart(e.target.value)}
                      aria-label={isVi ? 'Giờ bắt đầu' : 'Start time'}
                      className="gcal-input px-2.5 py-1 text-xs tabular-nums flex-1"
                    />
                    <span className="text-xs text-[var(--text-muted)]">–</span>
                    <input
                      type="time"
                      value={workEnd}
                      onChange={(e) => setWorkEnd(e.target.value)}
                      aria-label={isVi ? 'Giờ kết thúc' : 'End time'}
                      className="gcal-input px-2.5 py-1 text-xs tabular-nums flex-1"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer select-none pt-0.5">
                    <input
                      type="checkbox"
                      checked={avoidLunchBreak}
                      onChange={(e) => setAvoidLunchBreak(e.target.checked)}
                      className="rounded accent-[var(--google-blue-primary)]"
                    />
                    <span>{isVi ? 'Tránh giờ nghỉ trưa (12:00 – 13:30)' : 'Avoid lunch break (12:00 – 13:30)'}</span>
                  </label>
                </div>
              </div>

              {/* Task Selection */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    {isVi
                      ? `Công việc đang chờ (${selectedTaskIds.length}/${pendingTasks.length})`
                      : `Pending tasks (${selectedTaskIds.length}/${pendingTasks.length})`}
                  </span>
                  {pendingTasks.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedTaskIds(
                          selectedTaskIds.length === pendingTasks.length
                            ? []
                            : pendingTasks.slice(0, 15).map((t) => t.backendId!)
                        )
                      }
                      className="text-xs text-[var(--google-blue)] hover:underline cursor-pointer"
                    >
                      {selectedTaskIds.length === pendingTasks.length
                        ? isVi ? 'Bỏ chọn tất cả' : 'Clear all'
                        : isVi ? 'Chọn tất cả' : 'Select all'}
                    </button>
                  )}
                </div>

                {pendingTasks.length === 0 ? (
                  <div className="p-6 rounded-xl border border-dashed border-[var(--border-subtle)] text-center text-xs text-[var(--text-secondary)]">
                    {isVi
                      ? 'Bạn chưa có công việc nào đang chờ (Pending). Hãy thêm công việc ở thanh bên phải trước khi xếp lịch.'
                      : 'No pending tasks found. Add tasks in the right panel first.'}
                  </div>
                ) : (
                  <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                    {pendingTasks.map((task) => {
                      const id = task.backendId!;
                      const checked = selectedTaskIds.includes(id);
                      const pMeta = PRIORITY_META[task.priority] ?? PRIORITY_META.medium;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => toggleTask(id)}
                          aria-pressed={checked}
                          className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                            checked
                              ? 'bg-[var(--surface-container-high)] border-[var(--google-blue)]/50'
                              : 'bg-[var(--surface-container-low)] border-[var(--border-grid)] hover:border-[var(--border-subtle)]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {checked ? (
                              <CheckSquare className="w-4 h-4 text-[var(--google-blue)] flex-shrink-0" strokeWidth={1.5} aria-hidden="true" />
                            ) : (
                              <Square className="w-4 h-4 text-[var(--text-muted)] flex-shrink-0" strokeWidth={1.5} aria-hidden="true" />
                            )}
                            <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                              {task.title}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            {task.dueDate && (
                              <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                                {task.dueDate}
                              </span>
                            )}
                            <span
                              className="px-2 py-0.5 rounded-full text-[11px] font-medium"
                              style={{ color: pMeta.textColor, backgroundColor: pMeta.bgColor }}
                            >
                              {isVi ? pMeta.labelVi : pMeta.labelEn}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}

          {step === 2 && (
            <>
              {isLoading ? (
                <div className="space-y-3 py-2" aria-busy="true" aria-live="polite">
                  <div className="h-10 rounded-xl bg-[var(--surface-container-high)] animate-pulse" />
                  <div className="h-20 rounded-xl bg-[var(--surface-container-high)] animate-pulse" />
                  <div className="h-20 rounded-xl bg-[var(--surface-container-high)] animate-pulse" />
                  <div className="h-20 rounded-xl bg-[var(--surface-container-high)] animate-pulse" />
                </div>
              ) : preview ? (
                <div className="space-y-3.5">
                  {/* Metadata Badges */}
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--google-blue-primary)]/15 text-[var(--google-blue)] font-medium">
                      <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                      {preview.engine}
                    </span>
                    {preview.fromCache && (
                      <span className="px-2.5 py-1 rounded-full bg-[var(--surface-container-high)] text-[var(--text-secondary)] border border-[var(--border-grid)]">
                        {isVi ? 'Từ bộ nhớ đệm (0 lượt AI)' : 'Cached (0 AI quota)'}
                      </span>
                    )}
                    {preview.quotaLimitPerDay != null && preview.quotaUsedToday != null && (
                      <span className="px-2.5 py-1 rounded-full bg-[var(--surface-container-high)] text-[var(--text-secondary)] border border-[var(--border-grid)] tabular-nums">
                        {isVi
                          ? `Lượt AI hôm nay: ${preview.quotaUsedToday}/${preview.quotaLimitPerDay}`
                          : `Daily AI quota: ${preview.quotaUsedToday}/${preview.quotaLimitPerDay}`}
                      </span>
                    )}
                  </div>

                  {/* Summary */}
                  <div className="p-3 rounded-xl bg-[var(--surface-container-low)] border border-[var(--border-grid)] text-xs text-[var(--text-secondary)] leading-relaxed">
                    {preview.summary}
                  </div>

                  {/* Timeline Blocks */}
                  {groupedBlocks.length === 0 ? (
                    <div className="p-5 rounded-xl border border-dashed border-[var(--border-subtle)] text-center text-xs text-[var(--text-secondary)]">
                      {isVi
                        ? 'Không còn khung giờ trống phù hợp trong khoảng thời gian đã chọn. Thử mở rộng sang 3 hoặc 7 ngày.'
                        : 'No suitable free slots found in this range. Try expanding to 3 or 7 days.'}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {groupedBlocks.map((group) => (
                        <div key={group.label} className="space-y-1.5">
                          <h3 className="text-xs font-semibold text-[var(--text-secondary)] capitalize px-1">
                            {group.label}
                          </h3>
                          {group.items.map((block) => {
                            const checked = checkedBlockIds.has(block.taskId);
                            const startStr = new Date(block.startTimeUtc).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                              hour12: false,
                            });
                            const endStr = new Date(block.endTimeUtc).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                              hour12: false,
                            });
                            const pMeta = PRIORITY_META[block.priority] ?? PRIORITY_META[1];
                            return (
                              <button
                                key={block.taskId}
                                type="button"
                                onClick={() => toggleBlock(block.taskId)}
                                aria-pressed={checked}
                                className={`w-full flex items-start gap-3 p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                                  checked
                                    ? 'bg-[var(--surface-container-high)] border-[var(--google-blue)]/50'
                                    : 'bg-[var(--surface-container-low)] border-[var(--border-grid)] opacity-70'
                                }`}
                              >
                                <div className="pt-0.5">
                                  {checked ? (
                                    <CheckSquare className="w-4 h-4 text-[var(--google-blue)]" strokeWidth={1.5} aria-hidden="true" />
                                  ) : (
                                    <Square className="w-4 h-4 text-[var(--text-muted)]" strokeWidth={1.5} aria-hidden="true" />
                                  )}
                                </div>
                                <div className="flex-1 min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                                      {block.taskTitle}
                                    </span>
                                    <div className="flex items-center gap-1.5 flex-shrink-0">
                                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--google-blue)] tabular-nums">
                                        <Clock className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
                                        {startStr} – {endStr} ({block.durationMinutes}m)
                                      </span>
                                      <span
                                        className="px-2 py-0.5 rounded-full text-[10px] font-medium"
                                        style={{ color: pMeta.textColor, backgroundColor: pMeta.bgColor }}
                                      >
                                        {isVi ? pMeta.labelVi : pMeta.labelEn}
                                      </span>
                                    </div>
                                  </div>
                                  <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
                                    {block.reason}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Unscheduled Warning */}
                  {preview.unscheduledTasks.length > 0 && (
                    <div className="p-3 rounded-xl bg-[rgba(253,214,99,0.08)] border border-[var(--google-amber)]/35 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--google-amber)]">
                        <AlertTriangle className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                        <span>
                          {isVi
                            ? `${preview.unscheduledTasks.length} công việc chưa đủ chỗ trống:`
                            : `${preview.unscheduledTasks.length} tasks could not fit:`}
                        </span>
                      </div>
                      <ul className="list-disc pl-5 text-[11px] text-[var(--text-secondary)] space-y-0.5">
                        {preview.unscheduledTasks.map((u) => (
                          <li key={u.taskId}>{u.taskTitle}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : null}
            </>
          )}

          {/* Inline Error */}
          {validationError && (
            <div
              role="alert"
              className="p-2.5 rounded-xl bg-[rgba(242,139,130,0.12)] border border-[var(--google-rose)]/40 text-xs text-[var(--google-rose)]"
            >
              {validationError}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-t border-[var(--border-grid)] bg-[var(--surface-container-low)] flex-shrink-0">
          {step === 1 ? (
            <>
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-container-high)] transition-colors cursor-pointer"
              >
                {isVi ? 'Hủy' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => runPreview(false)}
                disabled={isLoading}
                aria-busy={isLoading}
                className="gcal-btn-primary px-4 py-2 rounded-lg text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                <span>{isVi ? 'Phân tích & Xếp lịch' : 'Generate Schedule'}</span>
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setValidationError(null);
                    setStep(1);
                  }}
                  disabled={isLoading || isApplying}
                  className="px-3 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-container-high)] flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>{isVi ? 'Quay lại' : 'Back'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => runPreview(true)}
                  disabled={isLoading || isApplying}
                  className="px-3 py-2 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-container-high)] flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} strokeWidth={1.5} aria-hidden="true" />
                  <span>{isVi ? 'Tạo lại' : 'Regenerate'}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={handleApply}
                disabled={isLoading || isApplying}
                aria-busy={isApplying}
                className="gcal-btn-primary px-4 py-2 rounded-lg text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Check className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
                <span>
                  {isApplying
                    ? isVi ? 'Đang áp dụng...' : 'Applying...'
                    : isVi
                      ? `Áp dụng lên lịch (${selectedBlockCount})`
                      : `Apply to Calendar (${selectedBlockCount})`}
                </span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
