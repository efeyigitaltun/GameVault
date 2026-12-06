import { Link } from 'react-router';
import type { GameSummary } from '../types/catalog';
import { GameCover } from './GameCover';
import styles from './GameCard.module.css';
export function GameCard({ game, search }: { game: GameSummary; search: string }) {
  return (
    <Link
      className={styles.card}
      to={`/oyun/${game.slug}`}
      state={{ catalogSearch: search }}
      aria-label={`${game.title} oyununu incele`}
    >
      <GameCover game={game} />
      <div className={styles.info}>
        <h2>{game.title}</h2>
      </div>
      <span
        className={styles.score}
        aria-label={
          game.ratingCount
            ? `${game.rating.toLocaleString('tr-TR')} / 5, ${game.ratingCount} oyuncu puanı`
            : 'Henüz oyuncu puanı yok'
        }
      >
        <span aria-hidden="true">★</span>{' '}
        {game.ratingCount ? game.rating.toLocaleString('tr-TR', { minimumFractionDigits: 1 }) : '—'}
      </span>
    </Link>
  );
}
