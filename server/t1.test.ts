import { beforeAll, beforeEach, afterEach, afterAll, test, expect } from 'bun:test';
import { app, db, userRepo, linkRepo } from './testApp';
import { exportLinksToCsv, exportLinksToJson, parseAndValidateJsonBackup, summarizeBackup } from '../src/utils/backupHelper';

type HeadersMap = Record<string, string>;
const G = crypto.randomUUID(), H = crypto.randomUUID();
const guest = (token: string) => ({ 'x-guest-token': token });
const actors: Record<string, HeadersMap> = {
  none: {}, fresh: guest(crypto.randomUUID()), g: guest(G), h: guest(H), invalid: { ...guest(G), Authorization: 'Bearer invalid' }
};
const password = crypto.randomUUID();
const credentials = (name: string) => ({ name, email: name + '@qa.invalid', password });
const url = (slug: string) => 'https://example.invalid/' + slug + '?uji=1&asal=q%20r';
const links = '/api/links';
async function call(who: string, path = links, method = 'GET', body?: object) {
  const form = body instanceof URLSearchParams;
  const r = await app.fetch(new Request('https://qa.invalid' + path, {
    method, headers: { Origin: 'https://qa.invalid', ...(form ? {} : { 'Content-Type': 'application/json' }), ...actors[who] },
    body: form ? body : JSON.stringify(body), redirect: 'manual'
  }));
  const text = await r.text();
  const data = r.headers.get('content-type')?.includes('json') ? JSON.parse(text) : {};
  return { status: r.status, location: r.headers.get('location'), text, data, cookie: r.headers.get('set-cookie')?.split(';')[0] };
}
const create = (who: string, slug: string, extra = {}) =>
  call(who, links, 'POST', { originalUrl: url(slug), shortSlug: slug, ...extra });
const ids: Record<string, string> = {};
const owners = ['g', 'h', 'a', 'b', 'admin'];
const state = () => JSON.stringify([db.query('SELECT * FROM links ORDER BY id').all(),
  db.query('SELECT * FROM analytics_events ORDER BY id').all()]);

beforeAll(async () => {
  db.run('SAVEPOINT t1');
  db.run('DELETE FROM links');
  const passwordHash = await Bun.password.hash(password);
  for (const name of ['a', 'b', 'admin']) {
    const { id } = userRepo.create({ ...credentials(name), passwordHash, role: name === 'admin' ? 'admin' : 'user' });
    db.run("UPDATE users SET account_status='active' WHERE id=?", [id]);
    const login = await call('none', '/api/auth/login', 'POST', credentials(name));
    expect(login.status).toBe(200);
    actors[name] = { Cookie: login.cookie! };
  }
  actors.mixed = { ...actors.a, ...guest(G) };
  for (const name of owners) {
    const r = await create(name, name);
    expect(r.status).toBe(201);
    ids[name] = r.data.data.id;
    for (const prefix of ['/', '/qr/']) {
      const open = await call('none', prefix + name);
      expect(open.status).toBe(302);
      expect(open.location === url(name)).toBe(true);
    }
  }
  expect(db.query('SELECT COUNT(*) AS n FROM analytics_events').get()).toEqual({ n: 10 });
});
beforeEach(() => { db.run('SAVEPOINT scenario'); });
afterEach(() => { db.run('ROLLBACK TO scenario'); db.run('RELEASE scenario'); });
afterAll(() => { db.run('ROLLBACK TO t1'); db.run('RELEASE t1'); });

for (const who of ['none', 'invalid']) {
  test('T1 refuse list and create: ' + who, async () => {
    db.run("UPDATE links SET expires_at = '2000-01-01' WHERE short_slug = 'h'");
    const before = state();
    for (const r of [await call(who), await create(who, 'denied')]) {
      expect(r.status).toBe(401);
      expect(Object.keys(r.data).sort()).toEqual(['message', 'success']);
      expect(state() === before).toBe(true);
    }
  });
}

for (const [who, target, expected] of [
  ['none','b',401], ['none','g',401], ['invalid','g',401],
  ['g','h',404], ['g','b',404], ['a','b',404], ['b','a',404], ['a','g',404],
  ['mixed','g',404], ['g','g',200], ['a','a',200], ['admin','b',200]
] as const) {
  for (const method of ['pin','unpin','delete']) {
    test(`T1 ${method} ${who} -> ${target}: ${expected}`, async () => {
      const remove = method === 'delete';
      if (method === 'unpin') db.run('UPDATE links SET is_pinned=1 WHERE id=?', [ids[target]]);
      const before = state();
      const r = await call(who, links + '/' + ids[target] + (remove ? '' : '/pin'), remove ? 'DELETE' : 'PATCH');
      expect(r.status).toBe(expected);
      if (expected !== 200) {
        expect(Object.keys(r.data).sort()).toEqual(['message','success']);
        expect(state() === before).toBe(true);
        return;
      }
      const rows = db.query('SELECT id, is_pinned, user_id, guest_token FROM links').all() as any[];
      expect(rows.length).toBe(remove ? 4 : 5);
      for (const row of rows) {
        const old = JSON.parse(before)[0].find((l: any) => l.id === row.id);
        expect(row.user_id === old.user_id && row.guest_token === old.guest_token).toBe(true);
        expect(row.is_pinned).toBe(Number(row.id === ids[target] && method === 'pin'));
      }
      if (remove) expect(rows.some(l => l.id === ids[target])).toBe(false);
      else expect(r.data.data.isPinned).toBe(method === 'pin');
    });
  }
}
test('T1 lists by role, precedence, quota and guest validity', async () => {
  for (const who of [...owners, 'mixed']) {
    const r = await call(who);
    const expected = who === 'admin' ? [...owners].sort() : [who === 'mixed' ? 'a' : who];
    expect(r.status).toBe(200);
    expect(r.data.count).toBe(expected.length);
    expect(r.data.data.map((l: any) => l.shortSlug).sort()).toEqual(expected);
  }
  const before = state();
  expect((await create('g','extra')).status).toBe(403);
  expect(state() === before).toBe(true);
  for (const condition of ['is_active=0', 'is_claimed=1', "expires_at='2000-01-01'", "user_id=(SELECT user_id FROM links WHERE short_slug='a')"]) {
    db.run('SAVEPOINT invalidGuest');
    db.run(`UPDATE links SET ${condition} WHERE short_slug='g'`);
    const invalid = state();
    expect((await call('g', links + '/' + ids.g + '/pin', 'PATCH')).status).toBe(404);
    expect((await call('g', links + '/' + ids.g, 'DELETE')).status).toBe(404);
    expect(state() === invalid).toBe(true);
    expect((await call('g')).data.count).toBe(0);
    db.run('ROLLBACK TO invalidGuest');
    db.run('RELEASE invalidGuest');
  }
});

const pin = String(1000 + Math.floor(Math.random() * 9000));
test('T1 sixth locked link: outputs, exports, nested QR and admin', async () => {
  const created = await create('b','locked', { pinCode: pin, qrConfig: {
    moduleStyle:'dot', fgColor:'#000', bgColor:'#fff', frameType:'none', hasLogo:false, ecLevel:'H',
    frameText: url('locked'), pinCode: pin, guestToken: G, extra: { originalUrl: url('locked') }
  } });
  expect(created.status).toBe(201);
  const id = created.data.data.id;
  const before = state();
  const denied = await call('none');
  expect(denied.status).toBe(401);
  expect(state() === before).toBe(true);
  expect(Object.keys(denied.data).sort()).toEqual(['message','success']);
  for (const who of ['b','admin','g','a']) {
    const list = await call(who);
    const outputs = [list.text, exportLinksToJson(list.data.data), exportLinksToCsv(list.data.data)];
    if (who === 'b' || who === 'admin') {
      const toggle = await call(who, links + '/' + id + '/pin', 'PATCH');
      expect(toggle.status).toBe(200);
      outputs.push(toggle.text);
      expect(toggle.data.data.isProtected).toBe(true);
      expect(list.data.data.find((l: any) => l.id === id)?.isProtected).toBe(true);
    }
    if (who === 'b') outputs.push(created.text);
    for (const output of outputs) {
      expect(/pinCode|guestToken/.test(output) || output.includes(G) || output.includes(H)).toBe(false);
      expect(output.includes(JSON.stringify(pin))).toBe(false);
      expect(output.includes(url('locked'))).toBe(who === 'b');
    }
  }
  const guestCreate = await create('fresh','fresh', { pinCode: pin });
  expect(guestCreate.status).toBe(201);
  expect(/pinCode|guestToken/.test(guestCreate.text)).toBe(false);
  expect(guestCreate.data.data.isProtected).toBe(true);
  expect((await call('admin')).text.includes(url('fresh'))).toBe(false);
  expect((await call('fresh')).text.includes(url('fresh'))).toBe(true);
});

for (const way of ['register','login','manual']) {
  test('T1 claim once: ' + way, async () => {
    const qr = JSON.stringify({ moduleStyle:'dot', fgColor:'#000', bgColor:'#fff', frameType:'none', hasLogo:false, ecLevel:'H' });
    db.run("UPDATE links SET pin_code=?, qr_config=? WHERE short_slug='g'", [pin, qr]);
    const details = () => JSON.stringify([db.query("SELECT id,short_slug,original_url,pin_code,qr_config,clicks,scans,is_active FROM links WHERE short_slug='g'").get(),
      db.query("SELECT * FROM links WHERE short_slug='h'").get(), db.query("SELECT * FROM analytics_events ORDER BY id").all()]);
    const before = details();
    const r = way === 'manual'
      ? await call('a', links + '/claim','POST',{guestToken:G})
      : await call('none','/api/auth/' + way,'POST',{...credentials(way === 'login' ? 'a' : 'c'), guestToken:G});
    expect(r.status).toBe(way === 'register' ? 201 : 200);
    if (way !== 'manual') actors.claimant = { Cookie:r.cookie! };
    expect(details() === before).toBe(true);
    const list = (await call(way === 'manual' ? 'a' : 'claimant')).data.data;
    const moved = list.find((l: any) => l.id === ids.g);
    expect(moved?.isClaimed && moved.isProtected && !moved.expiresAt).toBe(true);
    expect(exportLinksToCsv(list).split('\n').length).toBe(way === 'register' ? 2 : 3);
    expect((await call('g')).data.count).toBe(0);
    const after = state();
    expect((await call('b',links + '/claim','POST',{guestToken:G})).data.claimedCount).toBe(0);
    expect((await call('g',links+'/'+ids.g+'/pin','PATCH')).status).toBe(404);
    expect((await call('g',links+'/'+ids.g,'DELETE')).status).toBe(404);
    expect(state() === after).toBe(true);
    expect(db.query('SELECT guest_token IS NULL AS cleared FROM links WHERE id=?').get(ids.g)).toEqual({ cleared: 1 });
  });
}
test('T1 skip inactive, expired, already owned or already claimed', async () => {
  for (const condition of ['is_active=0', 'is_claimed=1', "expires_at='2000-01-01'", "user_id=(SELECT user_id FROM links WHERE short_slug='a')"]) {
    db.run('SAVEPOINT ineligible');
    db.run(`UPDATE links SET ${condition} WHERE short_slug='g'`);
    const before = state();
    expect((await call('b',links + '/claim','POST',{guestToken:G})).data.claimedCount).toBe(0);
    expect(state() === before).toBe(true);
    db.run('ROLLBACK TO ineligible');
    db.run('RELEASE ineligible');
  }
  const before = state();
  expect((await call('none',links + '/claim','POST',{guestToken:G})).status).toBe(401);
  expect((await call('a',links + '/claim','POST',{})).status).toBe(400);
  expect((await call('a',links + '/claim','POST',{guestToken:[G]})).status).toBe(400);
  expect(state() === before).toBe(true);
});

test('T1 public locked link and QR, PIN and expiry', async () => {
  const check = (value: string) => call('none','/g/verify','POST',new URLSearchParams({pin:value}));
  db.run("UPDATE links SET pin_code=? WHERE short_slug='g'", [pin]);
  for (const [r, status] of [[await call('none','/g'),200],[await call('none','/qr/g'),200],[await check('wrong'),401]] as const) {
    expect(r.status).toBe(status);
    expect(r.text.includes('name="pin"') && !r.text.includes(url('g')) && !r.location).toBe(true);
  }
  const success = await check(pin);
  expect(success.status).toBe(302);
  expect(success.location === url('g')).toBe(true);
  expect(db.query("SELECT clicks, scans FROM links WHERE short_slug='g'").get()).toEqual({clicks:2,scans:2});
  for (const change of ['is_active=0', "is_active=1, expires_at='2000-01-01'"]) {
    db.run(`UPDATE links SET ${change} WHERE short_slug='g'`);
    const before = state();
    for (const r of [await call('none','/g'),await call('none','/qr/g'),await check(pin)]) {
      expect(r.status !== 302 && !r.location && !r.text.includes(url('g'))).toBe(true);
    }
    expect(state() === before).toBe(true);
  }
});

test('T1 missing scope fails closed and a role change takes effect immediately', async () => {
  const before = state();
  const missing = undefined as never;
  expect(() => linkRepo.getAll('qa.invalid', missing)).toThrow();
  expect(() => linkRepo.getById(ids.b, 'qa.invalid', missing)).toThrow();
  expect(() => linkRepo.delete(ids.b, missing)).toThrow();
  expect(() => linkRepo.togglePin(ids.b, 'qa.invalid', missing)).toThrow();
  db.run("UPDATE users SET role='user' WHERE email='admin@qa.invalid'");
  expect((await call('admin')).data.count).toBe(1);
  expect((await call('admin',links+'/'+ids.b,'DELETE')).status).toBe(404);
  expect(state() === before).toBe(true);
});

test('T1 public lookup omits secret and destination until verified', () => {
  db.run("UPDATE links SET pin_code=? WHERE short_slug='g'", [pin]);
  const lookup = linkRepo.getBySlug('g','qa.invalid');
  expect(!!lookup && !('pinCode' in lookup) && !lookup.originalUrl).toBe(true);
});

test('T1 import matches only current permissions, including masked rows, never restores deletions', async () => {
  const created = await create('b', 'locked', { pinCode: pin });
  expect(created.status).toBe(201);
  const all = (await call('admin')).data.data;
  const locked = all.find((link: { id: string }) => link.id === created.data.data.id);
  expect(locked.isProtected && locked.originalUrl === '').toBe(true);
  const mixed = parseAndValidateJsonBackup(exportLinksToJson(all));
  const only = parseAndValidateJsonBackup(exportLinksToJson([locked]));
  if (!mixed.success || !only.success) throw new Error('Cadangan tidak terbaca');
  const initial = state();
  for (const [who, count, canSeeLocked] of [
    ['admin', 6, 1], ['b', 2, 1], ['a', 1, 0], ['g', 1, 0], ['fresh', 0, 0]
  ] as const) {
    const list = await call(who);
    expect(list.status).toBe(200);
    expect(summarizeBackup(mixed, list.data.data)).toStartWith(count + ' dari 6 entri cocok.');
    expect(summarizeBackup(only, list.data.data)).toStartWith(canSeeLocked + ' dari 1 entri cocok.');
    expect((await call(who)).data.data).toEqual(list.data.data);
  }
  expect(state() === initial).toBe(true);
  db.run("UPDATE users SET role='user' WHERE email='admin@qa.invalid'");
  expect(summarizeBackup(only, (await call('admin')).data.data)).toStartWith('0 dari 1');
  expect((await call('b', links + '/' + locked.id, 'DELETE')).status).toBe(200);
  const after = state();
  const remaining = (await call('b')).data.data;
  expect(summarizeBackup(only, remaining)).toStartWith('0 dari 1');
  expect(summarizeBackup(mixed, remaining)).toStartWith('1 dari 6');
  expect((await call('b')).data.data.map((row: {id: string}) => row.id)).toEqual([ids.b]);
  expect(state() === after).toBe(true);
});
