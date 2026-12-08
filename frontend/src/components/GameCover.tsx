import { useState } from 'react';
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
  const bundled = portraitCover(game.slug, game.artwork.card);
  return (
    <CoverImage
      key={`${game.slug}:${game.artwork.card}`}
      game={game}
      bundled={bundled}
      alt={alt}
      eager={eager}
    />
  );
}

function CoverImage({
  game,
  bundled,
  alt,
  eager,
}: {
  game: GameSummary;
  bundled: string | null;
  alt: string;
  eager: boolean;
}) {
  const [source, setSource] = useState(bundled ?? game.artwork.card);
  const [portrait, setPortrait] = useState(Boolean(bundled));
  const [failed, setFailed] = useState(false);
  return (
    <span className={styles.cover}>
      {failed ? (
        <span
          className={styles.unavailable}
          role="img"
          aria-label={alt || `${game.title} kapağı yüklenemedi`}
        >
          <span aria-hidden="true">◇</span>
          {game.title}
        </span>
      ) : (
        <>
          {!portrait && <img className={styles.backdrop} src={source} alt="" loading="lazy" />}
          <img
            className={
              portrait
                ? `${styles.portrait} ${bundled && source === bundled && game.slug === 'grand-theft-auto-vi' ? styles.trimmed : ''}`
                : styles.fallback
            }
            src={source}
            alt={alt}
            width="600"
            height="900"
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            onLoad={(event) => {
              const image = event.currentTarget;
              setPortrait(image.naturalHeight > image.naturalWidth);
            }}
            onError={() => {
              if (source !== game.artwork.card) {
                setSource(game.artwork.card);
                setPortrait(false);
              } else {
                setFailed(true);
              }
            }}
          />
        </>
      )}
    </span>
  );
}
