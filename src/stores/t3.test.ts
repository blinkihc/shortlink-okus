import { afterEach, beforeEach, expect, spyOn, test } from 'bun:test';
import { recheckSession, useAuthStore as auth } from './useAuthStore';
import { useLinkStore as links } from './useLinkStore';
import { useAdminStore as admin } from './useAdminStore';
import { useAnalyticsStore as stats } from './useAnalyticsStore';

function profile(id: string, role: 'admin' | 'user' = 'user') {
  return { id, name: id, email: id + '@qa.invalid', role, createdAt: '2026-01-01', authProvider: 'local' as const };
}
const a = profile('A', 'admin'), b = profile('B');
const response = (id: string) => Response.json({ success: true, data: [{
  id, shortUrl: 'https://qa.invalid/' + id, originalUrl: 'https://private.invalid/' + id, isProtected: true
}] });
function delay() {
  let finish!: (r: Response) => void;
  const promise = new Promise<Response>(resolve => { finish = resolve; });
  return { promise, finish };
}
const original = auth.getState();
let mock: ReturnType<typeof mockFetch>;
function mockFetch() {
  return spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
}
beforeEach(() => {
  mock = mockFetch();
  auth.setState({ user: a, isLoading: false });
});
afterEach(() => {
  mock.mockRestore();
  auth.setState(original, true);
  links.setState(links.getInitialState(), true);
  stats.setState(stats.getInitialState(), true);
  admin.setState(admin.getInitialState(), true);
});

for (const first of ['A', 'B']) {
  test('T3 import collection, response first ' + first, async () => {
    const old = delay(), next = delay();
    mock.mockReturnValueOnce(old.promise).mockReturnValueOnce(next.promise);
    const importing = links.getState().initializeStore();
    auth.setState({ user: b });
    const loading = links.getState().initializeStore();
    if (first === 'B') {
      next.finish(response('B'));
      await loading;
    }
    old.finish(response('A'));
    expect(await importing).toBeUndefined();
    expect(links.getState().links.map(l => l.id)).toEqual(first === 'B' ? ['B'] : []);
    if (first === 'A') next.finish(response('B'));
    await loading;
    expect(links.getState().qrActiveUrl).toBe('https://qa.invalid/B');
  });
}

test('T3 logout closes all private state before the network responds', async () => {
  const pending = delay();
  mock.mockResolvedValueOnce(response('A')).mockReturnValueOnce(pending.promise);
  await links.getState().initializeStore();
  links.setState({ activeTab: 'admin-settings', searchQuery: 'A', toastMessage: 'A' });
  admin.setState({ guestLinkExpiryDays: 12, isSavingSettings: true });
  await stats.getState().recordClick('A');
  auth.getState().openLogoutConfirm();
  const logout = auth.getState().logout();
  expect(auth.getState().user).toBeNull();
  expect(auth.getState().isLogoutConfirmOpen).toBe(false);
  expect(links.getState()).toMatchObject({ links: [], qrActiveUrl: '', activeTab: 'home', searchQuery: '', toastMessage: null });
  expect(stats.getState().events).toEqual([]);
  expect(admin.getState()).toMatchObject({ guestLinkExpiryDays: 5, isSavingSettings: false });
  pending.finish(Response.json({ success: true }));
  await logout;
});

test('T3 late events, admin lists, saves and failed reads cannot overwrite a new session', async () => {
  const pending = Array.from({ length: 4 }, delay);
  for (const p of pending) mock.mockReturnValueOnce(p.promise);
  const tasks = [stats.getState().initializeAnalytics(), admin.getState().fetchAdminCategories(),
    admin.getState().updateGuestExpiryDays(21), links.getState().initializeStore()];
  auth.setState({ user: null });
  auth.setState({ user: a });
  links.setState({ qrActiveUrl: 'current' });
  pending.forEach((p, i) => p.finish(i === 3 ? Response.json({}, { status: 401 }) : response('old')));
  await Promise.all(tasks);
  expect(auth.getState().user?.id).toBe('A');
  expect(stats.getState().events).toEqual([]);
  expect(admin.getState().categories).toEqual([]);
  expect(admin.getState().guestLinkExpiryDays).toBe(5);
  expect(links.getState().qrActiveUrl).toBe('current');
});

test('T3 late profile or sign-in cannot restore the previous account after logout', async () => {
  for (const action of ['init', 'login']) {
    const pending = delay();
    mock.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(Response.json({ success: true }));
    const old = action === 'init' ? auth.getState().initAuth() : auth.getState().login(a.email, crypto.randomUUID());
    await auth.getState().logout();
    pending.finish(Response.json({ success: true, user: a, token: crypto.randomUUID() }));
    await old;
    expect(auth.getState()).toMatchObject({ phase: 'ready', user: null });
  }
});

test('T3 failed logout and offline startup leave no account access', async () => {
  links.setState({ qrActiveUrl: 'private' });
  await auth.getState().logout();
  expect(auth.getState()).toMatchObject({ phase: 'logout-failed', user: null });
  expect(links.getState().qrActiveUrl).toBe('');
  await auth.getState().initAuth();
  expect(auth.getState()).toMatchObject({ phase: 'offline', user: null });
  expect(mock).toHaveBeenCalledTimes(2);
});

test('T3 account rejected on links, history or admin access closes the entire screen', async () => {
  for (const load of [links.getState().initializeStore, stats.getState().initializeAnalytics, admin.getState().fetchAdminFrames]) {
    auth.setState({ user: a, phase: 'ready' });
    links.setState({ activeTab: 'admin-settings', qrActiveUrl: 'private' });
    mock.mockResolvedValueOnce(Response.json({}, { status: load === admin.getState().fetchAdminFrames ? 403 : 401 }));
    await load();
    expect(auth.getState()).toMatchObject({ phase: 'expired', user: null });
    expect(links.getState()).toMatchObject({ activeTab: 'home', qrActiveUrl: '' });
  }
});

test('T3 guest cancellation preserves valid links, QR and guest identity', async () => {
  auth.setState({ user: null, phase: 'ready' });
  const token = auth.getState().guestToken;
  mock.mockResolvedValueOnce(response('G'));
  await links.getState().initializeStore();
  auth.getState().openAuthModal();
  auth.getState().closeAuthModal();
  expect(links.getState().links[0]?.id).toBe('G');
  expect(links.getState().qrActiveUrl).toBe('https://qa.invalid/G');
  expect(auth.getState().guestToken === token).toBe(true);
});

test('T3 late link creation cannot update or retry in a new session', async () => {
  const pending = delay();
  mock.mockReturnValueOnce(pending.promise);
  const create = links.getState().addLink({ originalUrl: 'https://qa.invalid', category: 'Promo', shortSlug: 'old' });
  auth.setState({ user: b });
  pending.finish(Response.json({ success: true, data: { id: 'old' } }));
  await expect(create).rejects.toThrow('Sesi berubah');
  expect(links.getState()).toMatchObject({ links: [], toastMessage: null });
  expect(mock).toHaveBeenCalledTimes(1);
});

test('T3 retrying logout stays locked until the server confirms a guest session', async () => {
  await auth.getState().logout();
  expect(auth.getState().phase).toBe('logout-failed');
  mock.mockResolvedValueOnce(Response.json({ success: true }))
    .mockResolvedValueOnce(Response.json({ success: true, user: a }));
  await auth.getState().logout();
  expect(auth.getState()).toMatchObject({ phase: 'logout-failed', user: null });
  mock.mockResolvedValueOnce(Response.json({ success: true }))
    .mockResolvedValueOnce(Response.json({ success: false, user: null }));
  await auth.getState().logout();
  expect(auth.getState()).toMatchObject({ phase: 'ready', user: null });
  expect(mock).toHaveBeenCalledTimes(5);
});

test('T3 logout also cancels an unfinished sign-in request', async () => {
  const pending = delay();
  mock.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(Response.json({ success: true }));
  const old = auth.getState().login(a.email, crypto.randomUUID());
  const signal = mock.mock.calls[0]?.[1]?.signal;
  await auth.getState().logout();
  pending.finish(Response.json({ success: true, user: a }));
  await old;
  expect(signal?.aborted).toBe(true);
  expect(auth.getState().user).toBeNull();
});

test('T3 invalid guest credentials clear the collection while a quota denial preserves it', async () => {
  auth.setState({ user: null, phase: 'ready' });
  mock.mockResolvedValueOnce(response('G'))
    .mockResolvedValueOnce(Response.json({ message: 'quota' }, { status: 403 }))
    .mockResolvedValueOnce(Response.json({}, { status: 401 }));
  await links.getState().initializeStore();
  await expect(links.getState().addLink({ originalUrl: 'https://qa.invalid', shortSlug: 'q', category: 'Promo' }))
    .rejects.toThrow('quota');
  expect(links.getState().links).toHaveLength(1);
  await links.getState().initializeStore();
  expect(auth.getState().phase).toBe('expired');
  expect(links.getState()).toMatchObject({ links: [], qrActiveUrl: '', toastMessage: null });
});

test('F0-04 tab aktif menutup data sesi yang dicabut dan mengabaikan balasan untuk akun lama', async () => {
  auth.setState({ user: a, phase: 'ready' });
  const old = delay();
  mock.mockReturnValueOnce(old.promise);
  const checking = recheckSession();
  auth.setState({ user: b, phase: 'ready' });
  old.finish(new Response(null, { status: 401 }));
  await checking;
  expect(auth.getState().user).toEqual(b);
  links.setState({ qrActiveUrl: 'private' });
  mock.mockResolvedValueOnce(new Response(null, { status: 401 }));
  await recheckSession();
  expect(auth.getState()).toMatchObject({ phase: 'expired', user: null });
  expect(links.getState().qrActiveUrl).toBe('');
});
