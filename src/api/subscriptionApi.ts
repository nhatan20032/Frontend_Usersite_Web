import { apiClient } from './apiClient';
import type { SubscriptionPlanDto } from '../types';
import { PaymentGateway, type ReconciliationStatus, type SubscriptionStatus, type SubscriptionTier, type TransactionStatus } from '../constants/enums';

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
  status: TransactionStatus;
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
  getTransactions: () => apiClient.get<Array<{ transactionCode: string; planName: string; amount: number; status: TransactionStatus; createdAt: string }>>('/user/subscriptions/transactions'),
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
    gateway: PaymentGateway = PaymentGateway.VNPAY,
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
      tier: SubscriptionTier;
      isPremium: boolean;
      planName: string;
      status: SubscriptionStatus;
      startDate?: string;
      endDate?: string;
    }>('/user/subscriptions/my-subscription');
  },
  getTransactionStatus(code: string) {
    return apiClient.get<{
      transactionCode: string;
      status: TransactionStatus;
      reconciliationStatus?: ReconciliationStatus;
      planName?: string;
      finalAmount: number;
      expiresAt?: string | null;
      isExpired?: boolean;
      isSuccess: boolean;
    }>(`/user/subscriptions/transactions/${encodeURIComponent(code)}/status`);
  },
};
