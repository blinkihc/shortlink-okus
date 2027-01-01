import { useAuthStore } from '../../stores/useAuthStore';
import { AccountDialog } from './AccountDialog';

export function LogoutConfirmModal() {
  const { user, isLogoutConfirmOpen, closeLogoutConfirm, logout } = useAuthStore();
  if (!user || !isLogoutConfirmOpen) return null;
  return <AccountDialog title="Keluar dari Osela?" onDismiss={closeLogoutConfirm}>
    <p>Kamu perlu masuk lagi untuk melihat tautan di akun {user.email}.</p>
    <div className="account-actions">
      <button type="button" className="account-soft" onClick={closeLogoutConfirm} data-initial>Batal</button>
      <button type="button" className="account-primary" onClick={logout}>Keluar</button>
    </div>
  </AccountDialog>;
}
