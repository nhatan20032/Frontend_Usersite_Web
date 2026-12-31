import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function client(fetch) {
  const events = [];
  const exports = {};
  const code = ts.transpileModule(readFileSync(new URL('../src/api/apiClient.ts', import.meta.url), 'utf8').replaceAll('import.meta.env', 'env'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const customRequire = (id) => {
    if (id === '../config/apiConfig') {
      return { API_BASE_URL: 'http://api.test/api/v1' };
    }
    throw new Error(`Unexpected require: ${id}`);
  };
  vm.runInNewContext(code, {
    exports,
    require: customRequire,
    env: { VITE_API_BASE_URL: 'http://api.test/api/v1' },
    fetch,
    URLSearchParams,
    FormData,
    window: { location: { pathname: '/', href: '' }, dispatchEvent: event => events.push(event) },
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
  });
  return { exports, events };
}
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

test('requests send HttpOnly cookies with credentials include', async () => {
  let captured;
  const { exports: c } = client(async (url, options) => {
    captured = { url, options };
    return json([]);
  });
  assert.equal((await c.apiClient.get('/user/notes')).length, 0);
  assert.equal(captured.url, 'http://api.test/api/v1/user/notes');
  assert.equal(captured.options.credentials, 'include');
});
test('parallel expired requests share one refresh-token POST and retry with cookies', async () => {
  let refreshes = 0;
  let refreshed = false;
  const { exports: c } = client(async (url, options) => {
    if (url.endsWith('/user/auth/refresh-token')) {
      refreshes++;
      await new Promise(r => setTimeout(r, 10));
      refreshed = true;
      assert.equal(options.credentials, 'include');
      return json({ ok: true });
    }
    return refreshed ? json([]) : json({}, 401);
  });
  await Promise.all([c.apiClient.get('/user/tasks'), c.apiClient.get('/user/notes')]);
  assert.equal(refreshes, 1);
});
test('failed refresh dispatches app:auth-expired', async () => {
  const { exports: c, events } = client(async (url) => {
    if (url.endsWith('/user/auth/refresh-token')) return json({}, 401);
    return json({}, 401);
  });
  await assert.rejects(c.apiClient.get('/user/tasks'), error => error.status === 401);
  assert.equal(events.some(e => e.type === 'app:auth-expired'), true);
});
test('forbidden access is not advertised as a subscription upgrade', async () => {
  const { exports: c, events } = client(async () => json({ errorCode: 'ACCOUNT_BANNED', message: 'Banned' }, 403));
  await assert.rejects(c.apiClient.get('/user/tasks'), error => error.status === 403 && !error.isUpgradeRequired);
  assert.equal(events.length, 0);
});
test('server failures propagate instead of becoming local success', async () => {
  const { exports: c } = client(async () => json({ message: 'Cannot save' }, 500));
  await assert.rejects(c.apiClient.post('/user/tasks', { title: 'Task' }), /Cannot save/);
});
