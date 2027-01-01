import { afterEach, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { useAdminStore } from '../../stores/useAdminStore';
import { useLinkStore } from '../../stores/useLinkStore';
import { generateQRSvgString } from '../../utils/qrGenerator';
import { QRStudioCanvas } from './QRStudioCanvas';
import { QRScannerModal } from './QRScannerModal';

const target = 'https://contoh.invalid/kopi';
const config = useLinkStore.getInitialState().qrConfig;
const admin = useAdminStore.getInitialState();
const links = useLinkStore.getInitialState();
const baseline = { ...links };
const originalFrames = admin.frames;
const render = () => renderToStaticMarkup(<QRStudioCanvas />);
afterEach(() => {
  admin.frames = originalFrames;
  Object.assign(links, baseline);
});

test('04-T1 lima warna, tiga bentuk, logo dan hanya bingkai aktif', () => {
  links.qrActiveUrl = target;
  const frame = { id: '1', nama: 'Menu', kode: 'menu', teksCta: 'MENU', isActive: true, createdAt: '' };
  admin.frames = [frame, { ...frame, kode: 'lama', isActive: false, teksCta: 'LAMA' }];
  const html = render();
  expect(html.match(/class="qr-color"/g)).toHaveLength(5);
  for (const name of ['Kotak', 'Lembut', 'Titik', 'MENU', 'Tanpa bingkai', 'Tanda Osela di tengah']) expect(html).toContain(name);
  expect(html).not.toContain('LAMA');
  expect(html).toContain('Pratinjau QR');
});

test('04-T1 pratinjau memakai tanda Celah, teks aman dan pola terpilih', () => {
  const options = { ...config, frameType: 'menu', frameText: 'A & B <tes>', hasLogo: true };
  const svg = generateQRSvgString(target, { ...options, moduleStyle: 'dot' });
  expect(svg).toContain('M246.52');
  expect(svg).toContain('A &amp; B &lt;tes&gt;');
  expect(svg).toContain('r="0.58"');
  const plain = generateQRSvgString(target, { ...options, frameType: 'none', hasLogo: false, moduleStyle: 'chunky' });
  expect(plain).not.toContain('M246.52');
  expect(plain).not.toContain('<text');
  expect(plain).not.toContain('<circle');
});

test('04-T2 tanggal hanya pada tautan sementara yang sesuai', () => {
  const temporary = { id: 'contoh', shortUrl: target, expiresAt: '2030-01-10T18:00:00Z' };
  const permanent = { id: 'tetap', shortUrl: target + '-tetap' };
  links.links = [temporary, permanent] as typeof links.links;
  links.qrActiveUrl = target;
  expect(render()).toContain('11 Januari 2030');
  for (const url of [permanent.shortUrl, 'https://lain.invalid']) {
    links.qrActiveUrl = url;
    expect(render()).not.toContain('<time');
  }
});

test('04-T2 blokir dua unduhan selama verifikasi, alamat rusak atau terlalu panjang', () => {
  links.qrActiveUrl = target;
  links.qrPending = [{ id: 'a', shortUrl: target }];
  expect(render().match(/<button[^>]+disabled/g)).toHaveLength(2);
  links.qrPending = null;
  expect(render()).not.toContain('disabled');
  for (const url of ['bukan-alamat', target + 'a'.repeat(3000)]) {
    links.qrActiveUrl = url;
    const html = render();
    expect(html).toContain('role="alert"');
    expect(html).not.toContain('<img');
    expect(html.match(/<button[^>]+disabled/g)).toHaveLength(2);
  }
});

test('04-T3 dialog pemindai punya judul, jalan kembali dan video tanpa suara', () => {
  const html = renderToStaticMarkup(<QRScannerModal isOpen onClose={() => {}} onScanned={() => {}} />);
  expect(html).toContain('<dialog');
  expect(html).toContain('aria-labelledby');
  expect(html).toContain('Kembali ke editor');
  expect(html).toContain('muted');
  expect(render()).not.toContain('<video');
});
