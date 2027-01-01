import { useEffect, useRef, useState } from 'react';
import { Archive, Download, Upload } from 'lucide-react';
import { useAdminStore } from '../../stores/useAdminStore';
import { sessionGuard } from '../../stores/useAuthStore';
import { useLinkStore } from '../../stores/useLinkStore';
import { exportLinksToJson, exportLinksToCsv, parseAndValidateJsonBackup, summarizeBackup, downloadFile } from '../../utils/backupHelper';
import { AccountDialog } from '../auth/AccountDialog';

export function FilterToolbar() {
  const { links, selectedCategory, setSelectedCategory } = useLinkStore();
  const { categories, fetchPublicCategories } = useAdminStore();
  useEffect(() => { fetchPublicCategories(); }, [fetchPublicCategories]);
  const names = new Set([...categories.filter(c => c.isActive).map(c => c.nama),
    ...links.map(l => l.category).filter(Boolean)]);
  return <div className="filter-strip" role="group" aria-label="Kategori">
    {['all', ...names].map(name => <button key={name} aria-pressed={selectedCategory === name}
      onClick={() => setSelectedCategory(name)}>{name === 'all' ? 'Semua' : name}</button>)}
  </div>;
}

export function Backup({ onView }: { onView: (ids: Set<string>) => void }) {
  const { links, collectionReady, initializeStore } = useLinkStore();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [matches, setMatches] = useState<Set<string>>();
  const input = useRef<HTMLInputElement>(null);
  const operation = useRef(0);
  useEffect(() => () => { operation.current++; }, []);
  function close() {
    operation.current++;
    setOpen(false);
    setMessage('');
    setMatches(undefined);
    setBusy(false);
  }
  async function handle(action: 'csv' | 'json' | File) {
    if (busy) return;
    const session = sessionGuard();
    const request = ++operation.current;
    const current = () => session() && request === operation.current;
    setBusy(true);
    setMatches(undefined);
    setMessage('Memeriksa tautan…');
    try {
      const backup = typeof action === 'string' ? null : parseAndValidateJsonBackup(await action.text());
      if (!current()) return;
      if (backup && !backup.success) return setMessage(backup.error);
      const all = await initializeStore();
      if (!current()) return;
      if (!all) return setMessage('Tautan belum bisa diperiksa. Coba lagi.');
      if (backup) {
        const byId = new Map(all.map(l => [l.id, l.shortSlug]));
        setMatches(new Set(backup.data.filter(l => byId.get(l.id) === l.shortSlug).map(l => l.id)));
        setMessage(summarizeBackup(backup, all));
      } else {
        const csv = action === 'csv';
        downloadFile(csv ? exportLinksToCsv(all) : exportLinksToJson(all),
          'osela-' + Date.now() + (csv ? '.csv' : '.json'), csv ? 'text/csv' : 'application/json');
        setMessage('Unduhan disiapkan untuk ' + all.length + ' tautan.');
      }
    } catch {
      if (current()) setMessage('Berkas belum bisa diproses. Coba lagi.');
    } finally {
      if (current()) setBusy(false);
    }
  }
  return <>
    <button className="backup-trigger" aria-haspopup="dialog" onClick={e => { e.currentTarget.focus(); setOpen(true); }}>
      <Archive size={18} />Cadangan
    </button>
    {open && <AccountDialog title="Cadangan" onDismiss={close}>
      <p>Unduhan mencakup semua {collectionReady && links.length} tautan yang bisa kamu akses, termasuk yang disaring. PIN tidak disertakan.</p>
      <button className="account-soft" data-initial aria-disabled={busy} onClick={() => handle('json')}><Download size={18} />Unduh cadangan (JSON)</button>
      <button className="account-soft" aria-disabled={busy} onClick={() => handle('csv')}><Download size={18} />Unduh laporan (CSV)</button>
      <button className="account-soft" aria-disabled={busy} onClick={() => !busy && input.current?.click()}><Upload size={18} />Buka berkas cadangan</button>
      <input type="file" hidden ref={input} accept=".json" onChange={e => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (file) void handle(file);
      }} />
      <p role="status">{message}</p>
      {matches && matches.size > 0 && <>
        <p>Tampilkan tautan yang cocok di perangkat ini? Daftar akunmu tetap sama.</p>
        <button className="account-primary" onClick={() => { close(); onView(matches); }}>Tampilkan tautan</button>
      </>}
    </AccountDialog>}
  </>;
}
