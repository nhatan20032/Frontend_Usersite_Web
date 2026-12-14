import { useEffect, useState } from 'react';
import { BellRing, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { enableBrowserPush, disableBrowserPush, detachBrowserPush } from '../../services/browserPush';
import { pushConfigured } from '../../services/firebaseConfig';
import { Switch } from '../ui/Switch';

export function BrowserPushLifecycle() {
  const { currentUser } = useAuth();
  useEffect(() => {
    if (currentUser && pushConfigured && 'Notification' in window) {
      const enabled = localStorage.getItem('web_push_enabled');
      if (Notification.permission === 'granted' && enabled === 'true') {
        void enableBrowserPush(false).catch(() => {});
      } else if (Notification.permission === 'default' && enabled !== 'false') {
        void enableBrowserPush(true).catch(() => {});
      }
    }
    return detachBrowserPush;
  }, [currentUser?.id]);
  return null;
}

export function BrowserPushSettings() {
  const isDenied = typeof Notification !== 'undefined' && Notification.permission === 'denied';
  const [enabled, setEnabled] = useState(
    () =>
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted' &&
      localStorage.getItem('web_push_enabled') === 'true',
  );
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const listener = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      setStatus(detail);
      if (detail === 'Đã bật thông báo nền.') setEnabled(true);
    };
    window.addEventListener('push:status', listener);
    return () => window.removeEventListener('push:status', listener);
  }, []);

  const handleToggle = async (next: boolean) => {
    if (busy || isDenied || !pushConfigured) return;
    setBusy(true);
    try {
      if (next) {
        await enableBrowserPush();
        setEnabled(true);
        setStatus('Đã đăng ký. Đang đồng bộ thiết bị…');
      } else {
        await disableBrowserPush();
        setEnabled(false);
        setStatus('Đã tắt thông báo nền.');
      }
    } catch (e) {
      setEnabled(false);
      setStatus(next ? (e as Error).message : 'Chưa tắt được trên máy chủ. Thử lại khi có mạng.');
    } finally {
      setBusy(false);
    }
  };

  const badge = isDenied
    ? { cls: 'bg-rose-500/15 text-rose-300 border-rose-500/25', dot: 'bg-rose-400', label: 'Bị chặn' }
    : enabled
      ? { cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25', dot: 'bg-emerald-400', label: 'Đang bật' }
      : { cls: 'bg-white/5 text-[var(--text-secondary)] border-[var(--border-grid)]', dot: 'bg-[var(--text-secondary)]', label: 'Đang tắt' };

  return (
    <section className="rounded-xl bg-[#18191B] border border-[var(--border-grid)] p-4 space-y-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 shrink-0">
            <BellRing className="w-4 h-4" />
          </div>
          <div>
            <h5 className="text-sm font-medium text-[var(--text-primary)]">Thông báo khi website chạy nền</h5>
            <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed">
              Cấp quyền để nhận nhắc việc khi không mở tab. Trình duyệt và hệ điều hành cần cho phép chạy nền.
            </p>
          </div>
        </div>
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium shrink-0 border ${badge.cls}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
          {badge.label}
        </span>
      </div>

      {!pushConfigured && (
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-[var(--google-amber)]/10 border border-[var(--google-amber)]/25 text-[var(--google-amber)] text-xs leading-relaxed">
          <AlertCircle className="w-4 h-4 text-[var(--google-amber)] shrink-0 mt-0.5" />
          <span>
            Chưa cấu hình Firebase Web Push (thiếu biến môi trường VITE_FIREBASE_* hoặc VITE_FIREBASE_VAPID_KEY).
          </span>
        </div>
      )}

      {isDenied && (
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-200/90 text-xs leading-relaxed">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>
            Trình duyệt đang chặn quyền thông báo. Hãy mở biểu tượng ổ khóa trên thanh địa chỉ để cấp lại quyền cho trang web.
          </span>
        </div>
      )}

      <div className="flex items-center justify-between gap-4 pt-3 border-t border-[var(--border-grid)]">
        <label
          htmlFor="browser-push-switch"
          className={`text-sm font-medium text-[var(--text-primary)] ${isDenied || !pushConfigured ? 'opacity-60' : 'cursor-pointer'}`}
        >
          Bật thông báo nền
        </label>
        <Switch
          id="browser-push-switch"
          checked={enabled && !isDenied}
          disabled={busy || isDenied || !pushConfigured}
          onChange={(next) => { void handleToggle(next); }}
          aria-label="Bật thông báo nền"
        />
      </div>

      {status && (
        <p role="status" className="text-xs text-[var(--text-secondary)]">
          {status}
        </p>
      )}
    </section>
  );
}
