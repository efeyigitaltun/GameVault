import { Link } from 'react-router';
import type { PlayerList } from '../types/lists';
import { GameCover } from './GameCover';
import styles from './PlayerListCard.module.css';

export function PlayerListCard({ list }: { list: PlayerList }) {
  return (
    <Link className={styles.card} to={`/liste/${list.id}`}>
      <div className={styles.covers} aria-hidden="true">
        {list.games.map((game) => (
          <GameCover key={game.slug} game={game} />
        ))}
        {!list.games.length && <span>Henüz görünür oyun yok</span>}
      </div>
      <h2>{list.title}</h2>
      <p>
        @{list.author} · {list.gameCount} oyun {list.isPublic ? '' : '· Özel'}
      </p>
      <span className={styles.rating}>
        ★{' '}
        {list.rating === null
          ? 'Henüz puan yok'
          : `${list.rating.toLocaleString('tr-TR')} / 5 · ${list.ratingCount} puan`}
      </span>
    </Link>
  );
}
