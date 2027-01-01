import { useEffect, useState } from 'react';
import { AccountDialog } from '../auth/AccountDialog';
import { detectDevice, getDeferredPrompt, setDeferredPrompt, triggerNativeInstallPrompt, type BeforeInstallPromptEvent } from '../../utils/pwaHelper';

interface InstallPromptModalProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export function InstallPromptModal({ isOpen, onClose }: InstallPromptModalProps) {
  const [available, setAvailable] = useState(!!getDeferredPrompt());
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    const capture = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
      setAvailable(true);
    };
    window.addEventListener('beforeinstallprompt', capture);
    return () => window.removeEventListener('beforeinstallprompt', capture);
  }, []);
  if (!isOpen) return null;
  const device = detectDevice();
  async function install() {
    const outcome = await triggerNativeInstallPrompt();
    setAvailable(!!getDeferredPrompt());
    setInstalled(outcome === 'accepted');
  }
  return <AccountDialog title="Pasang Osela" onDismiss={onClose}>
    {installed || device.isStandalone ? <p role="status">Osela sudah terpasang.</p> :
      device.isIOS ? <p>Di Safari, ketuk Bagikan, pilih Tambahkan ke Layar Utama, lalu ketuk Tambah.</p> :
      available ? <button type="button" className="account-primary" onClick={install}>Pasang sekarang</button> :
      <p>Buka menu peramban. Jika tersedia, pilih Pasang aplikasi atau Tambahkan ke layar utama.</p>}
    <button type="button" className="account-soft" onClick={onClose}>Selesai</button>
  </AccountDialog>;
}
