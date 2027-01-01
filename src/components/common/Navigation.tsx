import { BarChart3, Home, Link, QrCode, User } from 'lucide-react';
import type { TabType } from '../../types';

const destinations = [
  ['home', 'Beranda', Home],
  ['qr', 'Studio QR', QrCode],
  ['links', 'Tautan', Link],
  ['analytics', 'Analitik', BarChart3],
  ['profile', 'Profil', User],
] as const;

interface NavigationProps {
  active: TabType;
  onSelect: (tab: TabType) => void;
}

export function Navigation({ active, onSelect }: NavigationProps) {
  const current = active === 'admin-settings' ? 'profile' : active;
  const position = destinations.findIndex(([tab]) => tab === current);

  return (
    <nav aria-label="Menu utama" className="primary-nav">
      <div className="nav-track">
        <div className="nav-marker" aria-hidden="true" style={{ transform: `translateX(${position * 100}%)` }} />
        {destinations.map(([tab, label, Icon]) => (
          <button key={tab} type="button" onClick={() => onSelect(tab)}
            aria-current={tab === current ? 'page' : undefined}>
            <Icon size={20} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
