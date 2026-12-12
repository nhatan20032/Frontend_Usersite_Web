import React, { useEffect, useState } from 'react';
import { X, MessageSquarePlus, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { feedbackApi, type UserFeedbackDto } from '../../api/feedbackApi';
import { authApi } from '../../api/authApi';

export const FeedbackModal: React.FC = () => {
  const { activeModal, closeModal, showToast } = useApp();
  const [category, setCategory] = useState<'BUG' | 'FEATURE' | 'OTHER'>('BUG');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [attachments, setAttachments] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [history, setHistory] = useState<UserFeedbackDto[]>([]);

  const isOpen = activeModal === 'feedback';

  useEffect(() => {
    if (!isOpen) return;
    feedbackApi.getMine().then(setHistory).catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || attachments.length >= 3) return;
    setUploading(true);
    try {
      const res = await authApi.uploadAsset(file);
      setAttachments((prev) => [...prev, res.url]);
    } catch (err) {
      showToast('Lỗi tải ảnh', (err as Error).message, 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim() || submitting) return;
    setSubmitting(true);
    try {
      const created = await feedbackApi.create({
        category,
        title: title.trim(),
        description: description.trim(),
        attachmentUrls: attachments,
        appVersion: import.meta.env.VITE_APP_VERSION as string | undefined,
        platform: 'WEB',
      });
      setHistory((prev) => [created, ...prev]);
      setTitle('');
      setDescription('');
      setAttachments([]);
      showToast('Đã gửi phản hồi', 'Cảm ơn bạn đã đóng góp ý kiến!', 'success');
    } catch (err) {
      showToast('Lỗi gửi phản hồi', (err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-2xl bg-[var(--surface-container)] border border-[var(--border-subtle)] p-6 shadow-2xl text-[var(--text-primary)] space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="w-5 h-5 text-[var(--google-blue)]" />
            <h2 className="text-base font-bold">Góp ý &amp; Báo lỗi</h2>
          </div>
          <button onClick={closeModal} className="p-1 rounded-full hover:bg-[var(--surface-container-high)] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as 'BUG' | 'FEATURE' | 'OTHER')}
            className="w-full rounded-lg bg-[var(--surface-container-high)] border border-[var(--border-subtle)] px-3 py-2 text-xs"
          >
            <option value="BUG">Báo lỗi (Bug)</option>
            <option value="FEATURE">Đề xuất tính năng</option>
            <option value="OTHER">Góp ý khác</option>
          </select>
          <input
            required
            placeholder="Tiêu đề ngắn gọn..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-lg bg-[var(--surface-container-high)] border border-[var(--border-subtle)] px-3 py-2 text-xs"
          />
          <textarea
            required
            rows={3}
            placeholder="Mô tả chi tiết vấn đề hoặc đề xuất..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg bg-[var(--surface-container-high)] border border-[var(--border-subtle)] px-3 py-2 text-xs"
          />
          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-subtle)] text-xs cursor-pointer hover:bg-[var(--surface-container-high)]">
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Đang tải...' : `Đính kèm ảnh (${attachments.length}/3)`}
              <input type="file" accept="image/*" onChange={handleUpload} className="hidden" disabled={uploading || attachments.length >= 3} />
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-[var(--google-blue-primary)] text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Đang gửi...' : 'Gửi phản hồi'}
            </button>
          </div>
        </form>

        {history.length > 0 && (
          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
            <div className="text-xs font-semibold text-[var(--text-secondary)]">Lịch sử phản hồi của bạn</div>
            {history.map((h) => (
              <div key={h.id} className="p-3 rounded-xl bg-[var(--surface-container-high)] text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{h.title}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--google-blue)]/15 text-[var(--google-blue)]">{h.status}</span>
                </div>
                {h.adminReply && (
                  <div className="text-[11px] text-emerald-300">Phản hồi từ Admin: {h.adminReply}</div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
