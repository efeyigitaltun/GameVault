import { Link } from 'react-router';
import type { GameSummary } from '../types/catalog';
import styles from './GameCard.module.css';
export function GameCard({ game, search }: { game: GameSummary; search: string }) {
  return (
    <Link
      className={styles.card}
      to={`/oyun/${game.slug}`}
      state={{ catalogSearch: search }}
      aria-label={`${game.title} oyununu incele`}
    >
      <picture className={styles.cover}>
        <source media="(max-width: 599px)" srcSet={game.artwork.cardMobile} />
        <img src={game.artwork.card} alt="" width="304" height="200" />
      </picture>
      <div className={styles.info}>
        <h2>{game.title}</h2>
        <p>
          {game.genre} · {game.theme}
        </p>
        <span>
          ★ {game.rating.toFixed(1)} <span className={styles.inspect}>İncele ↗</span>
        </span>
        <small>{game.isDemoRating ? 'Örnek puan' : `${game.ratingCount} oyuncu puanı`}</small>
      </div>
    </Link>
  );
}
