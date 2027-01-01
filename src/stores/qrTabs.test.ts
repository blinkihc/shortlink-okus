import { afterEach, beforeEach, expect, test } from 'bun:test';
import { useAuthStore as auth } from './useAuthStore';
import { useLinkStore as links, watchLinkDeletions } from './useLinkStore';

const state = links.getState;
const initial = auth.getState();
const originalFetch = globalThis.fetch;
let stop: (() => void) | undefined;
let peer: BroadcastChannel;

beforeEach(async () => {
  auth.setState({ phase: 'ready', guestToken: crypto.randomUUID(), user: null });
  const modules = '../../server/testApp';
  const { app } = await import(modules);
  globalThis.fetch = ((path, init) => app.fetch(new Request('https://qa.invalid' + path, init))) as typeof fetch;
  peer = new BroadcastChannel('sniplink:deleted');
  stop = watchLinkDeletions();
});

afterEach(() => {
  stop?.();
  peer.close();
  globalThis.fetch = originalFetch;
  auth.setState(initial, true);
  links.setState(links.getInitialState(), true);
});

async function openQR() {
  const link = await state().addLink({
    originalUrl: 'https://tabs.invalid/test', shortSlug: crypto.randomUUID(), category: 'Promo'
  });
  state().setQrActiveUrl(link.shortUrl);
  return link;
}

test('QR tabs: publish the deleted link only on confirmation', async () => {
  const { id, shortUrl } = await openQR();
  const notice = new Promise(resolve => { peer.onmessage = e => resolve(e.data); });
  await state().deleteLink(id);
  expect(await notice).toEqual({ id, shortUrl, userId: null });
}, 1500);

async function announce(data: unknown) {
  peer.postMessage(data);
  await Bun.sleep(20);
}

test('QR tabs: remove the matching link, keep Studio blank through a collection refresh', async () => {
  const { id, shortUrl } = await openQR();
  await announce({ id, shortUrl, userId: null });
  expect(state().links).toHaveLength(0);
  expect(state().qrActiveUrl).toBe('');
  expect(state().toastMessage).toBe('Tautan ringkas berhasil dibuat!');
  globalThis.fetch = (async (_path, _init) => Response.json({ success: true, data: [
    { id: 'other', shortUrl: 'https://qa.invalid/still-here' }
  ] })) as typeof fetch;
  await state().initializeStore();
  expect(state().qrActiveUrl).toBe('');
  expect(state().links).toHaveLength(1);
});

test('QR tabs: lost DELETE reply notifies peers only after the server confirms absence', async () => {
  const { id, shortUrl } = await openQR();
  const messages: unknown[] = [];
  peer.onmessage = e => messages.push(e.data);
  const transport = globalThis.fetch;
  globalThis.fetch = (async (path, init) => {
    const response = await transport(path, init);
    if (init?.method === 'DELETE') throw new TypeError('lost');
    return response;
  }) as typeof fetch;
  await state().deleteLink(id);
  await Bun.sleep(20);
  expect(messages).toEqual([{ id, shortUrl, userId: null }]);
});

test('QR tabs: a delayed read cannot restore a removed link or change a manual target', async () => {
  const { id, shortUrl } = await openQR();
  const manual = shortUrl + '?manual';
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  const snapshot = [...state().links];
  globalThis.fetch = (async (_path, _init) => {
    await wait;
    return Response.json({ success: true, data: snapshot });
  }) as typeof fetch;
  const loading = state().initializeStore();
  state().setQrActiveUrl(manual);
  await announce({ id, shortUrl, userId: null });
  release();
  await loading;
  expect(state().links).toHaveLength(0);
  expect(state().qrActiveUrl).toBe(manual);
});

test('QR tabs: ignore another account, a reused alias and a previous session', async () => {
  const { id, shortUrl } = await openQR();
  await announce({ id, shortUrl, userId: 'other' });
  await announce({ id: 'earlier', shortUrl, userId: null });
  expect(state().links).toHaveLength(1);
  expect(state().qrActiveUrl).toBe(shortUrl);
  auth.setState({ guestToken: crypto.randomUUID() });
  state().setQrActiveUrl(shortUrl);
  await announce({ id, shortUrl, userId: null });
  expect(state().qrActiveUrl).toBe(shortUrl);
});

test('QR tabs: denied and aborted operations send no notice', async () => {
  const { id, shortUrl } = await openQR();
  const messages: unknown[] = [];
  peer.onmessage = e => messages.push(e.data);
  const transport = globalThis.fetch;
  for (const status of [404, 500, 0]) {
    globalThis.fetch = (async (path, init) => {
      if (init?.method !== 'DELETE') return transport(path, init);
      if (!status) throw new DOMException('cancel', 'AbortError');
      return Response.json({ success: false }, { status });
    }) as typeof fetch;
    await state().deleteLink(id);
    expect(state().qrActiveUrl).toBe(shortUrl);
  }
  await Bun.sleep(20);
  expect(messages).toEqual([]);
});

test('QR tabs: a late creation response cannot restore a link deleted in the meantime', async () => {
  const transport = globalThis.fetch;
  globalThis.fetch = (async (path, init) => {
    const result = await transport(path, init);
    const { data: { id, shortUrl } } = await result.clone().json();
    await announce({ id, shortUrl, userId: null });
    return result;
  }) as typeof fetch;
  await expect(openQR()).rejects.toThrow('Tautan sudah dihapus.');
  expect(state().links).toHaveLength(0);
  expect(state().qrActiveUrl).toBe('');
});

test('QR tabs: an old collection read must stay cancelled after the last link disappears', async () => {
  const { id, shortUrl } = await openQR();
  let release!: (value: Response) => void;
  const pending = new Promise<Response>(resolve => { release = resolve; });
  globalThis.fetch = Object.assign(() => pending, { preconnect: originalFetch.preconnect });
  const exporting = state().initializeStore();
  await announce({ id, shortUrl, userId: null });
  release(Response.json({ success: true, data: [{ id, shortUrl }] }));
  expect(await exporting).toBeUndefined();
  expect(state().qrActiveUrl).toBe('');
});

test('QR tabs: a refresh confirms a missed deletion without choosing the next link', async () => {
  await openQR();
  globalThis.fetch = (async (_path, _init) => Response.json({ success: true, data: [
    { id: 'other', shortUrl: 'https://qa.invalid/other' }
  ] })) as typeof fetch;
  await state().initializeStore();
  expect(state().qrActiveUrl).toBe('');
  expect(state().links[0]?.id).toBe('other');
});
