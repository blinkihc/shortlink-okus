import { expect, test } from 'bun:test';
import { app, db, createTestSession } from './testApp';

test('T3 settings require a verified admin for reading and saving', async () => {
  const read = () => JSON.stringify(db.query('SELECT * FROM app_settings ORDER BY key').all());
  const initial = read();
  db.run('SAVEPOINT t3_settings');
  try {
    const member = await createTestSession('user');
    const admin = await createTestSession('admin');
    const pending = await createTestSession('admin', false);
    const guest = { 'x-guest-token': crypto.randomUUID() };
    for (const [headers, status] of [[{}, 401], [guest, 401], [member.headers, 403],
      [pending.headers, 401], [admin.headers, 200]] as const) {
      for (const endpoint of ['categories', 'frames', 'settings']) {
        const options = endpoint === 'settings' ? { method: 'PATCH', body: JSON.stringify({ guestLinkExpiryDays: 19 }) } : {};
        const res = await app.fetch(new Request('https://qa.invalid/api/admin/' + endpoint,
          { ...options, headers: { ...headers, 'Content-Type': 'application/json' } }));
        expect(res.status).toBe(status);
        if (status !== 200) expect(read() === initial).toBe(true);
      }
    }
    expect(read() === initial).toBe(false);
  } finally {
    db.run('ROLLBACK TO t3_settings');
    db.run('RELEASE t3_settings');
  }
  expect(read() === initial).toBe(true);
});
