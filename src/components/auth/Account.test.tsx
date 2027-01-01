import { expect, test } from 'bun:test';
import { renderToStaticMarkup as render } from 'react-dom/server';
import { useAuthStore } from '../../stores/useAuthStore';
import { AuthModal } from './AuthModal';
import { ProfileDashboard } from '../profile/ProfileDashboard';
import { SetPasswordModal } from './SetPasswordModal';
import { LogoutConfirmModal } from './LogoutConfirmModal';
import { AdminSettingsView } from '../admin/AdminSettingsView';

test('03-T1 Masuk dan Daftar memakai dialog bernama dan kolom berlabel', () => {
  const auth = useAuthStore.getInitialState();
  const before = { ...auth }; // Render statis membaca nilai awal.
  try {
    auth.isAuthModalOpen = true; auth.isLoading = false;
    const login = render(<AuthModal />);
    expect(login.startsWith('<dialog')).toBe(true);
    expect(login).toContain('aria-labelledby=');
    expect(login).toContain('for="auth-email"');
    expect(login).toContain('autoComplete="current-password"');
    auth.authModalTab = 'register';
    const signup = render(<AuthModal />);
    expect(signup).toContain('autoComplete="new-password"');
    expect(signup).toContain('for="auth-name"');
    expect(signup).toContain('minLength="6"');
    auth.isAuthModalOpen = false;
    expect(render(<AuthModal />)).toBe('');
  } finally { Object.assign(auth, before); }
});

const member = { id: 'qa', name: 'Dita Laras', email: 'dita@example.invalid', role: 'user', authProvider: 'local', createdAt: '' } as const;

test('03-T2 Profil, aktivasi wajib, dan pilihan batal sebelum keluar', () => {
  const auth = useAuthStore.getInitialState();
  const before = { ...auth };
  try {
    auth.user = member;
    const profile = render(<ProfileDashboard />);
    expect(profile.includes('Creator Pass')).toBe(false);
    for (const text of ['Dita Laras','Panduan','Pasang aplikasi','Tampilan','Keluar']) expect(profile).toContain(text);
    expect(render(<SetPasswordModal />)).toBe('');
    auth.mustSetPassword = true;
    const password = render(<SetPasswordModal />);
    expect(password.match(/minLength="6"/g)).toHaveLength(2);
    expect(password).not.toContain('aria-label="Tutup"');
    auth.mustSetPassword = false;
    auth.isLogoutConfirmOpen = true;
    const logout = render(<LogoutConfirmModal />);
    expect(logout).toContain('Keluar dari Osela?');
    expect(logout).toContain('Batal');
  } finally { Object.assign(auth, before); }
});

test('03-T3 halaman dan pintasan terbatas pada admin yang selesai aktivasi', () => {
  const auth = useAuthStore.getInitialState();
  const before = { ...auth };
  const panel = () => render(<AdminSettingsView onBack={() => {}} />);
  try {
    auth.phase = 'ready';
    const admin = { ...member, role: 'admin' as const };
    for (const user of [null, member, admin]) {
      auth.user = user;
      auth.mustSetPassword = user === admin;
      expect(render(<ProfileDashboard />).includes('Pengaturan admin')).toBe(false);
      expect(panel().includes('Halaman ini hanya untuk admin.')).toBe(true);
      expect(panel().includes('<form')).toBe(false);
    }
    auth.mustSetPassword = false;
    expect(render(<ProfileDashboard />)).toContain('Pengaturan admin');
    for (const title of ['Kembali ke Profil','Masa aktif tautan tamu','Kategori','Bingkai QR']) {
      expect(panel()).toContain(title);
    }
  } finally { Object.assign(auth, before); }
});
