import React, { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { syncHubClient } from '../../services/syncHubClient';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';

export const SubscriptionRevokedModal: React.FC = () => {
  const { currentUser, refreshProfile } = useAuth();
  const { openModal } = useApp();
  const [reason, setReason] = useState<string | null>(null);

  useEffect(() => {
    return syncHubClient.onNotificationReceived((event) => {
      if (event.actionUrl === '/subscription-revoked') {
        setReason(event.message?.trim() || 'Quyền lợi PRO của bạn đã được quản trị viên gỡ bỏ.');
        void refreshProfile().catch(() => {});
      }
    });
  }, [refreshProfile]);

  useEffect(() => {
    if (!reason) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setReason(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reason]);

  if (!reason) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) setReason(null);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="subscription-revoked-title"
        className="w-full max-w-md rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] shadow-2xl overflow-hidden text-[var(--text-primary)]"
      >
        <div className="p-6 space-y-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-500 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1 min-w-0">
              <span className="inline-block text-xs font-semibold text-amber-500">
                Cập nhật gói dịch vụ
              </span>
              <h3 id="subscription-revoked-title" className="text-base font-bold leading-snug">
                Quyền lợi PRO của bạn đã được gỡ bỏ
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Tài khoản <strong>{currentUser?.email || 'của bạn'}</strong> đã được quản trị viên chuyển về{' '}
                <strong>Gói Miễn Phí (FREE)</strong>.
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-[var(--surface-canvas)] border border-[var(--border-subtle)] space-y-1">
            <div className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wide">
              Lý do từ quản trị viên
            </div>
            <p className="text-xs leading-relaxed font-medium whitespace-pre-wrap">{reason}</p>
          </div>

          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            Dữ liệu lịch trình và công việc hiện có của bạn vẫn được giữ nguyên. Các tính năng PRO (AI Planner,
            Theme độc quyền, không giới hạn công việc) đã tạm khóa.
          </p>

          <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setReason(null)}
              className="cursor-pointer h-10 px-4 rounded-xl text-xs font-semibold border border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--google-blue-primary)]"
            >
              Đã hiểu
            </button>
            <button
              type="button"
              onClick={() => {
                setReason(null);
                openModal('upgrade');
              }}
              className="cursor-pointer h-10 px-4 rounded-xl text-xs font-semibold bg-[#1a73e8] hover:bg-[#1557b0] text-white transition-colors focus:outline-none focus:ring-2 focus:ring-[#1a73e8]"
            >
              Xem gói PRO
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
