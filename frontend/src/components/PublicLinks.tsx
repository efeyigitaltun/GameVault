import styles from './PublicLinks.module.css';

export function PublicLinks() {
  return (
    <nav className={styles.links} aria-label="GameVault bilgileri">
      <a href="/hakkinda.html">Hakkında</a>
      <a href="/gizlilik.html">Gizlilik</a>
      <a href="/kullanim-kosullari.html">Kullanım koşulları</a>
    </nav>
  );
}
