import { useState, useEffect, useLayoutEffect } from 'react';
import { Check, AlertCircle } from 'lucide-react';
import { Navigation } from './components/common/Navigation';
import { clearQrMarker, readQrMarker, useLinkStore, watchLinkDeletions } from './stores/useLinkStore';
import { useThemeStore } from './stores/useThemeStore';
import { useAuthStore, watchSessionExpiry } from './stores/useAuthStore';
import { ShortenerCard } from './components/shortener/ShortenerCard';
import { ResultCard } from './components/shortener/ResultCard';
import { QRStudioCanvas } from './components/qr/QRStudioCanvas';
import { LinksView } from './components/links/LinksView';
import { AnalyticsView } from './components/analytics/AnalyticsView';
import { LinkItemCard } from './components/links/LinkItemCard';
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
    links, 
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
  const visibleResult = links.find(link => link.id === createdId);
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

  const totalClicks = links.reduce((sum, l) => sum + l.clicks, 0);
  const totalScans = links.reduce((sum, l) => sum + l.scans, 0);

  const handleOpenQR = (url: string) => {
    setQrActiveUrl(url);
    setActiveTab('qr');
  };

  const handleCopyLink = (text: string) => {
    navigator.clipboard?.writeText(text);
    showToast(`Tersalin ke clipboard: ${text}`);
  };

  if (showOnboarding) {
    return (
      <div className="w-full h-[100dvh] min-h-[100dvh] osela-canvas flex justify-center p-0 m-0 overflow-hidden transition-colors">
        <main className="w-full max-w-[480px] h-[100dvh] osela-canvas flex flex-col overflow-hidden transition-colors relative">
          <OnboardingHero onComplete={handleFinishOnboarding} />
        </main>
      </div>
    );
  }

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
            <div key="home-view" className="flex flex-col gap-3.5">
              <ShortenerCard onCreated={link => setCreatedId(link.id)} />

              {visibleResult && (
                <ResultCard 
                  link={visibleResult}
                  onClose={() => setCreatedId(null)}
                  onOpenQR={handleOpenQR}
                  onCopy={handleCopyLink}
                />
              )}

              {user && (
                <div className="card-neo grid grid-cols-3 text-center p-3">
                  <div>
                    <div className="text-xl font-extrabold text-snip-primary dark:text-sky-400">{links.length}</div>
                    <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Tautan Aktif</div>
                  </div>
                  <div className="border-x-2 border-snip-ink dark:border-slate-600">
                    <div className="text-xl font-extrabold text-snip-primary dark:text-sky-400">{totalClicks.toLocaleString()}</div>
                    <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Total Klik</div>
                  </div>
                  <div>
                    <div className="text-xl font-extrabold text-snip-primary dark:text-sky-400">{totalScans.toLocaleString()}</div>
                    <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400">Scan QR</div>
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-snip-ink dark:text-white">Tautan Terbaru</h3>
                  <button 
                    type="button" 
                    onClick={() => setActiveTab('links')}
                    className="text-xs font-bold text-snip-primary dark:text-sky-400 underline underline-offset-2 cursor-pointer"
                  >
                    Lihat Semua
                  </button>
                </div>

                <div className="flex flex-col gap-2">
                  {links.slice(0, 3).map(link => (
                    <LinkItemCard 
                      key={link.id} 
                      link={link} 
                      onOpenQR={handleOpenQR} 
                    />
                  ))}
                </div>
              </div>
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

      {toastMessage && (
        <aside className="osela-toast fixed bg-snip-ink text-white border-2 border-white rounded-md shadow-neo-deep px-4 py-2.5 text-xs font-bold flex items-center gap-2 z-50">
          {toastSuccess ? (
            <Check className="w-4 h-4 text-snip-success shrink-0" strokeWidth={3} />
          ) : (
            <AlertCircle className="w-4 h-4 text-snip-danger shrink-0" strokeWidth={3} />
          )}
          <span>{toastMessage}</span>
        </aside>
      )}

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

