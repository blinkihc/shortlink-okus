// Semua uji aplikasi memakai SQLite sekali pakai, termasuk saat dijalankan tanpa .env.
process.env.DATABASE_PATH = ':memory:';
process.env.JWT_SECRET = crypto.randomUUID();
export const { default: app } = await import('./index');
export const { db, DB_PATH, userRepo, linkRepo, initDatabase } = await import('./db');
if (DB_PATH !== ':memory:') throw new Error('Tes hanya boleh memakai SQLite di memori.');

// Akun fiktif berbagi satu sandi acak yang hanya berlaku selama proses uji.
const testPassword = crypto.randomUUID();
let passwordHash: string;
export async function createTestSession(role: 'user' | 'admin', activated = true) {
  const email = crypto.randomUUID() + '@qa.invalid';
  const password = activated ? testPassword : '';
  if (activated && !passwordHash) passwordHash = await Bun.password.hash(password);
  const user = userRepo.create({
    email, name: 'Akun Uji', role, passwordHash: activated ? passwordHash : null
  });
  const login = await app.fetch(new Request('https://qa.invalid/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  }));
  const cookie = login.headers.get('set-cookie')?.split(';')[0];
  if (!login.ok || !cookie) throw new Error('Sesi uji tidak terbentuk.');
  return { id: user.id, headers: { Cookie: cookie } };
}
