import { useEffect } from 'react';
import { ChartColumn, LockKeyhole, RotateCw } from 'lucide-react';
import { useAnalyticsStore } from '../../stores/useAnalyticsStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useLinkStore } from '../../stores/useLinkStore';
import { BarChart } from './BarChart';
import './analytics.css';

type Row = { label: string; count: number; percentage: number };

function Breakdown({ title, rows }: { title: string; rows: Row[] }) {
  return <section>
    <h2>{title}</h2>
    <p>Sejak awal</p>
    <dl>{rows.sort((a,b) => b.count - a.count).map(row =>
      <div className="metric" key={row.label}>
        <dt>{row.label}</dt><dd>{row.count}</dd><dd>{row.percentage}%</dd>
      </div>)}</dl>
  </section>;
}

function Overview() {
  const { getDailyStats, getReferrerBreakdown, getOsBreakdown, getTotalMetrics } = useAnalyticsStore();
  const { totalClicks, totalScans, totalAll } = getTotalMetrics();
  const admin = useAuthStore(s => s.user?.role === 'admin');
  const os = getOsBreakdown();
  return <>
    <div className="insight-field">
      <div>
        <p className="scope">{admin ? 'Dari tautan semua pengguna' : 'Dari semua tautanmu'}, sejak awal.</p>
        <div className="totals">
          <p><b>{totalClicks}</b> klik</p>
          <p><b>{totalScans}</b> pindai</p>
        </div>
        <span className="session-count">{totalAll} Sesi Terdata</span>
      </div>
      <svg className="data-ring" viewBox="0 0 176 176" aria-hidden="true">
        <circle cx="88" cy="88" r="77" stroke="var(--scan)" />
        {totalClicks > 0 && <circle cx="88" cy="88" r="77" pathLength={totalAll}
          stroke="var(--action)" strokeDasharray={totalClicks + ' ' + totalScans} transform="rotate(-90 88 88)" />}
      </svg>
    </div>
    <BarChart data={getDailyStats(7)} />
    <div className="breakdowns">
      <Breakdown title="Asal kunjungan" rows={getReferrerBreakdown().map(row => ({...row, label: row.referrer}))} />
      <Breakdown title="Perangkat" rows={[
        { label: 'Android', count: os.android, percentage: os.androidPct },
        { label: 'iOS', count: os.ios, percentage: os.iosPct },
        { label: 'Laptop dan komputer', count: os.desktop, percentage: Math.round(os.desktop / os.total * 100) }
      ]} />
    </div>
  </>;
}

export function AnalyticsView() {
  const { events, isLoading, status, initializeAnalytics } = useAnalyticsStore();
  const { user, openAuthModal } = useAuthStore();
  const setActiveTab = useLinkStore(s => s.setActiveTab);
  useEffect(() => { if (user) void initializeAnalytics(); }, [user, initializeAnalytics]);
  const waiting = isLoading || status === 'idle';
  return <section className="insights">
    <div className="insight-top">
      <h1>Analitik</h1>
      {user && <button className="reload-data" aria-disabled={waiting} onClick={() => initializeAnalytics()}>
        <RotateCw size={18} />{waiting ? 'Memuat…' : status === 'failed' ? 'Coba lagi' : 'Segarkan'}
      </button>}
    </div>
    {!user ? <div className="collection-state">
      <LockKeyhole /><h2>Masuk untuk melihat analitik</h2>
      <p>Lihat klik dan pindaian QR dari tautanmu.</p>
      <button className="account-primary" onClick={() => openAuthModal('login')}>Masuk</button>
    </div> : <>
      {waiting ? <p role="status" className="insight-note">{events.length ? 'Memperbarui angka…' : 'Memuat angka…'}</p>
        : status === 'failed' && <p role="alert" className="insight-note">Angka belum bisa dimuat. {events.length ? 'Angka terakhir masih ditampilkan.' : 'Coba lagi saat tersambung.'}</p>}
      {events.length > 0 ? <Overview /> : !waiting && status === 'ready' && <div className="collection-state">
        <ChartColumn /><h2>Belum ada kunjungan.</h2>
        <p>Klik dan pindaian muncul di sini setelah tautanmu dibuka orang.</p>
        <button className="account-primary" onClick={() => setActiveTab('home')}>Buat tautan</button>
      </div>}
    </>}
  </section>;
}
