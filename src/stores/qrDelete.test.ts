import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QRStudioCanvas } from '../components/qr/QRStudioCanvas';
import { afterEach, beforeEach, expect, test } from 'bun:test';
import { useAuthStore } from './useAuthStore';
import { useLinkStore } from './useLinkStore';

const state = useLinkStore.getState;
const originalAuth = useAuthStore.getState();
const originalFetch = globalThis.fetch;

beforeEach(async () => {
  useAuthStore.setState({ user: null, guestToken: crypto.randomUUID(), phase: 'ready' });
  const modules = '../../server/testApp';
  const { app } = await import(modules);
  globalThis.fetch = ((path, init) => app.fetch(new Request('https://qa.invalid' + path, init))) as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  useAuthStore.setState(originalAuth, true);
  useLinkStore.setState(useLinkStore.getInitialState(), true);
});

async function openGuestQR() {
  const link = await state().addLink({
    originalUrl: 'https://guest.invalid/item', shortSlug: crypto.randomUUID(), category: 'Promo'
  });
  state().setQrActiveUrl(link.shortUrl);
  return link;
}

test('QR: deleting the displayed guest link clears its target immediately and after reload', async () => {
  const link = await openGuestQR();
  await state().deleteLink(link.id);
  expect(state().links).toHaveLength(0);
  expect(state().qrActiveUrl).toBe('');
  await state().initializeStore();
  expect(state().links).toHaveLength(0);
  expect(state().qrActiveUrl).toBe('');
});

test('QR: empty Studio renders no canvas or exportable fallback QR', () => {
  // Render di server memakai kondisi awal Studio, tanpa tautan.
  const empty = renderToStaticMarkup(createElement(QRStudioCanvas));
  expect(empty).not.toContain('<canvas');
  expect(empty.match(/<button[^>]*disabled[^>]*>/g)).toHaveLength(2);
});

for (const failure of ['abort', 'offline', 'server', 'denied']) {
  test('QR: keep current target when deletion fails or is cancelled: ' + failure, async () => {
    const link = await openGuestQR();
    const transport = globalThis.fetch;
    const target = failure === 'server' ? 'https://other.invalid/qr' : link.shortUrl;
    state().setQrActiveUrl(target);
    globalThis.fetch = (async (path, init) => {
      if (failure === 'offline') throw new TypeError('offline');
      if (init?.method !== 'DELETE') return transport(path, init);
      if (failure === 'abort') throw new DOMException('cancelled', 'AbortError');
      return Response.json({ success: false }, { status: failure === 'denied' ? 404 : 500 });
    }) as typeof fetch;
    await state().deleteLink(link.id);
    expect(state().toastSuccess).toBe(false);
    expect(state().qrActiveUrl).toBe(target);
    globalThis.fetch = transport;
    expect((await state().initializeStore())?.[0]?.id).toBe(link.id);
  });
}

function holdRequest() {
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  const transport = globalThis.fetch;
  globalThis.fetch = (async (path, init) => {
    const response = await transport(path, init);
    await wait;
    return response;
  }) as typeof fetch;
  return () => {
    globalThis.fetch = transport;
    release();
  };
}

test('QR: switching to a manual target while DELETE is pending preserves it', async () => {
  const link = await openGuestQR();
  const release = holdRequest();
  const deleting = state().deleteLink(link.id);
  expect(state().qrActiveUrl).toBe(link.shortUrl);
  const manual = link.shortUrl + '?different=1';
  state().setQrActiveUrl(manual);
  release();
  await deleting;
  expect(state().links).toHaveLength(0);
  expect(state().qrActiveUrl).toBe(manual);
});

test('QR: switching sessions while DELETE is pending discards its response', async () => {
  const link = await openGuestQR();
  const release = holdRequest();
  const deleting = state().deleteLink(link.id);
  useAuthStore.setState({ guestToken: crypto.randomUUID() });
  state().setQrActiveUrl(link.shortUrl);
  release();
  await deleting;
  expect(state().qrActiveUrl).toBe(link.shortUrl);
  expect(state().toastMessage).toBeNull();
});

test('QR: a collection read started before a successful DELETE cannot restore the preview', async () => {
  const link = await openGuestQR();
  const snapshot = await globalThis.fetch('/api/links', {
    headers: { 'x-guest-token': useAuthStore.getState().guestToken }
  });
  expect((await snapshot.clone().json()).data[0].id).toBe(link.id);
  const transport = globalThis.fetch;
  let release!: (res: Response) => void;
  const pending = new Promise<Response>(resolve => { release = resolve; });
  globalThis.fetch = Object.assign(() => pending, { preconnect: transport.preconnect });
  const loading = state().initializeStore();
  globalThis.fetch = transport;
  await state().deleteLink(link.id);
  release(snapshot);
  await loading;
  expect(state().qrActiveUrl).toBe('');
  expect(state().links).toHaveLength(0);
});

for (const role of ['user', 'admin'] as const) {
  test('QR: ' + role + ' keeps B when A is deleted and clears B even with another link available', async () => {
    const modules = '../../server/testApp';
    const { createTestSession } = await import(modules);
    const { headers, id } = await createTestSession(role);
    useAuthStore.setState({ user: {
      id, role, email: 'demo@qa.invalid', name: 'Demo', authProvider: 'local', createdAt: '2026-01-01'
    } });
    const transport = globalThis.fetch;
    globalThis.fetch = (async (path, init) => transport(path, {
      ...init, headers: { ...init?.headers, ...headers }
    })) as typeof fetch;
    const create = () => state().addLink({
      shortSlug: crypto.randomUUID(), category: 'Promo', originalUrl: 'https://shared.invalid/item'
    });
    const a = await create(), b = await create(), c = await create();
    state().setQrActiveUrl(b.shortUrl);
    await state().deleteLink(a.id);
    expect(state().qrActiveUrl).toBe(b.shortUrl);
    await state().deleteLink(b.id);
    expect(state().qrActiveUrl).toBe('');
    expect(state().links.map(link => link.id)).toEqual([c.id]);
  });
}

test('QR: when a successful DELETE loses its response, recheck without repeating it', async () => {
  const link = await openGuestQR();
  const calls: string[] = [];
  const transport = globalThis.fetch;
  globalThis.fetch = (async (path, init) => {
    calls.push(init?.method || 'GET');
    const result = await transport(path, init);
    if (init?.method === 'DELETE') throw new Error('response lost');
    return result;
  }) as typeof fetch;
  await state().deleteLink(link.id);
  expect(calls).toEqual(['DELETE', 'GET']);
  expect(state().links).toHaveLength(0);
  expect(state().qrActiveUrl).toBe('');
});
