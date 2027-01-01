import { expect, test } from 'bun:test';

// Proses terpisah agar pembentukan skema lama tidak berbagi koneksi dengan testApp.
function isolated(script: string, env: Record<string, string>) {
  return Bun.spawnSync([process.execPath, '-e', script], {
    cwd: import.meta.dir, env: { DATABASE_PATH: ':memory:', ...env }
  });
}

test('F0 inisialisasi ulang mempertahankan akun lama tanpa menambah tautan yatim', () => {
  const result = isolated(`
    const { db, initDatabase, userRepo } = await import('./db.ts');
    db.run("CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, password_hash TEXT, name TEXT NOT NULL, avatar_url TEXT, role TEXT NOT NULL, auth_provider TEXT NOT NULL, google_id TEXT UNIQUE, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)");
    const admin = userRepo.create({ name: 'Uji', email: 'lama@qa.invalid', role: 'admin', passwordHash: crypto.randomUUID() });
    initDatabase();
    initDatabase();
    const current = userRepo.findById(admin.id);
    if (current.auth_version !== 0 || current.email !== admin.email || current.role !== admin.role ||
        current.password_hash !== admin.password_hash) process.exit(1);
    if (db.query('PRAGMA integrity_check').get().integrity_check !== 'ok') process.exit(2);
    if (db.query('PRAGMA foreign_key_check').all().length) process.exit(3);
  `, { NODE_ENV: 'test' });
  expect(result.exitCode).toBe(0);
});

test('F0-04 peladen menolak konfigurasi produksi tanpa kunci atau asal HTTPS', () => {
  for (const [JWT_SECRET, APP_ORIGIN, reason] of [
    ['', 'https://qa.invalid', 'Konfigurasi kunci sesi'],
    [crypto.randomUUID(), 'http://qa.invalid', 'APP_ORIGIN harus']
  ]) {
    const result = isolated("await import('./index.ts')", { NODE_ENV: 'production', JWT_SECRET, APP_ORIGIN });
    expect(result.exitCode).not.toBe(0);
    expect(result.stderr.toString().includes(reason)).toBe(true);
  }
});

const oldUsers = `
  const { db, initDatabase, userRepo } = await import('./db.ts');
  db.run("CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, password_hash TEXT, name TEXT NOT NULL, avatar_url TEXT, role TEXT NOT NULL, auth_provider TEXT NOT NULL, google_id TEXT UNIQUE, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, auth_version INTEGER NOT NULL DEFAULT 0)");
  const old = userRepo.create({ name:'A', email:'a@qa.invalid', passwordHash:crypto.randomUUID() });
  db.run('UPDATE users SET auth_version=4');
`;

test('F0-08 hanya baris lama mendapat pengecualian dan batasan tetap berlaku saat diulang', () => {
  const result = isolated(oldUsers + `
    initDatabase();
    const fresh = userRepo.create({ name:'B', email:'b@qa.invalid' });
    initDatabase();
    const account = userRepo.findById(old.id);
    if (account.account_status !== 'unknown' || account.legacy_login !== 1 || account.auth_version !== 4) process.exit(11);
    if (db.query("SELECT count(*) n FROM users WHERE legacy_login=0 AND account_status='unknown'").get().n !== 2) process.exit(12);
    for (const sql of ["account_status='other'", "account_status=NULL", "account_status='active'", "legacy_login=2"]) {
      try { db.run('UPDATE users SET ' + sql + ' WHERE id=?', [old.id]); process.exit(13); } catch {}
    }
  `, { NODE_ENV: 'test' });
  expect(result.exitCode).toBe(0);
});

test('F0-08 batalkan skema sebagian, skema tanpa batasan dan kegagalan di tengah migrasi', () => {
  for (const sql of [
    "ALTER TABLE users ADD COLUMN account_status TEXT",
    "ALTER TABLE users ADD COLUMN legacy_login INTEGER",
    "ALTER TABLE users ADD COLUMN account_status TEXT; ALTER TABLE users ADD COLUMN legacy_login INTEGER",
    "ALTER TABLE users RENAME COLUMN google_id TO missing_provider_id",
    "CREATE TRIGGER skip BEFORE UPDATE ON users BEGIN SELECT RAISE(IGNORE); END",
    "CREATE TRIGGER fail BEFORE UPDATE ON users BEGIN SELECT RAISE(ABORT,'uji'); END"
  ]) {
    const result = isolated(oldUsers + `
      db.exec("${sql}");
      const schema = () => db.query("SELECT sql FROM sqlite_schema WHERE name='users'").get().sql;
      const before = schema();
      try { initDatabase(); process.exit(21); } catch {}
      if (before !== schema() || userRepo.findById(old.id).auth_version !== 4) process.exit(22);
    `, { NODE_ENV: 'test' });
    expect(result.exitCode).toBe(0);
  }
});

test('F0-08 migrasi 10.010 akun, keputusan per ID dan login sungguhan pada sampel lama', () => {
  const result = isolated(oldUsers + `
    const { canSignIn } = await import('./db.ts');
    const { applyDecisions, recoveryVersion } = await import('./accountPolicy.ts');
    const password = crypto.randomUUID();
    const hash = await Bun.password.hash(password);
    db.run("UPDATE users SET password_hash=?",[hash]);
    db.transaction(() => {
      for (let i=1; i<10010; ++i) {
        userRepo.create({ name:'Uji', email:i+'@qa.invalid', passwordHash:i<=10005 ? hash : null,
          role:i===1 ? 'admin' : 'user' });
      }
    })();
    const before = new Set(db.query('SELECT id FROM users WHERE password_hash IS NOT NULL').all().map(r=>r.id));
    if (before.size !== 10006) process.exit(31);
    const { default:app } = await import('./index.ts');
    const after = db.query('SELECT * FROM users').all();
    if (after.length !== 10010 || after.some(u=>u.account_status!=='unknown' || u.legacy_login!==1 ||
        before.has(u.id)!==canSignIn(u) || recoveryVersion(u.id)!==null)) process.exit(32);
    const login = async email => app.fetch(new Request('https://qa.invalid/api/auth/login', {
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({email,password})
    }));
    for (const email of [old.email,'1@qa.invalid','10005@qa.invalid']) {
      if ((await login(email)).status!==200) process.exit(33);
    }
    if ((await login('10006@qa.invalid')).status!==401) process.exit(34);
    const user = userRepo.findById(old.id);
    if (user.auth_version!==4 || user.account_status!=='unknown') process.exit(35);
    applyDecisions({environment:'test', source:'fixture', decisions:[
      {id:old.id,version:4,from:'unknown',to:'inactive',reference:'qa'}
    ]});
    initDatabase();
    if ((await login(old.email)).status!==401 || userRepo.findById(old.id).legacy_login!==0 ||
        userRepo.findById(old.id).auth_version!==5) process.exit(36);
  `, { NODE_ENV:'test', JWT_SECRET:crypto.randomUUID() });
  expect(result.exitCode).toBe(0);
}, 20000);
