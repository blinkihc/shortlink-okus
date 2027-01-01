import { useEffect, useRef, useState } from 'react';
import { BrowserQRCodeReader } from '@zxing/library';
import { sessionGuard } from '../../stores/useAuthStore';
import { AccountDialog } from '../auth/AccountDialog';

interface QRScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanned: (resultText: string) => void;
}

export function QRScannerModal({ isOpen, onClose, onScanned }: QRScannerModalProps) {
  return isOpen ? <Scanner onClose={onClose} onScanned={onScanned} /> : null;
}

function Scanner({ onClose, onScanned }: Omit<QRScannerModalProps, 'isOpen'>) {
  const video = useRef<HTMLVideoElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const current = sessionGuard();
    const reader = new BrowserQRCodeReader();
    let closed = false;
    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } }, audio: false
        });
        // Dialog bisa sudah ditutup ketika pengguna menjawab permintaan izin.
        if (closed || !current() || !video.current) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        await reader.decodeFromStream(stream, video.current, result => {
          if (!closed && current() && result) onScanned(result.getText());
        });
        if (closed || !current()) reader.reset();
      } catch (reason) {
        reader.reset();
        if (closed || !current()) return;
        setError(reason instanceof Error && reason.name === 'NotAllowedError'
          ? 'Izin kamera ditolak. Izinkan akses kamera di pengaturan peramban, lalu coba lagi.'
          : 'Kamera belum tersedia. Periksa perangkat atau tutup aplikasi lain yang memakai kamera.');
      }
    }
    const timer = window.setTimeout(start, 0);
    return () => {
      closed = true;
      window.clearTimeout(timer);
      reader.reset();
    };
  }, [attempt, onScanned]);

  return <AccountDialog title="Pindai QR" onDismiss={onClose}>
    <video ref={video} className="qr-video" hidden={!!error} aria-label="Kamera pemindai" muted playsInline />
    {error ? <>
      <p className="account-error" role="alert">{error}</p>
      <button className="account-primary" onClick={() => {
        back.current?.focus();
        setError('');
        setAttempt(n => n + 1);
      }}>Coba lagi</button>
    </> : <p role="status">Arahkan kamera ke QR. Hasilnya akan muncul di editor tanpa membuka tautan.</p>}
    <button data-initial ref={back} className="account-soft" onClick={onClose}>Kembali ke editor</button>
  </AccountDialog>;
}
