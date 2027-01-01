import { afterAll, describe, expect, it, setSystemTime } from 'bun:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ClickEvent } from '../types';
import { BarChart } from '../components/analytics/BarChart';
import { useAnalyticsStore } from './useAnalyticsStore';

// Uji batas hari WIB untuk grafik 7 hari. Waktu dibekukan, data fiktif.
const realNow = Date.now();

function event(id: string, iso: string, scan = false): ClickEvent {
  return { id, linkId: 'f1-link', timestamp: iso, referrer: 'Browser Langsung', os: 'Desktop', isQrScan: scan };
}

function statsAt(nowIso: string, events: ClickEvent[]) {
  setSystemTime(new Date(nowIso));
  useAnalyticsStore.setState({ events, status: 'ready' });
  return useAnalyticsStore.getState().getDailyStats(7);
}

const day = (days: ReturnType<typeof statsAt>, dateStr: string) => {
  const found = days.find(d => d.dateStr === dateStr);
  if (!found) throw new Error('Tanggal tidak ada di jendela: ' + dateStr);
  return found;
};

// Enam kejadian di sekitar empat batas, termasuk 1 ms sebelum/sesudahnya.
const aroundBoundaries = [
  event('b-2359-998', '2027-01-06T16:59:59.998Z'),        // 6 Jan 23.59.59.998 WIB
  event('b-2359-999', '2027-01-06T16:59:59.999Z'),        // 6 Jan 23.59.59.999 WIB
  event('b-0000-000', '2027-01-06T17:00:00.000Z', true),  // 7 Jan 00.00.00.000 WIB
  event('b-0000-001', '2027-01-06T17:00:00.001Z', true),  // 7 Jan 00.00.00.001 WIB
  event('b-0659-999', '2027-01-06T23:59:59.999Z'),        // 7 Jan 06.59.59.999 WIB
  event('b-0700-000', '2027-01-07T00:00:00.000Z'),        // 7 Jan 07.00.00.000 WIB
];

// Pembanding independen: kalender Asia/Jakarta, bukan aritmetika +7 jam.
const jakartaDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit'
});
const jakartaKey = (iso: string) => {
  const parts = jakartaDate.formatToParts(new Date(iso));
  const get = (t: string) => parts.find(p => p.type === t)!.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
};

afterAll(() => setSystemTime(new Date(realNow)));

describe('F1 batas hari WIB', () => {
  it('23.59.59.999 WIB masih tanggal 6 Januari', () => {
    const days = statsAt('2027-01-06T16:59:59.999Z', aroundBoundaries);
    expect(days).toHaveLength(7);
    expect(days[0].dateStr).toBe('2026-12-31');
    expect(days[6].dateStr).toBe('2027-01-06');
    expect(day(days, '2027-01-06')).toMatchObject({ day: 'Rab', clicks: 2, scans: 0 });
    expect(days.some(d => d.dateStr === '2027-01-07')).toBe(false);
    expect(days.reduce((n, d) => n + d.clicks + d.scans, 0)).toBe(2);
  });

  it('00.00.00.000 WIB langsung menjadi tanggal 7 Januari', () => {
    const days = statsAt('2027-01-06T17:00:00.000Z', aroundBoundaries);
    expect(days[0].dateStr).toBe('2027-01-01');
    expect(days[6].dateStr).toBe('2027-01-07');
    expect(day(days, '2027-01-06')).toMatchObject({ clicks: 2, scans: 0 });
    expect(day(days, '2027-01-07')).toMatchObject({ clicks: 2, scans: 2 });
    const total = days.reduce((n, d) => n + d.clicks + d.scans, 0);
    expect(total).toBe(6);
  });

  it('06.59.59.999 WIB tetap tanggal 7 Januari', () => {
    const days = statsAt('2027-01-06T23:59:59.999Z', aroundBoundaries);
    expect(days[6].dateStr).toBe('2027-01-07');
    expect(day(days, '2027-01-06')).toMatchObject({ clicks: 2, scans: 0 });
    expect(day(days, '2027-01-07')).toMatchObject({ clicks: 2, scans: 2 });
  });

  it('07.00.00.000 WIB tetap tanggal 7 Januari', () => {
    const days = statsAt('2027-01-07T00:00:00.000Z', aroundBoundaries);
    expect(days[6].dateStr).toBe('2027-01-07');
    expect(day(days, '2027-01-06')).toMatchObject({ clicks: 2, scans: 0 });
    expect(day(days, '2027-01-07')).toMatchObject({ clicks: 2, scans: 2 });
  });

  it('pergantian bulan 31 Januari ke 1 Februari', () => {
    const events = [
      event('m-31-2359', '2027-01-31T16:59:59.999Z'),        // 31 Jan 23.59.59.999 WIB
      event('m-01-0000', '2027-01-31T17:00:00.000Z', true),  // 1 Feb 00.00.00.000 WIB
      event('m-31-2300', '2027-01-31T16:00:00.000Z'),        // 31 Jan 23.00 WIB
    ];
    const before = statsAt('2027-01-31T17:00:00.000Z', events);
    expect(before[6].dateStr).toBe('2027-02-01');
    expect(before[0].dateStr).toBe('2027-01-26');
    expect(day(before, '2027-01-26')).toMatchObject({ clicks: 0, scans: 0 });
    expect(day(before, '2027-01-31')).toMatchObject({ day: 'Min', clicks: 2, scans: 0 });
    expect(day(before, '2027-02-01')).toMatchObject({ day: 'Sen', clicks: 0, scans: 1 });
  });

  it('jendela 7 hari berakhir di tanggal WIB berjalan', () => {
    const days = statsAt('2027-01-06T17:00:00.000Z', []);
    expect(days.map(d => d.dateStr)).toEqual([
      '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04',
      '2027-01-05', '2027-01-06', '2027-01-07',
    ]);
    expect(days.map(d => d.day)).toEqual(['Jum', 'Sab', 'Min', 'Sen', 'Sel', 'Rab', 'Kam']);
    expect(days.every(d => d.clicks === 0 && d.scans === 0)).toBe(true);
  });

  it('grafik dan tabel menampilkan batas 00.00 WIB dengan label benar', () => {
    const days = statsAt('2027-01-06T17:00:00.000Z', aroundBoundaries);
    const html = renderToStaticMarkup(createElement(BarChart, { data: days }));
    expect(html).toContain('7 hari terakhir');
    expect(html).toContain('aria-label="Rab, 2 klik, 0 pindai"');
    expect(html).toContain('aria-label="Kam, 2 klik, 2 pindai"');
    expect(html).toContain('<th scope="row">Rab</th><td>2</td><td>0</td>');
    expect(html).toContain('<th scope="row">Kam</th><td>2</td><td>2</td>');
    expect(html).toContain('7 Jan');
    expect(html.match(/<th scope="row">/g)).toHaveLength(7);
  });

  it('kejadian di luar jendela tidak dihitung', () => {
    const days = statsAt('2027-01-07T00:00:00.000Z', [
      event('old', '2026-12-20T00:00:00.000Z'),
      event('recent', '2027-01-03T00:00:00.000Z', true),
    ]);
    const total = days.reduce((n, d) => n + d.clicks + d.scans, 0);
    expect(total).toBe(1);
    expect(day(days, '2027-01-03')).toMatchObject({ scans: 1 });
  });

  it('cocok dengan kalender Asia/Jakarta pada sekitar 750 titik waktu', () => {
    const start = Date.parse('2027-01-02T17:00:00.000Z'); // 3 Jan 00.00 WIB
    const end = Date.parse('2027-01-08T16:59:59.999Z');   // 8 Jan 23.59.59.999 WIB
    const events: ClickEvent[] = [];
    const expected = new Map<string, { clicks: number; scans: number }>();
    let i = 0;
    for (let t = start; t <= end; t += 11 * 60 * 1000 + 13) {
      const iso = new Date(t).toISOString();
      const key = jakartaKey(iso);
      const bucket = expected.get(key) ?? { clicks: 0, scans: 0 };
      if (i % 3 === 0) bucket.scans++; else bucket.clicks++;
      expected.set(key, bucket);
      events.push(event('grid-' + i, iso, i % 3 === 0));
      i++;
    }
    for (const iso of [
      '2027-01-06T16:59:59.999Z', '2027-01-06T17:00:00.000Z',
      '2027-01-06T23:59:59.999Z', '2027-01-07T00:00:00.000Z',
    ]) {
      const key = jakartaKey(iso);
      const bucket = expected.get(key) ?? { clicks: 0, scans: 0 };
      bucket.clicks++;
      expected.set(key, bucket);
      events.push(event('edge-' + iso, iso));
      i++;
    }
    expect(i).toBeGreaterThan(700);

    const days = statsAt('2027-01-09T00:00:00.000Z', events);
    expect(days.map(d => d.dateStr)).toEqual([
      '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06',
      '2027-01-07', '2027-01-08', '2027-01-09',
    ]);
    for (const d of days) {
      expect({ date: d.dateStr, clicks: d.clicks, scans: d.scans }).toEqual({
        date: d.dateStr,
        ...(expected.get(d.dateStr) ?? { clicks: 0, scans: 0 }),
      });
    }
    expect(day(days, '2027-01-09')).toMatchObject({ clicks: 0, scans: 0 });
  });
});
