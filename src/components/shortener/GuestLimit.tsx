interface GuestLimitProps {
  days: number;
  full: boolean;
  fresh?: boolean;
  onLogin: () => void;
}

export function GuestLimit({ days, full, fresh, onLogin }: GuestLimitProps) {
  if (!full) return <p className="guest-limit">{`Maksimal 1 tautan aktif · Berlaku ${days} hari`}</p>;
  return (
    <div className={fresh ? 'guest-fresh' : 'guest-full'}>
      <p>{fresh ? '1 dari 1 tautan tamu terpakai' : 'Kuota tamu sudah terpakai. Masuk untuk menyimpan tautan aktif ini ke akunmu dan membuat lagi.'}</p>
      <button type="button" className="home-primary" onClick={onLogin}>Masuk untuk lanjut</button>
    </div>
  );
}
