import { Link } from 'react-router';
import type { Game } from '../data/games';
import styles from './GameCard.module.css';
export function GameCard({ game, search }: { game: Game; search: string }) {
  return <Link className={styles.card} to={`/oyun/${game.slug}`} state={{ catalogSearch: search }} aria-label={`${game.title} oyununu incele`}>
    <picture className={styles.cover}><source media="(max-width: 599px)" srcSet={game.cover.replace('-card.svg', '-mobile-card.svg')} /><img src={game.cover} alt="" width="304" height="200" /></picture>
    <div className={styles.info}><h2>{game.title}</h2><p>{game.genre} · {game.theme}</p><span>★ {game.rating.toFixed(1)} <span className={styles.inspect}>İncele ↗</span></span></div>
  </Link>;
}
