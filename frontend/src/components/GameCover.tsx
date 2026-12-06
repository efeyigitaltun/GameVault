import type { GameSummary } from '../types/catalog';
import { portraitCover } from '../lib/portraitCovers';
import styles from './GameCover.module.css';

export function GameCover({ game }: { game: GameSummary }) {
  const portrait = portraitCover(game.slug, game.artwork.card);
  return (
    <span className={styles.cover}>
      {!portrait && (
        <img className={styles.backdrop} src={game.artwork.card} alt="" loading="lazy" />
      )}
      <img
        className={portrait ? styles.portrait : styles.fallback}
        src={portrait ?? game.artwork.card}
        alt=""
        width="600"
        height="900"
        loading="lazy"
        decoding="async"
      />
    </span>
  );
}
