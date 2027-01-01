import { expect, test, spyOn } from 'bun:test';
import { useAnalyticsStore } from '../../stores/useAnalyticsStore';
import { renderToStaticMarkup } from 'react-dom/server';
import { AnalyticsView } from './AnalyticsView';
import { BarChart } from './BarChart';

test('05-T3 tamu hanya mendapat ajakan masuk', () => {
  const html = renderToStaticMarkup(<AnalyticsView />);
  expect(html).toContain('>Masuk<');
  expect(html).not.toMatch(/Sesi Terdata|Segarkan|<table/);
});

test('05-T3 tujuh pasangan statis, hari terakhir dan tabel', () => {
  const data = ['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map((day, i) =>
    ({ day, dateStr: '2026-12-' + (14+i), clicks: i, scans: 6-i }));
  const html = renderToStaticMarkup(<BarChart data={data} />);
  expect(html.match(/<button/g)).toHaveLength(7);
  expect(html).toContain('Angka per hari');
  expect(html).toContain('aria-pressed="true" aria-label="Min, 6 klik, 0 pindai"');
  for (const d of data) expect(html).toContain(d.day + '</th><td>' + d.clicks + '</td><td>' + d.scans + '</td>');
  const quiet = renderToStaticMarkup(<BarChart data={data.map(d => ({...d, clicks: 0, scans: 0}))} />);
  expect(quiet).toContain('Tidak ada klik atau pindaian');
});

test('05-T3 saat gagal segarkan, pertahankan data terakhir sampai pulih', async () => {
  const initial = useAnalyticsStore.getState();
  const mock = spyOn(globalThis, 'fetch');
  try {
    mock.mockResolvedValueOnce(Response.json({ success: true, data: [{ id: 'a' }] }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ success: true, data: [] }));
    await initial.initializeAnalytics();
    await initial.initializeAnalytics();
    expect(useAnalyticsStore.getState()).toMatchObject({ status: 'failed', isLoading: false, events: [{ id: 'a' }] });
    await initial.initializeAnalytics();
    expect(useAnalyticsStore.getState()).toMatchObject({ status: 'ready', events: [] });
  } finally {
    mock.mockRestore();
    useAnalyticsStore.setState(initial, true);
  }
});
