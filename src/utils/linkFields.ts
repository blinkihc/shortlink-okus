import type { LinkItem, QrStudioConfig } from '../types';

// Data QR lama bisa berisi properti tambahan. Ambil hanya pengaturan tampilan.
export function qrFields(value: unknown): QrStudioConfig | undefined {
  if (!value || typeof value !== 'object') return;
  const qr = value as QrStudioConfig;
  const { id, linkId, moduleStyle, fgColor, bgColor, frameType, frameText, hasLogo, ecLevel } = qr;
  if (![moduleStyle, fgColor, bgColor, frameType, ecLevel].every(v => typeof v === 'string')
    || typeof hasLogo !== 'boolean') return;
  const text = (v?: string) => typeof v === 'string' ? v : undefined;
  return { id: text(id), linkId: text(linkId), moduleStyle, fgColor, bgColor, frameType,
    frameText: text(frameText), hasLogo, ecLevel };
}

export function canCacheLink(link: LinkItem): boolean {
  return !link.isProtected && !('pinCode' in link) && !('guestToken' in link);
}
