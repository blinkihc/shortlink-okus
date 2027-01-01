import { useRef, useEffect } from 'react';

// Ilustrasi Celah dari D4. Teks contoh tidak memakai masukan pengguna.
const path = 'M-1480 262' + 'q57.5-58 115 0t115 0'.repeat(6) +
  'C-78 240-26 230-4 176C18 122 56 118 68 176C78 226 82 283 124 262C146 250 170 200 206 160';
const sample = 'https://example.com/formulir/pendaftaran-lomba-mancing-danau-ranau/peserta-umum?sumber=whatsapp&kiriman=grup-warga&tahun=2027 ';

export function LinkArt({ busy = false }: { busy?: boolean }) {
  const text = useRef<SVGTextPathElement>(null);
  useEffect(() => {
    const el = text.current;
    if (!busy || !el) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const start = performance.now();
    let frame = 0;
    function pull(now: number) {
      if (!reduced.matches) el?.setAttribute('startOffset', String(-3000 + ((now - start) * .36) % 3000));
      frame = requestAnimationFrame(pull);
    }
    frame = requestAnimationFrame(pull);
    return () => { cancelAnimationFrame(frame); el.removeAttribute('startOffset'); };
  }, [busy]);

  return (
    <figure className="link-art">
      <figcaption>Contoh</figcaption>
      <svg viewBox="0 0 390 330" aria-label="Contoh alamat panjang menjadi osela.id/k7m3xq" role="img">
        <defs>
          <path id="long-path" d={path} />
        </defs>
        <g transform="translate(101.47 67.47) scale(8.21)" fill="none" stroke="currentColor" strokeWidth="4">
          <path transform="translate(-1.9 -1.9)" d="M18.72 5.28A9.5 9.5 0 0 0 5.28 18.72" />
          <path transform="translate(1.9 1.9)" d="M18.72 5.28A9.5 9.5 0 0 1 5.28 18.72" />
        </g>
        <text dy="5" fontSize="17" fontWeight="500" fill="currentColor">
          <textPath href="#long-path" ref={text}>{sample.repeat(6)}</textPath>
        </text>
        <path id="short-path" d="M222 144L262 104C276 90 290 84 310 84H384"
          fill="none" stroke="currentColor" strokeWidth="42" strokeLinecap="round" />
        <text dy="6" fontSize="19" fontWeight="700" fill="var(--on-action)">
          <textPath href="#short-path" startOffset="50%" textAnchor="middle">osela.id/k7m3xq</textPath>
        </text>
      </svg>
    </figure>
  );
}
