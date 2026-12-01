import { test, expect } from '@playwright/test';

test.use({ channel: 'chrome' });

const freeUser = {
  id: 'user-free-1',
  email: 'free@example.com',
  fullName: 'Free User',
  isPremium: false,
  subscriptionTier: 'FREE',
};

test('Opening notification panel backfills missed DB notification with imageUrl without SignalR and dedupes IDs', async ({ page }) => {
  let notifRequests = 0;
  let includeMissed = false;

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
  await page.route('**/api/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/user/auth/me')) return route.fulfill({ json: freeUser });
    if (path.endsWith('/user/settings')) {
      return route.fulfill({ json: { preferredTheme: 'default', language: 'vi', enableSound: true, availableThemes: [] } });
    }
    if (path.endsWith('/user/notifications')) {
      notifRequests++;
      const items = [
        {
          id: 'notif-1',
          title: 'Initial Notif',
          content: 'First',
          type: 'SYSTEM',
          isRead: false,
          createdAt: new Date().toISOString(),
        },
        ...(includeMissed
          ? [
              {
                id: 'notif-missed-2',
                title: 'Missed SignalR Campaign',
                content: 'Committed without SignalR',
                imageUrl: 'https://cdn.example.com/promo.png',
                type: 'CAMPAIGN',
                isRead: false,
                createdAt: new Date().toISOString(),
              },
            ]
          : []),
      ];
      return route.fulfill({ json: { data: items, totalCount: items.length, unreadCount: items.length, page: 1, pageSize: 20 } });
    }
    return route.fulfill({ json: [] });
  });

  await page.goto('/');
  await expect(page.getByTestId('sync-status')).toContainText('Đã đồng bộ');
  expect(notifRequests).toBeGreaterThanOrEqual(1);

  // Batch committed in DB while Hub stays connected (no SignalR emitted, no reconnect)
  includeMissed = true;

  await page.getByTitle('Trung tâm thông báo').click();
  await expect(page.getByText('Missed SignalR Campaign')).toBeVisible();
  await expect(page.getByText('Initial Notif')).toHaveCount(1);
  await expect(page.locator('img[alt="Missed SignalR Campaign"]')).toHaveAttribute('src', 'https://cdn.example.com/promo.png');
});

test('Deleted notification disappears on backfill and slow GET cannot overwrite markAsRead, markAllAsRead, or deleteNotification', async ({ page }) => {
  let releaseSlowGet: (() => void) | null = null;
  let holdNextGet = false;
  let serverItems = [
    { id: 'n-1', title: 'Notif One', content: 'First', type: 'SYSTEM', isRead: false, createdAt: new Date().toISOString() },
    { id: 'n-2', title: 'Notif Two', content: 'Second', type: 'SYSTEM', isRead: false, createdAt: new Date().toISOString() },
  ];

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

  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (path.endsWith('/user/auth/me')) return route.fulfill({ json: freeUser });
    if (path.endsWith('/user/settings')) {
      return route.fulfill({ json: { preferredTheme: 'default', language: 'vi', enableSound: true, availableThemes: [] } });
    }
    if (path.endsWith('/user/notifications/read-all')) {
      serverItems = serverItems.map((x) => ({ ...x, isRead: true }));
      return route.fulfill({ json: { ok: true } });
    }
    if (/\/user\/notifications\/[^/]+\/read$/.test(path)) {
      const id = path.split('/').slice(-2)[0];
      serverItems = serverItems.map((x) => (x.id === id ? { ...x, isRead: true } : x));
      return route.fulfill({ json: { ok: true } });
    }
    if (/\/user\/notifications\/[^/]+$/.test(path) && req.method() === 'DELETE') {
      const id = path.split('/').pop();
      serverItems = serverItems.filter((x) => x.id !== id);
      return route.fulfill({ json: { ok: true } });
    }
    if (path.endsWith('/user/notifications') && req.method() === 'GET') {
      const snapshot = serverItems.map((x) => ({ ...x }));
      if (holdNextGet) {
        holdNextGet = false;
        await new Promise<void>((resolve) => {
          releaseSlowGet = resolve;
        });
      }
      return route.fulfill({
        json: { data: snapshot, totalCount: snapshot.length, unreadCount: snapshot.filter((x) => !x.isRead).length, page: 1, pageSize: 20 },
      });
    }
    return route.fulfill({ json: [] });
  });

  await page.goto('/');
  await expect(page.getByTestId('sync-status')).toContainText('Đã đồng bộ');

  // 1. Delete n-2 on server, then open bell -> backfill must remove n-2 instead of keeping it as fake realtime
  serverItems = [serverItems[0]];
  await page.getByTitle('Trung tâm thông báo').click();
  await expect(page.getByText('Notif One')).toBeVisible();
  await expect(page.getByText('Notif Two')).toHaveCount(0);
  await expect(page.getByText('1 mới')).toBeVisible();

  // 2. Slow GET vs markAsRead: close & reopen bell with slow GET (isRead: false), then click Notif One to markAsRead
  await page.getByTitle('Trung tâm thông báo').click(); // close
  holdNextGet = true;
  await page.getByTitle('Trung tâm thông báo').click(); // reopen -> starts slow GET
  await expect.poll(() => releaseSlowGet !== null).toBe(true);
  await page.getByText('Notif One').click(); // markAsRead while slow GET is in flight
  await expect(page.getByText('1 mới')).toHaveCount(0);
  releaseSlowGet!();
  releaseSlowGet = null;
  await page.waitForTimeout(100);
  await expect(page.getByText('1 mới')).toHaveCount(0);

  // 3. Slow GET vs markAllAsRead: reload fresh unread item, start slow GET, click "Đã đọc hết"
  serverItems = [
    { id: 'n-3', title: 'Notif Three', content: 'Third', type: 'SYSTEM', isRead: false, createdAt: new Date().toISOString() },
  ];
  await page.getByTitle('Trung tâm thông báo').click(); // close
  await page.getByTitle('Trung tâm thông báo').click(); // reopen -> loads n-3 unread
  await expect(page.getByText('1 mới')).toBeVisible();
  await page.getByTitle('Trung tâm thông báo').click(); // close
  holdNextGet = true;
  await page.getByTitle('Trung tâm thông báo').click(); // reopen -> starts slow GET (n-3 unread)
  await expect.poll(() => releaseSlowGet !== null).toBe(true);
  await page.getByRole('button', { name: 'Đã đọc hết' }).click();
  await expect(page.getByText('1 mới')).toHaveCount(0);
  releaseSlowGet!();
  releaseSlowGet = null;
  await page.waitForTimeout(100);
  await expect(page.getByText('1 mới')).toHaveCount(0);

  // 4. Slow GET vs deleteNotification ("Xóa tất cả"): start slow GET, click "Xóa tất cả", release slow GET
  await page.getByTitle('Trung tâm thông báo').click(); // close
  holdNextGet = true;
  await page.getByTitle('Trung tâm thông báo').click(); // reopen -> starts slow GET
  await expect.poll(() => releaseSlowGet !== null).toBe(true);
  await page.getByTitle('Xóa tất cả').click();
  await expect(page.getByText('Bạn không có thông báo mới nào')).toBeVisible();
  releaseSlowGet!();
  releaseSlowGet = null;
  await page.waitForTimeout(100);
  await expect(page.getByText('Bạn không có thông báo mới nào')).toBeVisible();
  await expect(page.getByText('Notif Three')).toHaveCount(0);
});

test('GET notifications error does not trigger infinite API/toast loop', async ({ page }) => {
  let notifRequests = 0;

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

  await page.route('**/api/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/user/auth/me')) return route.fulfill({ json: freeUser });
    if (path.endsWith('/user/settings')) {
      return route.fulfill({ json: { preferredTheme: 'default', language: 'vi', enableSound: true, availableThemes: [] } });
    }
    if (path.endsWith('/user/notifications')) {
      notifRequests++;
      return route.fulfill({ status: 500, json: { message: 'Notifications unavailable' } });
    }
    return route.fulfill({ json: [] });
  });

  await page.goto('/');
  await expect(page.getByTestId('sync-status')).toContainText('Đã đồng bộ');
  await expect(page.getByText('Lỗi thông báo')).toBeVisible();
  const countAfterError = notifRequests;
  expect(countAfterError).toBeLessThanOrEqual(2);
  await page.waitForTimeout(500);
  expect(notifRequests).toBe(countAfterError);
});

test('GET started during pending PATCH returning stale snapshot after PATCH does not restore unread state, and invalidated backfill reloads new notification B', async ({ page }) => {
  let releasePatch: (() => void) | null = null;
  let holdPatch = false;
  let releaseStaleGet: (() => void) | null = null;
  let holdNextGet = false;
  let serverItems = [
    { id: 'n-a', title: 'Notif A', content: 'First', type: 'SYSTEM', isRead: false, createdAt: new Date().toISOString() },
  ];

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

  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (path.endsWith('/user/auth/me')) return route.fulfill({ json: freeUser });
    if (path.endsWith('/user/settings')) {
      return route.fulfill({ json: { preferredTheme: 'default', language: 'vi', enableSound: true, availableThemes: [] } });
    }
    if (/\/user\/notifications\/[^/]+\/read$/.test(path)) {
      const id = path.split('/').slice(-2)[0];
      if (holdPatch) {
        holdPatch = false;
        await new Promise<void>((resolve) => {
          releasePatch = resolve;
        });
      }
      serverItems = serverItems.map((x) => (x.id === id ? { ...x, isRead: true } : x));
      return route.fulfill({ json: { ok: true } });
    }
    if (path.endsWith('/user/notifications') && req.method() === 'GET') {
      const snapshot = serverItems.map((x) => ({ ...x }));
      if (holdNextGet) {
        holdNextGet = false;
        await new Promise<void>((resolve) => {
          releaseStaleGet = resolve;
        });
      }
      return route.fulfill({
        json: { data: snapshot, totalCount: snapshot.length, unreadCount: snapshot.filter((x) => !x.isRead).length, page: 1, pageSize: 20 },
      });
    }
    return route.fulfill({ json: [] });
  });

  await page.goto('/');
  await expect(page.getByTestId('sync-status')).toContainText('Đã đồng bộ');

  // Case A: Click Notif A (PATCH held) -> close & reopen bell starting GET (returns stale isRead: false, held) -> PATCH finishes -> stale GET resolves
  await page.getByTitle('Trung tâm thông báo').click();
  await expect(page.getByText('1 mới')).toBeVisible();
  holdPatch = true;
  await page.getByText('Notif A').click();
  await expect.poll(() => releasePatch !== null).toBe(true);

  holdNextGet = true;
  await page.getByTitle('Trung tâm thông báo').click(); // close
  await page.getByTitle('Trung tâm thông báo').click(); // reopen -> starts GET while PATCH is in flight (captures stale unread snapshot)
  await expect.poll(() => releaseStaleGet !== null).toBe(true);

  releasePatch!();
  releasePatch = null;
  await expect(page.getByText('1 mới')).toHaveCount(0);

  releaseStaleGet!();
  releaseStaleGet = null;
  await page.waitForTimeout(100);
  await expect(page.getByText('1 mới')).toHaveCount(0);

  // Case B: Backfill GET in flight contains new Notif B -> user clicks Notif A (markAsRead) invalidating in-flight GET -> after mutation completes, backfill reloads Notif B
  serverItems = [
    { id: 'n-a', title: 'Notif A', content: 'First', type: 'SYSTEM', isRead: false, createdAt: new Date().toISOString() },
    { id: 'n-b', title: 'Notif B', content: 'New campaign', type: 'CAMPAIGN', isRead: false, createdAt: new Date().toISOString() },
  ];
  await page.getByTitle('Trung tâm thông báo').click(); // close
  holdNextGet = true;
  await page.getByTitle('Trung tâm thông báo').click(); // reopen -> backfill GET (with Notif B) is in flight
  await expect.poll(() => releaseStaleGet !== null).toBe(true);

  await page.getByText('Notif A').click(); // invalidates in-flight GET
  releaseStaleGet!(); // old GET finishes and is discarded
  releaseStaleGet = null;

  // Post-mutation backfill automatically loads Notif B
  await expect(page.getByText('Notif B')).toBeVisible();
  await expect(page.getByText('1 mới')).toBeVisible();
});
