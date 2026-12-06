import type { GameSummary } from '../types/catalog';
import { portraitCover } from '../lib/portraitCovers';
import styles from './GameCover.module.css';

export function GameCover({
  game,
  alt = '',
  eager = false,
}: {
  game: GameSummary;
  alt?: string;
  eager?: boolean;
}) {
  const portrait = portraitCover(game.slug, game.artwork.card);
  return (
    <span className={styles.cover}>
      {!portrait && (
        <img className={styles.backdrop} src={game.artwork.card} alt="" loading="lazy" />
      )}
      <img
        className={
          portrait
            ? `${styles.portrait} ${game.slug === 'grand-theft-auto-vi' ? styles.trimmed : ''}`
            : styles.fallback
        }
        src={portrait ?? game.artwork.card}
        alt={alt}
        width="600"
        height="900"
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
      />
    </span>
  );
}
