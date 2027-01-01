import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, QrCode, ScanLine } from 'lucide-react';
import { useLinkStore } from '../../stores/useLinkStore';
import { useAdminStore } from '../../stores/useAdminStore';
import { downloadQR, generateQRSvgString, makePng } from '../../utils/qrGenerator';
import { calculateContrastAgainstWhite } from '../../utils/contrastChecker';
import { checkDestination } from '../shortener/destination';
import { sessionGuard } from '../../stores/useAuthStore';
import { QRScannerModal } from './QRScannerModal';
import './studio.css';

const palette = [
  ['#18191C', 'Arang'], ['#233E86', 'Biru tinta'], ['#1D5A45', 'Hijau daun'],
  ['#8C2F26', 'Merah bata'], ['#5F3B1F', 'Cokelat kopi'],
];
const shapes = [['chunky', 'Kotak'], ['squircle', 'Lembut'], ['dot', 'Titik']] as const;

export function QRStudioCanvas() {
  const { links, qrActiveUrl, qrPending, qrRestoreId, qrConfig, updateQrConfig, setQrActiveUrl } = useLinkStore();
  const { frames, fetchPublicFrames } = useAdminStore();
  const preview = useRef<HTMLImageElement>(null);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const applyScan = useCallback((text: string) => {
    setQrActiveUrl(text.trim());
    setIsScannerOpen(false);
  }, [setQrActiveUrl]);
  useEffect(() => { void fetchPublicFrames(); }, [fetchPublicFrames]);

  const expiresAt = links.find(link => link.shortUrl === qrActiveUrl)?.expiresAt;
  const paused = !!qrRestoreId || qrPending?.some(link => link.shortUrl === qrActiveUrl);
  const frame = frames.find(f => f.isActive && f.kode === qrConfig.frameType);
  const invalid = qrActiveUrl && checkDestination(qrActiveUrl).message;
  const svg = useMemo(() => {
    if (!qrActiveUrl || invalid) return '';
    try {
      return generateQRSvgString(qrActiveUrl, { ...qrConfig, frameText: frame?.teksCta ?? '' });
    } catch { return ''; }
  }, [qrActiveUrl, qrConfig, frame, invalid]);
  const error = invalid || (qrActiveUrl && !svg ? 'Alamat terlalu panjang. Gunakan tautan yang lebih pendek.' : '');
  const canExport = !!svg && !paused;
  const darkEnough = calculateContrastAgainstWhite(qrConfig.fgColor).ratio >= 4.5;

  async function download(format: 'png' | 'svg') {
    const image = preview.current;
    if (!canExport || !image) return;
    const current = sessionGuard();
    try {
      const file = format === 'png' ? await makePng(image) : new Blob([svg], { type: 'image/svg+xml' });
      // Pembuatan PNG dapat selesai setelah tautan dihapus atau pemeriksaan ulang dimulai.
      const state = useLinkStore.getState();
      if (!current() || image !== preview.current || state.qrActiveUrl !== qrActiveUrl ||
          state.qrRestoreId || state.qrPending?.some(link => link.shortUrl === qrActiveUrl)) return;
      downloadQR(file, format);
    } catch {
      if (current() && image === preview.current) {
        useLinkStore.getState().showToast('Unduhan gagal. Coba lagi atau pilih format lain.', false);
      }
    }
  }

  return <div className="qr-studio">
    <section className="qr-stage" aria-label="Pratinjau QR">
      <svg aria-hidden="true" className="qr-ring" viewBox="0 0 400 400" fill="none" strokeWidth="66">
        <path stroke="currentColor" d="M70 300A164 164 0 0 1 300 70"/>
        <path stroke="var(--ring-shadow)" d="M330 100A164 164 0 0 1 100 330"/>
      </svg>
      {svg ? <>
        <img ref={preview} key={svg} alt="Pratinjau QR" decoding="sync"
          src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)} />
        <p>{darkEnough ? 'Warna cukup gelap untuk dipindai' : 'Pilih warna yang lebih gelap'}</p>
      </> : <div className="qr-empty">
        <QrCode size={56} aria-hidden="true" />
        <span>{paused ? 'Memeriksa tautan…' : error ? 'Periksa alamat' : 'Isi alamat untuk melihat QR'}</span>
      </div>}
    </section>
    <div className="qr-scroll">
      <section className="qr-controls" aria-label="Editor QR">
        <header>
          <h1>Studio QR</h1>
          <button className="qr-scan" aria-haspopup="dialog" onClick={event => {
            // Dialog mengembalikan fokus sendiri saat ditutup, sebelum pengguna mulai mengetik.
            event.currentTarget.focus();
            setIsScannerOpen(true);
          }}><ScanLine size={22} />Pindai</button>
        </header>
        <div>
          <label htmlFor="qr-url">Isi QR</label>
          <input id="qr-url" type="url" placeholder="https://contoh.id/menu" value={qrActiveUrl}
            autoComplete="off" autoCapitalize="off" spellCheck={false} aria-invalid={!!error}
            aria-describedby={error ? 'qr-error' : undefined}
            onChange={e => setQrActiveUrl(e.target.value.trim())} />
          {error && <p id="qr-error" role="alert">{error}</p>}
        </div>
        <fieldset><legend>Warna</legend>
          <div className="qr-colors">{palette.map(([hex, name]) =>
            <button key={hex} className="qr-color" title={name} aria-label={name}
              aria-pressed={hex === qrConfig.fgColor} onClick={() => updateQrConfig({ fgColor: hex })}>
              <span style={{ backgroundColor: hex }} />
            </button>)}</div>
        </fieldset>
        <fieldset><legend>Bentuk titik</legend>
          <div className="qr-options qr-shapes">{shapes.map(([style, name]) =>
            <button key={style} aria-pressed={style === qrConfig.moduleStyle}
              onClick={() => updateQrConfig({ moduleStyle: style })}>
              <span aria-hidden="true" className={style} />{name}
            </button>)}</div>
        </fieldset>
        <fieldset><legend>Bingkai</legend>
          <div className="qr-options">
            <button aria-pressed={!frame} onClick={() => updateQrConfig({ frameType: 'none', frameText: '' })}>Tanpa bingkai</button>
            {frames.filter(f => f.isActive).map(f =>
              <button key={f.id} aria-pressed={frame?.id === f.id}
                onClick={() => updateQrConfig({ frameType: f.kode, frameText: f.teksCta })}>{f.teksCta}</button>)}
          </div>
        </fieldset>
        <button className="qr-logo" role="switch" aria-checked={qrConfig.hasLogo}
          onClick={() => updateQrConfig({ hasLogo: !qrConfig.hasLogo })}>Tanda Osela di tengah<span /></button>
        {expiresAt && Number.isFinite(Date.parse(expiresAt)) && (
          <p className="qr-expiry" role="status">Tautan sementara. QR ini berlaku sampai <time dateTime={expiresAt}>
            {new Date(expiresAt).toLocaleDateString('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' })}
          </time>.</p>
        )}
        {paused && <p role="status">Unduhan dijeda sampai tautan terverifikasi. Kami akan memeriksanya lagi secara otomatis.</p>}
        <div className="qr-options qr-download">
          <button disabled={!canExport} onClick={() => download('png')}><Download size={18} />Unduh PNG</button>
          <button disabled={!canExport} onClick={() => download('svg')}>Unduh SVG</button>
        </div>
      </section>
    </div>
    <QRScannerModal isOpen={isScannerOpen} onClose={() => setIsScannerOpen(false)} onScanned={applyScan} />
  </div>;
}
