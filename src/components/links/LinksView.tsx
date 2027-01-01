import { useRef, useState } from 'react';
import { Link2, Search, Unlink, X } from 'lucide-react';
import { useLinkStore } from '../../stores/useLinkStore';
import { Backup, FilterToolbar } from './FilterToolbar';
import { LinkItemCard } from './LinkItemCard';
import './collection.css';

export function LinksView({ onOpenQR }: { onOpenQR: (url: string) => void }) {
  const { links, searchQuery, selectedCategory, loadFailed, collectionReady, initializeStore,
    setActiveTab, setSearchQuery, setSelectedCategory } = useLinkStore();
  const search = useRef<HTMLInputElement>(null);
  const [retrying, setRetrying] = useState(false);
  const [backup, setBackup] = useState<Set<string>>();
  const source = backup ? links.filter(l => backup.has(l.id)) : links;
  const q = searchQuery.trim().toLowerCase();
  const filtered = source.filter(link =>
    (selectedCategory === 'all' || link.category === selectedCategory) &&
    (!q || [link.shortSlug, link.shortUrl, link.originalUrl].some(value => value?.toLowerCase().includes(q)))
  ).sort((a, b) => Number(b.isPinned) - Number(a.isPinned));
  const ready = collectionReady && !loadFailed;
  function reset() {
    setSelectedCategory('all');
    setSearchQuery('');
    search.current?.focus();
  }
  async function retry() {
    setRetrying(true);
    await initializeStore();
    setRetrying(false);
    search.current?.focus();
  }
  return <section className="collection">
    <div className="collection-field">
      <div>
        <div className="collection-title"><h1>Tautan</h1><Backup onView={ids => { setBackup(ids); reset(); }} /></div>
        <p role="status">{ready && (filtered.length === links.length ? links.length : filtered.length + ' dari ' + links.length)}{ready && ' tautan'}</p>
        <div className="collection-search">
          <Search aria-hidden size={22} />
          <input type="text" ref={search} value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            aria-label="Cari tautan" placeholder="Cari alias atau alamat" />
          {searchQuery && <button aria-label="Hapus pencarian" onClick={() => { setSearchQuery(''); search.current?.focus(); }}><X /></button>}
        </div>
      </div>
      <svg className="chain" viewBox="0 -12 240 176" fill="none" strokeWidth="22" aria-hidden>
        <g transform="rotate(-25 120 76)">
          <rect x="13" y="31" width="132" height="90" rx="45" stroke="currentColor" />
          <rect x="95" y="31" width="132" height="90" rx="45" stroke="var(--action)" />
          <path d="M125 39Q145 52 145 76" stroke="currentColor" />
        </g>
      </svg>
    </div>
    {backup && ready && <div className="backup-view">Menampilkan {source.length} tautan dari berkas cadangan, hanya di perangkat ini.
      <button className="account-soft" onClick={() => { setBackup(undefined); reset(); }}>Kembali ke daftar akun</button></div>}
    <FilterToolbar />
    {ready && filtered.length ? filtered.map(link => <LinkItemCard key={link.id} link={link} onOpenQR={onOpenQR} />)
      : <div className="collection-state" role={loadFailed ? 'alert' : 'status'}>
        {retrying || (!collectionReady && !loadFailed) ? 'Memuat tautan…'
          : loadFailed ? <><Unlink /><h2>Tautan belum bisa dimuat.</h2><p>Datamu tidak berubah.</p>
            <button className="account-primary" onClick={retry}>Coba lagi</button></>
          : !source.length && !backup ? <><Link2 /><h2>Belum ada tautan.</h2>
            <button className="account-primary" onClick={() => { reset(); setActiveTab('home'); }}>Buat tautan</button></>
          : backup && !source.length ? <h2>Tautan dari cadangan sudah tidak tersedia.</h2>
          : <><Search /><h2>Tidak ada yang cocok.</h2>
            <button className="account-primary" onClick={reset}>Hapus filter</button></>}
      </div>}
  </section>;
}
