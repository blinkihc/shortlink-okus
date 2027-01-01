import React, { useState, useEffect, useRef } from 'react';
import { ChevronDown } from 'lucide-react';
import type { LinkItem } from '../../types';
import { useLinkStore } from '../../stores/useLinkStore';
import { useAuthStore, sessionGuard } from '../../stores/useAuthStore';
import { useAdminStore } from '../../stores/useAdminStore';
import { resolveSlug, sanitizeCustomSlug } from '../../utils/slugGenerator';
import { appendUtmParameters } from '../../utils/urlValidator';
import { Options } from './Options';
import { GuestLimit } from './GuestLimit';
import { checkDestination } from './destination';

interface ShortenerCardProps {
  initialUrl?: string;
  guestFull?: boolean;
  fresh?: boolean;
  onCreated: (link: LinkItem) => void;
}

export function ShortenerCard({ onCreated, initialUrl = '', guestFull = false, fresh }: ShortenerCardProps) {
  const [url, setUrl] = useState(initialUrl);
  const [isOptionsOpen, setIsOptionsOpen] = useState(false);
  const [error, setError] = useState<{ field: string; message: string; suggestion?: string }>();
  const { links, addLink, creating, loadFailed, collectionReady, initializeStore } = useLinkStore();
  const { user, openAuthModal } = useAuthStore();
  const { expiryStatus, guestLinkExpiryDays, fetchPublicCategories, fetchPublicSettings } = useAdminStore();

  useEffect(() => {
    fetchPublicCategories();
    fetchPublicSettings();
  }, [fetchPublicCategories, fetchPublicSettings]);

  const isGuest = !user;
  const failed = loadFailed || (isGuest && expiryStatus === 'failed');
  const ready = collectionReady && (!isGuest || expiryStatus === 'ready');
  const login = () => openAuthModal('login');

  const pendingSlug = useRef('');
  const destination = useRef<HTMLInputElement>(null);
  const [pasteHint, setPasteHint] = useState('');
  const handlePaste = async () => {
    const current = sessionGuard();
    try {
      const text = await navigator.clipboard.readText();
      if (!current() || useLinkStore.getState().creating) return;
      if (text.trim()) { setUrl(text.trim()); setError(undefined); }
      setPasteHint(text.trim() ? '' : 'Papan klip kosong.');
    } catch {
      if (!current()) return;
      setPasteHint(matchMedia('(max-width: 899px)').matches
        ? 'Izin tempel ditolak. Tekan lama kolom ini, lalu pilih Tempel.'
        : 'Izin tempel ditolak. Tekan Ctrl+V. Di Mac, tekan ⌘V.');
    }
    destination.current?.focus();
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const current = sessionGuard();
    if (guestFull) return login();
    if (!ready || useLinkStore.getState().creating) return;

    const form = e.currentTarget;
    const problem = checkDestination(url);
    if (problem.message) {
      setError({ field: 'destination', ...problem });
      destination.current?.focus();
      return;
    }
    const inputs = new FormData(form);
    const value = (name: string) => String(inputs.get(name) ?? '').trim();
    const alias = value('alias');
    const pinCode = value('pin');
    const existingSlugs = links.map(l => l.shortSlug);
    function invalidOption(field: string, message: string) {
      setIsOptionsOpen(true);
      setError({ field, message });
      requestAnimationFrame(() => {
        const input = form.querySelector<HTMLInputElement>(`[name="${field}"]`);
        if (input?.closest('details')) input.closest('details')!.open = true;
        input?.focus();
      });
    }
    if (alias && sanitizeCustomSlug(alias) !== alias) {
      return invalidOption('alias', 'Gunakan huruf kecil, angka, garis bawah atau satu tanda hubung di antara kata.');
    }
    if (alias && existingSlugs.includes(alias)) return invalidOption('alias', 'Alias sudah dipakai. Pilih alias lain.');
    if (pinCode && !/^\d{4}$/.test(pinCode)) return invalidOption('pin', 'Gunakan empat angka untuk PIN.');
    const utm = {
      source: value('source'), medium: value('medium'), campaign: value('campaign'),
      term: value('term'), content: value('content'),
    };
    if ((utm.term || utm.content) && !(utm.source || utm.medium || utm.campaign)) {
      return invalidOption('source', 'Isi sumber, media atau nama kampanye untuk memakai penanda.');
    }
    setError(undefined);
    const base = url.trim().replace(/^https?:/i, scheme => scheme.toLowerCase());
    const finalOriginalUrl = appendUtmParameters(base, utm);
    // Pertahankan alias acak saat mencoba lagi setelah jawaban hilang.
    const slug = alias || pendingSlug.current || resolveSlug('', existingSlugs);
    pendingSlug.current = slug;
    setPasteHint('');
    try {
      const created = await addLink({
        originalUrl: finalOriginalUrl,
        shortSlug: slug,
        category: value('category') || 'Promo',
        pinCode: !isGuest && pinCode.trim() ? pinCode.trim() : undefined
      });

      if (!current()) return;
      pendingSlug.current = '';
      onCreated(created);
      setUrl('');
      form.reset();
      setIsOptionsOpen(false);
    } catch (err) {
      if (!current()) return;
      const message = err instanceof Error ? err.message : 'Belum berhasil. Periksa koneksi.';
      if (message.includes('Mode Tamu')) void initializeStore();
      else if (message.includes('Slug')) {
        pendingSlug.current = '';
        if (alias) return invalidOption('alias', 'Alias sudah dipakai. Pilih alias lain.');
        setError({ field: 'submit', message: 'Kode otomatis sudah dipakai. Coba lagi untuk kode baru.' });
      } else setError({ field: 'submit', message });
    }
  };

  const submitLabel = creating ? 'Memendekkan' : error?.field === 'submit' ? 'Coba lagi' : 'Pendekkan';
  return (
    <section className="shortener">
      <h1>Ringkas tautanmu.</h1>
      {guestFull && !fresh ? <GuestLimit full days={guestLinkExpiryDays} onLogin={login} /> : (
      <form noValidate onSubmit={handleSubmit} onInput={() => { setError(undefined); pendingSlug.current = ''; }}>
        <fieldset disabled={creating} aria-busy={creating}>
        <label htmlFor="destination">Alamat tujuan</label>
        <div className="destination">
          <input id="destination" type="url" ref={destination} value={url} placeholder="https://"
            autoCapitalize="none" spellCheck={false} aria-invalid={error?.field === 'destination'} aria-describedby="destination-message"
            onChange={e => { setUrl(e.target.value); setPasteHint(''); }} />
          <button type="button" onClick={handlePaste}>Tempel</button>
        </div>
        <div id="destination-message" role="status">
          {error?.field === 'destination' ? <div className="form-warning">
            {error.message}
            {error.suggestion && <button type="button" onClick={() => {
              setUrl(error.suggestion!);
              setError(undefined);
              setPasteHint('');
              destination.current?.focus();
            }}>Tambahkan</button>}
          </div> : pasteHint}
        </div>
        <button type="button" className="toggle-options" aria-controls="advanced" aria-expanded={isOptionsOpen}
          onClick={() => setIsOptionsOpen(!isOptionsOpen)}>
          Opsi lanjutan <ChevronDown aria-hidden="true" size={18} />
        </button>
        <Options open={isOptionsOpen} invalid={error?.field} />
        {error && error.field !== 'destination' &&
          <p className="form-warning" role="alert" id="option-error">{error.message}</p>}

        {guestFull ? <GuestLimit full fresh days={guestLinkExpiryDays} onLogin={login} /> : failed ? (
          <div role="alert" className="quota-error">
            {loadFailed ? 'Tautan belum bisa dimuat.' : 'Masa aktif belum bisa dimuat.'}
            <button type="button" onClick={() => {
              if (loadFailed) void initializeStore();
              if (expiryStatus === 'failed') void fetchPublicSettings();
            }}>Coba lagi</button>
          </div>
        ) : !ready ? <p role="status">Memeriksa tautan…</p> : <>
        {isGuest && <GuestLimit full={false} days={guestLinkExpiryDays} onLogin={login} />}
        <button type="submit" aria-label={submitLabel} disabled={creating} className="home-primary">
          <span className="ring-mark" aria-hidden="true" />
          <span role="status">{submitLabel}</span>
        </button>
        </>}
        </fieldset>
      </form>)}

    </section>
  );
}
