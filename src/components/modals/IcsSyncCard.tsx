import React, { useEffect, useState } from 'react';
import { CalendarSync, Copy, RefreshCw, Upload } from 'lucide-react';
import { icsApi } from '../../api/icsApi';
import { useApp } from '../../context/AppContext';

export const IcsSyncCard: React.FC = () => {
  const { showToast } = useApp();
  const [feedUrl, setFeedUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    icsApi
      .getFeedUrl()
      .then((res) => setFeedUrl(res.feedUrl))
      .catch(() => {});
  }, []);

  const handleCopy = async () => {
    if (!feedUrl) return;
    await navigator.clipboard.writeText(feedUrl);
    showToast('Đã sao chép', 'Link lịch .ics đã được sao chép.', 'success');
  };

  const handleRegenerate = async () => {
    setLoading(true);
    try {
      const res = await icsApi.regenerateFeedUrl();
      setFeedUrl(res.feedUrl);
      showToast('Đã tạo lại link', 'Link .ics cũ đã bị vô hiệu hóa.', 'success');
    } catch (e) {
      showToast('Lỗi', (e as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();
      const res = await icsApi.importIcs(text);
      showToast(
        'Nhập lịch thành công',
        `Đã nhập ${res.importedCount} sự kiện (bỏ qua ${res.skippedCount} trùng/lỗi).`,
        'success',
      );
      window.dispatchEvent(new Event('holiday-region-changed'));
    } catch (err) {
      showToast('Lỗi nhập .ics', (err as Error).message, 'error');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  return (
    <section className="rounded-xl bg-[#18191B] border border-[var(--border-grid)] p-4 space-y-3">
      <div className="flex items-center gap-2">
        <CalendarSync className="w-4 h-4 text-[var(--google-blue)]" />
        <h5 className="text-sm font-medium text-[var(--text-primary)]">Đồng bộ Lịch (.ics)</h5>
      </div>
      <p className="text-xs text-[var(--text-secondary)]">
        Dán link bên dưới vào Google Calendar / Outlook để theo dõi lịch, hoặc tải lên file .ics để nhập sự kiện.
      </p>
      <div className="flex items-center gap-2">
        <input
          readOnly
          value={feedUrl}
          placeholder="Đang tải link feed..."
          className="flex-1 rounded-lg bg-[#111214] border border-[var(--border-grid)] px-3 py-1.5 text-xs text-[var(--text-secondary)]"
        />
        <button
          type="button"
          onClick={handleCopy}
          className="px-2.5 py-1.5 rounded-lg border border-[var(--border-grid)] hover:bg-[var(--surface-container-high)] text-xs flex items-center gap-1 cursor-pointer"
        >
          <Copy className="w-3.5 h-3.5" />
          Copy
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={handleRegenerate}
          className="px-2.5 py-1.5 rounded-lg border border-[var(--border-grid)] hover:bg-[var(--surface-container-high)] text-xs flex items-center gap-1 cursor-pointer"
          title="Tạo lại link mới"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>
      <div>
        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--google-blue-primary)] text-white text-xs font-medium cursor-pointer hover:opacity-90">
          <Upload className="w-3.5 h-3.5" />
          {importing ? 'Đang nhập...' : 'Nhập từ file .ics'}
          <input type="file" accept=".ics,text/calendar" onChange={handleFileChange} className="hidden" />
        </label>
      </div>
    </section>
  );
};
