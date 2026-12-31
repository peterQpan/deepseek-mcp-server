const test = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const { BrowserManager } = require('../dist/browser.js');
const { validateCdpEndpoint, isDeepSeekPage, assertDeepSeekPage } = require('../dist/security.js');
const { ChatLock } = require('../dist/utils/lock.js');
const { deepseekGetHistory } = require('../dist/tools/history.js');

test('accepts only local HTTP CDP endpoints and normalizes localhost', () => {
  assert.equal(validateCdpEndpoint('http://localhost:9222'), 'http://127.0.0.1:9222');
  assert.equal(validateCdpEndpoint('http://127.0.0.1:9223/'), 'http://127.0.0.1:9223');
  assert.equal(validateCdpEndpoint('http://[::1]:9222'), 'http://[::1]:9222');
  for (const endpoint of [
    'http://192.168.1.1:9222', 'http://localhost.example.com:9222',
    'http://0.0.0.0:9222', 'https://localhost:9222', 'ws://localhost:9222',
    'http://user:pass@127.0.0.1:9222', 'http://127.0.0.1:9222/foo',
    'http://127.0.0.1:9222/?query=a', 'http://127.0.0.1:9222/#secret',
    'file:///tmp/test', 'http://localhost', 'malformed'
  ]) {
    assert.throws(() => validateCdpEndpoint(endpoint), /local HTTP URL/);
    assert.throws(() => new BrowserManager({ cdpEndpoint: endpoint }), /local HTTP URL/);
  }
});

test('accepts only the exact HTTPS DeepSeek origin', () => {
  assert.ok(isDeepSeekPage('https://chat.deepseek.com/'));
  assert.ok(isDeepSeekPage('https://chat.deepseek.com/a/chat/s/example'));
  for (const url of [
    'https://deepseek.com/', 'https://chat.deepseek.com.example.com/',
    'https://example.com/?next=chat.deepseek.com', 'http://chat.deepseek.com/',
    'https://chat.deepseek.com:8443/', 'https://chat.deepseek.com@example.com/',
    'blob:https://chat.deepseek.com/a', 'about:blank'
  ]) {
    assert.equal(isDeepSeekPage(url), false);
    assert.throws(() => assertDeepSeekPage(url));
  }
});

test('creates an owned tab without reusing an existing session tab; closes it after foreign navigation', async t => {
  let currentUrl = 'about:blank';
  let closed = false;
  let disconnected = false;
  let navigated;
  const frame = { url: () => currentUrl };
  const page = {
    on(event, handler) { if (event === 'framenavigated') navigated = handler; },
    goto(url) { currentUrl = url; navigated(frame); return Promise.resolve(); },
    mainFrame: () => frame,
    url: () => currentUrl,
    isClosed: () => closed,
    async close() { closed = true; },
  };
  const context = {
    pages() { throw new Error('Existing tabs must not be accessed'); },
    async newPage() { return page; },
  };
  const browser = {
    contexts: () => [context],
    async close() { disconnected = true; },
  };
  t.mock.method(chromium, 'connectOverCDP', async endpoint => {
    assert.equal(endpoint, 'http://127.0.0.1:9222');
    return browser;
  });
  const manager = new BrowserManager({ cdpEndpoint: 'http://localhost:9222' });
  assert.equal(await manager.connect(), page);
  assert.equal(manager.getPage(), page);
  currentUrl = 'https://example.com/';
  navigated(frame);
  assert.equal(closed, true);
  assert.throws(() => manager.getPage(), /unavailable/);
  await manager.disconnect();
  assert.equal(disconnected, true);
});

test('history rejects foreign pages before DOM access', async () => {
  const page = {
    url: () => 'https://example.com/',
    evaluate() { throw new Error('DOM must not be accessed'); },
  };
  await assert.rejects(deepseekGetHistory(page, {}), /outside the permitted/);
});

test('the lock grants exclusive access in FIFO order', async () => {
  const lock = new ChatLock();
  const order = [];
  await lock.acquire();
  const second = lock.acquire().then(() => { order.push(2); lock.release(); });
  const third = lock.acquire().then(() => { order.push(3); lock.release(); });
  await Promise.resolve();
  assert.deepEqual(order, []);
  order.push(1);
  lock.release();
  await Promise.all([second, third]);
  assert.deepEqual(order, [1, 2, 3]);
});
