import { afterEach, beforeEach, expect, test } from 'bun:test';
import { useAuthStore as auth } from './useAuthStore';
import { useLinkStore as links, watchLinkDeletions } from './useLinkStore';

const initial = auth.getState();
const transport = globalThis.fetch;
const state = links.getState;
const a = { id: 'a', shortUrl: 'https://qa.invalid/a' };
const b = { id: 'b', shortUrl: 'https://qa.invalid/b' };
const manual = 'https://manual.invalid';
const list = (...data: typeof a[]) => Response.json({ success: true, data });
function respond(make: () => Response | Promise<Response>) {
  globalThis.fetch = Object.assign(async () => make(), { preconnect: transport.preconnect });
}

beforeEach(async () => {
  auth.setState({ phase: 'ready', guestToken: crypto.randomUUID(), user: null });
  respond(() => list(a, b));
  await state().initializeStore();
  state().setQrActiveUrl(a.shortUrl);
});
afterEach(() => {
  globalThis.fetch = transport;
  auth.setState(initial, true);
  links.setState(links.getInitialState(), true);
});

async function offline() {
  respond(() => { throw new TypeError('offline'); });
  await state().initializeStore();
}

test('QR offline: preserve the target and pause collection exports until validated', async () => {
  await offline();
  expect(state().qrActiveUrl).toBe(a.shortUrl);
  expect(state().qrPending?.some(link => link.shortUrl === a.shortUrl)).toBe(true);
  respond(() => list(b, a));
  await state().initializeStore();
  expect(state().qrActiveUrl).toBe(a.shortUrl);
  expect(state().qrPending).toBeNull();
});

// Gunakan peristiwa peramban tanpa memerlukan DOM atau jaringan eksternal.
function tab() {
  const win = new EventTarget();
  const doc = new EventTarget();
  const storage = () => {
    const values = new Map<string, string>();
    return {
      getItem: (k: string) => values.get(k) ?? null,
      setItem: (k: string, v: string) => values.set(k, v),
      removeItem: (k: string) => values.delete(k)
    };
  };
  const local = storage(), session = storage();
  local.setItem('sniplink_guest_token', auth.getState().guestToken);
  const original = Object.getOwnPropertyDescriptors(globalThis);
  const scope = { window: win, document: doc, localStorage: local, sessionStorage: session };
  for (const [key, value] of Object.entries(scope)) {
    Object.defineProperty(globalThis, key, { value, configurable: true });
  }
  let stop = watchLinkDeletions();
  return {
    missBeforeReload: () => {
      local.setItem('sniplink_deletion_revision', crypto.randomUUID());
      win.dispatchEvent(new Event('pagehide'));
    },
    missed: async () => {
      local.setItem('sniplink_deletion_revision', crypto.randomUUID());
      respond(() => { throw new TypeError('offline'); });
      doc.dispatchEvent(new Event('visibilitychange'));
      await Bun.sleep(1);
    },
    online: async () => { win.dispatchEvent(new Event('online')); await Bun.sleep(1); },
    reload: async () => {
      stop?.();
      links.setState(links.getInitialState(), true);
      stop = watchLinkDeletions();
      await state().initializeStore();
    },
    close: () => {
      stop?.();
      for (const key of Object.keys(scope)) {
        if (original[key]) Object.defineProperty(globalThis, key, original[key]);
        else Reflect.deleteProperty(globalThis, key);
      }
    }
  };
}

test('QR offline: online alone checks a missed deletion and clears only its target', async () => {
  const page = tab();
  try {
    await page.missed();
    expect(state().qrPending).toHaveLength(2);
    respond(() => list(b));
    await page.online();
    expect(state().qrActiveUrl).toBe('');
    expect(state().links.map(l => l.id)).toEqual(['b']);
    expect(state().qrPending).toBeNull();
  } finally { page.close(); }
});

for (const exists of [true, false]) {
  test('QR offline: reload before recovery, original ID present = ' + exists, async () => {
    const page = tab();
    try {
      await page.missed();
      await page.reload();
      expect(state().qrActiveUrl).toBe('');
      respond(() => exists ? list(b, a) : list(b, { ...a, id: 'new' }));
      await page.online();
      expect(state().links[0]?.id).toBe('b');
      expect(state().qrActiveUrl).toBe(exists ? a.shortUrl : '');
      expect(state().qrPending).toBeNull();
      if (!exists) {
        await page.reload();
        expect(state().qrActiveUrl).toBe('');
      }
    } finally { page.close(); }
  });
}

test('QR offline: preserve a manual QR during a failed check and late recovery', async () => {
  const page = tab();
  try {
    await page.missed();
    let done!: (response: Response) => void;
    respond(() => new Promise<Response>(resolve => { done = resolve; }));
    await page.online();
    state().setQrActiveUrl(manual);
    done(list(b));
    await Bun.sleep(1);
    expect(state().qrActiveUrl).toBe(manual);
    expect(state().qrPending).toBeNull();
  } finally { page.close(); }
});

test('QR offline: an older reply cannot clear a new session', async () => {
  const page = tab();
  try {
    await page.missed();
    let done!: (response: Response) => void;
    respond(() => new Promise<Response>(resolve => { done = resolve; }));
    await page.online();
    auth.setState({ guestToken: crypto.randomUUID() });
    respond(() => list({ ...a, id: 'new' }));
    await state().initializeStore();
    done(list(b));
    await Bun.sleep(1);
    expect(state().qrActiveUrl).toBe(a.shortUrl);
    expect(state().links[0].id).toBe('new');
    expect(state().qrPending).toBeNull();
  } finally { page.close(); }
});

test('QR offline: retry even without a browser online event', async () => {
  const page = tab();
  try {
    await page.missed();
    respond(() => list(b));
    await Bun.sleep(1100);
    expect(state().qrActiveUrl).toBe('');
    expect(state().qrPending).toBeNull();
  } finally { page.close(); }
});

test('QR offline: reload a background tab before visibility returns', async () => {
  const page = tab();
  try {
    page.missBeforeReload();
    respond(() => list(b));
    await page.reload();
    expect(state().qrActiveUrl).toBe('');
    expect(state().links[0].id).toBe('b');
    state().setQrActiveUrl(b.shortUrl);
    expect(state().qrActiveUrl).toBe(b.shortUrl);
  } finally { page.close(); }
});

test('QR offline: an old read cannot undo a newer verification', async () => {
  const page = tab();
  try {
    let done!: (response: Response) => void;
    respond(() => new Promise<Response>(resolve => { done = resolve; }));
    const slow = state().initializeStore();
    await page.missed();
    respond(() => list(b));
    await page.online();
    done(list(a, b));
    expect(await slow).toBeUndefined();
    expect(state().qrActiveUrl).toBe('');
    expect(state().links.map(l => l.id)).toEqual(['b']);
  } finally { page.close(); }
});

test('QR offline: reload again after deletion, refresh choices without selecting one', async () => {
  const page = tab();
  try {
    await page.missed();
    respond(() => list(b));
    await page.online();
    expect(state().qrActiveUrl).toBe('');
    respond(() => { throw new TypeError('offline'); });
    await page.reload();
    expect(state().loadFailed).toBe(true);
    respond(() => list(b));
    await page.online();
    expect(state().links.map(link => link.id)).toEqual(['b']);
    expect(state().loadFailed).toBe(false);
    expect(state().qrActiveUrl).toBe('');
  } finally { page.close(); }
});
