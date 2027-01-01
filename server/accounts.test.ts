import { afterEach, beforeEach, expect, test } from 'bun:test';
import { sign } from 'hono/jwt';
import { app, createTestSession, db, linkRepo, prepareActivation, userRepo } from './testApp';

beforeEach(() => { db.run('SAVEPOINT account_test'); });
afterEach(() => { db.run('ROLLBACK TO account_test'); db.run('RELEASE account_test'); });
const origin = 'https://qa.invalid';
const identity = () => ({ name: 'F0', email: crypto.randomUUID() + '@qa.invalid', password: crypto.randomUUID() });
const forged = { account_status: 'active', legacy_login: 1, verified: true, role: 'admin' };
function call(path: string, body?: object, headers: Record<string,string> = {}) {
  return app.fetch(new Request(origin + '/api/' + path, {
    method: body ? 'POST' : 'GET', headers: { Origin: origin, 'Content-Type':'application/json', ...headers },
    body: JSON.stringify(body)
  }));
}

test('F0-08 pendaftaran lokal, pengecualian lama dan penolakan akses tanpa membocorkan status', async () => {
  const entry = identity();
  const registered = await call('auth/register', { ...entry, ...forged, account_status: 'inactive' });
  expect(registered.status).toBe(201);
  const { user } = await registered.json();
  expect(user.role).toBe('user');
  expect('account_status' in user || 'legacy_login' in user).toBe(false);
  const hash = userRepo.findById(user.id)!.password_hash;
  expect(userRepo.findById(user.id)?.account_status).toBe('active');
  const wrong = await call('auth/login', { ...entry, password: crypto.randomUUID() });
  const expected = await wrong.json();
  for (const [status, legacy, allowed] of [
    ['unknown',0,false], ['inactive',0,false], ['unknown',1,true], ['active',0,true]
  ] as const) {
    const { email } = identity();
    const { id } = userRepo.create({ email, name: 'F0', passwordHash: hash });
    db.run('UPDATE users SET account_status=?,legacy_login=? WHERE id=?', [status,legacy,id]);
    const old = await sign({ id, role:'user', exp: Math.floor(Date.now()/1000)+500 }, process.env.JWT_SECRET!);
    const headers = { Authorization:'Bearer '+old };
    expect((await call('auth/me', undefined, headers)).status).toBe(allowed ? 200 : 401);
    for (const password of [crypto.randomUUID(), entry.password]) {
      const login = await call('auth/login', { email, password, ...forged });
      if (allowed && password === entry.password) {
        expect(login.status).toBe(200);
        const updated = await call('auth/set-password', { ...forged, password: crypto.randomUUID() }, headers);
        expect(updated.status).toBe(200);
        expect(userRepo.findById(id)?.account_status).toBe(status);
        expect(userRepo.findById(id)?.legacy_login).toBe(legacy);
      } else {
        expect(login.status).toBe(401);
        expect(login.headers.has('set-cookie')).toBe(false);
        expect(await login.json()).toEqual(expected);
      }
    }
  }
});

test('F0-08 aktivasi sah mengaktifkan admin sekali, nonaktif menutup sesi termasuk aktivasi', async () => {
  for (const inactive of [true, false]) {
    const { id, headers } = await createTestSession('admin', false);
    if (inactive) db.run("UPDATE users SET account_status='inactive' WHERE id=?", [id]);
    const saved = await call('auth/set-password', { password: crypto.randomUUID() }, headers);
    expect(saved.status).toBe(inactive ? 401 : 200);
    expect(userRepo.findById(id)?.account_status).toBe(inactive ? 'inactive' : 'active');
    expect(userRepo.findById(id)?.auth_version).toBe(inactive ? 0 : 1);
    expect((await call('auth/me', undefined, headers)).status).toBe(401);
  }
});

test('F0-08 penolakan berlaku di akun, tautan, statistik, admin dan klaim tanpa turun ke tamu', async () => {
  const { id, headers } = await createTestSession('admin');
  const guest = crypto.randomUUID();
  const slug = crypto.randomUUID();
  await call('links', { originalUrl:origin + '/tujuan', shortSlug: slug }, headers);
  await call('links', { originalUrl:origin + '/tamu' }, { 'x-guest-token': guest });
  db.run("UPDATE users SET account_status='inactive' WHERE id=?", [id]);
  for (const auth of [headers, { Authorization: 'Bearer ' + headers.Cookie.split('=')[1] }]) {
    for (const path of ['auth/me','links','events','analytics','admin/categories']) {
      expect((await call(path, undefined, { ...auth, 'x-guest-token': guest })).status).toBe(401);
    }
    for (const path of ['links/claim','links','analytics/reset','admin/categories','auth/set-password']) {
      expect((await call(path, { guestToken:guest, password:crypto.randomUUID() }, auth)).status).toBe(401);
    }
  }
  expect(linkRepo.claimGuestLinks(guest,id)).toBe(0);
  expect(linkRepo.countGuestActiveLinks(guest)).toBe(1);
  expect(() => linkRepo.getAnalyticsSummary(id,true)).toThrow();
  expect(() => linkRepo.getAll('qa.invalid',{ userId:id, isAdmin:true })).toThrow();
  expect((await app.fetch(new Request(origin+'/'+slug))).status).toBe(302);
});

test('F0-08 petugas uji menolak kelompok salah dan mencabut akses sebelum aktivasi kembali', async () => {
  const { applyDecisions } = await import('./accountPolicy');
  const { id, headers } = await createTestSession('user');
  const other = await createTestSession('user');
  const first = { id, from: 'active', version: 0, to: 'inactive', reference: 'qa-1' } as const;
  const second = { ...first, id: other.id, reference:'qa-2' };
  const batch = { environment:'test', source:'fixture', decisions:[first] } as const;
  for (const invalid of [
    { ...batch, environment:'production' }, { ...batch, source:'client' },
    ...[{id}, {id:''}, {id:'missing'}, {version:1}, {from:'unknown'}, {to:'other'}, {reference:''}]
      .map(change => ({...batch, decisions:[first, {...second,...change}]}))
  ]) {
    expect(() => applyDecisions(invalid as typeof batch)).toThrow();
    expect(userRepo.findById(id)?.auth_version).toBe(0);
  }
  db.run(`CREATE TEMP TRIGGER stop_second BEFORE UPDATE ON users WHEN OLD.id='${other.id}'
          BEGIN SELECT RAISE(ABORT,'uji'); END`);
  expect(() => applyDecisions({ ...batch, decisions:[first,second] })).toThrow();
  expect(userRepo.findById(id)?.auth_version).toBe(0);
  expect(applyDecisions(batch)).toBe(1);
  expect(applyDecisions({ ...batch, decisions:[{ ...first, from:'inactive', version:1 }] })).toBe(0);
  expect(applyDecisions({ ...batch, decisions:[{ ...first, from:'inactive', version:1, to:'active' }] })).toBe(1);
  expect((await call('auth/me', undefined, headers)).status).toBe(401);
  expect((await call('auth/me', undefined, other.headers)).status).toBe(200);
  expect(() => applyDecisions(batch)).toThrow();
  applyDecisions({ ...batch, decisions:[{ ...first, version:2, to:'unknown' }] });
  expect(userRepo.findById(id)?.legacy_login).toBe(0);
  expect(userRepo.findById(id)?.auth_version).toBe(3);
  const admin = userRepo.create({ ...identity(), role:'admin' });
  await prepareActivation(admin.id);
  expect(() => applyDecisions({ ...batch, decisions:[{ ...first, id:admin.id, from:'unknown', to:'active' }] })).toThrow();
  applyDecisions({ ...batch, decisions:[{ ...first, id:admin.id, from:'unknown' }] });
  expect(userRepo.activation(admin.id) === null).toBe(true);
});

test('F0-08 hanya A, B dan ADM layak pulih, bukti lama tidak hidup kembali', async () => {
  const { applyDecisions, setMailbox, recoveryVersion } = await import('./accountPolicy');
  const passwordHash = await Bun.password.hash(crypto.randomUUID());
  const accounts = new Map<string,string>();
  for (const name of ['A','B','ADM','NON','GGL','MIX','KOSONG','AKT','UNMAPPED','TANPA_BUKTI','PENDING']) {
    const { id, email } = userRepo.create({
      name, email: identity().email, role: ['ADM','AKT'].includes(name) ? 'admin' : 'user',
      passwordHash: ['GGL','AKT','KOSONG'].includes(name) ? null : passwordHash,
      authProvider: name === 'GGL' ? 'google' : 'local',
      googleId: ['MIX','GGL'].includes(name) ? crypto.randomUUID() : null
    });
    accounts.set(name,id);
    const legacy = ['AKT','UNMAPPED'].includes(name);
    db.run('UPDATE users SET account_status=?,legacy_login=? WHERE id=?',
      [legacy ? 'unknown' : name === 'NON' ? 'inactive' : 'active', Number(legacy), id]);
    if (name !== 'TANPA_BUKTI') setMailbox(id,email,true);
    if (name === 'PENDING') await prepareActivation(id);
  }
  const eligible = () => [...accounts].filter(([,id]) => recoveryVersion(id) !== null).map(([name]) => name);
  expect(eligible()).toEqual(['A','B','ADM']);
  expect(recoveryVersion('missing')).toBeNull();
  const a = accounts.get('A')!, b = accounts.get('B')!, admin = accounts.get('ADM')!;
  const saved = [a,b,admin].map(id => recoveryVersion(id)!);
  const change = (from:'active'|'inactive', to:'active'|'inactive') =>
    applyDecisions({ environment:'test', source:'fixture', decisions:[
      { id:a, from, to, version:userRepo.findById(a)!.auth_version, reference:'qa' }
    ] });
  const email = userRepo.findById(b)!.email;
  expect(() => setMailbox(b,userRepo.findById(a)!.email,true)).toThrow();
  change('active','inactive');
  setMailbox(b,email,false);
  expect(eligible()).toEqual(['ADM']);
  change('inactive','active');
  setMailbox(b,email,true);
  expect(eligible()).toEqual(['A','B','ADM']);
  expect([a,b,admin].map((id,i) => recoveryVersion(id,saved[i]) !== null)).toEqual([false,false,true]);
  const current = recoveryVersion(b)!;
  db.run('UPDATE users SET email=? WHERE id=?',[identity().email,b]);
  db.run('UPDATE users SET email=? WHERE id=?',[email,b]);
  expect(recoveryVersion(b)).toBeNull();
  setMailbox(b,email,true);
  expect(recoveryVersion(b,current)).toBeNull();
  const before = recoveryVersion(b)!;
  db.run("UPDATE users SET auth_provider='google' WHERE id=?",[b]);
  db.run("UPDATE users SET auth_provider='local' WHERE id=?",[b]);
  expect(recoveryVersion(b,before)).toBeNull();
});

test('F0-08 perubahan saat verifikasi atau simpan tidak menerbitkan sesi atau mengklaim tautan', async () => {
  const { applyDecisions } = await import('./accountPolicy');
  const entry = identity();
  const guestToken = crypto.randomUUID();
  await call('links', { originalUrl:origin + '/tamu' }, { 'x-guest-token': guestToken });
  const registered = await call('auth/register', entry);
  const { user, token } = await registered.json();
  const deactivate = () => applyDecisions({ environment:'test', source:'fixture', decisions:[
    { id:user.id, from:'active', version:0, to:'inactive', reference:'qa' }
  ] });
  const verify = Bun.password.verify;
  db.run('SAVEPOINT login_race');
  try {
    Bun.password.verify = async (...args) => {
      const ok = await verify(...args);
      deactivate();
      return ok;
    };
    const login = await call('auth/login', { ...entry, guestToken });
    expect(login.status).toBe(401);
    expect(login.headers.has('set-cookie')).toBe(false);
    expect(linkRepo.countGuestActiveLinks(guestToken)).toBe(1);
    expect(userRepo.findById(user.id)?.auth_version).toBe(1);
  } finally {
    Bun.password.verify = verify;
    db.run('ROLLBACK TO login_race');
    db.run('RELEASE login_race');
  }
  const hash = Bun.password.hash;
  const before = userRepo.findById(user.id)?.password_hash;
  try {
    Bun.password.hash = async (...args) => {
      deactivate();
      return hash(...args);
    };
    const result = await call('auth/set-password', { password:crypto.randomUUID() }, { Authorization:'Bearer '+token });
    expect(result.status).toBe(401);
    expect(result.headers.has('set-cookie')).toBe(false);
    expect(userRepo.findById(user.id)?.password_hash === before).toBe(true);
    expect(userRepo.findById(user.id)?.auth_version).toBe(1);
  } finally { Bun.password.hash = hash; }
});

test('F0-08 bila pembacaan gagal, kredensial tidak boleh turun ke tamu', async () => {
  const { headers } = await createTestSession('user');
  const find = userRepo.findById;
  try {
    userRepo.findById = () => { throw new Error('uji'); };
    const mixed = { ...headers, 'x-guest-token': crypto.randomUUID() };
    for (const path of ['auth/me','links','analytics','events','admin/categories']) {
      expect((await call(path, undefined, mixed)).status).toBe(401);
    }
    expect((await call('links', { originalUrl:origin + '/tamu' }, mixed)).status).toBe(401);
    expect(linkRepo.countGuestActiveLinks(mixed['x-guest-token'])).toBe(0);
  } finally { userRepo.findById = find; }
});

test('F0-08 sesi keluar dan versi nonaktif tetap ditolak sesudah pemulihan salinan terbaru', async () => {
  const { applyDecisions } = await import('./accountPolicy');
  const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const a = await createTestSession('user');
  const b = await createTestSession('user');
  const admin = await createTestSession('admin');
  expect((await call('auth/logout', {}, a.headers)).status).toBe(200);
  applyDecisions({ environment:'test', source:'fixture', decisions:[
    { id:b.id, from:'active', to:'inactive', version:0, reference:'qa' }
  ] });
  const dir = mkdtempSync(tmpdir()+'/osela-restore-');
  const path = dir+'/restored.sqlite';
  try {
    writeFileSync(path, db.serialize(), { mode:0o600 });
    const result = Bun.spawnSync([process.execPath, '-e', `
      const { default:app } = await import('./index.ts');
      const { db, userRepo } = await import('./db.ts');
      const { sessions, id } = JSON.parse(await Bun.stdin.text());
      if (db.query('PRAGMA integrity_check').get().integrity_check!=='ok' ||
          db.query('PRAGMA foreign_key_check').all().length) process.exit(41);
      const user = userRepo.findById(id);
      if (user.account_status!=='inactive' || user.auth_version!==1 || user.legacy_login!==0) process.exit(42);
      for (const [i, headers] of sessions.entries()) {
        const res = await app.fetch(new Request('https://qa.invalid/api/auth/me', { headers }));
        if (res.status!==[401,401,200][i]) process.exit(43+i);
      }
    `], {
      cwd: import.meta.dir,
      env: { NODE_ENV:'test', APP_ORIGIN:origin, DATABASE_PATH:path, JWT_SECRET:process.env.JWT_SECRET },
      stdin: Buffer.from(JSON.stringify({ sessions:[a.headers,b.headers,admin.headers], id:b.id }))
    });
    expect(result.exitCode).toBe(0);
  } finally { rmSync(dir, { recursive:true }); }
});

test('F0-08 keluar saat aktivasi dan 100 akses bersamaan tidak memberi hak lintas sesi', async () => {
  const pending = await createTestSession('admin', false);
  const user = await createTestSession('user');
  const admin = await createTestSession('admin');
  const guest = { 'x-guest-token': crypto.randomUUID() };
  expect((await call('auth/logout', {}, pending.headers)).status).toBe(200);
  expect((await call('auth/set-password', identity(), pending.headers)).status).toBe(401);
  expect(userRepo.findById(pending.id)?.auth_version).toBe(0);
  const cases = [
    [pending.headers, 'auth/me', 401],
    [user.headers, 'admin/categories', 403],
    [admin.headers, 'admin/categories', 200],
    [guest, 'analytics', 401],
    [{ ...guest, ...pending.headers }, 'links', 401]
  ] as const;
  const requests = Array.from({ length:100 }, (_, i) => cases[i%cases.length]);
  for (let i=requests.length-1; i>0; i--) {
    const j = Math.floor(Math.random()*(i+1));
    [requests[i], requests[j]] = [requests[j], requests[i]];
  }
  await Promise.all(requests.map(async ([headers,path,status]) => {
    expect((await call(path,undefined,headers)).status).toBe(status);
  }));
});
