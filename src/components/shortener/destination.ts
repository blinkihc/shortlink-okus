import type { LinkItem } from '../../types';
import { isValidUrl } from '../../utils/urlValidator';

// Batas POST /api/links tetap satu. Lama berlaku dibaca dari /api/settings.
export function guestActiveLink<T extends Pick<LinkItem, 'isActive' | 'expiresAt'>>(links: T[], now: number) {
  return links.find(item => item.isActive && (!item.expiresAt || Date.parse(item.expiresAt) > now));
}

export function checkDestination(value: string): { message: string; suggestion?: string } {
  const address = value.trim();
  if (!address) return { message: 'Isi alamat tujuan dulu.' };
  if (/^https?:\/\/[^/\s]/i.test(address) && isValidUrl(address)) return { message: '' };
  const suggestion = 'https://' + address;
  if (/^[^\s/:?#@]+\.[^\s/:?#@]+(?:[/?#]|$)/.test(address) && isValidUrl(suggestion)) {
    return { message: 'Alamatnya kurang https:// di depan.', suggestion };
  }
  return { message: 'Periksa alamat tujuan. Contohnya https://contoh.id/acara.' };
}
