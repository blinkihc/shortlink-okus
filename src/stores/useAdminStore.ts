import { create } from 'zustand';
import type { CategoryItem, FrameAksiItem } from '../types';
import { getAuthToken, useAuthStore, checkAccess, sessionGuard, onSessionChange } from './useAuthStore';

interface AdminStoreState {
  guestLinkExpiryDays: number;
  expiryStatus: 'loading' | 'ready' | 'failed';
  categoriesStatus: 'loading' | 'ready' | 'failed';
  framesStatus: 'loading' | 'ready' | 'failed';
  categories: CategoryItem[];
  frames: FrameAksiItem[];
  isLoading: boolean;
  isSavingSettings: boolean;

  fetchPublicSettings: () => Promise<void>;
  fetchPublicCategories: () => Promise<void>;
  fetchPublicFrames: () => Promise<void>;

  fetchAdminCategories: () => Promise<void>;
  fetchAdminFrames: () => Promise<void>;

  updateGuestExpiryDays: (days: number) => Promise<{ success: boolean; message: string }>;
  addCategory: (nama: string) => Promise<{ success: boolean; message: string }>;
  updateCategory: (id: string, data: { nama?: string; isActive?: boolean }) => Promise<{ success: boolean; message: string }>;
  deleteCategory: (id: string) => Promise<{ success: boolean; message: string }>;

  addFrame: (data: { nama: string; teksCta: string; kode?: string }) => Promise<{ success: boolean; message: string }>;
  updateFrame: (id: string, data: { nama?: string; teksCta?: string; kode?: string; isActive?: boolean }) => Promise<{ success: boolean; message: string }>;
  deleteFrame: (id: string) => Promise<{ success: boolean; message: string }>;
}

function getAuthHeader(): Record<string, string> {
  const token = getAuthToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

function isAdmin() {
  const { user, mustSetPassword } = useAuthStore.getState();
  return user?.role === 'admin' && !mustSetPassword;
}

export const useAdminStore = create<AdminStoreState>((set, get) => {
  const requests = { settings: 0, categories: 0, frames: 0 };
  async function load(section: 'categories' | 'frames' | 'settings', admin = false) {
    if (admin && !isAdmin()) return;
    const sameSession = sessionGuard();
    const request = ++requests[section];
    const current = () => sameSession() && request === requests[section];
    const status = section === 'settings' ? 'expiryStatus' : section === 'categories' ? 'categoriesStatus' : 'framesStatus';
    if (section === 'settings' || (admin && get()[status] !== 'ready')) set({ [status]: 'loading' });
    if (admin) set({ isLoading: true });
    let loaded = false;
    try {
      const res = await fetch('/api/' + (admin ? 'admin/' : '') + section, {
        credentials: 'include', headers: admin ? getAuthHeader() : {}, cache: 'no-store',
        signal: AbortSignal.timeout(10000)
      });
      if (!checkAccess(res, current) || !res.ok) return;
      const body = await res.json();
      if (!current() || !body.success) return;
      if (section === 'settings') {
        const days = body.data?.guestLinkExpiryDays;
        if (!Number.isSafeInteger(days) || days < 1) return;
        set({ guestLinkExpiryDays: days });
      } else {
        if (!Array.isArray(body.data)) return;
        set({ [section]: body.data });
      }
      loaded = true;
    } catch {
      // Pertahankan daftar lain dan tandai hanya bagian yang gagal.
    } finally {
      if (current()) {
        if (admin || section === 'settings') set({ [status]: loaded ? 'ready' : 'failed' });
        else set({ [status]: 'loading' }); // Data publik tidak mencakup entri admin nonaktif.
        if (admin) set({ isLoading: false });
      }
    }
  }

  async function save(path: string, method: string, data: object | undefined, success: string, failure: string) {
    const cancelled = { success: false, message: 'Sesi berubah.' };
    if (!isAdmin()) return cancelled;
    const current = sessionGuard();
    if (path === 'settings') set({ isSavingSettings: true });
    try {
      const res = await fetch('/api/admin/' + path, {
        method, credentials: 'include', headers: getAuthHeader(), body: JSON.stringify(data)
      });
      if (!checkAccess(res, current)) return cancelled;
      const body = await res.json();
      if (!current()) return cancelled;
      if (!res.ok || !body.success) return { success: false, message: body.message || failure };
      if (path === 'settings') set({ guestLinkExpiryDays: body.data.guestLinkExpiryDays });
      else if (path.startsWith('categories')) await get().fetchAdminCategories();
      else await get().fetchAdminFrames();
      return current() ? { success: true, message: body.message || success } : cancelled;
    } catch {
      return { success: false, message: failure };
    } finally {
      if (path === 'settings' && current()) set({ isSavingSettings: false });
    }
  }

  return {
    categoriesStatus: 'loading', framesStatus: 'loading',
    expiryStatus: 'loading', guestLinkExpiryDays: 5, categories: [], frames: [], isLoading: false, isSavingSettings: false,
    fetchPublicSettings: () => load('settings'),
    fetchPublicCategories: () => load('categories'),
    fetchPublicFrames: () => load('frames'),
    fetchAdminCategories: () => load('categories', true),
    fetchAdminFrames: () => load('frames', true),
    updateGuestExpiryDays: days => save('settings', 'PATCH', { guestLinkExpiryDays: days },
      'Batas hari berhasil diperbarui.', 'Gagal memperbarui batas hari.'),
    addCategory: nama => save('categories', 'POST', { nama },
      'Kategori berhasil ditambahkan.', 'Gagal menambahkan kategori.'),
    updateCategory: (id, data) => save('categories/' + id, 'PATCH', data,
      'Kategori berhasil diperbarui.', 'Gagal memperbarui kategori.'),
    deleteCategory: id => save('categories/' + id, 'DELETE', undefined,
      'Kategori berhasil dihapus.', 'Gagal menghapus kategori.'),
    addFrame: data => save('frames', 'POST', data,
      'Frame aksi berhasil ditambahkan.', 'Gagal menambahkan frame aksi.'),
    updateFrame: (id, data) => save('frames/' + id, 'PATCH', data,
      'Frame aksi berhasil diperbarui.', 'Gagal memperbarui frame aksi.'),
    deleteFrame: id => save('frames/' + id, 'DELETE', undefined,
      'Frame aksi berhasil dihapus.', 'Gagal menghapus frame aksi.')
  };
});

onSessionChange(() => useAdminStore.setState(useAdminStore.getInitialState()));
