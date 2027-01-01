import { useAdminStore } from '../../stores/useAdminStore';
import { useAuthStore } from '../../stores/useAuthStore';

const tags = [
  ['source', 'Sumber'], ['medium', 'Media'], ['campaign', 'Nama kampanye'],
  ['term', 'Kata kunci'], ['content', 'Konten'],
];

export function Options({ open, invalid }: { open: boolean; invalid?: string }) {
  const { user, openAuthModal } = useAuthStore();
  const feedback = (field: string) => invalid === field ? { 'aria-invalid': true, 'aria-describedby': 'option-error' } : {};
  const categories = useAdminStore(state => state.categories).filter(c => c.isActive);
  return (
    <div id="advanced" hidden={!open} className="options">
      {!user ? <>
        <p>Masuk untuk mengatur alias, PIN, kategori, dan penanda kampanye.</p>
        <button type="button" onClick={() => openAuthModal('login')}>Masuk</button>
      </> : <>
        <label>Alias<input name="alias" {...feedback('alias')} maxLength={30} autoCapitalize="none" placeholder="Otomatis" /></label>
        <div className="option-pair">
          <label>Kategori<select name="category">
            {categories.length ? categories.map(c => <option key={c.id}>{c.nama}</option>) : <option>Promo</option>}
          </select></label>
          <label>PIN (opsional)<input name="pin" {...feedback('pin')} type="password" autoComplete="new-password"
            inputMode="numeric" maxLength={4} placeholder="4 angka" /></label>
        </div>
        <details>
          <summary>Penanda kampanye (UTM)</summary>
          {tags.map(([name, label]) => <label key={name}>{label}<input name={name} {...feedback(name)} /></label>)}
        </details>
      </>}
    </div>
  );
}
