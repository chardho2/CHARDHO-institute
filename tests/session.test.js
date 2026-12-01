import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

/*
 * The in-app preview runs the site inside a sandboxed iframe where Web Storage
 * throws on every call. These tests load the real API client through Vite and
 * prove that a signed-in session still reaches protected endpoints there.
 */
test('session token survives blocked Web Storage and stale 401s', async () => {
  const vite = await createServer({
    configFile: 'web/vite.config.js',
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'error',
  });
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const originalFetch = globalThis.fetch;

  try {
    globalThis.window = { name: '', dispatchEvent() {} };
    Object.defineProperty(globalThis, 'sessionStorage', {
      configurable: true,
      value: {
        getItem() { throw new Error('SecurityError: storage is blocked'); },
        setItem() { throw new Error('SecurityError: storage is blocked'); },
        removeItem() { throw new Error('SecurityError: storage is blocked'); },
      },
    });

    let headers = null;
    globalThis.fetch = async (url, init) => {
      headers = init.headers;
      return new Response(JSON.stringify({ data: { ok: true } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };

    const { api, clearToken, getToken, setToken } = await vite.ssrLoadModule('/src/lib/api.js');
    clearToken();
    setToken('memory-only-token');
    await api.get('/api/probe');
    assert.equal(headers.authorization, 'Bearer memory-only-token', 'memory token is sent when storage throws');
    assert.equal(headers['x-chardho-token'], 'memory-only-token', 'the proxy-safe token header is sent too');

    clearToken();
    assert.equal(globalThis.window.name, '', 'signing out clears the window-name session');
    globalThis.window.name = 'chardho.session.reloaded-token';
    assert.equal(getToken(), 'reloaded-token', 'window.name restores a session after a preview reload');
    setToken('fresh-token');
    assert.equal(globalThis.window.name, 'chardho.session.fresh-token');

    let release;
    globalThis.fetch = () =>
      new Promise((resolve) => {
        release = () =>
          resolve(
            new Response(JSON.stringify({ error: { message: 'Session expired' } }), {
              status: 401,
              headers: { 'content-type': 'application/json' },
            }),
          );
      });
    const pending = api.get('/api/slow').catch((error) => error);
    setToken('newer-token');
    release();
    await pending;
    assert.equal(getToken(), 'newer-token', 'a stale 401 does not wipe a newer sign-in');
  } finally {
    globalThis.fetch = originalFetch;
    if (storage) Object.defineProperty(globalThis, 'sessionStorage', storage);
    else delete globalThis.sessionStorage;
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else delete globalThis.window;
    await vite.close();
  }
});
