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
