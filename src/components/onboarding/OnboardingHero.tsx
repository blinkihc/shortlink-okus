import { useLayoutEffect, useRef } from 'react';
import { Link, QrCode, BarChart3, X } from 'lucide-react';

const steps = [
  [Link, 'Ringkas tautan', 'Tempel alamat tujuan di Beranda dan pilih Pendekkan. Masuk untuk memakai alias, PIN, kategori, atau penanda kampanye.'],
  [QrCode, 'Bagikan hasil', 'Salin tautan atau buka Studio QR. Pilih tampilan kode, lalu unduh PNG atau SVG.'],
  [BarChart3, 'Lihat aktivitas', 'Setelah masuk, buka Analitik untuk melihat klik dan pemindaian QR.'],
] as const;

export function OnboardingHero({ onComplete }: { onComplete: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog className="guide" ref={dialog} aria-labelledby="guide-title" onCancel={onComplete}>
      <button aria-label="Tutup panduan" type="button" onClick={onComplete}><X /></button>
      <h2 id="guide-title">Panduan Osela</h2>
      <ol>{steps.map(([Icon, title, details]) => (
        <li key={title}><Icon aria-hidden="true" /><div><strong>{title}</strong><p>{details}</p></div></li>
      ))}</ol>
      <button className="home-primary" type="button" onClick={onComplete}>Selesai</button>
    </dialog>
  );
}
