import { test, expect } from '@playwright/test';

test.use({ channel: 'chrome' });

const freeUser = {
  id: 'user-free-1',
  email: 'free@example.com',
  fullName: 'Free User',
  isPremium: false,
  subscriptionTier: 'FREE',
};

async function setupBaseMocks(page: import('@playwright/test').Page) {
  await page.route('**/hubs/sync/negotiate**', (route) =>
    route.fulfill({
      json: {
        negotiateVersion: 1,
        connectionId: 'conn-1',
        connectionToken: 'tok-1',
        availableTransports: [{ transport: 'WebSockets', transferFormats: ['Text', 'Binary'] }],
      },
    })
  );
  await page.routeWebSocket('**/hubs/sync**', (ws) => {
    ws.onMessage((msg) => {
      if (typeof msg === 'string' && msg.includes('"protocol"')) ws.send('{}\x1e');
    });
  });
  await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/, (r) => r.abort());
}

test('Monthly recurrence note, indeterminate network retry (201 & 200 replay), lock editing/cancel, and deleteAllSeries=true', async ({ page }) => {
  await setupBaseMocks(page);

  const postCalls: Array<{ clientRequestId?: string; recurrenceRule?: string; timeZoneId?: string; title?: string }> = [];
  const deleteUrls: string[] = [];
  let serverEvents: Array<any> = [];
  let mode: 'abort-first-then-201' | 'commit-lost-response-then-200' = 'abort-first-then-201';
  let abortCount = 0;
  let lostCount = 0;

  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;

    if (path.endsWith('/user/auth/me')) return route.fulfill({ json: freeUser });
    if (path.endsWith('/user/settings')) {
      return route.fulfill({ json: { preferredTheme: 'default', language: 'vi', enableSound: true, availableThemes: [] } });
    }
    if (path.endsWith('/user/notifications')) {
      return route.fulfill({ json: { data: [], totalCount: 0, unreadCount: 0, page: 1, pageSize: 20 } });
    }
    if (path.endsWith('/user/events') && req.method() === 'GET') {
      return route.fulfill({ json: serverEvents });
    }
    if (path.endsWith('/user/events') && req.method() === 'POST') {
      const body = req.postDataJSON();
      postCalls.push({
        clientRequestId: body.clientRequestId,
        recurrenceRule: body.recurrenceRule,
        timeZoneId: body.timeZoneId,
        title: body.title,
      });

      if (mode === 'abort-first-then-201' && abortCount === 0) {
        abortCount++;
        return route.abort('failed');
      }

      if (mode === 'commit-lost-response-then-200' && lostCount === 0) {
        lostCount++;
        serverEvents.push({
          id: 'evt-series2-1',
          title: body.title,
          startTime: body.startTime,
          endTime: body.endTime,
          recurrenceRule: body.recurrenceRule,
          seriesId: 'series-2',
          occurrenceCount: 12,
        });
        return route.fulfill({ status: 502, json: { message: 'Gateway lost response after commit' } });
      }

      if (mode === 'commit-lost-response-then-200') {
        const existing = serverEvents.find((e) => e.id === 'evt-series2-1');
        return route.fulfill({ status: 200, json: { ...existing, replayed: true, occurrenceCount: 12 } });
      }

      const created = {
        id: 'evt-series1-1',
        title: body.title,
        startTime: body.startTime,
        endTime: body.endTime,
        recurrenceRule: body.recurrenceRule,
        seriesId: 'series-1',
        occurrenceCount: 12,
        replayed: false,
      };
      serverEvents.push(created);
      return route.fulfill({ status: 201, json: created });
    }

    if (/\/user\/events\/[^/]+$/.test(path) && req.method() === 'DELETE') {
      deleteUrls.push(req.url());
      if (url.searchParams.get('deleteAllSeries') === 'true') {
        serverEvents = [];
      }
      return route.fulfill({ json: { message: 'Deleted' } });
    }

    return route.fulfill({ json: [] });
  });

  await page.goto('/');
  await expect(page.getByTestId('sync-status')).toContainText('Đã đồng bộ');

  // 1. Open Create modal, choose Monthly, verify 12-occurrence hint
  await page.getByRole('button', { name: 'Tạo', exact: true }).click();
  await page.getByRole('button', { name: 'Sự kiện', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByPlaceholder('Thêm tiêu đề').fill('Họp tháng Slice 2C');
  await dialog.getByText('Không lặp lại').click();
  await page.getByText('Hàng tháng', { exact: true }).click();
  await expect(dialog.getByText('Lặp hàng tháng trong 12 tháng tới (12 lần, tính cả lần đầu)')).toBeVisible();

  // 2. First submit fails before reaching server -> indeterminate error locks inputs & cancel, shows "Thử lại"
  await dialog.getByRole('button', { name: 'Lưu' }).click();
  await expect(dialog.getByRole('button', { name: 'Thử lại' })).toBeVisible();
  await expect(dialog.getByPlaceholder('Thêm tiêu đề')).toBeDisabled();
  await expect(dialog.getByRole('button', { name: 'Hủy' })).toBeDisabled();
  expect(postCalls).toHaveLength(1);
  const firstKey = postCalls[0].clientRequestId;
  expect(firstKey).toBeTruthy();
  expect(postCalls[0].recurrenceRule).toBe('MONTHLY');
  expect(postCalls[0].timeZoneId).toBeTruthy();

  // 3. Click "Thử lại" -> sends exact same clientRequestId, gets 201 replayed: false -> completes & closes modal
  await dialog.getByRole('button', { name: 'Thử lại' }).click();
  await expect(dialog).toHaveCount(0);
  expect(postCalls).toHaveLength(2);
  expect(postCalls[1].clientRequestId).toBe(firstKey);
  await expect(page.getByText('Họp tháng Slice 2C').first()).toBeVisible();

  // 4. Second creation: server commits then 502 lost response -> retry gets 200 replayed: true -> completes with same key
  mode = 'commit-lost-response-then-200';
  await page.getByRole('button', { name: 'Tạo', exact: true }).click();
  await page.getByRole('button', { name: 'Sự kiện', exact: true }).click();
  const dialog2 = page.getByRole('dialog');
  await dialog2.getByPlaceholder('Thêm tiêu đề').fill('Đóng tiền nhà');
  await dialog2.getByRole('button', { name: 'Lưu' }).click();
  await expect(dialog2.getByRole('button', { name: 'Thử lại' })).toBeVisible();
  const secondKey = postCalls[2].clientRequestId;
  expect(secondKey).not.toBe(firstKey);

  await dialog2.getByRole('button', { name: 'Thử lại' }).click();
  await expect(dialog2).toHaveCount(0);
  expect(postCalls).toHaveLength(4);
  expect(postCalls[3].clientRequestId).toBe(secondKey);

  // 5. Delete series via DayInspector -> RecurringActionModal -> sends ?deleteAllSeries=true and does not show month-only count
  const todayDay = new Date().getDate();
  await page.getByTitle(`Xem chi tiết ngày ${todayDay}`, { exact: true }).click();
  await page.getByTitle('Xóa').first().click();
  await expect(page.getByText('Xóa sự kiện trong chuỗi')).toBeVisible();
  await expect(page.getByText(/\d+ ngày$/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Xác nhận Xóa' }).click();
  await expect.poll(() => deleteUrls.length).toBe(1);
  expect(deleteUrls[0]).toContain('deleteAllSeries=true');
});
