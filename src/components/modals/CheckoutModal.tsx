import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { ApiError } from '../../api/apiClient';
import { subscriptionApi, type PricingPreviewDto } from '../../api/subscriptionApi';
import { PaymentGateway, TransactionStatus } from '../../constants/enums';
import type { SubscriptionPlanDto } from '../../types';
import { X, Tag, Check, ArrowLeft } from 'lucide-react';

const parseFeatures = (raw?: string): string[] => {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
  } catch {
    return [];
  }
};

const createRequestId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export const CheckoutModal: React.FC = () => {
  const { refreshProfile } = useAuth();
  const { activeModal, closeModal, showToast } = useApp();
  const [plans, setPlans] = useState<SubscriptionPlanDto[]>([]);
  const [planId, setPlanId] = useState('');
  const [step, setStep] = useState<'plans' | 'confirm'>('plans');
  const [coupon, setCoupon] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [preview, setPreview] = useState<PricingPreviewDto | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const clientRequestIdRef = useRef<string>(createRequestId());

  useEffect(() => {
    if (activeModal !== 'checkout') return;
    let active = true;
    setStep('plans');
    setError('');
    setCoupon('');
    setAppliedCoupon('');
    setPreview(null);
    clientRequestIdRef.current = createRequestId();

    subscriptionApi
      .getPlans()
      .then((data) => {
        if (!active) return;
        setPlans(data);
        const firstPaid = data.find((p) => p.originalPrice > 0)?.id || '';
        setPlanId(firstPaid);
      })
      .catch((e: Error) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [activeModal]);

  useEffect(() => {
    if (activeModal !== 'checkout' || !planId) return;
    let active = true;
    setError('');
    subscriptionApi
      .preview(planId, appliedCoupon || undefined)
      .then((res) => {
        if (active) setPreview(res);
      })
      .catch((e: Error) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [activeModal, planId, appliedCoupon]);

  useEffect(() => {
    if (activeModal !== 'checkout') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeModal, closeModal]);

  if (activeModal !== 'checkout') return null;

  const handleApplyCoupon = async () => {
    if (!planId || pending) return;
    setPending(true);
    setError('');
    try {
      const trimmed = coupon.trim();
      const res = await subscriptionApi.preview(planId, trimmed || undefined);
      setPreview(res);
      setAppliedCoupon(trimmed);
      clientRequestIdRef.current = createRequestId();
      if (trimmed) {
        showToast(res.couponApplied ? 'Áp dụng mã thành công' : 'Thông tin ưu đãi', res.message, res.couponApplied ? 'success' : 'info');
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPending(false);
    }
  };

  const submit = async () => {
    if (pending || !planId) return;
    setPending(true);
    setError('');
    try {
      const res = await subscriptionApi.upgrade(planId, appliedCoupon || undefined, PaymentGateway.VNPAY, {
        clientRequestId: clientRequestIdRef.current,
        expectedFinalAmount: preview?.finalAmount,
        expectedDurationMonths: preview?.durationMonths,
      });

      if (res.status === TransactionStatus.SUCCESS) {
        await refreshProfile();
        showToast('Nâng cấp thành công', res.message, 'success');
        closeModal();
        return;
      }

      if (res.paymentUrl) {
        window.location.href = res.paymentUrl;
        return;
      }

      setError('Không tạo được liên kết thanh toán VNPay. Vui lòng kiểm tra cấu hình máy chủ.');
    } catch (e) {
      if (e instanceof ApiError && e.data?.errorCode === 'PRICE_CHANGED' && e.data?.preview) {
        setPreview(e.data.preview as PricingPreviewDto);
        clientRequestIdRef.current = createRequestId();
        setError(e.message || 'Giá vừa thay đổi, vui lòng xác nhận lại.');
      } else {
        setError((e as Error).message);
      }
    } finally {
      setPending(false);
    }
  };

  const paidPlans = plans.filter((p) => p.originalPrice > 0);
  const selectedPlan = paidPlans.find((p) => p.id === planId);
  const isPlansStep = step === 'plans';

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Thanh toán gói dịch vụ"
        className={`bg-[var(--surface-container)] text-[var(--text-primary)] rounded-2xl p-6 sm:p-7 w-full max-h-[90vh] overflow-y-auto space-y-5 ${
          isPlansStep && paidPlans.length > 1 ? 'max-w-5xl' : 'max-w-md'
        }`}
      >
        <div className="flex justify-between items-center">
          <h2 className="text-lg font-bold">Nâng cấp tài khoản</h2>
          <button
            onClick={closeModal}
            aria-label="Đóng"
            className="p-1 rounded-full text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-container-high)] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        {error && (
          <p role="alert" className="text-xs text-[var(--google-rose)] bg-[var(--google-rose)]/10 border border-[var(--google-rose)]/30 rounded-lg p-2.5">
            {error}
          </p>
        )}
        {isPlansStep ? (
          <div className="space-y-4">
            {paidPlans.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">Chưa có gói dịch vụ được cấu hình.</p>
            ) : (
              <div className={`grid grid-cols-1 gap-5 items-stretch ${paidPlans.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'}`}>
                {paidPlans.map((p) => {
                  const features = parseFeatures(p.featuresJson);
                  return (
                    <div
                      key={p.id}
                      className={`flex flex-col rounded-2xl p-6 border bg-[var(--surface-canvas)] transition-colors ${
                        p.isPopular ? 'border-[var(--google-blue)] ring-1 ring-[var(--google-blue)]/40 shadow-lg shadow-blue-950/20' : 'border-[var(--border-subtle)]'
                      }`}
                    >
                      <div className="h-6 flex items-center">
                        {p.isPopular && (
                          <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[var(--google-blue)]/15 text-[var(--google-blue)]">
                            Đề xuất
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-balance leading-snug mt-2 md:min-h-[44px]">{p.name}</h3>
                      <div className="mt-3 mb-5 flex items-baseline gap-1.5 tabular-nums">
                        <span className="text-2xl font-bold tracking-tight">{p.originalPrice.toLocaleString('vi-VN')} đ</span>
                        <span className="text-xs text-[var(--text-secondary)] whitespace-nowrap">/ {p.durationMonths} tháng</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setPlanId(p.id);
                          clientRequestIdRef.current = createRequestId();
                          setStep('confirm');
                        }}
                        className="w-full px-4 py-2.5 bg-[var(--google-blue-primary)] hover:bg-[#1B66CA] text-white font-medium rounded-full text-xs transition-colors cursor-pointer"
                      >
                        Chọn gói
                      </button>
                      {features.length > 0 && (
                        <ul className="mt-5 pt-4 border-t border-[var(--border-grid)] space-y-2.5 text-xs leading-relaxed text-[var(--text-secondary)] flex-1">
                          {features.map((f, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                              <span>{f}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setStep('plans')}
              className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Chọn lại gói</span>
            </button>

            {selectedPlan && (
              <div className="bg-[var(--surface-container-high)] border border-[var(--border-subtle)] rounded-xl p-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold">{selectedPlan.name}</p>
                  <p className="text-xs text-[var(--text-secondary)]">{selectedPlan.durationMonths} tháng</p>
                </div>
                <span className="text-sm font-bold">{selectedPlan.originalPrice.toLocaleString('vi-VN')} đ</span>
              </div>
            )}

            {preview?.campaignTitle && (
              <div className="flex items-center gap-2 bg-emerald-950/40 border border-emerald-800/50 text-emerald-300 rounded-xl p-2.5 text-xs">
                <Tag className="w-4 h-4 shrink-0" />
                <span>
                  Chiến dịch <b>{preview.campaignTitle}</b>: giảm {preview.campaignDiscount.toLocaleString('vi-VN')} đ
                </span>
              </div>
            )}

            <div className="space-y-1">
              <label className="block text-xs font-medium text-[var(--text-secondary)]">Mã giảm giá</label>
              <div className="flex gap-2">
                <input
                  value={coupon}
                  onChange={(e) => setCoupon(e.target.value)}
                  placeholder="Nhập mã nếu có"
                  className="flex-1 bg-[var(--surface-container-high)] border border-[var(--border-subtle)] p-2 rounded text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)]"
                />
                <button
                  type="button"
                  disabled={pending || !planId}
                  onClick={handleApplyCoupon}
                  className="px-3 py-2 bg-[var(--surface-container-high)] border border-[var(--border-subtle)] hover:bg-[var(--surface-canvas)] rounded text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  Áp dụng
                </button>
              </div>
            </div>

            {preview && (
              <div className="bg-[var(--surface-canvas)] border border-[var(--border-grid)] rounded-xl p-3 space-y-1.5 text-xs">
                <div className="flex justify-between text-[var(--text-secondary)]">
                  <span>Giá gốc ({preview.durationMonths} tháng):</span>
                  <span>{preview.originalAmount.toLocaleString('vi-VN')} đ</span>
                </div>
                {preview.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-400">
                    <span>
                      Ưu đãi ({preview.appliedDiscountSource === 'COUPON' ? `Mã ${preview.couponCode}` : preview.campaignTitle || 'Chiến dịch'}):
                    </span>
                    <span>-{preview.discountAmount.toLocaleString('vi-VN')} đ</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-sm pt-1 border-t border-[var(--border-grid)]">
                  <span>Tổng thanh toán:</span>
                  <span data-testid="checkout-final-amount">{preview.finalAmount.toLocaleString('vi-VN')} đ</span>
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">{preview.message}</p>
              </div>
            )}

            {plans.length === 0 && <p className="text-xs text-[var(--text-muted)]">Chưa có gói dịch vụ được cấu hình.</p>}
            <button
              disabled={pending || !planId}
              onClick={submit}
              className="bg-[var(--google-blue-primary)] hover:bg-[#1B66CA] text-white font-medium rounded-lg p-3 w-full text-sm transition-colors cursor-pointer disabled:opacity-50"
            >
              {pending
                ? 'Đang chuyển hướng VNPay…'
                : preview?.finalAmount === 0
                  ? 'Kích hoạt gói ngay (0 đ)'
                  : 'Thanh toán qua VNPay'}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
