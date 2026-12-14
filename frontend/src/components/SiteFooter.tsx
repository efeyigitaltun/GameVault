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
          <div className={styles.socials} aria-label="Sosyal medya">
            <span role="img" aria-label="Instagram — yakında" title="Instagram hesabı yakında">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                aria-hidden="true"
              >
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
              </svg>
            </span>
            <span role="img" aria-label="Discord — yakında" title="Discord topluluğu yakında">
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M19.7 5.2a18 18 0 0 0-4.4-1.4l-.5 1a16 16 0 0 0-5.6 0l-.5-1a18 18 0 0 0-4.4 1.4C1.5 9.4.7 13.5 1.1 17.5a18 18 0 0 0 5.4 2.7l1.1-1.8-1.7-.8.4-.3a13 13 0 0 0 11.4 0l.4.3-1.7.8 1.1 1.8a18 18 0 0 0 5.4-2.7c.5-4.6-.8-8.6-3.2-12.3ZM8.5 14.8c-1.1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2Zm7 0c-1.1 0-1.9-1-1.9-2.2s.8-2.2 1.9-2.2 1.9 1 1.9 2.2-.8 2.2-1.9 2.2Z" />
              </svg>
            </span>
            <span role="img" aria-label="X — yakında" title="X hesabı yakında">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                aria-hidden="true"
              >
                <path d="m4 3 12 18h4L8 3H4Zm0 18 7-8m2-2 7-8" />
              </svg>
            </span>
            <span role="img" aria-label="YouTube — yakında" title="YouTube kanalı yakında">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                aria-hidden="true"
              >
                <rect x="2" y="5" width="20" height="14" rx="4" />
                <path d="m10 9 5 3-5 3V9Z" fill="currentColor" stroke="none" />
              </svg>
            </span>
          </div>
        </div>
        <nav className={styles.explore} aria-label="Alt gezinme">
          <h2>Kısayollar</h2>
          <Link to="/kesfet">Keşfet</Link>
          <Link to="/listeler">Oyun listeleri</Link>
        </nav>
        <div className={styles.information}>
          <h2>Bilgi</h2>
          <PublicLinks />
          <small>© {year} GameVault</small>
        </div>
      </div>
    </footer>
  );
}
