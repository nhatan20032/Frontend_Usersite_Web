import { apiClient } from './apiClient';
import type { SubscriptionPlanDto } from '../types';

export interface PricingPreviewDto {
  planId: string;
  planName: string;
  durationMonths: number;
  originalAmount: number;
  campaignId?: string | null;
  campaignTitle?: string | null;
  campaignDiscount: number;
  couponId?: string | null;
  couponCode?: string | null;
  couponDiscount: number;
  appliedDiscountSource: 'NONE' | 'CAMPAIGN' | 'COUPON';
  discountAmount: number;
  finalAmount: number;
  couponApplied: boolean;
  message: string;
}

export interface UpgradeOrderDto {
  message: string;
  transactionCode: string;
  status: string;
  amount: number;
  finalAmount: number;
  originalAmount: number;
  discountAmount: number;
  durationMonths: number;
  appliedSource: string;
  expiresAt?: string | null;
  paymentUrl?: string | null;
}

export interface ApplyCouponResult {
  code: string;
  discountValue: number;
  finalAmount: number;
  message: string;
}

export const subscriptionApi = {
  getTransactions: () => apiClient.get<Array<{ transactionCode: string; planName: string; amount: number; status: string; createdAt: string }>>('/user/subscriptions/transactions'),
  getPlans() {
    return apiClient.get<SubscriptionPlanDto[]>('/user/subscriptions/plans');
  },
  preview(planId: string, couponCode?: string) {
    return apiClient.post<PricingPreviewDto>('/user/subscriptions/preview', {
      planId,
      couponCode: couponCode?.trim() || undefined,
    });
  },
  applyCoupon(code: string, amount: number, planId?: string) {
    return apiClient.post<ApplyCouponResult>('/user/subscriptions/apply-coupon', { code, amount, planId });
  },
  upgrade(
    planId: string,
    couponCode?: string,
    gateway: number = 1,
    opts?: { clientRequestId?: string; expectedFinalAmount?: number; expectedDurationMonths?: number }
  ) {
    return apiClient.request<UpgradeOrderDto>('/user/subscriptions/upgrade', {
      method: 'POST',
      headers: { 'X-Checkout-Version': '2' },
      body: JSON.stringify({
        planId,
        couponCode: couponCode?.trim() || undefined,
        gateway,
        client: 'web',
        clientRequestId: opts?.clientRequestId,
        expectedFinalAmount: opts?.expectedFinalAmount,
        expectedDurationMonths: opts?.expectedDurationMonths,
      }),
    });
  },
  cancelTransaction(code: string) {
    return apiClient.post<{ message: string }>(`/user/subscriptions/transactions/${encodeURIComponent(code)}/cancel`, {});
  },
  getMySubscription() {
    return apiClient.get<{
      tier: 'FREE' | 'BASIC' | 'PRO' | 'VIP';
      isPremium: boolean;
      planName: string;
      status: string;
      startDate?: string;
      endDate?: string;
    }>('/user/subscriptions/my-subscription');
  },
  getTransactionStatus(code: string) {
    return apiClient.get<{
      transactionCode: string;
      status: string;
      reconciliationStatus?: string;
      planName?: string;
      finalAmount: number;
      expiresAt?: string | null;
      isExpired?: boolean;
      isSuccess: boolean;
    }>(`/user/subscriptions/transactions/${encodeURIComponent(code)}/status`);
  },
};
