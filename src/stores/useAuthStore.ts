import { create } from 'zustand';
import { getDb } from '../db/indexedDb';
import type { UserProfile } from '../types';

type Phase = 'checking' | 'ready' | 'offline' | 'expired' | 'logout-failed';
interface AuthState {
  phase: Phase;
  revision: number;
  notice?: string;
  user: UserProfile | null;
  isLoading: boolean;
  isAuthModalOpen: boolean;
  authModalTab: 'login' | 'register';
  guestToken: string;

  initAuth: () => Promise<void>;
  login: (email: string, password: string) => Promise<{ success: boolean; message?: string }>;
  register: (email: string, password: string, name: string) => Promise<{ success: boolean; message?: string }>;
  loginWithGoogle: (mockProfile?: { email: string; name: string }) => Promise<{ success: boolean; message?: string }>;
  logout: () => Promise<void>;
  openAuthModal: (tab?: 'login' | 'register') => void;
  closeAuthModal: () => void;
  isLogoutConfirmOpen: boolean;
  openLogoutConfirm: () => void;
  closeLogoutConfirm: () => void;
  mustSetPassword: boolean;
  setPassword: (newPassword: string) => Promise<{ success: boolean; message?: string }>;
}

function getStoredGuestToken(): string {
  if (typeof window === 'undefined') return 'guest-token-ssr';
  let token = localStorage.getItem('sniplink_guest_token');
  if (!token) {
    token = `gst-${crypto.randomUUID()}`;
    localStorage.setItem('sniplink_guest_token', token);
  }
  return token;
}

async function parseResponseSafe(res: Response): Promise<{ success: boolean; data?: any; message?: string }> {
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      const data = await res.json();
      return { success: res.ok && data.success !== false, data, message: data.message };
    } catch {
      return { success: false, message: 'Gagal memproses data JSON dari peladen.' };
    }
  }

  const rawText = await res.text().catch(() => '');
  if (!res.ok) {
    if (res.status === 404) {
      return { success: false, message: 'Layanan autentikasi peladen (404) belum dimuat. Pastikan peladen backend berjalan versi terbaru.' };
    }
    return { success: false, message: rawText || `Kesalahan HTTP ${res.status}` };
  }

  return { success: true, message: rawText };
}

export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('sniplink_token');
}

const logoutMarker = 'sniplink_logout_pending';
const credentials = (): Record<string, string> => {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

function boundary(phase: Phase): Partial<AuthState> {
  return {
    phase, notice: undefined, revision: useAuthStore.getState().revision + 1,
    user: null, isLoading: phase === 'checking', mustSetPassword: false,
    isAuthModalOpen: false, isLogoutConfirmOpen: false, authModalTab: 'login'
  };
}

function expireSession() {
  if (typeof window !== 'undefined') localStorage.removeItem('sniplink_token');
  useAuthStore.setState({ ...boundary('expired'), isAuthModalOpen: true });
}

// Respons autentikasi juga bisa tiba terbalik, termasuk saat aplikasi dibuka ulang.
let pendingAuth: AbortController | undefined;
function beginAuth() {
  pendingAuth?.abort();
  pendingAuth = new AbortController();
  return pendingAuth.signal;
}

async function authenticate(action: 'login' | 'register' | 'set-password', data: object) {
  const state = useAuthStore.getState();
  const changingUser = action !== 'set-password' && !!state.user;
  if (changingUser) useAuthStore.setState(boundary('checking'));
  else useAuthStore.setState({ isLoading: true });
  const current = sessionGuard();
  const signal = beginAuth();
  const stale = () => signal.aborted || !current();
  const cancelled = { success: false, message: 'Sesi berubah.' };
  try {
    const res = await fetch('/api/auth/' + action, {
      signal, method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...(action === 'set-password' ? credentials() : {}) },
      body: JSON.stringify(data)
    });
    const parsed = await parseResponseSafe(res);
    if (stale()) return cancelled;
    if (!parsed.success || !parsed.data?.user) {
      if (changingUser || (action === 'set-password' && res.status === 401)) expireSession();
      else useAuthStore.setState({ isLoading: false });
      return { success: false, message: parsed.message || 'Autentikasi gagal.' };
    }
    if (typeof window !== 'undefined' && parsed.data.token) localStorage.setItem('sniplink_token', parsed.data.token);
    const user = parsed.data.user;
    const notice = action === 'register' ? 'Pendaftaran berhasil.' :
      action === 'set-password' ? 'Kata sandi berhasil disimpan.' : 'Berhasil masuk!';
    useAuthStore.setState({ ...boundary('ready'), user, notice, mustSetPassword: !!user.mustSetPassword });
    return { success: true };
  } catch {
    if (stale()) return cancelled;
    if (changingUser) useAuthStore.setState(boundary('offline'));
    else useAuthStore.setState({ isLoading: false });
    return { success: false, message: 'Koneksi ke peladen terputus.' };
  }
}

export const useAuthStore = create<AuthState>((set, get) => ({
  revision: 0, phase: 'checking', user: null, isLoading: true,
  isAuthModalOpen: false, authModalTab: 'login', isLogoutConfirmOpen: false,
  mustSetPassword: false, guestToken: getStoredGuestToken(),

  initAuth: async () => {
    set({ ...boundary('checking'), guestToken: getStoredGuestToken() });
    if (typeof window !== 'undefined' && localStorage.getItem(logoutMarker)) {
      set({ phase: 'logout-failed', isLoading: false });
      return;
    }
    const current = sessionGuard();
    const signal = beginAuth();
    try {
      const res = await fetch('/api/auth/me', {
        signal, headers: credentials(), credentials: 'include', cache: 'no-store'
      });
      if (!current() || signal.aborted) return;
      if (res.status === 401 || res.status === 403) return expireSession();
      if (!res.ok) throw new Error();
      const body = await res.json();
      if (!current() || signal.aborted) return;
      if (body.success && body.user?.id) {
        set({ phase: 'ready', user: body.user, mustSetPassword: !!body.user.mustSetPassword, isLoading: false });
      } else if (body.user === null && body.success === false) {
        if (typeof window !== 'undefined') localStorage.removeItem('sniplink_token');
        set({ phase: 'ready', isLoading: false });
      } else throw new Error();
    } catch {
      if (current() && !signal.aborted) set({ phase: 'offline', isLoading: false });
    }
  },

  login: (email, password) => authenticate('login', { email, password, guestToken: get().guestToken }),
  register: (email, password, name) => authenticate('register', { email, password, name, guestToken: get().guestToken }),
  setPassword: password => authenticate('set-password', { password }),
  loginWithGoogle: async () => ({ success: false, message: 'Metode masuk dengan Google sedang dinonaktifkan sementara.' }),

  logout: async () => {
    const retry = get().phase === 'logout-failed';
    const headers = { ...credentials(), 'Content-Type': 'application/json' };
    set(boundary('checking'));
    if (typeof window !== 'undefined') {
      localStorage.setItem(logoutMarker, '1');
      localStorage.removeItem('sniplink_token');
    }
    const current = sessionGuard();
    const signal = beginAuth();
    try {
      const res = await fetch('/api/auth/logout', { signal, method: 'POST', headers, credentials: 'include' });
      if (!res.ok || !(await res.json()).success) throw new Error();
      if (!current() || signal.aborted) return;
      if (retry) {
        const check = await fetch('/api/auth/me', { signal, credentials: 'include', cache: 'no-store' });
        const body = check.ok ? await check.json() : null;
        if (!current() || signal.aborted) return;
        if (body?.success !== false || body.user !== null) throw new Error();
      }
      if (typeof window !== 'undefined') localStorage.removeItem(logoutMarker);
      set({ phase: 'ready', isLoading: false, notice: 'Berhasil keluar dari akun.' });
    } catch {
      if (current() && !signal.aborted) set({ phase: 'logout-failed', isLoading: false });
    }
  },

  openAuthModal: (tab = 'login') => set({ isAuthModalOpen: true, authModalTab: tab }),
  closeAuthModal: () => set({ isAuthModalOpen: false }),
  openLogoutConfirm: () => set({ isLogoutConfirmOpen: true }),
  closeLogoutConfirm: () => set({ isLogoutConfirmOpen: false })
}));

export function onSessionChange(reset: () => void) {
  return useAuthStore.subscribe((next, prev) => {
    if (next.revision !== prev.revision || next.user !== prev.user || next.guestToken !== prev.guestToken) reset();
  });
}

// Masuk lagi dengan akun yang sama juga membatalkan respons sebelumnya.
let generation = 0;
onSessionChange(() => {
  generation++;
  if (typeof window === 'undefined') return;
  try { sessionStorage.removeItem('sniplink_last_created_result'); } catch { /* Penyimpanan dibatasi. */ }
  if ('indexedDB' in window) {
    // Hanya dua salinan sementara aplikasi. Tema dan identitas tamu tetap ada.
    const db = getDb();
    void db.transaction('rw', db.links, db.events, async () => {
      await db.links.clear();
      await db.events.clear();
    }).catch(() => console.warn('Salinan lokal tidak dapat dibersihkan.'));
  }
});

export function sessionGuard() {
  const start = generation;
  const token = getAuthToken();
  return () => generation === start && token === getAuthToken();
}

export function checkAccess(res: Response, current: () => boolean) {
  if (!current()) return false;
  // Kuota tamu habis (403) tidak mengakhiri sesi tamu.
  if (res.status === 401 || (res.status === 403 && useAuthStore.getState().user)) {
    expireSession();
    return false;
  }
  return true;
}

// Saat kembali ke tab, pertahankan formulir bila sesi tidak berubah.
export async function recheckSession() {
  const { user, phase, isLoading, mustSetPassword } = useAuthStore.getState();
  if (!user || phase !== 'ready' || isLoading) return;
  const current = sessionGuard();
  try {
    const res = await fetch('/api/auth/me', {
      credentials: 'include', headers: credentials(), cache: 'no-store', signal: AbortSignal.timeout(10000)
    });
    if (!checkAccess(res, current) || !res.ok) return;
    const data = await res.json();
    if (!current()) return;
    if (!data.user) expireSession();
    else if (data.user.id !== user.id || data.user.role !== user.role || !!data.user.mustSetPassword !== mustSetPassword) {
      await useAuthStore.getState().initAuth();
    }
  } catch {
    // Koneksi terputus bukan bukti pencabutan. Permintaan privat tetap diperiksa server.
  }
}

// Waktu kedaluwarsa hanya untuk menutup layar. Server tetap menentukan hak akses.
export function watchSessionExpiry() {
  const token = getAuthToken();
  if (!token) return;
  let deadline: number;
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    deadline = JSON.parse(atob(payload)).exp * 1000;
  } catch { return; }
  if (!Number.isFinite(deadline)) return;
  const current = sessionGuard();
  let timer: number;
  function schedule() {
    if (!current()) return;
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      expireSession();
      return;
    }
    timer = window.setTimeout(schedule, Math.min(remaining, 2_000_000_000));
  }
  schedule();
  return () => window.clearTimeout(timer);
}
