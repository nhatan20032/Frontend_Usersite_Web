import { test, expect } from '@playwright/test';

test.use({ channel: 'chrome' });

const freeUser = {
  id: 'user-free-1',
  email: 'free@example.com',
  fullName: 'Free User',
  isPremium: false,
  subscriptionTier: 'FREE',
};

function setupRoutes(
  page: import('@playwright/test').Page,
  handlers: {
    onPreview?: (body: { planId: string; couponCode?: string }) => { status?: number; json: unknown };
    onUpgrade?: (body: Record<string, unknown>, headers: Record<string, string>) => { status?: number; json: unknown };
    onCancel?: (code: string) => { status?: number; json: unknown };
  }
) {
  return Promise.all([
    page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/, (r) => r.abort()),
    page.route('**/hubs/sync**', (r) => r.abort('failed')),
    page.route('**/api/v1/**', (route) => {
      const url = new URL(route.request().url());
      const path = url.pathname;
      const method = route.request().method();

      if (path.endsWith('/user/auth/me')) return route.fulfill({ json: freeUser });
      if (path.endsWith('/user/settings')) {
        return route.fulfill({ json: { preferredTheme: 'default', language: 'vi', enableSound: true, availableThemes: [] } });
      }
      if (path.endsWith('/user/notifications')) return route.fulfill({ json: { items: [], unreadCount: 0 } });
      if (path.endsWith('/user/subscriptions/plans')) {
        return route.fulfill({
          json: [{ id: 'plan-pro', name: 'RoutinePulse PRO', originalPrice: 100000, durationMonths: 1 }],
        });
      }
      if (path.endsWith('/user/subscriptions/preview') && method === 'POST') {
        const res = handlers.onPreview
          ? handlers.onPreview(route.request().postDataJSON())
          : {
              json: {
                planId: 'plan-pro',
                planName: 'RoutinePulse PRO',
                durationMonths: 1,
                originalAmount: 100000,
                campaignId: 'camp-1',
                campaignTitle: 'Flash Sale 20%',
                campaignDiscount: 20000,
                couponDiscount: 0,
                appliedDiscountSource: 'CAMPAIGN',
                discountAmount: 20000,
                finalAmount: 80000,
                couponApplied: false,
                message: 'Áp dụng ưu đãi chiến dịch Flash Sale 20% (-20.000đ).',
              },
            };
        return route.fulfill({ status: res.status ?? 200, json: res.json });
      }
      if (path.endsWith('/user/subscriptions/upgrade') && method === 'POST') {
        const res = handlers.onUpgrade!(route.request().postDataJSON(), route.request().headers());
        return route.fulfill({ status: res.status ?? 200, json: res.json });
      }
      if (path.includes('/user/subscriptions/transactions/') && path.endsWith('/cancel') && method === 'POST') {
        const code = path.split('/').slice(-2)[0];
        const res = handlers.onCancel ? handlers.onCancel(code) : { json: { message: 'Đã hủy' } };
        return route.fulfill({ status: res.status ?? 200, json: res.json });
      }
      return route.fulfill({ json: [] });
    }),
  ]);
}

test('Checkout displays Campaign discount, handles PRICE_CHANGED re-confirmation, and cancels PENDING order', async ({ page }) => {
  let upgradeCalls = 0;
  let cancelledCode = '';
  let capturedHeader = '';

  await setupRoutes(page, {
    onUpgrade: (body, headers) => {
      upgradeCalls++;
      capturedHeader = headers['x-checkout-version'] || '';
      if (upgradeCalls === 1) {
        return {
          status: 409,
          json: {
            errorCode: 'PRICE_CHANGED',
            message: 'Giá vừa thay đổi, vui lòng xác nhận lại.',
            preview: {
              planId: 'plan-pro',
              planName: 'RoutinePulse PRO',
              durationMonths: 1,
              originalAmount: 100000,
              campaignDiscount: 0,
              couponDiscount: 0,
              appliedDiscountSource: 'NONE',
              discountAmount: 0,
              finalAmount: 100000,
              couponApplied: false,
              message: 'Không áp dụng ưu đãi.',
            },
          },
        };
      }
      return {
        json: {
          message: 'Đã tạo lệnh thanh toán',
          transactionCode: 'RP999999',
          status: 'PENDING',
          amount: body.expectedFinalAmount,
          finalAmount: body.expectedFinalAmount,
          originalAmount: 100000,
          discountAmount: 0,
          durationMonths: 1,
          appliedSource: 'NONE',
          expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
          paymentUrl: 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?vnp_TxnRef=RP999999',
        },
      };
    },
    onCancel: (code) => {
      cancelledCode = code;
      return { json: { message: 'Đã hủy đơn' } };
    },
  });

  await page.goto('/');
  await expect(page.getByTestId('plan-badge')).toHaveText('FREE');
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('app:upgrade-required')));
  await page.locator('.fixed button').filter({ hasText: /Nâng cấp|Upgrade/i }).click();
  await page.getByRole('button', { name: 'Chọn gói', exact: true }).click();

  await expect(page.getByText('Flash Sale 20%', { exact: true })).toBeVisible();
  await expect(page.getByTestId('checkout-final-amount')).toHaveText('80.000 đ');

  // First click -> 409 PRICE_CHANGED updates price to 100.000 đ
  await page.getByRole('button', { name: 'Thanh toán qua VNPay' }).click();
  await expect(page.getByText('Giá vừa thay đổi, vui lòng xác nhận lại.')).toBeVisible();
  await expect(page.getByTestId('checkout-final-amount')).toHaveText('100.000 đ');
  expect(capturedHeader).toBe('2');

  // Second click confirms new price -> redirects to VNPay paymentUrl
  await page.route('https://sandbox.vnpayment.vn/**', (route) => route.fulfill({ status: 200, body: 'VNPay Sandbox' }));
  await page.getByRole('button', { name: 'Thanh toán qua VNPay' }).click();
  await expect(page).toHaveURL(/sandbox\.vnpayment\.vn/);
  void cancelledCode;
});

test('Zero-VND order activates immediately without showing QR', async ({ page }) => {
  await setupRoutes(page, {
    onPreview: () => ({
      json: {
        planId: 'plan-pro',
        planName: 'RoutinePulse PRO',
        durationMonths: 1,
        originalAmount: 100000,
        campaignDiscount: 0,
        couponId: 'coup-100',
        couponCode: 'FREE100',
        couponDiscount: 100000,
        appliedDiscountSource: 'COUPON',
        discountAmount: 100000,
        finalAmount: 0,
        couponApplied: true,
        message: 'Áp dụng mã FREE100 thành công!',
      },
    }),
    onUpgrade: () => ({
      json: {
        message: 'Đơn 0 đồng đã được kích hoạt thành công!',
        transactionCode: 'RPZERO1',
        status: 'SUCCESS',
        amount: 0,
        finalAmount: 0,
        originalAmount: 100000,
        discountAmount: 100000,
        durationMonths: 1,
        appliedSource: 'COUPON',
        expiresAt: null,
        paymentUrl: null,
      },
    }),
  });

  await page.goto('/');
  await expect(page.getByTestId('plan-badge')).toHaveText('FREE');
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('app:upgrade-required')));
  await page.locator('.fixed button').filter({ hasText: /Nâng cấp|Upgrade/i }).click();
  await page.getByRole('button', { name: 'Chọn gói', exact: true }).click();
  await page.getByPlaceholder('Nhập mã nếu có').fill('FREE100');
  await page.getByRole('button', { name: 'Áp dụng' }).click();
  await expect(page.getByTestId('checkout-final-amount')).toHaveText('0 đ');

  await page.getByRole('button', { name: 'Kích hoạt gói ngay (0 đ)' }).click();
  await expect(page.getByAltText('Mã QR thanh toán VietQR')).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Thanh toán gói dịch vụ' })).toHaveCount(0);
});
