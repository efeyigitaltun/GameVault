import { Link } from 'react-router';
import { PublicLinks } from './PublicLinks';
import styles from './SiteFooter.module.css';

const year = new Date().getFullYear();

export function SiteFooter() {
  return (
    <footer className={styles.footer} aria-label="Site alt bilgisi">
      <div className={styles.inner}>
        <div className={styles.brand}>
          <Link to="/" aria-label="GameVault ana sayfa">
            GAMEVAULT
          </Link>
          <p>Oyunların, listelerin, keşiflerin.</p>
        </div>
        <nav className={styles.explore} aria-label="Alt gezinme">
          <Link to="/kesfet">Keşfet</Link>
          <Link to="/listeler">Oyun listeleri</Link>
        </nav>
        <div className={styles.information}>
          <PublicLinks />
          <small>© {year} GameVault</small>
        </div>
      </div>
    </footer>
  );
}
