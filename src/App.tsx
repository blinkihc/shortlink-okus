import { useState, useEffect, useLayoutEffect } from 'react';
import { Check, AlertCircle } from 'lucide-react';
import { Navigation } from './components/common/Navigation';
import { clearQrMarker, readQrMarker, useLinkStore, watchLinkDeletions } from './stores/useLinkStore';
import { useThemeStore } from './stores/useThemeStore';
import { useAuthStore, watchSessionExpiry } from './stores/useAuthStore';
import './components/shortener/home.css';
import { guestActiveLink } from './components/shortener/destination';
import { LinkArt } from './components/shortener/LinkArt';
import { ShortenerCard } from './components/shortener/ShortenerCard';
import { ResultCard } from './components/shortener/ResultCard';
import { QRStudioCanvas } from './components/qr/QRStudioCanvas';
import { LinksView } from './components/links/LinksView';
import { AnalyticsView } from './components/analytics/AnalyticsView';
import { RecentLinks } from './components/shortener/RecentLinks';
import { InstallPromptModal } from './components/common/InstallPromptModal';
import { AuthModal } from './components/auth/AuthModal';
import { LogoutConfirmModal } from './components/auth/LogoutConfirmModal';
import { SetPasswordModal } from './components/auth/SetPasswordModal';
import { OnboardingHero } from './components/onboarding/OnboardingHero';
import { ProfileDashboard } from './components/profile/ProfileDashboard';
import { AdminSettingsView } from './components/admin/AdminSettingsView';


export function App() {
  const { phase, revision, user, mustSetPassword, initAuth, logout, openAuthModal } = useAuthStore();
  const initializeTheme = useThemeStore(s => s.initializeTheme);

  useLayoutEffect(initializeTheme, [initializeTheme]);

  useEffect(() => {
    void initAuth();
    const sync = (event: StorageEvent) => {
      if (!event.key || ['sniplink_token', 'sniplink_guest_token', 'sniplink_logout_pending'].includes(event.key)) {
        clearQrMarker();
        void initAuth();
      }
    };
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) void initAuth();
    };
    window.addEventListener('storage', sync);
    window.addEventListener('pageshow', restore);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('pageshow', restore);
    };
  }, [initAuth]);

  // Muat ulang saat luring bisa terhenti sebelum layar Studio terpasang.
  useEffect(() => {
    if (phase !== 'offline' || !readQrMarker()) return;
    const reconnect = () => {
      if (useAuthStore.getState().phase === 'offline') void initAuth();
    };
    window.addEventListener('online', reconnect);
    const retry = window.setTimeout(reconnect, 5000);
    return () => {
      window.removeEventListener('online', reconnect);
      window.clearTimeout(retry);
    };
  }, [phase, revision, initAuth]);

  useEffect(() => {
    if (phase === 'ready' && user) return watchSessionExpiry();
  }, [phase, revision, user]);

  if (phase !== 'ready') {
    return (
      <main className="mx-auto max-w-md p-5 text-center dark:text-white" role="status">
        {phase === 'checking' && 'Memeriksa sesi…'}
        {phase === 'offline' && <>
          <p>Sesi belum bisa diperiksa. Periksa koneksi lalu coba lagi.</p>
          <button className="btn-neo-surface" onClick={initAuth}>Periksa sesi</button>
        </>}
        {phase === 'logout-failed' && <>
          <p>Keluar belum terkonfirmasi. Akses di perangkat ini ditutup sementara.</p>
          <button className="btn-neo-surface" onClick={logout}>Coba keluar lagi</button>
        </>}
        {phase === 'expired' && <>
          <p>Sesi tidak berlaku. Silakan masuk ulang.</p>
          <button className="btn-neo-surface" onClick={() => openAuthModal()}>Masuk ulang</button>
          <button className="btn-neo-surface" onClick={logout}>Keluar</button>
          <AuthModal />
        </>}
      </main>
    );
  }
  if (mustSetPassword) return <SetPasswordModal key={revision} />;
  // Kunci baru membuang formulir, dialog, hasil, ringkasan impor dan kanvas sesi lama.
  return <SessionScreen key={revision + '/' + (user?.id ?? 'guest') + '/' + user?.role} />;
}

function SessionScreen() {
  const { 
    links, creating,
    activeTab, 
    setActiveTab, 
    setQrActiveUrl, 
    toastMessage, 
    toastSuccess, 
    showToast, 
    initializeStore 
  } = useLinkStore();

  const { user, openAuthModal, notice } = useAuthStore();
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [checkedAt, setCheckedAt] = useState(Date.now);
  const visibleResult = user ? links.find(link => link.id === createdId) : guestActiveLink(links, checkedAt);
  const guestExpiry = !user && visibleResult?.expiresAt;
  useEffect(() => {
    if (!guestExpiry) return;
    const expires = Date.parse(guestExpiry);
    let timer: number;
    function refresh() {
      const delay = expires - Date.now();
      if (delay <= 0) { setCheckedAt(Date.now()); void initializeStore(); }
      else timer = window.setTimeout(refresh, Math.min(delay, 2_000_000_000));
    }
    refresh();
    return () => window.clearTimeout(timer);
  }, [guestExpiry, initializeStore]);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState<boolean>(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  const handleFinishOnboarding = () => {
    try {
      localStorage.setItem('sniplink_onboarded', 'true');
    } catch {}
    setShowOnboarding(false);
  };

  useEffect(watchLinkDeletions, []);

  useEffect(() => {
    if (notice) showToast(notice);
    void initializeStore();
  }, [initializeStore, notice, showToast]);

  const handleOpenQR = (url: string) => {
    setQrActiveUrl(url);
    setActiveTab('qr');
  };

  return (
    <div className="osela-shell">
      <header className="app-header">
        <div className="header-row">
          <button type="button" className="brand" onClick={() => setActiveTab('home')}
            aria-label="Osela, kembali ke Beranda">
            <img className="dark:hidden" src="/osela-logo-arang.svg" alt="Osela" width="78" height="24" />
            <img className="hidden dark:block" src="/osela-logo-kunyit.svg" alt="Osela" width="78" height="24" />
          </button>
          <Navigation active={activeTab} onSelect={setActiveTab} />
          {user ? (
            <button type="button" className="account" aria-label="Buka Profil" onClick={() => setActiveTab('profile')}>
              {user.name.trim().split(/\s+/).slice(0, 2).map(word => word.charAt(0)).join('').toUpperCase() || 'U'}
            </button>
          ) : (
            <button type="button" className="sign-in" onClick={() => openAuthModal('login')}>
              Masuk
            </button>
          )}
        </div>
      </header>

      <main id="screen-viewport" key={activeTab} data-screen={activeTab}>
        <div className="screen-content">
          {activeTab === 'home' && (
            <div className={user ? "home home-member" : "home home-guest"}>
              <ShortenerCard guestFull={!user && !!visibleResult} fresh={visibleResult?.id === createdId}
                onCreated={link => setCreatedId(link.id)} />
              {!visibleResult && <LinkArt busy={creating} />}
              {visibleResult && <ResultCard key={visibleResult.id} link={visibleResult}
                fresh={visibleResult.id === createdId} onOpenQR={handleOpenQR}
                onClose={() => {
                  setCreatedId(null);
                  requestAnimationFrame(() => document.querySelector<HTMLElement>(user ? '#destination' : '.guest-full button')?.focus());
                }} />}
              {user && <RecentLinks onOpenQR={handleOpenQR} />}
            </div>
          )}

          {activeTab === 'qr' && (
            <div key="qr-view" className="flex flex-col gap-3.5">
              <QRStudioCanvas />
            </div>
          )}

          {activeTab === 'links' && (
            <div key="links-view" className="flex flex-col gap-3.5">
              <LinksView onOpenQR={handleOpenQR} />
            </div>
          )}

          {activeTab === 'analytics' && (
            <div key="analytics-view" className="flex flex-col gap-3.5">
              <AnalyticsView />
            </div>
          )}

          {activeTab === 'profile' && (
            <div key="profile-view" className="flex flex-col gap-3.5">
              <ProfileDashboard 
                onOpenInstallModal={() => setIsInstallModalOpen(true)}
                onOpenOnboarding={() => setShowOnboarding(true)}
              />
            </div>
          )}

          {activeTab === 'admin-settings' && user?.role === 'admin' && (
            <div key="admin-settings-view" className="flex flex-col gap-3.5">
              <AdminSettingsView onBack={() => setActiveTab('profile')} />
            </div>
          )}
        </div>

      </main>

      {toastMessage && !(activeTab === 'home' && toastMessage === 'Tautan ringkas berhasil dibuat!') && (
        <aside className="osela-toast fixed bg-snip-ink text-white border-2 border-white rounded-md shadow-neo-deep px-4 py-2.5 text-xs font-bold flex items-center gap-2 z-50">
          {toastSuccess ? (
            <Check className="w-4 h-4 text-snip-success shrink-0" strokeWidth={3} />
          ) : (
            <AlertCircle className="w-4 h-4 text-snip-danger shrink-0" strokeWidth={3} />
          )}
          <span>{toastMessage}</span>
        </aside>
      )}

      {showOnboarding && <OnboardingHero onComplete={handleFinishOnboarding} />}
      <InstallPromptModal 
        isOpen={isInstallModalOpen} 
        onClose={() => setIsInstallModalOpen(false)} 
      />

      <AuthModal />
      <LogoutConfirmModal />
    </div>
  );
}

export default App;

