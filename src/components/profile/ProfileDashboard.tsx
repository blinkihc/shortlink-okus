import { ChevronRight, Download, HelpCircle, LogOut, Settings, User } from 'lucide-react';
import { APP_CONFIG } from '../../config/appConfig';
import { useAuthStore } from '../../stores/useAuthStore';
import { useLinkStore } from '../../stores/useLinkStore';
import { useAdminStore } from '../../stores/useAdminStore';
import { useThemeStore } from '../../stores/useThemeStore';
import './profile.css';

interface ProfileDashboardProps {
  onOpenInstallModal?: () => void;
  onOpenOnboarding?: () => void;
}

function LinkCount() {
  const { links, collectionReady, loadFailed } = useLinkStore();
  if (loadFailed) return <p>Jumlah tautan belum bisa dimuat.</p>;
  if (!collectionReady) return <p>Memuat jumlah tautan…</p>;
  if (!links.length) return <p>Belum ada tautan.</p>;
  const clicks = links.reduce((sum, link) => sum + link.clicks, 0);
  const scans = links.reduce((sum, link) => sum + link.scans, 0);
  return <p>{links.length.toLocaleString('id-ID')} tautan · {clicks.toLocaleString('id-ID')} klik · {scans.toLocaleString('id-ID')} pindai</p>;
}

export function ProfileDashboard({ onOpenInstallModal, onOpenOnboarding }: ProfileDashboardProps) {
  const { user, mustSetPassword, openAuthModal, openLogoutConfirm } = useAuthStore();
  const setActiveTab = useLinkStore(s => s.setActiveTab);
  const { guestLinkExpiryDays, expiryStatus } = useAdminStore();
  const { theme, setTheme } = useThemeStore();
  const admin = user?.role === 'admin' && !mustSetPassword;
  const initials = user?.name.trim().split(/\s+/).slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase();

  return <div id="profile-dashboard-view">
    <div className="profile-field">
      <h1>Profil</h1>
      <div className="profile-ring" aria-hidden="true">
        <svg viewBox="0 0 200 200" fill="none" strokeWidth="32">
          <circle cx="100" cy="100" r="84" stroke="currentColor" strokeDasharray="444 90" transform="rotate(-18 100 100)" />
          <path d="M144 56l26-26" stroke="currentColor" />
        </svg>
        {user ? initials || 'U' : <User />}
      </div>
      {user ? <>
        <div className="profile-person">
          <h2>{user.name}</h2>
          <p>{user.email}</p>
          <p>{admin ? 'Admin' : 'Member'}</p>
        </div>
        <div className="profile-count" aria-live="polite">
          <LinkCount />
          {admin ? <p>Dari semua pengguna.</p> : <p>Tautan yang dibuat dengan akun ini tidak punya batas waktu.</p>}
        </div>
      </> : <>
        <div className="profile-person">
          <p>Kamu memakai Osela sebagai tamu.</p>
          <p>Maksimal 1 tautan aktif{expiryStatus === 'ready' && ' · Berlaku ' + guestLinkExpiryDays + ' hari'}</p>
        </div>
        <button className="account-primary" onClick={() => openAuthModal('login')}>Masuk</button>
      </>}
    </div>
    <div className="profile-settings">
      <div className="profile-menu">
        {admin && <button type="button" className="admin-link" onClick={() => setActiveTab('admin-settings')}>
          <Settings /><span>Pengaturan admin<small>Masa tautan tamu, kategori, bingkai QR</small></span><ChevronRight />
        </button>}
        <button type="button" onClick={onOpenOnboarding}>
          <HelpCircle /><span>Panduan<small>Cara pakai dalam tiga langkah</small></span><ChevronRight />
        </button>
        <button type="button" onClick={onOpenInstallModal}>
          <Download /><span>Pasang aplikasi<small>Buka Osela dari layar utama</small></span><ChevronRight />
        </button>
      </div>
      <div>
        <section className="theme-picker" aria-label="Tampilan">
          <h3>Tampilan</h3>
          <div role="group" aria-label="Tema">
            <button type="button" aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>Terang</button>
            <button type="button" aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>Gelap</button>
          </div>
        </section>
        {user && <button className="account-soft sign-out" onClick={openLogoutConfirm}><LogOut size={20} />Keluar</button>}
      </div>
    </div>
    <footer>Osela · <strong>{APP_CONFIG.defaultDomain}</strong></footer>
  </div>;
}
