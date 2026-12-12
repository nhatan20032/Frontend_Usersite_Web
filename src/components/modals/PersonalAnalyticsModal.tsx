import React, { useEffect, useState } from 'react';
import { X, BarChart3, Flame, CheckCircle2, Clock } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { analyticsApi, type PersonalAnalyticsSummary } from '../../api/analyticsApi';

export const PersonalAnalyticsModal: React.FC = () => {
  const { activeModal, closeModal } = useApp();
  const [data, setData] = useState<PersonalAnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isOpen = activeModal === 'analytics';

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    setError(null);
    analyticsApi
      .getSummary(30)
      .then(setData)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const heatColor = (count: number) => {
    if (count <= 0) return 'bg-[var(--surface-container-high)]';
    if (count === 1) return 'bg-emerald-500/30';
    if (count <= 3) return 'bg-emerald-500/60';
    return 'bg-emerald-500';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl bg-[var(--surface-container)] border border-[var(--border-subtle)] p-6 shadow-2xl text-[var(--text-primary)]">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[var(--google-blue)]" />
            <h2 className="text-base font-bold">Thống kê & Hiệu suất cá nhân (30 ngày)</h2>
          </div>
          <button onClick={closeModal} className="p-1 rounded-full hover:bg-[var(--surface-container-high)] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading && <div className="py-10 text-center text-xs text-[var(--text-muted)]">Đang tải dữ liệu...</div>}
        {error && <div className="p-3 rounded-lg bg-red-500/15 text-xs text-red-300">{error}</div>}

        {data && !loading && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-[var(--surface-container-high)] border border-[var(--border-subtle)]">
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  Hoàn thành Task
                </div>
                <div className="text-xl font-bold mt-1">{data.tasks.completionRate}%</div>
                <div className="text-[10px] text-[var(--text-muted)]">{data.tasks.completed}/{data.tasks.total} công việc</div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-container-high)] border border-[var(--border-subtle)]">
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                  <Flame className="w-3.5 h-3.5 text-amber-400" />
                  Streak cao nhất
                </div>
                <div className="text-xl font-bold mt-1">{data.routines.maxStreak} ngày</div>
                <div className="text-[10px] text-[var(--text-muted)]">{data.routines.checkedInToday}/{data.routines.activeCount} hôm nay</div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-container-high)] border border-[var(--border-subtle)]">
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                  <Clock className="w-3.5 h-3.5 text-sky-400" />
                  Thời gian tập trung
                </div>
                <div className="text-xl font-bold mt-1">{data.focus.totalMinutes}p</div>
                <div className="text-[10px] text-[var(--text-muted)]">{data.focus.sessionsCount} phiên</div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--surface-container-high)] border border-[var(--border-subtle)]">
                <div className="text-[11px] text-[var(--text-secondary)]">Tổng kết tuần</div>
                <div className="text-xl font-bold mt-1">{data.weeklyReview.activeDays}/7 ngày</div>
                <div className="text-[10px] text-[var(--text-muted)]">{data.weeklyReview.tasksCompleted} task · {data.weeklyReview.focusMinutes}p</div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[var(--surface-container-high)] border border-[var(--border-subtle)]">
              <div className="text-xs font-semibold mb-2">Heatmap hoạt động (16 tuần gần nhất)</div>
              <div className="grid grid-flow-col grid-rows-7 gap-1 overflow-x-auto pb-1">
                {data.heatmap.map((cell) => (
                  <div
                    key={cell.date}
                    title={`${cell.date}: ${cell.count} hoạt động`}
                    className={`w-3.5 h-3.5 rounded-sm ${heatColor(cell.count)}`}
                  />
                ))}
              </div>
            </div>

            {data.eventsByCategory.length > 0 && (
              <div className="p-4 rounded-xl bg-[var(--surface-container-high)] border border-[var(--border-subtle)] space-y-2">
                <div className="text-xs font-semibold">Phân bổ sự kiện theo danh mục</div>
                {data.eventsByCategory.map((cat) => (
                  <div key={cat.categoryId} className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">{cat.categoryId}</span>
                    <span className="font-medium">{cat.count} sự kiện ({cat.totalHours}h)</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
