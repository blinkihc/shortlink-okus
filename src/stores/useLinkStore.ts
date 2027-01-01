import { create } from 'zustand';
import type { LinkItem, LinkCategory, QrStudioConfig, TabType } from '../types';
import { useAuthStore, getAuthToken, sessionGuard, onSessionChange, checkAccess } from './useAuthStore';

interface LinkStoreState {
  links: LinkItem[];
  activeTab: TabType;
  selectedCategory: LinkCategory | 'all';
  searchQuery: string;
  qrActiveUrl: string;
  qrSelectionLocked: boolean;
  qrPending: Pick<LinkItem, 'id' | 'shortUrl'>[] | null;
  qrRestoreId: string | null;
  qrConfig: QrStudioConfig;
  toastMessage: string | null;
  toastSuccess: boolean;

  creating: boolean;
  collectionReady: boolean;
  loadFailed: boolean;
  initializeStore: (options?: { recheckDelete?: string; verify?: boolean }) => Promise<LinkItem[] | undefined>;
  addLink: (linkData: {
    originalUrl: string;
    shortSlug: string;
    category: LinkCategory;
    pinCode?: string;
    qrConfig?: QrStudioConfig;
  }) => Promise<LinkItem>;
  togglePin: (id: string) => Promise<void>;
  deleteLink: (id: string) => Promise<void>;
  incrementClicks: (id: string) => Promise<void>;
  incrementScans: (id: string) => Promise<void>;
  setActiveTab: (tab: TabType) => void;
  setSelectedCategory: (category: LinkCategory | 'all') => void;
  setSearchQuery: (query: string) => void;
  setQrActiveUrl: (url: string) => void;
  updateQrConfig: (config: Partial<QrStudioConfig>) => void;
  showToast: (message: string, isSuccess?: boolean) => void;
  hideToast: () => void;
  resetToDefault: () => Promise<void>;
}

const DEFAULT_QR_CONFIG: QrStudioConfig = {
  moduleStyle: 'chunky',
  fgColor: '#0058BE',
  bgColor: '#FFFFFF',
  frameType: 'scan-me',
  frameText: 'SCAN ME!',
  hasLogo: true,
  ecLevel: 'H'
};

function linkHeaders(): Record<string, string> {
  const token = getAuthToken();
  if (token) return { Authorization: `Bearer ${token}` };
  const { user, guestToken } = useAuthStore.getState();
  return user ? {} : { 'x-guest-token': guestToken };
}

class LinkDenied extends Error {}

async function changeLink(method: 'POST' | 'PATCH' | 'DELETE', id: string, data?: object) {
  const suffix = method === 'POST' ? '' : '/' + encodeURIComponent(id) + (method === 'PATCH' ? '/pin' : '');
  const headers = linkHeaders();
  const sameSession = sessionGuard();
  try {
    const res = await fetch('/api/links' + suffix, {
      method, credentials: 'include', headers: { ...headers, 'Content-Type': 'application/json' },
      ...(method === 'POST' && { signal: AbortSignal.timeout(15000) }),
      body: JSON.stringify(data)
    });
    if (!checkAccess(res, sameSession)) throw new Error();
    const body = await res.json();
    if (!sameSession()) throw new Error();
    if (res.status >= 400 && res.status < 500) {
      throw new LinkDenied(body.message || 'Perubahan ditolak.');
    }
    if (!res.ok || !body.success || (method !== 'DELETE' && !body.data?.id)) throw new Error();
    return body.data as LinkItem;
  } catch (error) {
    if (!sameSession()) throw new Error('Sesi berubah.');
    // Hanya ulangi pembacaan bila hasil penulisan belum pasti.
    if (!(error instanceof LinkDenied)) {
      await useLinkStore.getState().initializeStore({ recheckDelete: method === 'DELETE' ? id : undefined });
    }
    const message = error instanceof LinkDenied ? error.message : 'Perubahan belum terkonfirmasi. Periksa koleksi.';
    if (sameSession()) useLinkStore.getState().showToast(message, false);
    throw new Error(message);
  }
}

// Balasan GET dan POST lama tidak boleh menghidupkan kembali ID yang sudah dihapus.
const deletedIds = new Set<string>();
let collectionRequest = 0;
let deletionChannel: BroadcastChannel | undefined;
const deletionSignal = 'sniplink_deletion_revision';
const blankKey = 'sniplink_qr_blank';

// Simpan ID sementara saja. URL harus berasal dari koleksi sesi yang telah diverifikasi.
function qrMarker(state: LinkStoreState) {
  const pending = state.qrRestoreId ?? state.qrPending?.find(link => link.shortUrl === state.qrActiveUrl)?.id;
  if (pending) return 'pending:' + pending;
  return state.qrSelectionLocked && !state.qrActiveUrl ? '1' : null;
}

export function clearQrMarker() {
  try { sessionStorage.removeItem(blankKey); } catch { /* Penyimpanan dibatasi. */ }
}

export function readQrMarker() {
  try { return sessionStorage.getItem(blankKey); } catch { return null; }
}

function applyDeletion(id: string, shortUrl: string | undefined, publish: boolean) {
  if (deletedIds.has(id)) return;
  deletedIds.add(id);
  useLinkStore.setState(({ links, qrActiveUrl, qrSelectionLocked }) => {
    // Alias yang sama dapat sudah dibuat ulang dengan ID baru.
    const target = links.find(link => link.shortUrl === qrActiveUrl);
    const clear = target ? target.id === id : qrActiveUrl === shortUrl;
    return {
      links: links.filter(link => link.id !== id),
      qrActiveUrl: clear ? '' : qrActiveUrl,
      qrSelectionLocked: qrSelectionLocked || clear
    };
  });
  if (publish) {
    deletionChannel?.postMessage({ id, shortUrl, userId: useAuthStore.getState().user?.id ?? null });
    // Penanda acak saja. Tautan dan identitas sesi tidak disimpan.
    if (typeof window !== 'undefined') {
      try { localStorage.setItem(deletionSignal, crypto.randomUUID()); } catch { /* Penyimpanan penuh. */ }
    }
  }
}

// Satu pendengar selama layar sesi terpasang. Tab yang dibekukan bisa melewatkan pesan.
export function watchLinkDeletions() {
  const sameSession = sessionGuard();
  const { user, guestToken } = useAuthStore.getState();
  const browser = typeof window !== 'undefined';
  let active = true;
  const current = () => active && sameSession() && (!!user || !browser || guestToken === localStorage.getItem('sniplink_guest_token'));
  const channel = typeof BroadcastChannel === 'undefined' ? undefined : new BroadcastChannel('sniplink:deleted');
  deletionChannel = channel;
  if (channel) channel.onmessage = ({ data }) => {
    if (!current() || data?.userId !== (user?.id ?? null) || typeof data.id !== 'string' || !data.id) return;
    applyDeletion(data.id, data.shortUrl, false);
  };

  let checked = browser ? localStorage.getItem(deletionSignal) : null;
  let checking = false;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let delay = 1000;
  function schedule() {
    if (!browser || retry || !current() || document.hidden || !useLinkStore.getState().qrPending) return;
    retry = setTimeout(() => {
      retry = undefined;
      void resume();
    }, delay);
    delay = Math.min(delay * 2, 15000);
  }
  // Muat ulang dari tab latar dapat mendahului fokus dan pemeriksaan pertama.
  function markPending() {
    if (!current()) return;
    const revision = localStorage.getItem(deletionSignal);
    const { links, qrPending } = useLinkStore.getState();
    if (!qrPending && links.length && revision && revision !== checked) {
      useLinkStore.setState({ qrPending: links.map(({ id, shortUrl }) => ({ id, shortUrl })) });
    }
  }
  async function resume() {
    if (checking || !current() || document.hidden) return;
    markPending();
    const { qrPending, initializeStore } = useLinkStore.getState();
    if (!qrPending) return;
    const revision = localStorage.getItem(deletionSignal);
    checking = true;
    try {
      if (await initializeStore({ verify: true })) checked = revision;
    } finally {
      checking = false;
      if (current() && revision !== localStorage.getItem(deletionSignal)) void resume();
      else schedule();
    }
  }

  const marker = browser ? readQrMarker() : null;
  if (marker) {
    useLinkStore.setState({
      qrSelectionLocked: true,
      qrRestoreId: marker.startsWith('pending:') ? marker.slice(8) : null
    });
  }
  const stopTracking = useLinkStore.subscribe((next, previous) => {
    if (!browser) return;
    if (next.qrPending) schedule();
    else {
      clearTimeout(retry);
      retry = undefined;
      delay = 1000;
    }
    const marker = qrMarker(next);
    if (marker === qrMarker(previous)) return;
    try {
      if (marker) sessionStorage.setItem(blankKey, marker);
      else clearQrMarker();
    } catch { /* Status masih berlaku selama tab terbuka. */ }
  });
  const fallback = (event: StorageEvent) => {
    if (event.key === deletionSignal) void resume();
  };
  if (browser) {
    window.addEventListener('pagehide', markPending);
    window.addEventListener('online', resume);
    window.addEventListener('focus', resume);
    document.addEventListener('visibilitychange', resume);
    if (!channel) window.addEventListener('storage', fallback);
  }
  return () => {
    active = false;
    clearTimeout(retry);
    stopTracking();
    channel?.close();
    if (deletionChannel === channel) deletionChannel = undefined;
    if (browser) {
      window.removeEventListener('pagehide', markPending);
      window.removeEventListener('online', resume);
      window.removeEventListener('focus', resume);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('storage', fallback);
    }
  };
}

export const useLinkStore = create<LinkStoreState>((set, get) => ({
  links: [],
  activeTab: 'home',
  selectedCategory: 'all',
  searchQuery: '',
  qrActiveUrl: '',
  qrSelectionLocked: false,
  qrPending: null,
  qrRestoreId: null,
  qrConfig: { ...DEFAULT_QR_CONFIG },
  toastMessage: null,
  toastSuccess: true,

  creating: false,
  collectionReady: false,
  loadFailed: false,
  initializeStore: async ({ recheckDelete, verify } = {}) => {
    const request = ++collectionRequest;
    const version = deletedIds.size;
    const sameSession = sessionGuard();
    const before = get().links;
    // Pada pembukaan awal, tetap muat tautan lain dan saring ID yang baru dihapus.
    const current = () => request === collectionRequest && sameSession() && (version === deletedIds.size || (!before.length && !get().links.length));
    try {
      const res = await fetch('/api/links', {
        credentials: 'include', headers: linkHeaders(), cache: 'no-store', signal: AbortSignal.timeout(10000)
      });
      if (!checkAccess(res, sameSession) || !current()) return;
      const body = await res.json();
      if (!current()) return;
      if (!res.ok || !body.success || !Array.isArray(body.data)) throw new Error();
      const links: LinkItem[] = body.data.filter((link: LinkItem) => !deletedIds.has(link.id));
      const { qrPending, qrRestoreId, qrActiveUrl, qrSelectionLocked } = get();
      const previous = qrPending ?? before;
      const target = previous.find(link => link.shortUrl === qrActiveUrl);
      const removed = recheckDelete ? previous.find(link => link.id === recheckDelete) : target;
      if (removed && !links.some(link => link.id === removed.id)) {
        applyDeletion(removed.id, removed.shortUrl, !!recheckDelete);
      }
      // Saat pulih, cocokkan ID lama. Jangan memilih tautan pengganti.
      const selectedId = qrRestoreId ?? target?.id;
      const selected = selectedId ? links.find(link => link.id === selectedId) : undefined;
      const nextUrl = selectedId ? selected?.shortUrl ?? ''
        : qrSelectionLocked || recheckDelete || verify ? qrActiveUrl : links[0]?.shortUrl ?? '';
      set({
        links, qrActiveUrl: nextUrl, collectionReady: true, loadFailed: false, qrPending: null, qrRestoreId: null,
        qrSelectionLocked: qrSelectionLocked || (!!selectedId && !selected)
      });
      return links;
    } catch {
      if (current()) {
        const pending = get().qrPending ?? before.map(({ id, shortUrl }) => ({ id, shortUrl }));
        set({
          // Setelah hapus, muat kembali pilihan saat tersambung meski Studio kosong.
          qrPending: pending.length || qrMarker(get()) ? pending : null,
          ...(!verify && { links: [], collectionReady: false, loadFailed: true })
        });
      }
      return undefined;
    }
  },

  addLink: async (data) => {
    if (get().creating) throw new Error('Sedang memendekkan');
    const current = sessionGuard();
    set({ creating: true });
    try {
      const created = await changeLink('POST', '', data);
      if (!current()) throw new Error('Sesi berubah.');
      if (deletedIds.has(created.id)) throw new Error('Tautan sudah dihapus.');
      // GET yang dimulai sebelum POST bisa belum memuat hasil terbaru.
      collectionRequest++;
      set({ links: [created, ...get().links.filter(l => l.id !== created.id)] });
      get().showToast('Tautan ringkas berhasil dibuat!');
      return created;
    } finally {
      if (current()) set({ creating: false });
    }
  },

  togglePin: async (id) => {
    const current = sessionGuard();
    try {
      const updated = await changeLink('PATCH', id);
      if (!current()) return;
      set({ links: get().links.map(l => l.id === id ? updated : l) });
    } catch { /* Pesan ditangani oleh changeLink. */ }
  },

  deleteLink: async (id) => {
    const current = sessionGuard();
    const deletedUrl = get().links.find(link => link.id === id)?.shortUrl;
    try {
      await changeLink('DELETE', id);
      if (!current()) return;
      applyDeletion(id, deletedUrl, true);
      get().showToast('Tautan berhasil dihapus.');
    } catch { /* Pesan ditangani oleh changeLink. */ }
  },

  incrementClicks: async (id: string) => {
    const updated = get().links.map(l => l.id === id ? { ...l, clicks: l.clicks + 1 } : l);
    set({ links: updated });
  },

  incrementScans: async (id: string) => {
    const updated = get().links.map(l => l.id === id ? { ...l, scans: l.scans + 1 } : l);
    set({ links: updated });
  },

  setActiveTab: (tab) => set({ activeTab: tab }),
  setSelectedCategory: (category) => set({ selectedCategory: category }),
  setSearchQuery: (query) => set({ searchQuery: query }),
  setQrActiveUrl: (url) => set({ qrActiveUrl: url, qrSelectionLocked: true, qrRestoreId: null }),
  updateQrConfig: (config) => set({ qrConfig: { ...get().qrConfig, ...config } }),

  showToast: (message, isSuccess = true) => {
    const current = sessionGuard();
    set({ toastMessage: message, toastSuccess: isSuccess });
    setTimeout(() => {
      if (current() && get().toastMessage === message) {
        set({ toastMessage: null });
      }
    }, 2800);
  },

  hideToast: () => set({ toastMessage: null }),

  resetToDefault: async () => {
    set({ links: [], qrActiveUrl: '' });
    get().showToast('Data tautan berhasil dibersihkan.');
  }
}));


onSessionChange(() => {
  deletedIds.clear();
  useLinkStore.setState(useLinkStore.getInitialState());
});
