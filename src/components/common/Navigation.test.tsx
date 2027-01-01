import { expect, test } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';
import { APP_CONFIG } from '../../config/appConfig';
import { Navigation } from './Navigation';

test('PRD-01-T2 nama Osela dan lima tujuan utama dengan tepat satu pilihan', async () => {
  expect(APP_CONFIG.appName).toBe('Osela');
  expect(await Bun.file('index.html').text()).toContain('<title>Osela');
  const names = ['Beranda', 'Studio QR', 'Tautan', 'Analitik', 'Profil'];
  for (const [index, active] of (['home','qr','links','analytics','profile','admin-settings'] as const).entries()) {
    const html = renderToStaticMarkup(<Navigation active={active} onSelect={() => {}} />);
    const buttons = [...html.matchAll(/<button([^>]*)>.*?<span>([^<]*)<\/span><\/button>/g)];
    expect(buttons.map(match => match[2])).toEqual(names);
    expect(buttons.filter(match => match[1].includes('aria-current="page"')).map(m => m[2]))
      .toEqual([names[Math.min(index, 4)]]);
  }
});
