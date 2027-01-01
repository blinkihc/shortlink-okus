import { expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProfileDashboard } from './ProfileDashboard';

test('PRD-01-T1 Profil menyediakan dua pilihan tema dan menandai pilihan awal', () => {
  const html = renderToStaticMarkup(<ProfileDashboard />);
  expect(html.includes('aria-label="Tampilan"')).toBe(true);
  expect(html).toMatch(/aria-pressed="true"[^>]*>[^]*?Terang<\/button>/);
  expect(html).toMatch(/aria-pressed="false"[^>]*>[^]*?Gelap<\/button>/);
});
