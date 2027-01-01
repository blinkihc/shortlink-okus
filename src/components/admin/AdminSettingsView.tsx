import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import { useAdminStore } from '../../stores/useAdminStore';
import { useAuthStore, sessionGuard } from '../../stores/useAuthStore';
import { AccountDialog, FormError } from '../auth/AccountDialog';
import type { CategoryItem, FrameAksiItem } from '../../types';
import './settings.css';

type Item = CategoryItem | FrameAksiItem;
type Section = 'categories' | 'frames';
type Result = { success: boolean; message: string };

export function AdminSettingsView({ onBack }: { onBack: () => void }) {
  const { user, mustSetPassword, phase } = useAuthStore();
  const back = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => { back.current?.focus({ preventScroll: true }); }, []);
  const allowed = phase === 'ready' && user?.role === 'admin' && !mustSetPassword;
  return <div className="settings">
    <div className="settings-heading">
      <button type="button" ref={back} onClick={onBack}><ArrowLeft />Kembali ke Profil</button>
      <h1>Pengaturan admin</h1>
    </div>
    {allowed ? <AdminPanel /> : <p role="alert">Halaman ini hanya untuk admin.</p>}
  </div>;
}

function AdminPanel() {
  const { fetchPublicSettings, fetchAdminCategories, fetchAdminFrames } = useAdminStore();
  const [editing, setEditing] = useState<string>();
  useEffect(() => {
    void fetchPublicSettings();
    void fetchAdminCategories();
    void fetchAdminFrames();
  }, [fetchPublicSettings, fetchAdminCategories, fetchAdminFrames]);

  return <>
    <Expiry editing={!!editing} />
    {(['categories', 'frames'] as const).map(section =>
      <SettingsList key={section} section={section} editing={editing} onEdit={setEditing} />
    )}
  </>;
}

function Expiry({ editing }: { editing: boolean }) {
  const { guestLinkExpiryDays, expiryStatus, updateGuestExpiryDays, isSavingSettings, fetchPublicSettings } = useAdminStore();
  const [message, setMessage] = useState('');
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSavingSettings) return;
    const days = Number(new FormData(event.currentTarget).get('days'));
    const current = sessionGuard();
    const result = await updateGuestExpiryDays(days);
    if (current()) setMessage(result.success ? 'Masa aktif tersimpan.' : 'Belum tersimpan. Coba lagi.');
  }
  return <section>
    <div><h2>Masa aktif tautan tamu</h2><p>Berlaku untuk tautan baru yang dibuat tanpa masuk.</p></div>
    {expiryStatus === 'ready' ?
      <form onSubmit={save}>
        <label htmlFor="days">Masa aktif (1–365 hari)</label>
        <div className="settings-inline">
          <input id="days" name="days" type="number" min={1} max={365} required defaultValue={guestLinkExpiryDays}
            onChange={() => setMessage('')} readOnly={isSavingSettings} />
          <button type="submit" className={editing ? 'account-soft' : 'account-primary'} disabled={isSavingSettings}>
            {isSavingSettings ? 'Menyimpan…' : 'Simpan'}
          </button>
        </div>
        <p role="status">{message}</p>
      </form> : <Pending failed={expiryStatus === 'failed'} retry={fetchPublicSettings} />}
  </section>;
}

function Pending({ failed, retry }: { failed: boolean; retry: () => void }) {
  return <div role="status">{failed ? <>
    <p>Pengaturan belum bisa dimuat.</p><button className="account-soft" onClick={retry}>Coba lagi</button>
  </> : 'Memuat pengaturan…'}</div>;
}

function SettingsList({ section, editing, onEdit }: {
  section: Section; editing?: string; onEdit: (id?: string) => void;
}) {
  const store = useAdminStore();
  const frames = section === 'frames';
  const items: Item[] = store[section];
  const status = frames ? store.framesStatus : store.categoriesStatus;
  const retry = frames ? store.fetchAdminFrames : store.fetchAdminCategories;
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<Item>();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const title = frames ? 'Bingkai QR' : 'Kategori';
  const focus = (id?: string) => requestAnimationFrame(() => {
    document.getElementById(id ? 'edit-' + id : section + '-name')?.focus();
  });

  async function run(change: () => Promise<Result>, success: string, done?: () => void) {
    if (busy) return;
    const current = sessionGuard();
    setMessage('');
    setError('');
    setBusy(true);
    const result = await change();
    if (!current()) return;
    setBusy(false);
    if (!result.success) {
      setError(result.message.includes('sudah ada') ? result.message : 'Perubahan belum tersimpan. Coba lagi.');
      return;
    }
    setMessage(success);
    done?.();
  }

  function save(event: FormEvent<HTMLFormElement>, item?: Item) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const read = (key: string) => String(data.get(key) ?? '').trim();
    const nama = read('nama'), teksCta = read('teksCta'), kode = read('kode');
    if (!nama || (frames && !teksCta)) return setError('Isi semua kolom wajib.');
    if (!frames && items.some(other => other.id !== item?.id && other.nama.toLowerCase() === nama.toLowerCase())) {
      setError('Nama kategori sudah ada. Pilih nama lain.');
      return;
    }
    void run(() => {
      if (frames) return item ? store.updateFrame(item.id, { nama, teksCta }) :
        store.addFrame({ nama, teksCta, kode: kode || undefined });
      return item ? store.updateCategory(item.id, { nama }) : store.addCategory(nama);
    }, title + (item ? ' diperbarui.' : ' ditambahkan.'), () => {
      if (item) onEdit();
      else form.reset();
      focus(item?.id);
    });
  }

  function toggle(item: Item) {
    const trigger = document.activeElement;
    const update = frames ? store.updateFrame : store.updateCategory;
    void run(() => update(item.id, { isActive: !item.isActive }), item.nama + (item.isActive ? ' dinonaktifkan.' : ' diaktifkan.'))
      .then(() => requestAnimationFrame(() => {
        if (trigger instanceof HTMLElement && document.activeElement === document.body) trigger.focus();
      }));
  }

  function remove(item: Item) {
    const del = frames ? store.deleteFrame : store.deleteCategory;
    void run(() => del(item.id), title + ' dihapus.', () => { setRemoving(undefined); focus(); });
  }
  const cancel = () => { setRemoving(undefined); setError(''); };

  return <section>
    <div><h2>{title}</h2><p>{frames ? 'Tulisan di bawah kode QR.' : 'Pilihan saat membuat dan mencari tautan.'} Menonaktifkan pilihan tidak mengubah tautan dan QR lama.</p></div>
    <div>
      <Editor section={section} busy={busy || status !== 'ready'} onSave={save} />
      <p role="status">{message}</p>
      {!removing && <FormError message={error} />}
      {status !== 'ready' ? <Pending failed={status === 'failed'} retry={retry} /> :
        !items.length ? <p>Belum ada {frames ? 'bingkai' : 'kategori'}.</p> :
        <ul>{items.map(item => <li key={item.id}>
          {editing === item.id ?
            <Editor section={section} item={item} busy={busy} onSave={save}
              onCancel={() => { onEdit(); setError(''); focus(item.id); }} /> :
            <div className="settings-row">
              <div><strong>{item.nama}</strong>{'teksCta' in item && <p>{item.teksCta} · {item.kode}</p>}</div>
              <button type="button" role="switch" aria-label={'Aktifkan ' + item.nama}
                aria-checked={item.isActive} disabled={busy} onClick={() => toggle(item)}>
                <span aria-hidden="true" />{item.isActive ? 'Aktif' : 'Nonaktif'}
              </button>
              <button type="button" id={'edit-' + item.id} aria-label={'Ubah ' + item.nama} disabled={busy || !!editing}
                onClick={() => { setError(''); setMessage(''); onEdit(item.id); }}><Pencil size={20} /></button>
              <button type="button" aria-label={'Hapus ' + item.nama} disabled={busy}
                onClick={() => { setError(''); setRemoving(item); }}><Trash2 size={20} /></button>
            </div>}
        </li>)}</ul>}
    </div>
    {removing && <AccountDialog title={'Hapus ' + removing.nama + '?'} onDismiss={busy ? undefined : cancel}>
      <p>Pilihan ini akan hilang dari daftar {frames ? 'bingkai QR' : 'kategori'}.</p>
      <FormError message={error} />
      <div className="account-actions">
        <button type="button" className="account-soft" disabled={busy} data-initial onClick={cancel}>Batal</button>
        <button type="button" className="account-primary" disabled={busy} onClick={() => remove(removing)}>Hapus</button>
      </div>
    </AccountDialog>}
  </section>;
}

function Editor({ section, item, busy, onSave, onCancel }: {
  section: Section; item?: Item; busy: boolean;
  onSave: (event: FormEvent<HTMLFormElement>, item?: Item) => void;
  onCancel?: () => void;
}) {
  const frame = section === 'frames';
  const prefix = item?.id ?? section;
  const [preview, setPreview] = useState(item && 'teksCta' in item ? item.teksCta : '');
  return <form onSubmit={event => onSave(event, item)} onReset={() => setPreview('')}>
    <fieldset disabled={busy}>
      <label htmlFor={prefix + '-name'}>Nama {frame ? 'bingkai' : 'kategori'}</label>
      <input id={prefix + '-name'} name="nama" maxLength={30} required defaultValue={item?.nama} autoFocus={!!item} />
      {frame && <>
        <label htmlFor={prefix + '-text'}>Tulisan bingkai</label>
        <input id={prefix + '-text'} name="teksCta" value={preview} onChange={e => setPreview(e.target.value)} maxLength={20} required />
        <output className="frame-example">{preview.trim() || 'Contoh bingkai'}</output>
        {!item && <><label htmlFor="frame-code">Kode (opsional)</label>
          <input id="frame-code" name="kode" maxLength={25} /></>}
      </>}
      <div className="settings-inline">
        {item && <button type="button" className="account-soft" onClick={onCancel}>Batal</button>}
        <button type="submit" className={item ? 'account-primary' : 'account-soft'}>
          {item ? 'Simpan' : frame ? 'Tambah bingkai' : 'Tambah kategori'}
        </button>
      </div>
    </fieldset>
  </form>;
}
