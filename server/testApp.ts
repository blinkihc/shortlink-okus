// Semua uji aplikasi memakai SQLite sekali pakai, termasuk saat dijalankan tanpa .env.
process.env.APP_ORIGIN = 'https://qa.invalid';
process.env.DATABASE_PATH = ':memory:';
process.env.JWT_SECRET = crypto.randomUUID();
export const { default: app } = await import('./index');
export const { db, DB_PATH, userRepo, linkRepo, initDatabase } = await import('./db');
if (DB_PATH !== ':memory:') throw new Error('Tes hanya boleh memakai SQLite di memori.');

// Hanya untuk basis data uji. Aplikasi tidak menerbitkan bukti aktivasi sendiri.
export async function prepareActivation(id: string) {
  const proof = crypto.randomUUID();
  db.run(`INSERT INTO admin_activations (user_id, activation_id, proof_hash, expires_at)
          VALUES (?, ?, ?, unixepoch() + 900)`, [id, crypto.randomUUID(), await Bun.password.hash(proof)]);
  return proof;
}

// Akun fiktif berbagi satu sandi acak yang hanya berlaku selama proses uji.
const testPassword = crypto.randomUUID();
let passwordHash: string;
export async function createTestSession(role: 'user' | 'admin', activated = true) {
  const email = crypto.randomUUID() + '@qa.invalid';
  if (activated && !passwordHash) passwordHash = await Bun.password.hash(testPassword);
  const user = userRepo.create({
    email, name: 'Akun Uji', role, passwordHash: activated ? passwordHash : null
  });
  if (activated) db.run("UPDATE users SET account_status='active' WHERE id=?", [user.id]);
  const password = activated ? testPassword : await prepareActivation(user.id);
  const login = await app.fetch(new Request('https://qa.invalid/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  }));
  const cookie = login.headers.get('set-cookie')?.split(';')[0];
  if (!login.ok || !cookie) throw new Error('Sesi uji tidak terbentuk.');
  return { id: user.id, headers: { Cookie: cookie, Origin: 'https://qa.invalid', 'Content-Type': 'application/json' } };
}
