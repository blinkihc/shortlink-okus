import { useState } from 'react';
import { Ellipsis, ExternalLink, LockKeyhole, Pin, PinOff, Share2, Trash2 } from 'lucide-react';
import { sessionGuard } from '../../stores/useAuthStore';
import { useLinkStore } from '../../stores/useLinkStore';
import type { LinkItem } from '../../types';
import { shareLink } from '../../utils/shareHelper';
import { AccountDialog, FormError } from '../auth/AccountDialog';
import { LinkActions } from '../shortener/LinkActions';

export function LinkItemCard({ link, onOpenQR }: { link: LinkItem; onOpenQR: (url: string) => void }) {
  const { togglePin, deleteLink, showToast } = useLinkStore();
  const [panel, setPanel] = useState<'more' | 'delete'>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { id, shortUrl, isPinned } = link;
  const destination = link.originalUrl || 'Tujuan terkunci';
  function close() {
    setPanel(undefined);
    setError('');
  }
  async function change(remove: boolean) {
    if (busy) return;
    setBusy(true);
    const ok = await (remove ? deleteLink(id) : togglePin(id));
    setBusy(false);
    if (!remove || ok) close();
    if (!ok) setError(remove ? 'Penghapusan belum terkonfirmasi. Coba lagi.' : 'Sematan belum bisa diubah. Coba lagi.');
  }
  async function share() {
    const current = sessionGuard();
    const result = await shareLink({ title: 'Osela: ' + link.shortSlug, url: shortUrl }, current);
    if (!current() || result === 'failed') return;
    close();
    showToast(result === 'shared' ? 'Tautan dibagikan.' : 'Alamat disalin. Tempel untuk membagikan.');
  }
  return <article className="collection-row">
    <div>
      <h2>{isPinned && <Pin aria-label="Disematkan" size={18} />}
        {link.isProtected && <LockKeyhole aria-label="Dilindungi PIN" size={18} />}{shortUrl}</h2>
      <p className="destination">{destination}</p>
      <p>{link.category} · {link.clicks} klik · {link.scans} pindai
        {link.expiresAt && <time dateTime={link.expiresAt}> · Berlaku sampai {new Date(link.expiresAt).toLocaleDateString('id-ID', {
          day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta'
        })}</time>}</p>
    </div>
    <div className="row-tools">
      <LinkActions compact url={shortUrl} onOpenQR={onOpenQR} />
      <button aria-label={'Lainnya ' + shortUrl} aria-haspopup="dialog" onClick={e => { e.currentTarget.focus(); setError(''); setPanel('more'); }}>
        <Ellipsis />
      </button>
    </div>
    {!panel && error && <p role="alert">{error}</p>}
    {panel === 'more' && <AccountDialog title={shortUrl} onDismiss={close}>
      <p className="menu-destination">{destination}</p>
      <div className="row-menu">
        <a data-initial href={shortUrl} target="_blank" rel="noreferrer"><ExternalLink />Buka tautan</a>
        <button onClick={share}><Share2 />Bagikan</button>
        <button disabled={busy} onClick={() => change(false)}>
          {isPinned ? <PinOff /> : <Pin />}{isPinned ? 'Lepas sematan' : 'Sematkan di atas'}
        </button>
        <button disabled={busy} className="remove-link" onClick={() => setPanel('delete')}><Trash2 />Hapus</button>
      </div>
    </AccountDialog>}
    {panel === 'delete' && <AccountDialog title={'Hapus ' + shortUrl + '?'} onDismiss={busy ? undefined : close}>
      <p>Tautan dan QR yang sudah dibagikan akan berhenti bekerja. Tindakan ini tidak bisa dibatalkan.</p>
      <FormError message={error} />
      <div className="account-actions">
        <button data-initial className="account-soft" disabled={busy} onClick={close}>Batal</button>
        <button className="remove-link" disabled={busy} onClick={() => change(true)}>{busy ? 'Menghapus…' : 'Hapus'}</button>
      </div>
    </AccountDialog>}
  </article>;
}
