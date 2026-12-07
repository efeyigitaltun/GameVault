import { Link } from 'react-router';
import type { Game, GameSummary } from '../types/catalog';
import { GameCover } from './GameCover';
import { gameBackdrop } from '../lib/gameArtwork';
import styles from './WeeklySpotlight.module.css';

export function WeeklySpotlight({
  game,
  games,
  search,
}: {
  game: Game;
  games: GameSummary[];
  search: string;
}) {
  const companions = games.filter((item) => item.slug !== game.slug).slice(0, 5);
  const backdrop = gameBackdrop(game, game.artwork.feature);
  return (
    <section className={styles.section} aria-labelledby="weekly-title">
      <header className={styles.heading}>
        <div>
          <p>BU HAFTA RADARINDA</p>
          <h2 id="weekly-title">Haftanın keşfi</h2>
        </div>
        <a href="#catalog">
          Tüm oyunlar <span aria-hidden="true">↗</span>
        </a>
      </header>
      <div className={styles.row}>
        <Link
          className={styles.hero}
          to={`/oyun/${game.slug}`}
          state={{ catalogSearch: search }}
          aria-label={`${game.title} · OYUNU İNCELE`}
        >
          {backdrop && <img className={styles.backdrop} src={backdrop} alt="" />}
          <div className={styles.heroContent}>
            <div className={styles.poster}>
              <GameCover game={game} eager />
            </div>
            <div className={styles.copy}>
              <p className={styles.label}>HAFTANIN SEÇİMİ</p>
              <h3>{game.title}</h3>
              <div className={styles.platforms} aria-label="Öne çıkan oyunun platformları">
                {game.platforms.map((platform) => (
                  <span key={platform}>{platform}</span>
                ))}
              </div>
              {game.featureText && <p className={styles.featureText}>{game.featureText}</p>}
              <span className={styles.cta}>
                OYUNU İNCELE <span aria-hidden="true">↗</span>
              </span>
            </div>
          </div>
        </Link>
        {companions.map((item) => (
          <Link
            key={item.slug}
            className={styles.companion}
            to={`/oyun/${item.slug}`}
            state={{ catalogSearch: search }}
            aria-label={`${item.title} · Haftanın diğer oyunları`}
          >
            <GameCover game={item} />
            <span className={styles.title}>{item.title}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
