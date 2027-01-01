import { useState } from 'react';
import type { DayMetric } from '../../stores/useAnalyticsStore';

export function BarChart({ data }: { data: DayMetric[] }) {
  const [date, setDate] = useState<string>();
  const active = data.find(d => d.dateStr === date) ?? data[data.length - 1];
  const peak = Math.max(...data.map(d => Math.max(d.clicks, d.scans)));
  const step = Math.max(1, Math.ceil(peak / 4));
  const scale = step * 4;

  return <section className="weekly">
    <h2>7 hari terakhir</h2>
    {peak === 0 && <p>Tidak ada klik atau pindaian dalam 7 hari terakhir.</p>}
    <div className="chart-caption" aria-live="polite">
      <time dateTime={active.dateStr}>{active.day}, {new Date(active.dateStr).toLocaleDateString('id-ID',
        { day: 'numeric', month: 'short', timeZone: 'UTC' })}</time>
      <span>{active.clicks} klik</span><span>{active.scans} pindai</span>
    </div>
    <div className="plot" role="group" aria-label="Klik di kiri dan pindai di kanan">
      <div className="scale" aria-hidden>{[4,3,2,1,0].map(n => <span key={n}>{step*n}</span>)}</div>
      <div className="columns">
        {data.map((d,i) => <button key={d.dateStr} aria-pressed={d === active}
          aria-label={d.day + ', ' + d.clicks + ' klik, ' + d.scans + ' pindai'}
          onClick={() => setDate(d.dateStr)}
          onKeyDown={e => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            e.preventDefault();
            const next = (i + (e.key === 'ArrowRight' ? 1 : -1) + data.length) % data.length;
            setDate(data[next].dateStr);
            (e.currentTarget.parentElement!.children[next] as HTMLButtonElement).focus();
          }}>
          <b><i style={{height: (d.clicks / scale * 100) + '%'}} />
          <i style={{height: (d.scans / scale * 100) + '%'}} /></b>
          <span>{d.day}</span>
        </button>)}
      </div>
    </div>
    <details>
      <summary>Angka per hari</summary>
      <table aria-label="Kunjungan tujuh hari terakhir">
        <thead><tr><th>Hari</th><th>Klik</th><th>Pindai</th></tr></thead>
        <tbody>{data.map(d => <tr key={d.dateStr}><th scope="row">{d.day}</th><td>{d.clicks}</td><td>{d.scans}</td></tr>)}</tbody>
      </table>
    </details>
  </section>;
}
