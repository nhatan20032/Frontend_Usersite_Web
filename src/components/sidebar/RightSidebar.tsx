import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { TaskItem } from '../task/TaskItem';
import { CheckSquare, Plus, Wand2, Loader2, X, CheckCircle2, CalendarClock, RefreshCw } from 'lucide-react';
import { NotesRoutineSidebarPanel } from '../notes-routine/NotesRoutineSidebarPanel';
import { ContactsCompanionPanel } from './ContactsCompanionPanel';
import { taskApi } from '../../api/taskApi';
import { PriorityLevel } from '../../constants/enums';

export const RightSidebar: React.FC = () => {
  const {
    tasksData,
    searchQuery,
    isRightSidebarOpen,
    toggleRightSidebar,
    rightSidebarTab,
    addSubtask,
    deleteSubtask,
    deleteTask,
    toggleTask,
    toggleSubtask,
    openModal,
    addTask,
    addRoutine,
    showToast,
  } = useApp();
  const { t, language } = useLanguage();

  const [filterTab, setFilterTab] = useState<'all' | 'pending' | 'high'>('all');

  // AI Task Planner State
  const [isAiOpen, setIsAiOpen] = useState(false);
  const [aiGoal, setAiGoal] = useState('');
  const [aiInputError, setAiInputError] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [aiResult, setAiResult] = useState<{
    goal: string;
    message: string;
    suggestedTasks: Array<{ title: string; priority: PriorityLevel | number; subtasks: string[] }>;
    suggestedRoutine?: { title: string; time: string; subroutines: string[] };
  } | null>(null);

  const isGoalDirty = Boolean(aiResult && aiGoal.trim() !== aiResult.goal.trim());

  const quickGoals = [
    'Ôn thi IELTS 7.0',
    'Tập gym & chạy bộ 5km',
    'Học React & TypeScript',
    'Dọn dẹp & sắp xếp nhà cửa',
  ];

  const handleGenerateAi = async (goalToUse?: string) => {
    const targetGoal = (goalToUse ?? aiGoal).trim();
    if (!targetGoal) {
      setAiInputError(language === 'vi' ? 'Vui lòng nhập mục tiêu cần lập kế hoạch.' : 'Please enter a goal.');
      return;
    }
    setAiInputError(null);
    setIsAiLoading(true);
    try {
      const res = await taskApi.getAiSuggestions(targetGoal);
      setAiResult(res);
      showToast('Đã tạo kế hoạch AI', 'Xem trước lộ trình bên dưới', 'info');
    } catch (err) {
      showToast('Lỗi AI Planner', err instanceof Error ? err.message : 'Không kết nối được AI', 'error');
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleApplyAi = async () => {
    if (!aiResult) return;
    setIsApplying(true);
    try {
      const taskPromises = aiResult.suggestedTasks.map((t) =>
        addTask({
          title: t.title,
          priority: (t.priority === PriorityLevel.HIGH || t.priority === PriorityLevel.URGENT || Number(t.priority) >= 2)
            ? 'high'
            : (t.priority === PriorityLevel.MEDIUM || Number(t.priority) === 1)
              ? 'medium'
              : 'low',
          subtasks: t.subtasks.map((st, i) => ({ id: i + 1, title: st, completed: false })),
        })
      );
      const routinePromise = aiResult.suggestedRoutine
        ? addRoutine({
            title: aiResult.suggestedRoutine.title,
            time: aiResult.suggestedRoutine.time || '07:00 AM',
            subroutines: aiResult.suggestedRoutine.subroutines,
          })
        : Promise.resolve();
      await Promise.all([...taskPromises, routinePromise]);
      const count = aiResult.suggestedTasks.length;
      showToast(
        'Đã áp dụng thành công',
        `Đã thêm ${count} công việc ${aiResult.suggestedRoutine ? 'và 1 thói quen' : ''} vào danh sách!`,
        'success'
      );
      setIsAiOpen(false);
      setAiResult(null);
      setAiGoal('');
    } catch (err) {
      showToast('Không thể áp dụng toàn bộ', err instanceof Error ? err.message : 'Lỗi lưu', 'error');
    } finally {
      setIsApplying(false);
    }
  };

  const pendingTaskCount = tasksData.filter((t) => !t.completed).length;

  const filteredTasks = tasksData.filter((t) => {
    if (searchQuery && !t.title.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (filterTab === 'pending' && t.completed) return false;
    if (filterTab === 'high' && t.priority !== 'high') return false;
    return true;
  });

  return (
    <aside
      id="rightSidebar"
      className={`fixed lg:relative inset-y-0 right-0 z-30 lg:z-auto w-[360px] max-w-[85vw] border-l border-[var(--border-grid)] bg-[var(--surface-container)] p-3.5 flex-shrink-0 flex flex-col overflow-hidden sidebar-transition select-none transition-colors duration-200 shadow-2xl lg:shadow-none ${!isRightSidebarOpen ? 'sidebar-collapsed' : ''
        }`}
    >
      {rightSidebarTab === 'notes-routine' ? (
        <NotesRoutineSidebarPanel
          onClose={toggleRightSidebar}
          onOpenCreateModal={() => openModal('create')}
        />
      ) : rightSidebarTab === 'contacts' ? (
        <ContactsCompanionPanel onClose={toggleRightSidebar} />
      ) : (
        <div className="w-full h-full flex flex-col space-y-3.5 overflow-y-auto">

          {/* 1. Google Tasks Companion Panel Header (2-Tier) */}
          <div className="flex flex-col gap-2.5 border-b border-[var(--border-grid)] pb-3 flex-shrink-0">
            <div className="flex items-center justify-between gap-2.5 min-w-0">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                {/* Blue Google Tasks style icon */}
                <div className="w-8 h-8 rounded-lg bg-[var(--google-blue-primary)] flex items-center justify-center text-white shadow-xs shrink-0">
                  <CheckSquare className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-base text-[var(--text-primary)] leading-tight truncate">
                    {t('sidebar.rightTitle') || 'Google Tasks'}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] leading-tight truncate mt-0.5">
                    {t('sidebar.rightSubtitle') || 'Công việc & Deadline'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openModal('create')}
                className="w-8 h-8 rounded-lg bg-[var(--google-blue-primary)] text-white hover:brightness-110 transition-[filter] flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--google-blue)]"
                title={t('sidebar.addTaskTooltip') || 'Thêm công việc'}
                aria-label={t('sidebar.addTaskTooltip') || 'Thêm công việc'}
              >
                <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsAiOpen((prev) => !prev);
                  if (!isAiOpen) setAiResult(null);
                }}
                className={`flex-1 min-w-0 h-8 px-3 rounded-full text-xs font-medium whitespace-nowrap transition-colors flex items-center justify-center gap-1.5 cursor-pointer border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--google-blue)] ${
                  isAiOpen
                    ? 'bg-[var(--google-blue-primary)] text-white border-[var(--google-blue)]'
                    : 'bg-[var(--google-blue-primary)]/12 text-[var(--google-blue)] border-[var(--google-blue)]/30 hover:bg-[var(--google-blue-primary)]/20 hover:border-[var(--google-blue)]'
                }`}
                title="Trợ lý AI Lập kế hoạch (Google Gemini Free)"
              >
                <Wand2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="truncate">AI Planner</span>
              </button>

              <button
                type="button"
                onClick={() => openModal('smart-schedule')}
                className="h-8 px-3 rounded-full text-xs font-medium whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 cursor-pointer border border-[var(--border-grid)] bg-[var(--surface-container-high)]/60 text-[var(--text-primary)] hover:bg-[var(--surface-container-high)] hover:border-[var(--google-blue)]/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--google-blue)]"
                title={language === 'vi' ? 'Xếp lịch thông minh AI' : 'AI Smart Scheduling'}
                aria-label={language === 'vi' ? 'Xếp lịch thông minh AI' : 'AI Smart Scheduling'}
              >
                <CalendarClock className="w-3.5 h-3.5 text-[var(--google-blue)] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span>{language === 'vi' ? 'Xếp lịch AI' : 'Smart Schedule'}</span>
              </button>
            </div>
          </div>

          {/* AI Task Planner Drawer / Card */}
          {isAiOpen && (
            <div className="p-3 bg-[var(--surface-container-high)] border border-[var(--border-subtle)] rounded-xl space-y-2.5 text-xs animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between font-semibold text-xs text-[var(--text-primary)]">
                <div className="flex items-center gap-1.5 text-[var(--google-blue)]">
                  <Wand2 className="w-4 h-4" strokeWidth={1.5} />
                  <span>Trợ lý AI Gemini Lập kế hoạch</span>
                </div>
                <button
                  onClick={() => setIsAiOpen(false)}
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleGenerateAi();
                }}
                className="space-y-1.5"
              >
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <input
                      type="text"
                      value={aiGoal}
                      onChange={(e) => {
                        setAiGoal(e.target.value);
                        if (aiInputError) setAiInputError(null);
                      }}
                      placeholder={language === 'vi' ? 'Nhập mục tiêu (VD: Luyện thi IELTS 7.0)...' : 'Enter your goal...'}
                      aria-label={language === 'vi' ? 'Mục tiêu AI Planner' : 'AI Planner goal'}
                      className="w-full bg-[var(--surface-container)] border border-[var(--border-subtle)] rounded-lg pl-2.5 pr-7 py-1.5 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--google-blue)]"
                      disabled={isAiLoading || isApplying}
                    />
                    {aiGoal && !isAiLoading && !isApplying && (
                      <button
                        type="button"
                        onClick={() => {
                          setAiGoal('');
                          setAiResult(null);
                          setAiInputError(null);
                        }}
                        aria-label={language === 'vi' ? 'Xóa mục tiêu' : 'Clear goal'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded cursor-pointer"
                      >
                        <X className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={isAiLoading || isApplying}
                    aria-busy={isAiLoading}
                    className={`px-2.5 py-1.5 rounded-lg font-semibold flex items-center gap-1 transition-colors disabled:opacity-50 cursor-pointer flex-shrink-0 text-[11px] ${
                      !aiResult || isGoalDirty
                        ? 'bg-[var(--google-blue-primary)] hover:brightness-110 text-white shadow-xs'
                        : 'bg-[var(--surface-container)] hover:bg-[var(--surface-container-highest)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]'
                    }`}
                  >
                    {isAiLoading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} aria-hidden="true" />
                        <span>{language === 'vi' ? 'Đang tạo...' : 'Loading...'}</span>
                      </>
                    ) : isGoalDirty ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                        <span>{language === 'vi' ? 'Cập nhật' : 'Update'}</span>
                      </>
                    ) : aiResult ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                        <span>{language === 'vi' ? 'Tạo lại' : 'Retry'}</span>
                      </>
                    ) : (
                      <>
                        <Wand2 className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                        <span>{language === 'vi' ? 'Tạo' : 'Plan'}</span>
                      </>
                    )}
                  </button>
                </div>

                {aiInputError && (
                  <p role="alert" className="text-[11px] text-[var(--google-rose)] px-0.5">
                    {aiInputError}
                  </p>
                )}

                {/* Gợi ý nhanh */}
                {!aiResult && !isAiLoading && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {quickGoals.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => {
                          setAiGoal(g);
                          void handleGenerateAi(g);
                        }}
                        disabled={isAiLoading}
                        className="text-xs bg-[var(--surface-container)] hover:bg-[var(--surface-container-highest)] border border-[var(--border-grid)] px-2 py-0.5 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                )}
              </form>

              {/* Loading Skeleton */}
              {isAiLoading && (
                <div className="space-y-1.5 pt-2 border-t border-[var(--border-grid)]" aria-busy="true" aria-live="polite">
                  <div className="h-9 rounded-lg bg-[var(--surface-container)] animate-pulse" />
                  <div className="h-14 rounded-md bg-[var(--surface-container)] animate-pulse" />
                  <div className="h-14 rounded-md bg-[var(--surface-container)] animate-pulse" />
                  <div className="h-14 rounded-md bg-[var(--surface-container)] animate-pulse" />
                </div>
              )}

              {/* Hiển thị kết quả AI */}
              {aiResult && !isAiLoading && (
                <div className="space-y-2 pt-2 border-t border-[var(--border-grid)] animate-in fade-in duration-150">
                  {isGoalDirty && (
                    <div className="px-2.5 py-1.5 rounded-lg bg-[rgba(253,214,99,0.1)] border border-[var(--google-amber)]/40 text-[11px] text-[var(--google-amber)]">
                      {language === 'vi'
                        ? 'Mục tiêu đã thay đổi — bấm "Cập nhật" hoặc nhấn Enter để tạo lại.'
                        : 'Goal changed — click "Update" or press Enter to regenerate.'}
                    </div>
                  )}

                  <div className={`space-y-2 transition-opacity ${isGoalDirty ? 'opacity-65' : 'opacity-100'}`}>
                    <p className="border-l-2 border-[var(--google-blue)] pl-2.5 py-0.5 text-xs italic text-[var(--text-secondary)]">
                      {aiResult.message}
                    </p>

                    <div className="space-y-1.5 max-h-[200px] overflow-y-auto pr-1 custom-scrollbar">
                      <div className="text-xs font-semibold text-[var(--text-primary)] flex items-center justify-between">
                        <span>Nhiệm vụ đề xuất ({aiResult.suggestedTasks.length}):</span>
                        {aiResult.suggestedRoutine && (
                          <span className="text-[var(--google-green)] text-xs font-medium">+ 1 Thói quen</span>
                        )}
                      </div>
                      <div className="divide-y divide-[var(--border-grid)]">
                        {aiResult.suggestedTasks.map((t, idx) => (
                          <div
                            key={idx}
                            className="py-2 first:pt-0.5 last:pb-0 space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-xs text-[var(--text-primary)] truncate max-w-[200px]">{t.title}</span>
                              <span className={`text-[11px] px-1.5 py-0.5 rounded font-semibold shrink-0 ${(t.priority === PriorityLevel.HIGH || t.priority === PriorityLevel.URGENT || Number(t.priority) >= 2) ? 'bg-[var(--google-rose)]/15 text-[var(--google-rose)]' : (t.priority === PriorityLevel.MEDIUM || Number(t.priority) === 1) ? 'bg-[var(--google-amber)]/15 text-[var(--google-amber)]' : 'bg-[var(--google-green)]/15 text-[var(--google-green)]'}`}>
                                {(t.priority === PriorityLevel.HIGH || t.priority === PriorityLevel.URGENT || Number(t.priority) >= 2) ? 'Cao' : (t.priority === PriorityLevel.MEDIUM || Number(t.priority) === 1) ? 'Trung bình' : 'Thấp'}
                              </span>
                            </div>
                            {t.subtasks && t.subtasks.length > 0 && (
                              <div className="pl-2 border-l border-[var(--border-grid)] space-y-0.5 text-xs text-[var(--text-muted)]">
                                {t.subtasks.map((st, sIdx) => (
                                  <div key={sIdx} className="truncate">• {st}</div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-grid)]">
                    <button
                      type="button"
                      onClick={() => void handleGenerateAi()}
                      disabled={isApplying || isAiLoading}
                      className="text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {isGoalDirty ? 'Cập nhật ngay' : 'Tạo lại'}
                    </button>
                    <button
                      type="button"
                      onClick={handleApplyAi}
                      disabled={isApplying}
                      className="px-3 py-1.5 bg-[#15803d] hover:bg-[#166534] text-white font-semibold rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer shadow-xs text-xs"
                    >
                      {isApplying ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Đang lưu...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Áp dụng vào Tasks</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}


          {/* 3. Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1 text-xs border-b border-[var(--border-grid)] pb-2.5 flex-shrink-0">
            <button
              type="button"
              onClick={() => setFilterTab('all')}
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer font-medium whitespace-nowrap shrink-0 ${filterTab === 'all'
                ? 'bg-[var(--surface-container-high)] text-[var(--google-blue)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
            >
              {language === 'vi' ? 'Tất cả' : 'All'} ({tasksData.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('pending')}
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer font-medium whitespace-nowrap shrink-0 ${filterTab === 'pending'
                ? 'bg-[var(--surface-container-high)] text-[var(--google-blue)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
            >
              {language === 'vi' ? 'Chưa xong' : 'Pending'} ({pendingTaskCount})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('high')}
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer font-medium whitespace-nowrap shrink-0 ${filterTab === 'high'
                ? 'bg-[var(--surface-container-high)] text-[#F28B82]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
            >
              {language === 'vi' ? 'Gấp' : 'Urgent'}
            </button>
          </div>

          {/* 4. Progress Summary */}
          <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)] px-1 flex-shrink-0">
            <span>{language === 'vi' ? 'Tiến độ hoàn thành:' : 'Completion:'}</span>
            <span className="font-mono text-[var(--google-green)] font-semibold">
              {tasksData.length - pendingTaskCount} / {tasksData.length}
            </span>
          </div>

          {/* 5. Dynamic Task List */}
          <div className="space-y-2 flex-1 overflow-y-auto">
            {filteredTasks.length === 0 ? (
              <div className="bg-[var(--surface-container)] border border-[var(--border-grid)] p-5 text-center rounded-lg space-y-1">
                <p className="text-xs text-[var(--text-muted)] font-normal">{t('sidebar.emptyTasks')}</p>
              </div>
            ) : (
              filteredTasks.map((task) => (
                <TaskItem
                  key={task.id}
                  task={task}
                  onToggleTask={toggleTask}
                  onToggleSubtask={toggleSubtask}
                  onDeleteTask={deleteTask}
                  onEditTask={(id) => openModal('edit', { id, type: 'task' })}
                  onAddSubtask={addSubtask}
                  onDeleteSubtask={deleteSubtask}
                />
              ))
            )}
          </div>
        </div>
      )}
    </aside>
  );
};
