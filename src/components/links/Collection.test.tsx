import { afterEach, expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { useLinkStore } from '../../stores/useLinkStore';
import { LinksView } from './LinksView';

const state = useLinkStore.getInitialState();
const baseline = { ...state };
const example = { id: '1', shortSlug: 'menu', shortUrl: 'https://contoh.invalid/menu',
  originalUrl: 'https://tujuan.invalid/' + 'kopi'.repeat(80), category: 'Promo', clicks: 3, scans: 2 };
const render = () => renderToStaticMarkup(<LinksView onOpenQR={() => {}} />);
afterEach(() => { Object.assign(state, baseline); });

test('05-T1 memuat, kosong dan gagal tidak tertukar', () => {
  expect(render()).toContain('Memuat tautan');
  state.collectionReady = true;
  expect(render()).toContain('Buat tautan');
  state.loadFailed = true;
  expect(render()).toContain('Coba lagi');
  expect(render()).not.toMatch(/Buat tautan|0 tautan/);
});

test('05-T1 cari alamat pendek dan tujuan bersama kategori', () => {
  Object.assign(state, { collectionReady: true, links: [example], selectedCategory: 'Promo' });
  for (const q of [' KOPI ', 'contoh.invalid/menu', 'MenU']) {
    state.searchQuery = q;
    expect(render()).toContain(example.originalUrl);
  }
  state.selectedCategory = 'Kontak';
  expect(render()).toContain('Hapus filter');
  expect(render()).not.toContain(example.originalUrl);
});

test('05-T2 tautan terkunci, tindakan dan cadangan', () => {
  Object.assign(state, { collectionReady: true, links: [{ ...example, originalUrl: '', isProtected: true }] });
  const html = render();
  for (const label of ['Cadangan', 'Dilindungi PIN', 'Tujuan terkunci', 'Lainnya', 'Studio QR', 'Salin']) {
    expect(html).toContain(label);
  }
  expect(html).not.toContain(example.originalUrl);
  expect(html).not.toContain('Hapus tautan');
});
