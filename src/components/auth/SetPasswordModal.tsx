import { useState, type FormEvent } from 'react';
import { useLinkStore } from '../../stores/useLinkStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { AccountDialog, FormError, PasswordField } from './AccountDialog';

export function SetPasswordModal() {
  const { user, mustSetPassword, setPassword, isLoading } = useAuthStore();
  const [error, setError] = useState('');
  if (!user || !mustSetPassword) return null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading) return;
    const data = new FormData(event.currentTarget);
    const password = String(data.get('new-password'));
    if (password.length < 6) return setError('Gunakan minimal 6 karakter.');
    if (password !== data.get('repeat-password')) return setError('Kedua kata sandi belum sama. Periksa lagi.');
    setError('');
    const { activeTab, setActiveTab } = useLinkStore.getState();
    const result = await setPassword(password);
    if (result.success && activeTab !== 'admin-settings') setActiveTab(activeTab);
    if (!result.success) setError(result.message || 'Kata sandi belum tersimpan. Coba lagi.');
  }

  return <AccountDialog title="Buat kata sandi" illustration>
    <p>Buat kata sandi untuk masuk lagi ke akunmu.</p>
    <form onSubmit={submit} aria-busy={isLoading}>
      <FormError message={error} />
      <PasswordField id="new-password" label="Kata sandi baru" create hint="Minimal 6 karakter." />
      <PasswordField id="repeat-password" label="Ulangi kata sandi" create />
      <button className="account-primary" disabled={isLoading} type="submit">
        {isLoading ? 'Menyimpan…' : 'Simpan kata sandi'}
      </button>
    </form>
  </AccountDialog>;
}
