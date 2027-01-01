import { useEffect, useRef } from 'react';
import { Check, X } from 'lucide-react';
import QRCode from 'qrcode';
import type { LinkItem } from '../../types';
import { LinkActions } from './LinkActions';

interface ResultCardProps {
  link: LinkItem;
  fresh: boolean;
  onClose?: () => void;
  onOpenQR: (url: string) => void;
}

function reveal(node: HTMLElement) {
  const panel = node.closest('main');
  if (!panel) return;
  node.focus({ preventScroll: true });
  const start = panel.scrollTop;
  const box = panel.getBoundingClientRect();
  const rect = node.getBoundingClientRect();
  const distance = Math.min(rect.top - box.top - 18, Math.max(0, rect.bottom - box.bottom + 18));
  if (!distance) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    panel.scrollTop += distance;
    return;
  }
  let frame: number;
  const t0 = performance.now();
  const stop = () => {
    cancelAnimationFrame(frame);
    for (const event of events) panel.removeEventListener(event, stop);
  };
  const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
  for (const event of events) panel.addEventListener(event, stop, { passive: true });
  function step(t: number) {
    const progress = Math.min(1, (t - t0) / 220);
    panel!.scrollTop = start + distance * (1 - (1 - progress) ** 3);
    if (progress < 1) frame = requestAnimationFrame(step);
    else stop();
  }
  frame = requestAnimationFrame(step);
  return stop;
}

export function ResultCard({ link, fresh, onOpenQR, onClose }: ResultCardProps) {
  const card = useRef<HTMLElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (fresh && card.current) return reveal(card.current);
  }, [fresh]);
  useEffect(() => {
    const canvas = preview.current!;
    const frame = requestAnimationFrame(() => {
      QRCode.toCanvas(canvas, link.shortUrl, { margin: 4, width: 368 }).catch(() => { canvas.hidden = true; });
    });
    return () => cancelAnimationFrame(frame);
  }, [link.shortUrl]);
  return (
    <section className="home-result" ref={card} tabIndex={-1} aria-labelledby="result-title">
      <div>
        {fresh && onClose && <button type="button" className="close-result" aria-label="Tutup hasil" onClick={onClose}>
          <X aria-hidden="true" size={22} />
        </button>}
        <p className="result-label" role="status"><Check size={18} aria-hidden="true" />
          {fresh ? 'Tautan siap' : 'Tautan aktifmu'}</p>
        <h2 id="result-title">{link.shortUrl.replace(/^https?:\/\//, '')}</h2>
        <p className="original-url" title={link.originalUrl}>{link.originalUrl}</p>
        <p>{link.expiresAt ? <>Berlaku sampai <time dateTime={link.expiresAt}>
          {new Date(link.expiresAt).toLocaleDateString('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' })}
        </time></> : 'Tanpa batas waktu'}</p>
        <LinkActions url={link.shortUrl} onOpenQR={onOpenQR} />
      </div>
      <canvas role="img" aria-label={'Kode QR untuk ' + link.shortUrl} ref={preview} />
    </section>
  );
}
