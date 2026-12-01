import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useLanguage } from '../../context/LanguageContext';
import { subscriptionApi } from '../../api/subscriptionApi';
import type { SubscriptionPlanDto } from '../../types';
import { X, Lock, Crown } from 'lucide-react';

const parsePlanFeatures = (featuresJson?: string): string[] => {
  if (!featuresJson) return [];
  try {
    const parsed = JSON.parse(featuresJson);
    if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
    if (parsed && typeof parsed === 'object') return Object.values(parsed).map(String).filter(Boolean);
  } catch {
    return featuresJson
      .split(/\r?\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
};

export const LimitModal: React.FC = () => {
  const { activeModal, closeModal, openModal } = useApp();
  const { language, t } = useLanguage();
  const [plans, setPlans] = useState<SubscriptionPlanDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isOpen = activeModal === 'limit' || activeModal === 'upgrade';

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoading(true);
    setError(null);
    subscriptionApi
      .getPlans()
      .then((res) => {
        if (active) setPlans(res.filter((p) => p.originalPrice > 0));
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : (language === 'vi' ? 'Không tải được thông tin gói' : 'Failed to load plans'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, language]);

  if (!isOpen) return null;

  const featuredPlan = plans[0];
  const planFeatures = parsePlanFeatures(featuredPlan?.featuresJson);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="bg-[var(--surface-container)] border border-[var(--border-subtle)] max-w-md w-full rounded-2xl p-6 space-y-4 text-center relative shadow-2xl text-[var(--text-primary)]">
        <button
          onClick={closeModal}
          className="absolute top-4 right-4 text-[var(--text-secondary)] hover:text-[var(--text-primary)] p-1.5 rounded-full hover:bg-[var(--surface-container-high)] transition-colors cursor-pointer"
          title={language === 'vi' ? 'Đóng' : 'Close'}
        >
          <X className="w-5 h-5" />
        </button>

        <div className="w-10 h-10 bg-[var(--surface-container-high)] text-[var(--text-secondary)] border border-[var(--border-subtle)] rounded-xl flex items-center justify-center mx-auto">
          <Lock className="w-4 h-4" strokeWidth={1.5} />
        </div>

        <div className="space-y-1">
          <h3 className="text-base font-semibold text-[var(--text-primary)]">{t('modals.limit.title')}</h3>
          <p className="text-xs text-[var(--text-secondary)]">{t('modals.limit.desc')}</p>
        </div>

        <div className="bg-[var(--surface-canvas)] border border-[var(--border-grid)] p-4 rounded-xl text-left space-y-2 text-xs">
          <div className="flex items-center justify-between text-[var(--text-secondary)]">
            <span>{language === 'vi' ? 'Tài khoản hiện tại (FREE):' : 'Current Tier (FREE):'}</span>
            <span className="font-semibold text-rose-400">{language === 'vi' ? 'Bị giới hạn' : 'Restricted'}</span>
          </div>
          <div className="flex items-center justify-between font-semibold text-emerald-400">
            <span>{featuredPlan ? `${featuredPlan.name}:` : (language === 'vi' ? 'Quyền lợi Premium VIP:' : 'VIP Privileges:')}</span>
            <span>
              {featuredPlan
                ? `${featuredPlan.originalPrice.toLocaleString('vi-VN')}đ / ${featuredPlan.durationMonths} ${language === 'vi' ? 'tháng' : 'mo'}`
                : (language === 'vi' ? 'Mở khóa hoàn toàn' : 'Fully Unlocked')}
            </span>
          </div>
          {loading ? (
            <p className="text-[11px] text-[var(--text-secondary)] pt-1 border-t border-[var(--border-grid)]">
              {language === 'vi' ? 'Đang tải quyền lợi gói...' : 'Loading plan features...'}
            </p>
          ) : error ? (
            <p className="text-[11px] text-rose-400 pt-1 border-t border-[var(--border-grid)]">
              {error}
            </p>
          ) : planFeatures.length > 0 ? (
            <ul className="text-[11px] text-[var(--text-secondary)] space-y-1 list-disc list-inside pt-1 border-t border-[var(--border-grid)]">
              {planFeatures.map((feat, idx) => (
                <li key={idx}>{feat}</li>
              ))}
            </ul>
          ) : (
            <p className="text-[11px] text-[var(--text-secondary)] pt-1 border-t border-[var(--border-grid)]">
              {language === 'vi' ? 'Chưa có danh sách quyền lợi chi tiết.' : 'No detailed features available.'}
            </p>
          )}
        </div>

        <div className="flex gap-2.5 pt-1">
          <button
            onClick={() => {
              closeModal();
              openModal('checkout');
            }}
            className="flex-1 bg-[var(--google-blue)] hover:bg-[#A8C8FF] text-[var(--surface-canvas)] font-semibold py-2.5 rounded-full text-xs shadow transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Crown className="w-3.5 h-3.5" />
            <span>{t('sidebar.upgradeBtn')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
