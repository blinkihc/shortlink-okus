import { afterAll, afterEach, beforeAll, beforeEach, expect, test } from 'bun:test';
import { sign, verify } from 'hono/jwt';
import { app, prepareActivation, createTestSession, db, linkRepo, userRepo } from './testApp';

const actors: Record<string, Record<string, string>> = {
  none: {}, g: { 'x-guest-token': crypto.randomUUID() }, h: { 'x-guest-token': crypto.randomUUID() },
  invalid: { Authorization: 'Bearer invalid' }
};
const reset = '/api/analytics/reset';
const summary = '/api/analytics';
const history = '/api/events';
async function request(who: string, path: string, body?: object) {
  return app.fetch(new Request('https://qa.invalid' + path, {
    method: path === reset || body ? 'POST' : 'GET', redirect: 'manual',
    headers: { Origin: 'https://qa.invalid', ...actors[who], 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  }));
}

const users: Record<string, string> = {};
const links = () => db.query('SELECT * FROM links ORDER BY id').all() as
  { id: string; short_slug: string; clicks: number; scans: number }[];
const events = () => db.query('SELECT * FROM analytics_events ORDER BY id').all() as
  { id: string; link_id: string }[];
const snapshot = () => JSON.stringify([links(), events()]);

beforeAll(async () => {
  db.run('SAVEPOINT t2');
  db.run('DELETE FROM analytics_events');
  db.run('DELETE FROM links');
  for (const who of ['a', 'b', 'empty', 'admin', 'pending']) {
    const role = who === 'admin' || who === 'pending' ? 'admin' : 'user';
    const session = await createTestSession(role, who !== 'pending');
    actors[who] = session.headers;
    users[who] = session.id;
  }
  for (const who of ['a', 'b', 'g', 'h', 'admin']) {
    const created = await request(who, '/api/links', {
      shortSlug: who, originalUrl: 'https://example.invalid/' + who, category: 'Promo'
    });
    expect(created.status).toBe(201);
    for (const prefix of ['/', '/qr/']) {
      expect((await request('none', prefix + who)).status).toBe(302);
    }
  }
  expect(links().length).toBe(5);
  expect(links().every(row => row.clicks === 1 && row.scans === 1)).toBe(true);
  expect(events().length).toBe(10);
});

beforeEach(() => { db.run('SAVEPOINT scenario'); });
afterEach(() => { db.run('ROLLBACK TO scenario'); db.run('RELEASE scenario'); });
afterAll(() => { db.run('ROLLBACK TO t2'); db.run('RELEASE t2'); });

for (const who of ['none', 'g', 'h', 'invalid', 'pending']) {
  test('T2 reset refused, all ten events intact: ' + who, async () => {
    const before = snapshot();
    const response = await request(who, reset);
    expect([response.status, events().length]).toEqual([401, 10]);
    expect(snapshot() === before).toBe(true);
    const body = await response.json();
    expect(body.success).toBe(false);
    expect(body.count).toBeUndefined();
    expect(body.data).toBeUndefined();
  });
}

test('T2 analytics and history require a valid account in all environments', async () => {
  actors.header = { ...actors.g, 'x-allow-test': '1' };
  for (const who of ['header', 'none', 'g', 'h', 'invalid', 'pending']) {
    for (const path of [summary, history]) {
      const response = await request(who, path);
      expect(response.status).toBe(401);
      const body = await response.json();
      expect(body.locked).toBe(true);
      expect(body.data).toBeUndefined();
      expect(body.count).toBeUndefined();
    }
  }
});

test('T2 repository denies missing scope, forged admin and pending admin', () => {
  const before = snapshot();
  for (const operation of [linkRepo.getAnalyticsSummary, linkRepo.getEvents, linkRepo.resetAnalytics]) {
    expect(() => operation(undefined as never, false)).toThrow();
    expect(() => operation('', true)).toThrow();
    expect(() => operation(users.a, true)).toThrow();
    expect(() => operation(users.pending, true)).toThrow();
    expect(() => operation(users.a, undefined as never)).toThrow();
  }
  expect(snapshot() === before).toBe(true);
});

test('T2 expired admin session with guest identity cannot reset or read', async () => {
  const before = snapshot();
  actors.expired = { ...actors.admin, ...actors.g };
  const now = Date.now;
  try {
    Date.now = () => now() + 31 * 86400000;
    for (const path of [reset, summary, history]) {
      expect((await request('expired', path)).status).toBe(401);
    }
  } finally {
    Date.now = now;
  }
  expect(snapshot() === before).toBe(true);
});

async function checkStats(who: string, count: number, perLink: number, owner = who) {
  const totals = await request(who, summary);
  const recent = await request(who, history);
  expect(totals.status).toBe(200);
  expect(recent.status).toBe(200);
  expect((await totals.json()).data).toMatchObject({
    totalLinks: count, totalClicks: count * perLink, totalScans: count * perLink
  });
  const log = await recent.json();
  expect(log.count).toBe(2 * count * perLink);
  expect(log.data.length).toBe(log.count);
  if (count === 1) {
    const id = links().find(row => row.short_slug === owner)!.id;
    expect(log.data.every((entry: { linkId: string }) => entry.linkId === id)).toBe(true);
  }
}

for (const [who, targets, remaining] of [
  ['a', ['a'], 8], ['b', ['b'], 8], ['empty', [], 10],
  ['admin', ['g', 'h', 'a', 'b', 'admin'], 0]
] as const) {
  test(`T2 reset ${who} preserves five links and ${remaining} events`, async () => {
    const originals = links();
    const ids = new Set(originals.filter(row => targets.some(t => t === row.short_slug)).map(row => row.id));
    const untouched = events().filter(event => !ids.has(event.link_id));
    const visible = targets.length;
    await checkStats(who, visible, 1);
    // Bukti tamu dan peran yang dikirim klien tidak menentukan cakupan akun.
    actors.mixed = { ...actors[who], ...actors.g };
    const response = await request('mixed', reset, { userId: users.admin, isAdmin: true });
    expect(response.status).toBe(200);
    expect((await response.json()).success).toBe(true);
    expect(events().length).toBe(remaining);
    expect(events()).toEqual(untouched);
    const expected = originals.map(row => ids.has(row.id) ? { ...row, clicks: 0, scans: 0 } : row);
    expect(JSON.stringify(links()) === JSON.stringify(expected)).toBe(true);
    await checkStats(who, visible, 0);
    if (who === 'a' || who === 'b') await checkStats(who === 'a' ? 'b' : 'a', 1, 1);
    const after = snapshot();
    expect((await request(who, reset)).status).toBe(200);
    expect(snapshot() === after).toBe(true);
  });
}

test('T2 former admin is limited to their own two events', async () => {
  db.run("UPDATE users SET role = 'user' WHERE id = ?", [users.admin]);
  const own = links().find(row => row.short_slug === 'admin')!;
  const others = events().filter(row => row.link_id !== own.id);
  const expected = links().map(row => row.id === own.id ? { ...row, clicks: 0, scans: 0 } : row);
  await checkStats('admin', 1, 1);
  expect((await request('admin', reset)).status).toBe(200);
  expect(events()).toEqual(others);
  expect(JSON.stringify(links()) === JSON.stringify(expected)).toBe(true);
  expect(events().length).toBe(8);
  await checkStats('admin', 1, 0);
});

for (const who of ['a', 'admin']) {
  for (const step of ['UPDATE ON links', 'DELETE ON analytics_events']) {
    test('T2 transaction restores counts and history on failed ' + step + ': ' + who, async () => {
      const before = snapshot();
      db.run(`CREATE TEMP TRIGGER fail_reset AFTER ${step}
        BEGIN SELECT RAISE(ABORT, 'simulasi gangguan'); END`);
      const response = await request(who, reset);
      expect(response.status).toBe(500);
      expect(snapshot() === before).toBe(true);
      expect((await response.json()).success).toBe(false);
    });
  }
}

const setPassword = '/api/auth/set-password';
const login = '/api/auth/login';
const email = () => userRepo.findById(users.admin)!.email;

async function twoSessions() {
  db.run("UPDATE users SET password_hash = NULL, account_status='unknown' WHERE id = ?", [users.admin]);
  const proof = await prepareActivation(users.admin);
  const now = Date.now;
  const time = now();
  try {
    Date.now = () => time;
    for (const who of ['s1', 's2']) {
      const res = await request('none', login, { email: email(), password: proof });
      expect(res.status).toBe(200);
      actors[who] = { Cookie: res.headers.get('set-cookie')!.split(';')[0] };
    }
  } finally {
    Date.now = now;
  }
}

test('T2 S1 stays blocked when S2 activates the same admin', async () => {
  await twoSessions();
  const before = snapshot();
  const activate = await request('s2', setPassword, { password: crypto.randomUUID() });
  expect(activate.status).toBe(200);
  const statuses = [];
  for (const path of [summary, history, reset]) statuses.push((await request('s1', path)).status);
  expect([...statuses, events().length]).toEqual([401, 401, 401, 10]);
  expect(snapshot() === before).toBe(true);
  expect(actors.s1.Cookie !== actors.s2.Cookie).toBe(true);
});

test('T2 concurrent activation issues exactly one new session and preserves the winning password', async () => {
  await twoSessions();
  const passwords = [crypto.randomUUID(), crypto.randomUUID()];
  const responses = await Promise.all(['s1', 's2'].map((who, i) =>
    request(who, setPassword, { password: passwords[i] })));
  expect(responses.map(r => r.status).sort()).toEqual([200, 401]);
  const winner = responses.findIndex(r => r.ok);
  const denied = responses[1 - winner];
  expect(denied.headers.has('set-cookie')).toBe(false);
  expect(Boolean((await denied.json()).token)).toBe(false);
  const result = responses[winner];
  const proof = (await result.json()).token;
  expect(Boolean(proof) && result.headers.get('set-cookie')?.includes(proof)).toBe(true);
  actors.winner = { Authorization: 'Bearer ' + proof };
  await checkStats('winner', 5, 1);
  const current = userRepo.findById(users.admin)!;
  expect(await Bun.password.verify(passwords[winner], current.password_hash!)).toBe(true);
  for (const who of ['s1', 's2']) expect((await request(who, summary)).status).toBe(401);
});

const bearer = (cookie: string) => ({ Authorization: 'Bearer ' + cookie.split('=')[1] });

async function denied(who: string) {
  const before = snapshot();
  for (const path of [summary, history, reset]) {
    const response = await request(who, path);
    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body).toEqual({ success: false, locked: true, message: expect.stringMatching(/masuk ulang/i) });
    expect(events().length).toBe(10);
    expect(snapshot() === before).toBe(true);
  }
  expect((await request(who, '/api/links')).status).toBe(401);
}

async function globalAccess(who: string) {
  const before = snapshot();
  expect(events().length).toBe(10);
  await checkStats(who, 5, 1);
  const expected = links().map(row => ({ ...row, clicks: 0, scans: 0 }));
  db.run('SAVEPOINT check_global');
  try {
    expect((await request(who, reset)).status).toBe(200);
    expect(events().length).toBe(0);
    expect(JSON.stringify(links()) === JSON.stringify(expected)).toBe(true);
    await checkStats(who, 5, 0);
  } finally {
    db.run('ROLLBACK TO check_global');
    db.run('RELEASE check_global');
  }
  expect(snapshot() === before).toBe(true);
}

async function legacyCookie(who: string) {
  const { id, email, name, role } = userRepo.findById(users[who])!;
  const token = await sign({ id, email, name, role, exp: Math.floor(Date.now()/1000) + 3600 }, process.env.JWT_SECRET!);
  return 'auth_token=' + token;
}

async function issuedCookie(res: Response) {
  expect(res.status).toBe(200);
  const header = res.headers.get('set-cookie')!;
  const cookie = header.split(';')[0];
  expect(header.includes('HttpOnly') && cookie.split('=')[1] === (await res.json()).token).toBe(true);
  return cookie;
}

for (const mode of ['cookie', 'header']) {
  test('T2 two sessions, activation, legacy and re-login via ' + mode, async () => {
    const transport = (cookie: string) => mode === 'cookie' ? { Cookie: cookie } : bearer(cookie);
    const password = crypto.randomUUID();
    const before = snapshot();
    actors.legacy = transport(await legacyCookie('admin'));
    await twoSessions();
    const old1 = actors.s1.Cookie, old2 = actors.s2.Cookie;
    actors.s1 = transport(old1);
    actors.s2 = transport(old2);
    await denied('s1');
    await denied('s2');
    expect((await request('legacy', setPassword, { password })).status).toBe(401);
    const fresh2 = await issuedCookie(await request('s2', setPassword, { password }));
    const claims = (cookie: string) => verify(cookie.split('=')[1], process.env.JWT_SECRET!, 'HS256');
    expect((await claims(fresh2)).exp).toBe((await claims(old2)).exp);
    expect(snapshot() === before).toBe(true);
    actors.fresh2 = transport(fresh2);
    await globalAccess('fresh2');
    await denied('s1');
    for (const attempt of [
      () => request('s1', '/api/auth/me'),
      () => request('s1', login, { email: email(), password: crypto.randomUUID() }),
      () => request('s1', setPassword, { password: crypto.randomUUID() })
    ]) {
      const res = await attempt();
      expect(res.status).toBe(401);
      expect(res.headers.has('set-cookie')).toBe(false);
      expect(Boolean((await res.json()).token)).toBe(false);
      await denied('s1');
    }
    const fresh1 = await issuedCookie(await request('s1', login, { email: email(), password }));
    actors.fresh1 = transport(fresh1);
    expect(new Set([old1, old2, fresh1, fresh2]).size).toBe(4);
    await globalAccess('fresh1');
    await globalAccess('fresh2');
    for (const who of ['s1', 's2', 'legacy']) await denied(who);
    const nextPassword = crypto.randomUUID();
    expect((await request('fresh1', setPassword, { password: nextPassword })).status).toBe(200);
    await denied('fresh1');
    await denied('fresh2');
    actors.fresh2 = transport(await issuedCookie(await request('none', login, { email: email(), password: nextPassword })));
    await globalAccess('fresh2');
    db.run("UPDATE users SET role = 'user' WHERE id = ?", [users.admin]);
    for (const who of ['s1', 's2', 'legacy']) await denied(who);
    await checkStats('fresh2', 1, 1, 'admin');
    db.run("UPDATE users SET role = 'admin', password_hash = NULL WHERE id = ?", [users.admin]);
    await denied('fresh1');
    await denied('fresh2');
  });
}

test('T2 cookie determines both scope and proof even when the header differs', async () => {
  actors.mixed = { ...actors.pending, ...bearer(actors.admin.Cookie) };
  await denied('mixed');
  actors.mixed = { Cookie: 'auth_token=', ...bearer(actors.admin.Cookie) };
  await denied('mixed');
  actors.mixed = { ...actors.admin, ...bearer(actors.pending.Cookie) };
  await globalAccess('mixed');
  actors.mixed = { ...actors.a, ...bearer(actors.admin.Cookie) };
  const keep = events().filter(event => event.link_id !== links().find(l => l.short_slug === 'a')!.id);
  await checkStats('mixed', 1, 1, 'a');
  expect((await request('mixed', reset)).status).toBe(200);
  expect(events()).toEqual(keep);
});

test('T2 legacy member retains own scope but elevation requires login', async () => {
  actors.legacy = { Cookie: await legacyCookie('a') };
  await checkStats('legacy', 1, 1, 'a');
  db.run("UPDATE users SET role='admin' WHERE id=?", [users.a]);
  await denied('legacy');
});

test('T2 session issuance failure after activation requires login without another password write', async () => {
  await twoSessions();
  const password = crypto.randomUUID();
  const uuid = crypto.randomUUID;
  try {
    crypto.randomUUID = () => { throw new Error('simulasi'); };
    const res = await request('s1', setPassword, { password });
    expect(res.status).toBe(401);
    expect(res.headers.has('set-cookie')).toBe(false);
    expect((await res.json()).message).toMatch(/masuk ulang/);
  } finally { crypto.randomUUID = uuid; }
  await denied('s1');
  expect((await request('s2', setPassword, { password: crypto.randomUUID() })).status).toBe(401);
  expect((await request('none', login, { email: email(), password })).status).toBe(200);
});
