import { useEffect, useRef, useState } from 'react';
import { Check, Copy, QrCode, Share2 } from 'lucide-react';

export function LinkActions({ url, compact = false, onOpenQR }: {
  url: string; compact?: boolean; onOpenQR: (url: string) => void;
}) {
  const [status, setStatus] = useState<'idle' | 'waiting' | 'copied' | 'manual' | 'share' >('idle');
  const manual = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  useEffect(() => () => { request.current++; }, []);
  useEffect(() => {
    if (status === 'copied') {
      const timer = window.setTimeout(() => setStatus('idle'), 2000);
      return () => clearTimeout(timer);
    }
    if (manual.current) {
      manual.current.focus();
      manual.current.select();
      manual.current.parentElement?.scrollIntoView({ block: 'nearest' });
    }
  }, [status]);

  async function copy() {
    if (status === 'waiting') return;
    const id = ++request.current;
    setStatus('waiting');
    try {
      await navigator.clipboard.writeText(url);
      if (request.current === id) setStatus('copied');
    } catch {
      if (request.current === id) setStatus('manual');
    }
  }

  async function share() {
    const id = ++request.current;
    setStatus('idle');
    try {
      await navigator.share({ url });
    } catch (error) {
      if (request.current === id && !(error instanceof DOMException && error.name === 'AbortError')) {
        setStatus('share');
      }
    }
  }

  const copied = status === 'copied';
  const label = copied ? 'Tersalin' : 'Salin';
  return (
    <div className="link-actions">
      <button type="button" className="copy-link" aria-disabled={status === 'waiting'} onClick={copy}
        aria-label={compact ? label + ' ' + url : undefined}>
        {copied ? <Check size={20} aria-hidden="true" /> : <Copy size={20} aria-hidden="true" />}
        <span aria-live="polite" className={compact ? 'sr-only' : undefined}>{label}</span>
      </button>
      {!compact && <button type="button" onClick={share}><Share2 size={18} aria-hidden="true" />Bagikan</button>}
      <button type="button" onClick={() => onOpenQR(url)} aria-label={compact ? 'Studio QR ' + url : undefined}>
        <QrCode size={20} aria-hidden="true" />{!compact && 'Studio QR'}
      </button>
      {(status === 'manual' || status === 'share') && <div className="copy-help">
        <input aria-label="Tautan untuk disalin" readOnly ref={manual} value={url} onFocus={e => e.target.select()} />
        <p role="alert">{status === 'share' ? 'Bagikan belum tersedia. Salin alamat ini untuk membagikannya.'
          : 'Peramban menolak salin otomatis. Alamat di atas sudah dipilih, tinggal salin.'}</p>
      </div>}
    </div>
  );
}
