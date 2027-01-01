import { describe, it, expect, beforeEach } from 'bun:test';
import { app, prepareActivation, db, createTestSession, userRepo, initDatabase, linkRepo } from './testApp';

describe('SnipLink Centralized Backend & Database Tests', () => {
  beforeEach(() => {
    initDatabase();
  });

  it('should respond to /health check with status ok', async () => {
    const res = await app.fetch(new Request('http://localhost/health'));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe('ok');
    expect(data.service).toContain('SnipLink');
  });

  it('should refuse an unidentified GET /api/links without a count', async () => {
    const res = await app.fetch(new Request('http://localhost/api/links'));
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.data).toBeUndefined();
    expect(body.count).toBeUndefined();
  });

  it('should create a new shortlink via POST /api/links', async () => {
    const newSlug = `test-${Date.now()}`;
    const payload = {
      originalUrl: 'https://tokopedia.com/promo-spesial-kemilau',
      shortSlug: newSlug,
      category: 'Promo'
    };

    const res = await app.fetch(new Request('http://localhost/api/links', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-guest-token': crypto.randomUUID() },
      body: JSON.stringify(payload)
    }));

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.shortSlug).toBe(newSlug);
    expect(body.data.shortUrl).toBe(`https://osela.id/${newSlug}`);
    expect(body.data.originalUrl).toBe(payload.originalUrl);

    // Pastikan tersimpan di database SQLite
    const fetched = linkRepo.getBySlug(newSlug, 'okus.me');
    expect(fetched).not.toBeNull();
    expect(fetched?.shortSlug).toBe(newSlug);
  });

  it('should reject duplicate slugs with 409 Conflict', async () => {
    const duplicateSlug = 'promo-kopi';
    const payload = {
      originalUrl: 'https://example.com/another-coffee',
      shortSlug: duplicateSlug,
      category: 'Promo'
    };

    const res = await app.fetch(new Request('http://localhost/api/links', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-guest-token': crypto.randomUUID() },
      body: JSON.stringify(payload)
    }));

    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.success).toBe(false);
  });

  it('should perform public 302 redirect on GET /:slug and record click analytics', async () => {
    const targetSlug = 'promo-kopi';
    const beforeLink = linkRepo.getBySlug(targetSlug, 'okus.me');
    const clicksBefore = beforeLink?.clicks || 0;

    const res = await app.fetch(new Request(`http://localhost/${targetSlug}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X)',
        'Referer': 'https://instagram.com/stories'
      },
      redirect: 'manual'
    }));

    expect(res.status).toBe(302);
    expect(res.headers.get('Location')).toBe('https://tokopedia.com/kopikenangan/promo-senin-ceria');

    const afterLink = linkRepo.getBySlug(targetSlug, 'okus.me');
    expect(afterLink?.clicks).toBe(clicksBefore + 1);
  });

  it('should perform QR scan tracking and redirect on GET /qr/:slug', async () => {
    const targetSlug = 'promo-kopi';
    const beforeLink = linkRepo.getBySlug(targetSlug, 'okus.me');
    const scansBefore = beforeLink?.scans || 0;

    const res = await app.fetch(new Request(`http://localhost/qr/${targetSlug}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 13; SM-G998B)',
        'Referer': 'https://web.whatsapp.com/'
      },
      redirect: 'manual'
    }));

    expect(res.status).toBe(302);
    const afterLink = linkRepo.getBySlug(targetSlug, 'okus.me');
    expect(afterLink?.scans).toBe(scansBefore + 1);
  });

  it('should toggle pin status via PATCH /api/links/:id/pin', async () => {
    const guestToken = crypto.randomUUID();
    const link = linkRepo.create({
      guestToken, originalUrl: 'https://example.invalid/pin', shortSlug: 'pin-' + Date.now(), category: 'Promo'
    }, 'okus.me');
    const initialPin = link.isPinned;

    const res = await app.fetch(new Request(`http://localhost/api/links/${link.id}/pin`, {
      method: 'PATCH', headers: { 'x-guest-token': guestToken }
    }));

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.data.isPinned).toBe(!initialPin);
  });

  it('should delete a link via DELETE /api/links/:id', async () => {
    // Buat link sementara
    const tempSlug = `del-${Date.now()}`;
    const guestToken = crypto.randomUUID();
    const created = linkRepo.create({
      guestToken,
      originalUrl: 'https://example.com/delete-me',
      shortSlug: tempSlug,
      category: 'Promo'
    }, 'okus.me');

    const res = await app.fetch(new Request(`http://localhost/api/links/${created.id}`, {
      method: 'DELETE', headers: { 'x-guest-token': guestToken }
    }));

    expect(res.status).toBe(200);
    expect(linkRepo.getById(created.id, 'okus.me', { guestToken })).toBeNull();
  });

  it('should fetch real analytics events via GET /api/events', async () => {
    const { headers } = await createTestSession('admin');
    const res = await app.fetch(new Request('http://localhost/api/events', { headers }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(Array.isArray(body.data)).toBe(true);
  });

  it('should reset all analytics to 0 for a verified admin via POST /api/analytics/reset', async () => {
    const { headers } = await createTestSession('admin');
    const res = await app.fetch(new Request('http://localhost/api/analytics/reset', {
      method: 'POST', headers
    }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);

    const summaryRes = await app.fetch(new Request('http://localhost/api/analytics', { headers }));
    expect(summaryRes.status).toBe(200);
    const summaryBody = await summaryRes.json();
    expect(summaryBody.data.totalClicks).toBe(0);
    expect(summaryBody.data.totalScans).toBe(0);
  });

  describe('Multi-User Auth & Guest Link Rules', () => {
    const testEmail = `user-${Date.now()}@example.com`;
    const testPassword = 'rahasiaPassword123';
    let userToken = '';
    const guestToken = `test-guest-${Date.now()}`;

    it('should register a new user successfully via POST /api/auth/register', async () => {
      const res = await app.fetch(new Request('http://localhost/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testEmail,
          password: testPassword,
          name: 'Budi Santoso'
        })
      }));

      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.user.email).toBe(testEmail);
      expect(body.user.role).toBe('user');
      expect(typeof body.token).toBe('string');
      userToken = body.token;
    });

    it('should reject login with wrong password via POST /api/auth/login', async () => {
      const res = await app.fetch(new Request('http://localhost/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testEmail,
          password: 'wrongPassword'
        })
      }));

      expect(res.status).toBe(401);
      const body = await res.json();
      expect(body.success).toBe(false);
    });

    it('should login successfully with correct password', async () => {
      const res = await app.fetch(new Request('http://localhost/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: testEmail,
          password: testPassword
        })
      }));

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.user.name).toBe('Budi Santoso');
    });

    it('should fetch current user profile via GET /api/auth/me', async () => {
      const res = await app.fetch(new Request('http://localhost/api/auth/me', {
        headers: {
          'Authorization': `Bearer ${userToken}`
        }
      }));

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.user.email).toBe(testEmail);
    });

    it('should require operator proof for admin first-login and require setting new password', async () => {
      const adminEmail = crypto.randomUUID() + '@qa.invalid';
      const admin = userRepo.create({ email: adminEmail, name: 'Admin Uji', role: 'admin' });

      const login = (password: string) => app.fetch(new Request('http://localhost/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: adminEmail, password })
      }));
      expect((await login('')).status).toBe(401);
      const proof = await prepareActivation(admin.id);
      expect((await login(crypto.randomUUID())).status).toBe(401);
      const loginRes = await login(proof);

      expect(loginRes.status).toBe(200);
      const loginBody = await loginRes.json();
      expect(loginBody.success).toBe(true);
      expect(loginBody.user.role).toBe('admin');
      expect(loginBody.user.mustSetPassword).toBe(true);
      const adminToken = loginBody.token;
      const unverified = await app.fetch(new Request('http://localhost/api/links', {
        headers: { Authorization: `Bearer ${adminToken}` }
      }));
      expect(unverified.status).toBe(401);

      // Coba set password baru kurang dari 6 karakter -> ditolak
      const shortRes = await app.fetch(new Request('http://localhost/api/auth/set-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminToken}`
        },
        body: JSON.stringify({ password: '123' })
      }));
      expect(shortRes.status).toBe(400);

      // Set password baru yang valid
      const newAdminPassword = crypto.randomUUID();
      const setRes = await app.fetch(new Request('http://localhost/api/auth/set-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminToken}`
        },
        body: JSON.stringify({ password: newAdminPassword })
      }));
      expect(setRes.status).toBe(200);
      const setBody = await setRes.json();
      expect(setBody.success).toBe(true);
      expect(setBody.user.mustSetPassword).toBe(false);
      expect((await login(proof)).status).toBe(401);
      expect(userRepo.activation(admin.id) === null).toBe(true);

      // Login lagi tanpa kata sandi -> sekarang harus ditolak (400 atau 401)
      const rejectedRes = await app.fetch(new Request('http://localhost/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: adminEmail,
          password: ''
        })
      }));
      expect(rejectedRes.status).toBe(400);

      // Login dengan kata sandi baru -> berhasil
      const validLoginRes = await app.fetch(new Request('http://localhost/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: adminEmail,
          password: newAdminPassword
        })
      }));
      expect(validLoginRes.status).toBe(200);
      const validLoginBody = await validLoginRes.json();
      expect(validLoginBody.user.mustSetPassword).toBe(false);
    });

    it('should allow guest to create 1 link with 5 days expiry', async () => {
      const guestSlug = `guest-${Date.now()}`;
      const res = await app.fetch(new Request('http://localhost/api/links', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-guest-token': guestToken
        },
        body: JSON.stringify({
          originalUrl: 'https://example.com/guest-link',
          shortSlug: guestSlug,
          category: 'Produk'
        })
      }));

      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.data.shortSlug).toBe(guestSlug);
      expect(body.data.expiresAt).toBeDefined();

      // Validasi masa aktif sekitar 5 hari ke depan
      const expiry = new Date(body.data.expiresAt).getTime();
      const diffDays = (expiry - Date.now()) / (1000 * 60 * 60 * 24);
      expect(diffDays).toBeGreaterThan(4.9);
      expect(diffDays).toBeLessThanOrEqual(5.1);
    });

    it('should block guest from creating a 2nd link (403 Forbidden)', async () => {
      const res = await app.fetch(new Request('http://localhost/api/links', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-guest-token': guestToken
        },
        body: JSON.stringify({
          originalUrl: 'https://example.com/guest-link-two',
          shortSlug: `guest-two-${Date.now()}`,
          category: 'Promo'
        })
      }));

      expect(res.status).toBe(403);
      const body = await res.json();
      expect(body.success).toBe(false);
      expect(body.message).toContain('1 tautan aktif');
    });


    it('should auto-claim guest link when registering with guestToken', async () => {
      const claimEmail = `claim-${Date.now()}@example.com`;
      const res = await app.fetch(new Request('http://localhost/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: claimEmail,
          password: 'claimPassword123',
          name: 'Klaim User',
          guestToken: guestToken
        })
      }));

      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.success).toBe(true);

      // Verifikasi bahwa tautan tamu tadi sudah menjadi milik pengguna baru dan expiresAt menjadi null
      const userLinksRes = await app.fetch(new Request('http://localhost/api/links', {
        headers: { 'Authorization': `Bearer ${body.token}` }
      }));
      const userLinks = await userLinksRes.json();
      expect(userLinks.data.length).toBeGreaterThanOrEqual(1);
      const claimed = userLinks.data.find((l: any) => l.originalUrl === 'https://example.com/guest-link');
      expect(JSON.stringify(userLinks).includes(guestToken)).toBe(false);
      expect(claimed).toBeDefined();
      expect(claimed.expiresAt).toBeUndefined();
      expect(claimed.isClaimed).toBe(true);
    });
  });
});

it('PRD-02 tautan dan QR lama menuju alamat yang sama di kedua domain', async () => {
  db.run('SAVEPOINT domain_redirects');
  try {
    for (const host of ['okus.me', 'osela.id']) {
      for (const path of ['/promo-kopi', '/qr/promo-kopi']) {
        const res = await app.fetch(new Request(`https://${host}${path}`));
        expect(res.status).toBe(302);
        expect(res.headers.get('Location')).toBe('https://tokopedia.com/kopikenangan/promo-senin-ceria');
      }
    }
  } finally {
    db.run('ROLLBACK TO domain_redirects');
    db.run('RELEASE domain_redirects');
  }
});
