import { useLinkStore } from '../../stores/useLinkStore';
import { LinkActions } from './LinkActions';

export function RecentLinks({ onOpenQR }: { onOpenQR: (url: string) => void }) {
  const { links, setActiveTab, collectionReady } = useLinkStore();
  if (!collectionReady || !links.length) return null;
  const recent = [...links].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 3);
  return (
    <section className="home-recent">
      <div>
        <header><h2>Tautan terbaru</h2>
          <button type="button" onClick={() => setActiveTab('links')}>Lihat semua</button>
        </header>
        {recent.map(link => (
          <article key={link.id}>
            <div>
              <h3>{link.shortUrl.replace(/^https?:\/\//, '')}</h3>
              <p className="original-url" title={link.originalUrl}>{link.originalUrl}</p>
            </div>
            <LinkActions compact url={link.shortUrl} onOpenQR={onOpenQR} />
          </article>
        ))}
      </div>
    </section>
  );
}
