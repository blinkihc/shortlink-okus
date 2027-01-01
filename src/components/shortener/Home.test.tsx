import { expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { ShortenerCard } from './ShortenerCard';
import { OnboardingHero } from '../onboarding/OnboardingHero';
import { GuestLimit } from './GuestLimit';
import { guestActiveLink, checkDestination } from './destination';
import { ResultCard } from './ResultCard';
import { useLinkStore } from '../../stores/useLinkStore';

test('02-T1 formulir memiliki judul dan label, panduan tersedia terpisah', () => {
  const html = renderToStaticMarkup(<ShortenerCard onCreated={() => {}} />);
  expect(html.includes('Ringkas tautanmu.')).toBe(true);
  expect(html).toContain('for="destination"');
  expect(html).not.toContain('Panduan Osela');
  expect(renderToStaticMarkup(<OnboardingHero onComplete={() => {}} />)).toContain('Panduan Osela');
});

test('02-T2 kuota mengikuti masa aktif dari server dan hanya menghitung tautan aktif', () => {
  const active = { isActive: true, expiresAt: '2027-01-03T00:00:00Z' };
  const now = Date.parse('2027-01-02T00:00:00Z');
  expect(guestActiveLink([{ ...active, isActive: false }, active], now)).toBe(active);
  expect(guestActiveLink([active], Date.parse(active.expiresAt))).toBeUndefined();
  const render = (full: boolean) => renderToStaticMarkup(<GuestLimit full={full} days={9} onLogin={() => {}} />);
  expect(render(false)).toContain('Maksimal 1 tautan aktif · Berlaku 9 hari');
  expect(render(true)).toContain('Masuk untuk lanjut');
  expect(render(true)).not.toContain('submit');
  const fresh = renderToStaticMarkup(<ShortenerCard guestFull fresh onCreated={() => {}} />);
  expect(fresh).toContain('Alamat tujuan');
  expect(fresh).toContain('Masuk untuk lanjut');
  expect(fresh).not.toContain('type="submit"');
});

test('02-T3 tawarkan koreksi skema tanpa mengirim URL atau mengubah pilihannya', () => {
  expect(checkDestination('contoh.id/a?b=c').suggestion).toBe('https://contoh.id/a?b=c');
  expect(checkDestination('https://contoh.id/').message).toBe('');
  expect(checkDestination('javascript:alert(1)').suggestion).toBeUndefined();
  for (const value of ['', 'bad url', 'ftp://contoh.id', 'https:contoh.id']) {
    expect(checkDestination(value).message.length).toBeGreaterThan(0);
  }
  const html = renderToStaticMarkup(<ShortenerCard onCreated={() => {}} />);
  expect(html).toContain('Opsi lanjutan');
  expect(html).toContain('aria-expanded="false"');
});

test('02-T4 hasil dengan alamat server, masa aktif, salin, bagikan dan QR', () => {
  const link = {
    id: 'test', shortSlug: 'agenda', shortUrl: 'https://example.org/agenda',
    originalUrl: 'https://example.com/dummy', expiresAt: '2027-01-12T08:00:00Z',
    isActive: true, isPinned: false, category: 'Promo', clicks: 0, scans: 0,
    createdAt: '', updatedAt: '',
  };
  const html = renderToStaticMarkup(<ResultCard link={link} fresh onOpenQR={() => {}} />);
  for (const label of ['example.org/agenda', '12 Januari 2027', 'Salin', 'Bagikan', 'Studio QR']) {
    expect(html).toContain(label);
  }
  expect(html).not.toContain('Tersalin');
});

test('02-T4 kunci permintaan ganda juga berlaku ketika formulir dipasang ulang', async () => {
  useLinkStore.setState({ creating: true });
  try {
    await expect(useLinkStore.getState().addLink({
      originalUrl: 'https://example.com', shortSlug: 'acara', category: 'Promo',
    })).rejects.toThrow('Sedang memendekkan');
  } finally {
    useLinkStore.setState({ creating: false });
  }
});
