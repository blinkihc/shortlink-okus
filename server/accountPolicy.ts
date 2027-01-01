import { db, DB_PATH, userRepo, type UserRecord } from './db';

type Status = UserRecord['account_status'];
type Decision = {
  id: string;
  from: Status;
  version: number;
  to: Status;
  reference: string;
};

function requireTrial() {
  // Belum ada otoritas produksi. Modul ini tidak dipasang pada rute HTTP.
  if (DB_PATH !== ':memory:' || process.env.NODE_ENV !== 'test') throw new Error('Hanya data uji.');
}

const statuses = new Set(['unknown', 'active', 'inactive']);
const apply = db.transaction((decisions: readonly Decision[]) => {
  const ids = new Set<string>();
  for (const d of decisions) {
    const user = userRepo.findById(d.id);
    if (!user || !d.id.trim() || ids.has(d.id) || !d.reference.trim() ||
        !statuses.has(d.from) || !statuses.has(d.to) || !Number.isSafeInteger(d.version) || d.version < 0 ||
        user.auth_version !== d.version || user.account_status !== d.from ||
        (d.to === 'active' && user.role === 'admin' && !user.password_hash)) {
      throw new Error('Keputusan akun tidak cocok.');
    }
    ids.add(d.id);
  }
  let count = 0;
  for (const d of decisions) {
    if (d.from === d.to) continue;
    const result = db.run(`UPDATE users SET account_status=?, legacy_login=0, auth_version=auth_version+1
      WHERE id=? AND account_status=? AND auth_version=?`, [d.to,d.id,d.from,d.version]);
    if (result.changes !== 1) throw new Error('Akun berubah.');
    db.run('DELETE FROM admin_activations WHERE user_id=?', [d.id]);
    count++;
  }
  return count;
});

export function applyDecisions(batch: { environment: string; source: string; decisions: readonly Decision[] }) {
  requireTrial();
  if (batch.environment !== 'test' || batch.source !== 'fixture') throw new Error('Sumber tidak cocok.');
  return apply.immediate(batch.decisions);
}

// Daftar lokal milik pembuat data fiktif. Tidak disimpan di berkas atau dibaca dari klien.
function prepareMailboxes() {
  requireTrial();
  db.run('CREATE TEMP TABLE IF NOT EXISTS test_mailboxes (user_id TEXT PRIMARY KEY, email TEXT NOT NULL)');
  db.run(`CREATE TEMP TRIGGER IF NOT EXISTS forget_mailbox AFTER UPDATE OF email ON users
    WHEN NEW.email IS NOT OLD.email BEGIN DELETE FROM test_mailboxes WHERE user_id=OLD.id; END`);
}

export const setMailbox = db.transaction((id: string, email: string, controlled: boolean) => {
  prepareMailboxes();
  if (typeof controlled !== 'boolean' || !email || userRepo.findById(id)?.email !== email) throw new Error('Alamat tidak cocok.');
  const result = controlled
    ? db.run('INSERT INTO test_mailboxes VALUES (?,?) ON CONFLICT(user_id) DO NOTHING', [id,email])
    : db.run('DELETE FROM test_mailboxes WHERE user_id=?', [id]);
  if (result.changes) {
    db.run('UPDATE users SET auth_version=auth_version+1 WHERE id=?', [id]);
    db.run('DELETE FROM admin_activations WHERE user_id=?', [id]);
  }
});

// Periksa ulang dengan versi sebelumnya dalam transaksi Simpan. Tidak menerbitkan bukti.
export function recoveryVersion(id: string, expected?: number): number | null {
  requireTrial();
  if (!db.query("SELECT 1 FROM sqlite_temp_schema WHERE type='table' AND name='test_mailboxes'").get()) return null;
  const row = db.query<{ auth_version: number }, [string]>(`
    SELECT u.auth_version FROM users u
    JOIN test_mailboxes m ON m.user_id=u.id AND m.email=u.email
    WHERE u.id=? AND u.account_status='active' AND u.legacy_login=0 AND u.role IN ('user','admin')
      AND u.auth_provider='local' AND u.google_id IS NULL AND length(u.password_hash)>0
      AND NOT EXISTS (SELECT 1 FROM admin_activations WHERE user_id=u.id)
  `).get(id);
  if (!row || !Number.isSafeInteger(row.auth_version) || row.auth_version < 0 ||
      (expected !== undefined && row.auth_version !== expected)) return null;
  return row.auth_version;
}
