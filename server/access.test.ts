import { expect, test } from 'bun:test';
import { sign } from 'hono/jwt';
import { app, createTestSession, db, prepareActivation, userRepo } from './testApp';

const origin = 'https://qa.invalid';
const json = { 'Content-Type': 'application/json' };
const request = (path: string, headers: Record<string, string>, body?: object) =>
  app.fetch(new Request(origin + '/api/' + path, {
    headers, method: body ? 'POST' : 'GET', body: JSON.stringify(body)
  }));

test('F0-04 pembacaan dan perubahan hanya dari asal yang dipercaya', async () => {
  const { headers } = await createTestSession('user');
  const path = 'links';
  const body = { shortSlug: 'f0-' + crypto.randomUUID(), originalUrl: origin + '/tujuan' };
  const accepted = { ...headers, ...json, Origin: origin };
  const before = await request(path, accepted);
  expect(before.status).toBe(200);
  expect(before.headers.get('access-control-allow-origin')).toBe(origin);
  for (const Origin of ['https://okus.me', 'https://qa.invalid.example', 'null', 'http://qa.invalid']) {
    for (const value of [undefined, body]) {
      const denied = await request(path, { ...accepted, Origin }, value);
      expect(denied.status).toBe(403);
      expect(denied.headers.has('access-control-allow-origin')).toBe(false);
    }
  }
  expect((await request(path, { ...accepted, 'Content-Type': 'text/plain' }, body)).status).toBe(403);
  expect((await request(path, { Cookie: headers.Cookie, ...json }, body)).status).toBe(403);
  expect((await request(path, accepted, body)).status).toBe(201);
});

test('F0-04 sesi HTTPS hanya untuk host ini dan kunci lingkungan lain ditolak', async () => {
  const password = crypto.randomUUID();
  const email = crypto.randomUUID() + '@qa.invalid';
  const res = await request('auth/register', json, { email, password, name: 'F0' });
  const cookie = res.headers.get('set-cookie') ?? '';
  for (const attr of ['Secure', 'HttpOnly', 'SameSite=Lax']) expect(cookie.includes(attr)).toBe(true);
  expect(cookie.toLowerCase().includes('domain=')).toBe(false);
  expect(res.headers.get('cache-control')).toBe('private, no-store');
  const { user } = await res.json();
  const token = await sign({ ...user, exp: Math.floor(Date.now()/1000)+60 }, crypto.randomUUID());
  expect((await request('auth/me', { Authorization: 'Bearer ' + token })).status).toBe(401);
});

test('F0-05 sandi kosong dan sesi aktivasi lama tidak dapat mengambil alih admin', async () => {
  const email = crypto.randomUUID() + '@qa.invalid';
  const { id } = userRepo.create({ name: 'F0', role: 'admin', email });
  const result = await request('auth/login', json, { email, password: '' });
  expect(result.status).toBe(401);
  expect(result.headers.has('set-cookie')).toBe(false);
  const pending = await sign({ id, role: 'admin', verification: 'pending',
    jti: crypto.randomUUID(), exp: Math.floor(Date.now()/1000)+60 }, process.env.JWT_SECRET!);
  const old = { ...json, Authorization: 'Bearer ' + pending };
  expect((await request('auth/set-password', old, { password: crypto.randomUUID() })).status).toBe(401);
  expect(userRepo.findById(id)?.password_hash === null).toBe(true);
});

test('F0-04 pencabutan berlaku untuk sesi lama, cookie, Bearer dan klaim, hanya pada akun yang berubah', async () => {
  const { id, headers } = await createTestSession('user');
  const other = await createTestSession('user');
  const token = await sign({ id, role: 'user', exp: Math.floor(Date.now()/1000)+60 }, process.env.JWT_SECRET!);
  const old = { ...json, Authorization: 'Bearer ' + token };
  expect((await request('auth/me', old)).status).toBe(200);
  const changed = await request('auth/set-password', headers, { password: crypto.randomUUID() });
  expect(changed.status).toBe(200);
  const bearer = { ...json, Authorization: 'Bearer ' + headers.Cookie.split('=')[1] };
  for (const session of [old, headers, bearer]) {
    for (const path of ['auth/me', 'links', 'events', 'analytics', 'admin/categories']) {
      expect((await request(path, session)).status).toBe(401);
    }
    expect((await request('links/claim', session, { guestToken: crypto.randomUUID() })).status).toBe(401);
    expect((await request('auth/set-password', session, { password: crypto.randomUUID() })).status).toBe(401);
  }
  expect((await request('auth/me', other.headers)).status).toBe(200);
  expect(db.query('SELECT auth_version FROM users WHERE id=?').get(id)).toEqual({ auth_version: 1 });
});

test('F0-04 preflight hanya menerima asal aplikasi', async () => {
  for (const Origin of [origin, 'https://not-trusted.invalid']) {
    const result = await app.fetch(new Request(origin + '/api/admin/settings', {
      method: 'OPTIONS', headers: { Origin, 'Access-Control-Request-Method': 'PATCH',
        'Access-Control-Request-Headers': 'content-type' }
    }));
    expect(result.status).toBe(Origin === origin ? 204 : 403);
    expect(result.headers.get('access-control-allow-origin')).toBe(Origin === origin ? origin : null);
  }
});

test('F0-04 pemberian peran admin tidak menaikkan hak sesi member lama', async () => {
  const { id, headers } = await createTestSession('user');
  db.run("UPDATE users SET role='admin' WHERE id=?", [id]);
  expect((await request('admin/categories', headers)).status).toBe(401);
});

test('F0-05 bukti untuk admin tidak berlaku bagi member atau setelah kedaluwarsa', async () => {
  for (const role of ['user', 'admin'] as const) {
    const email = crypto.randomUUID() + '@qa.invalid';
    const { id } = userRepo.create({ role, email, name: 'F0' });
    const password = await prepareActivation(id);
    if (role === 'admin') db.run('UPDATE admin_activations SET expires_at=unixepoch() WHERE user_id=?', [id]);
    expect((await request('auth/login', json, { email, password })).status).toBe(401);
  }
});

test('F0-04 keluar mencabut satu sesi di server termasuk format lama', async () => {
  const email = crypto.randomUUID() + '@qa.invalid';
  const password = crypto.randomUUID();
  const registration = await request('auth/register', json, { email, password, name: 'A' });
  const { user, token } = await registration.json();
  const second = await request('auth/login', json, { email, password });
  const another = { Authorization: 'Bearer ' + (await second.json()).token };
  const legacy = await sign({ id: user.id, role: 'user', exp: Math.floor(Date.now()/1000)+300 }, process.env.JWT_SECRET!);
  for (const value of [token, legacy]) {
    const cookie = { ...json, Origin: origin, Cookie: 'auth_token=' + value };
    const bearer = { ...json, Authorization: 'Bearer ' + value };
    const source = value === token ? cookie : bearer;
    expect((await request('auth/me', source)).status).toBe(200);
    const logout = await request('auth/logout', source, {});
    expect(logout.status).toBe(200);
    expect(logout.headers.get('set-cookie')?.includes('Max-Age=0')).toBe(true);
    for (const headers of [cookie, bearer]) {
      expect((await request('auth/me', headers)).status).toBe(401);
      expect((await request('links', { ...headers, 'x-guest-token': crypto.randomUUID() })).status).toBe(401);
      expect((await request('auth/set-password', headers, { password })).status).toBe(401);
    }
    expect((await request('auth/logout', source, {})).status).toBe(200);
    expect((await request('auth/me', another)).status).toBe(200);
  }
});

test('F0-04 keluar gagal tidak melaporkan sukses, keluar yang berhasil membatalkan simpan tertunda', async () => {
  const { headers, id } = await createTestSession('user');
  db.run("CREATE TEMP TRIGGER fail_logout BEFORE INSERT ON revoked_sessions BEGIN SELECT RAISE(ABORT,'uji'); END");
  try {
    const failed = await request('auth/logout', headers, {});
    expect(failed.status).toBe(503);
    expect(failed.headers.has('set-cookie')).toBe(false);
  } finally { db.run('DROP TRIGGER fail_logout'); }
  const hash = Bun.password.hash;
  let status = 0;
  try {
    Bun.password.hash = async (...args) => {
      status = (await request('auth/logout', headers, {})).status;
      return hash(...args);
    };
    const result = await request('auth/set-password', headers, { password: crypto.randomUUID() });
    expect(status).toBe(200);
    expect(result.status).toBe(401);
    expect(userRepo.findById(id)?.auth_version).toBe(0);
  } finally { Bun.password.hash = hash; }
});
