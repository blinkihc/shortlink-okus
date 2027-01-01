import QRCode from 'qrcode';
import type { QrStudioConfig } from '../types';

export function getQRMatrix(text: string, ecLevel: QrStudioConfig['ecLevel'] = 'H'): number[][] {
  const { modules } = QRCode.create(text.trim(), { errorCorrectionLevel: ecLevel });
  return Array.from({ length: modules.size }, (_, row) =>
    Array.from({ length: modules.size }, (_, col) => Number(modules.get(row, col))));
}

// Satuan gambar adalah satu kotak QR. Sisakan empat kotak putih di setiap sisi.
const margin = 4;
const pixels = 32;
// Bentuk A · Celah dari public/favicon.svg, disematkan agar SVG mandiri.
const mark = 'M246.52 109.23A120 120 0 0 1 59.17 226.30 L90.72 181.24A65 65 0 0 0 192.20 117.83ZM29.70 196.83A120 120 0 0 1 146.77 9.48 L138.17 63.80A65 65 0 0 0 74.76 165.28ZM112 112L192 32A22.63 22.63 0 0 1 224 64L144 144A22.63 22.63 0 0 1 112 112Z';

function frameLabel(label: string, width: number, height: number) {
  const safe = label.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const font = Math.min(width * .08, width * .9 / Array.from(label).length);
  return `<rect y="${width}" width="${width}" height="${height}" fill="#18191C"/>
    <text x="${width / 2}" y="${width + height / 2 + font * .34}" text-anchor="middle"
      fill="#fff" font-family="Arial,sans-serif" font-size="${font}" font-weight="700">${safe}</text>`;
}

export function generateQRSvgString(text: string, config: QrStudioConfig): string {
  const matrix = getQRMatrix(text, config.ecLevel);
  const size = matrix.length;
  const width = size + margin * 2;
  const label = config.frameType === 'none' ? '' : config.frameText?.trim() || '';
  const strip = label ? Math.round(width * .195) : 0;
  const height = width + strip;
  const color = /^#[a-f0-9]{6}$/i.test(config.fgColor) ? config.fgColor : '#18191C';
  const rounded = config.moduleStyle !== 'chunky';
  const parts = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width*pixels}" height="${height*pixels}">
    <rect width="100%" height="100%" fill="#fff"/>
    <g transform="translate(${margin} ${margin})" fill="${color}">`];

  for (const [x, y] of [[0, 0], [size - 7, 0], [0, size - 7]]) {
    parts.push(`<g transform="translate(${x} ${y})">
      <rect width="7" height="7" rx="${rounded ? 1.6 : 0}"/>
      <rect x="1" y="1" width="5" height="5" rx="${rounded ? .8 : 0}" fill="#fff"/>
      <rect x="2" y="2" width="3" height="3" rx="${rounded ? .8 : 0}"/></g>`);
  }
  matrix.forEach((row, y) => row.forEach((dark, x) => {
    if (!dark || (y < 7 && (x < 7 || x >= size - 7)) || (x < 7 && y >= size - 7)) return;
    parts.push(config.moduleStyle === 'dot'
      ? `<circle cx="${x + .5}" cy="${y + .5}" r="0.58"/>`
      : `<rect x="${x}" y="${y}" width="1" height="1" rx="${rounded ? .32 : 0}"/>`);
  }));
  if (config.hasLogo) {
    const side = Math.min(5, size * .16);
    parts.push(`<g transform="translate(${(size - side) / 2} ${(size - side) / 2})">
      <rect x="-.5" y="-.5" width="${side+1}" height="${side+1}" rx="1" fill="white"/>
      <path transform="scale(${side / 256})" d="${mark}"/></g>`);
  }
  parts.push('</g>', label ? frameLabel(label, width, strip) : '', '</svg>');
  return parts.join('');
}

export function downloadQR(blob: Blob, format: 'png' | 'svg') {
  const link = document.createElement('a');
  link.download = 'osela-qr.' + format;
  link.href = URL.createObjectURL(blob);
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export async function makePng(image: HTMLImageElement) {
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Kanvas tidak tersedia');
  ctx.drawImage(image, 0, 0);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(), 'image/png');
  });
}
