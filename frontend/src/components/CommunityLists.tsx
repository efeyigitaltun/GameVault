import { Link } from 'react-router';
import { useApi } from '../hooks/useApi';
import type { PlayerLists } from '../types/lists';
import { PlayerListCard } from './PlayerListCard';
import styles from './CommunityLists.module.css';

export function CommunityLists() {
  const lists = useApi<PlayerLists>('/api/lists?limit=3');
  return (
    <section className={styles.section} aria-labelledby="community-lists">
      <div className={styles.heading}>
        <h2 id="community-lists">TOPLULUK LİSTELERİ</h2>
        <Link to="/listeler">Tüm listeler · Liste oluştur ↗</Link>
      </div>
      {lists.loading ? (
        <p role="status">Listeler yükleniyor…</p>
      ) : lists.error ? (
        <p>
          Listeler şu anda yüklenemedi. <button onClick={lists.retry}>Tekrar dene</button>
        </p>
      ) : lists.data?.items.length ? (
        <div className={styles.grid}>
          {lists.data.items.map((list) => (
            <PlayerListCard key={list.id} list={list} />
          ))}
        </div>
      ) : (
        <p>
          Favorilerini bir araya getir. <Link to="/listeler">İlk oyun listeni oluştur.</Link>
        </p>
      )}
    </section>
  );
}
