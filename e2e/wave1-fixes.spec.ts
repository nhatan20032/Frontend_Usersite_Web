import { test, expect } from '@playwright/test';

test.use({ channel: 'chrome' });

const freeUser = {
  id: 'user-free-1',
  email: 'free@example.com',
  fullName: 'Free User',
  isPremium: false,
  subscriptionTier: 'FREE',
};

const proUser = {
  id: 'user-pro-1',
  email: 'pro@example.com',
  fullName: 'Pro User',
  isPremium: true,
  subscriptionTier: 'PRO',
};

function mockBaseApis(
  page: import('@playwright/test').Page,
  user = freeUser,
  options?: { failTasksOnce?: boolean; abortHub?: boolean; eventsResponse?: unknown[] }
) {
  let taskFailRemaining = options?.failTasksOnce ? 1 : 0;

  return Promise.all([
    page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/, (r) => r.abort()),
    page.route('**/hubs/sync**', (route) => {
      if (options?.abortHub) return route.abort('failed');
      return route.abort('failed');
    }),
    page.route('**/api/v1/**', async (route) => {
      const url = new URL(route.request().url());
      const path = url.pathname;
      const method = route.request().method();

      if (path.endsWith('/user/auth/me')) return route.fulfill({ json: user });
      if (path.endsWith('/user/settings')) {
        return route.fulfill({ json: { preferredTheme: 'default', language: 'vi', enableSound: true, availableThemes: [] } });
      }
      if (path.endsWith('/user/holidays')) return route.fulfill({ json: [] });
      if (path.endsWith('/user/events/friends')) return route.fulfill({ json: [] });
      if (path.endsWith('/user/events') && method === 'GET') {
        return route.fulfill({ json: options?.eventsResponse ?? [] });
      }
      if (path.endsWith('/user/routines')) return route.fulfill({ json: [] });
      if (path.endsWith('/user/tasks')) {
        if (taskFailRemaining > 0) {
          taskFailRemaining--;
          return route.fulfill({ status: 500, json: { message: 'Server error during sync' } });
        }
        return route.fulfill({ json: [] });
      }
      if (path.endsWith('/user/notes')) return route.fulfill({ json: [] });
      if (path.endsWith('/user/categories')) return route.fulfill({ json: [] });
      if (path.endsWith('/user/notifications')) return route.fulfill({ json: { items: [], unreadCount: 0 } });
      if (path.endsWith('/user/subscriptions/plans')) {
        return route.fulfill({
          json: [
            {
              id: 'plan-pro',
              name: 'RoutinePulse PRO',
              originalPrice: 99000,
              durationMonths: 1,
              featuresJson: JSON.stringify(['Backend Feature Only']),
            },
          ],
        });
      }
      return route.fulfill({ json: {} });
    }),
  ]);
}

test('FREE_USER shows FREE badge and UPGRADE_REQUIRED opens LimitModal with plan pricing', async ({ page }) => {
  await mockBaseApis(page, freeUser);
  await page.goto('/');

  await expect(page.getByTestId('plan-badge')).toHaveText('FREE');

  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('app:upgrade-required'));
  });

  await expect(page.getByText('RoutinePulse PRO:')).toBeVisible();
  await expect(page.getByText('99.000đ / 1 tháng')).toBeVisible();
  await expect(page.getByText('Backend Feature Only')).toBeVisible();
  await expect(page.getByText(/Google\/Apple Calendar/i)).toHaveCount(0);
});

test('PREMIUM_USER shows PRO badge on LeftSidebar', async ({ page }) => {
  await mockBaseApis(page, proUser);
  await page.goto('/');

  await expect(page.getByTestId('plan-badge')).toHaveText('PRO');
});

test('Initial hub connection failure shows Disconnected with working retry button', async ({ page }) => {
  await mockBaseApis(page, freeUser, { abortHub: true });
  await page.goto('/');

  const syncStatus = page.getByTestId('sync-status');
  await expect(syncStatus).toContainText('Mất kết nối');
  const retryBtn = page.getByTestId('sync-retry-btn');
  await expect(retryBtn).toBeVisible();
  await retryBtn.click();
  await expect(syncStatus).toContainText('Mất kết nối');
});

test('CreateEventModal sends 1440 minutes for 1d reminder', async ({ page }) => {
  let postedEvent: Record<string, unknown> | undefined;
  await mockBaseApis(page, freeUser);
  await page.route('**/api/v1/user/events', async (route) => {
    if (route.request().method() === 'POST') {
      postedEvent = route.request().postDataJSON() as Record<string, unknown>;
      return route.fulfill({
        json: {
          id: 'evt-1',
          title: postedEvent.title,
          startTime: postedEvent.startTime,
          endTime: postedEvent.endTime,
          reminderMinutesBefore: postedEvent.reminderMinutesBefore,
        },
      });
    }
    return route.fulfill({ json: [] });
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'Tạo', exact: true }).click();
  await page.getByRole('button', { name: 'Sự kiện', exact: true }).click();
  await page.locator('.fixed input[type="text"]').first().fill('Test 1d reminder');
  await page.locator('.fixed').getByText('30 phút trước').click();
  await page.getByText('1 ngày trước', { exact: true }).click();
  await page.getByRole('button', { name: /Lưu/ }).click();

  await expect.poll(() => postedEvent?.reminderMinutesBefore).toBe(1440);
});

test('Hub connected with API fetch error shows error state and recovers on retry', async ({ page }) => {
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
      if (typeof msg === 'string' && msg.includes('"protocol"')) {
        ws.send('{}\x1e');
      }
    });
  });

  let failTasks = true;
  await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/, (r) => r.abort());
  await page.route('**/api/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/user/auth/me')) return route.fulfill({ json: freeUser });
    if (path.endsWith('/user/settings')) {
      return route.fulfill({ json: { preferredTheme: 'default', language: 'vi', enableSound: true, availableThemes: [] } });
    }
    if (path.endsWith('/user/tasks')) {
      if (failTasks) return route.fulfill({ status: 500, json: { message: 'Sync failed' } });
      return route.fulfill({ json: [] });
    }
    if (path.endsWith('/user/notifications')) return route.fulfill({ json: { items: [], unreadCount: 0 } });
    return route.fulfill({ json: [] });
  });

  await page.goto('/');
  const syncStatus = page.getByTestId('sync-status');
  await expect(syncStatus).toContainText('Đã kết nối · Lỗi đồng bộ');

  failTasks = false;
  await page.getByTestId('sync-retry-btn').click();
  await expect(syncStatus).toContainText('Đã đồng bộ');
});

test('Hub reconnect reloads data changed while disconnected', async ({ page }) => {
  let wsCount = 0;
  let eventsRequestCount = 0;
  let firstWs: import('@playwright/test').WebSocketRoute | null = null;
  let eventsPayload: unknown[] = [
    {
      id: 'evt-initial-1',
      title: 'Initial Event',
      startTime: new Date().toISOString(),
      endTime: new Date(Date.now() + 3600000).toISOString(),
      categoryId: 'event',
    },
  ];

  await page.route('**/hubs/sync/negotiate**', (route) =>
    route.fulfill({
      json: {
        negotiateVersion: 1,
        connectionId: `conn-${wsCount + 1}`,
        connectionToken: `tok-${wsCount + 1}`,
        availableTransports: [{ transport: 'WebSockets', transferFormats: ['Text', 'Binary'] }],
      },
    })
  );
  await page.routeWebSocket('**/hubs/sync**', (ws) => {
    wsCount++;
    if (wsCount === 1) firstWs = ws;
    ws.onMessage((msg) => {
      if (typeof msg === 'string' && msg.includes('"protocol"')) {
        ws.send('{}\x1e');
      }
    });
  });

  await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/, (r) => r.abort());
  await page.route('**/api/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/user/auth/me')) return route.fulfill({ json: freeUser });
    if (path.endsWith('/user/settings')) {
      return route.fulfill({ json: { preferredTheme: 'default', language: 'vi', enableSound: true, availableThemes: [] } });
    }
    if (path.endsWith('/user/events')) {
      eventsRequestCount++;
      return route.fulfill({ json: eventsPayload });
    }
    if (path.endsWith('/user/notifications')) return route.fulfill({ json: { items: [], unreadCount: 0 } });
    return route.fulfill({ json: [] });
  });

  await page.goto('/');
  await expect(page.getByText('Initial Event')).toBeVisible();
  await expect(page.getByTestId('sync-status')).toContainText('Đã đồng bộ');
  expect(wsCount).toBe(1);
  const initialReqCount = eventsRequestCount;

  // Drop first WebSocket only after initial sync completes, then mutate offline data
  eventsPayload = [
    {
      id: 'evt-offline-1',
      title: 'Synced After Reconnect',
      startTime: new Date().toISOString(),
      endTime: new Date(Date.now() + 3600000).toISOString(),
      categoryId: 'event',
    },
  ];
  firstWs?.close({ code: 1006, reason: 'drop' });

  await expect.poll(() => wsCount, { timeout: 10000 }).toBeGreaterThanOrEqual(2);
  await expect.poll(() => eventsRequestCount, { timeout: 10000 }).toBeGreaterThan(initialReqCount);
  await expect(page.getByText('Synced After Reconnect')).toBeVisible();
  await expect(page.getByTestId('sync-status')).toContainText('Đã đồng bộ');
});

test('Friends API 500 keeps personal events visible while reporting sync error', async ({ page }) => {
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
      if (typeof msg === 'string' && msg.includes('"protocol"')) {
        ws.send('{}\x1e');
      }
    });
  });

  await page.route(/https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/, (r) => r.abort());
  await page.route('**/api/v1/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/user/auth/me')) return route.fulfill({ json: freeUser });
    if (path.endsWith('/user/settings')) {
      return route.fulfill({ json: { preferredTheme: 'default', language: 'vi', enableSound: true, availableThemes: [] } });
    }
    if (path.endsWith('/user/events/friends')) {
      return route.fulfill({ status: 500, json: { message: 'Friends service down' } });
    }
    if (path.endsWith('/user/events')) {
      return route.fulfill({
        json: [
          {
            id: 'evt-personal-1',
            title: 'Personal Event Intact',
            startTime: new Date().toISOString(),
            endTime: new Date(Date.now() + 3600000).toISOString(),
            categoryId: 'event',
          },
        ],
      });
    }
    if (path.endsWith('/user/notifications')) return route.fulfill({ json: { items: [], unreadCount: 0 } });
    return route.fulfill({ json: [] });
  });

  await page.goto('/');
  await expect(page.getByText('Personal Event Intact')).toBeVisible();
  await expect(page.getByTestId('sync-status')).toContainText('Đã kết nối · Lỗi đồng bộ');
});

test('Personal data commit preserves already-loaded shared friend events', async ({ page }) => {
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
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/user/auth/me')) return route.fulfill({ json: freeUser });
    if (path.endsWith('/user/settings')) {
      return route.fulfill({ json: { preferredTheme: 'default', language: 'vi', enableSound: true, availableThemes: [] } });
    }
    if (path.endsWith('/user/events/friends')) {
      return route.fulfill({ json: [{ id: 'friend-1', friendUserId: 'friend-1', name: 'Friend One', email: 'f1@example.com' }] });
    }
    if (path.endsWith('/user/events/shared')) {
      return route.fulfill({
        json: [
          {
            id: 'evt-shared-1',
            title: 'Shared Friend Event',
            startTime: new Date().toISOString(),
            endTime: new Date(Date.now() + 3600000).toISOString(),
            categoryId: 'event',
            ownerId: 'friend-1',
            ownerName: 'Friend One',
          },
        ],
      });
    }
    if (path.endsWith('/user/events')) {
      await new Promise((r) => setTimeout(r, 300));
      return route.fulfill({
        json: [
          {
            id: 'evt-personal-slow',
            title: 'Personal Event After Shared',
            startTime: new Date().toISOString(),
            endTime: new Date(Date.now() + 3600000).toISOString(),
            categoryId: 'event',
          },
        ],
      });
    }
    if (path.endsWith('/user/notifications')) return route.fulfill({ json: { items: [], unreadCount: 0 } });
    return route.fulfill({ json: [] });
  });

  await page.goto('/');
  await expect(page.getByText('Personal Event After Shared')).toBeVisible();
  await expect(page.getByText('Shared Friend Event')).toBeVisible();
  await expect(page.getByTestId('sync-status')).toContainText('Đã đồng bộ');
});

test('Slow friends API does not block personal events from rendering', async ({ page }) => {
  let releaseFriends!: () => void;
  const friendsGate = new Promise<void>((resolve) => {
    releaseFriends = resolve;
  });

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
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/user/auth/me')) return route.fulfill({ json: freeUser });
    if (path.endsWith('/user/settings')) {
      return route.fulfill({ json: { preferredTheme: 'default', language: 'vi', enableSound: true, availableThemes: [] } });
    }
    if (path.endsWith('/user/events/friends')) {
      await friendsGate;
      return route.fulfill({ json: [] });
    }
    if (path.endsWith('/user/events')) {
      return route.fulfill({
        json: [
          {
            id: 'evt-personal-fast',
            title: 'Personal Event Immediate',
            startTime: new Date().toISOString(),
            endTime: new Date(Date.now() + 3600000).toISOString(),
            categoryId: 'event',
          },
        ],
      });
    }
    if (path.endsWith('/user/notifications')) return route.fulfill({ json: { items: [], unreadCount: 0 } });
    return route.fulfill({ json: [] });
  });

  await page.goto('/');
  await expect(page.getByText('Personal Event Immediate')).toBeVisible();
  await expect(page.getByTestId('sync-status')).toContainText('Đã kết nối · Đang đồng bộ...');
  releaseFriends();
  await expect(page.getByTestId('sync-status')).toContainText('Đã đồng bộ');
});
