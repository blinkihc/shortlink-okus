import { useState, type FormEvent } from 'react';
import { useAuthStore } from '../../stores/useAuthStore';
import { useLinkStore } from '../../stores/useLinkStore';
import { AccountDialog, FormError, PasswordField } from './AccountDialog';

export function AuthModal() {
  return useAuthStore(s => s.isAuthModalOpen) ? <AuthForm /> : null;
}

function AuthForm() {
  const { authModalTab, phase, openAuthModal, closeAuthModal, login, register, isLoading } = useAuthStore();
  const hasLinks = useLinkStore(s => s.links.length > 0);
  const [error, setError] = useState('');
  const signup = authModalTab === 'register';
  const title = signup ? 'Daftar' : 'Masuk';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading) return;
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name') ?? '').trim();
    const email = String(data.get('email')).trim();
    const password = String(data.get('password'));
    if (signup && !name) return setError('Isi nama lengkapmu.');
    setError('');
    const { activeTab, setActiveTab } = useLinkStore.getState();
    const result = signup ? await register(email, password, name) : await login(email, password);
    if (!result.success) {
      setError(result.message || 'Belum berhasil. Coba lagi.');
    } else if (phase === 'ready' && activeTab !== 'admin-settings') {
      // Pulihkan hanya tujuan menu, bukan isi sesi sebelumnya.
      setActiveTab(activeTab);
    }
  }

  return <AccountDialog title={title} illustration onDismiss={isLoading ? undefined : closeAuthModal}>
    <div role="group" aria-label="Akses akun" className="account-modes">
      {(['login', 'register'] as const).map(tab => (
        <button type="button" key={tab} aria-pressed={tab === authModalTab} disabled={isLoading}
          onClick={() => { setError(''); openAuthModal(tab); }}>
          {tab === 'login' ? 'Masuk' : 'Daftar'}
        </button>
      ))}
    </div>
    {phase === 'expired' ? <p>Sesimu sudah berakhir. Masuk lagi untuk membuka akun.</p> :
      hasLinks && <p>Tautan tamu yang aktif akan ikut pindah ke akunmu.</p>}
    <form onSubmit={submit} aria-busy={isLoading}>
      <FormError message={error} />
      {signup && <div><label htmlFor="auth-name">Nama lengkap</label>
        <input id="auth-name" name="name" required autoComplete="name" data-initial />
      </div>}
      <div><label htmlFor="auth-email">Email</label>
        <input id="auth-email" name="email" required type="email" autoComplete="email" data-initial />
      </div>
      <PasswordField key={authModalTab} id="password" label="Kata sandi" create={signup}
        hint={signup ? 'Minimal 6 karakter.' : 'Kosongkan hanya untuk aktivasi awal.'} />
      <button className="account-primary" disabled={isLoading} type="submit">{isLoading ? 'Memproses…' : title}</button>
    </form>
  </AccountDialog>;
}
