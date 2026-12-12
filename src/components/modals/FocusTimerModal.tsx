import React, { useEffect, useState } from 'react';
import { X, Play, Pause, RotateCcw, CheckCircle2, Timer } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { focusApi } from '../../api/focusApi';

const PRESETS = [15, 25, 50];

export const FocusTimerModal: React.FC = () => {
  const { activeModal, closeModal, tasksData, eventsData, showToast } = useApp();
  const routinesList = eventsData.filter((e) => e.categoryId === 'routine');
  const [minutes, setMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [selectedTarget, setSelectedTarget] = useState('');
  const [saving, setSaving] = useState(false);

  const isOpen = activeModal === 'focus';

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  if (!isOpen) return null;

  const selectPreset = (m: number) => {
    setRunning(false);
    setMinutes(m);
    setSecondsLeft(m * 60);
    setStartedAt(null);
  };

  const toggleRun = () => {
    if (!running && !startedAt) {
      setStartedAt(new Date().toISOString());
    }
    setRunning((r) => !r);
  };

  const resetTimer = () => {
    setRunning(false);
    setSecondsLeft(minutes * 60);
    setStartedAt(null);
  };

  const logSession = async () => {
    if (saving) return;
    const elapsedMinutes = Math.max(1, Math.round((minutes * 60 - secondsLeft) / 60) || minutes);
    let taskId: string | undefined;
    let routineId: string | undefined;
    let title = `Phiên tập trung ${elapsedMinutes} phút`;

    if (selectedTarget.startsWith('task:')) {
      taskId = selectedTarget.slice(5);
      const t = tasksData.find((x) => (x.backendId ?? String(x.id)) === taskId);
      if (t) title = t.title;
    } else if (selectedTarget.startsWith('routine:')) {
      routineId = selectedTarget.slice(8);
      const r = routinesList.find((x) => (x.backendId ?? String(x.id)) === routineId);
      if (r) title = r.title;
    }

    setSaving(true);
    try {
      await focusApi.logSession({
        title,
        durationMinutes: elapsedMinutes,
        taskId,
        routineId,
        startedAt: startedAt ?? undefined,
        completedAt: new Date().toISOString(),
        wasCompleted: secondsLeft === 0,
      });
      showToast('Đã lưu phiên tập trung', `${title} (${elapsedMinutes} phút)`, 'success');
      resetTimer();
      closeModal();
    } catch (e) {
      showToast('Lỗi lưu phiên', (e as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-[var(--surface-container)] border border-[var(--border-subtle)] p-6 shadow-2xl text-[var(--text-primary)]">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Timer className="w-5 h-5 text-[var(--google-blue)]" />
            <h2 className="text-base font-bold">Chế độ Tập trung (Pomodoro)</h2>
          </div>
          <button onClick={closeModal} className="p-1 rounded-full hover:bg-[var(--surface-container-high)] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex justify-center gap-2 mb-5">
          {PRESETS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => selectPreset(m)}
              className={`px-3 py-1 rounded-full text-xs font-medium border cursor-pointer transition-colors ${
                minutes === m
                  ? 'bg-[var(--google-blue-primary)] text-white border-transparent'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--surface-container-high)]'
              }`}
            >
              {m} phút
            </button>
          ))}
        </div>

        <div className="text-center my-6">
          <div className="text-5xl font-mono font-bold tracking-wider tabular-nums">
            {mm}:{ss}
          </div>
        </div>

        <div className="mb-5">
          <label className="block text-xs text-[var(--text-secondary)] mb-1">
            Gắn với công việc hoặc thói quen (tùy chọn)
          </label>
          <select
            value={selectedTarget}
            onChange={(e) => setSelectedTarget(e.target.value)}
            className="w-full rounded-lg bg-[var(--surface-container-high)] border border-[var(--border-subtle)] px-3 py-2 text-xs text-[var(--text-primary)]"
          >
            <option value="">Tập trung tự do</option>
            {tasksData.filter((t) => !t.completed).map((t) => (
              <option key={t.id} value={`task:${t.backendId ?? t.id}`}>[Task] {t.title}</option>
            ))}
            {routinesList.map((r) => (
              <option key={r.id} value={`routine:${r.backendId ?? r.id}`}>[Routine] {r.title}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={toggleRun}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[var(--google-blue-primary)] text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
          >
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {running ? 'Tạm dừng' : 'Bắt đầu'}
          </button>
          <button
            type="button"
            onClick={resetTimer}
            className="p-2.5 rounded-lg border border-[var(--border-subtle)] hover:bg-[var(--surface-container-high)] cursor-pointer"
            title="Đặt lại"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={logSession}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            {saving ? 'Đang lưu...' : 'Hoàn thành'}
          </button>
        </div>
      </div>
    </div>
  );
};
