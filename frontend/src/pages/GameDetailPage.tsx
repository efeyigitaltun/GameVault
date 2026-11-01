import { useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { Action, ActionLink } from '../components/Action';
import { games } from '../data/games';
import styles from './GameDetailPage.module.css';

export function GameDetailPage({ requireLogin }: { requireLogin: (section: string) => void }) {
  const { slug } = useParams();
  const location = useLocation();
  const game = games.find((item) => item.slug === slug);
  const catalogSearch = typeof location.state?.catalogSearch === 'string' && location.state.catalogSearch.startsWith('?') ? location.state.catalogSearch : '';
  useEffect(() => { document.title = `${game?.title ?? 'Oyun bulunamadı'} · GameVault`; }, [game]);

  if (!game) return <section className={styles.missing}><h1>OYUN BULUNAMADI.</h1><p>Bu oyun katalogda yer almıyor.</p><ActionLink to="/kesfet">KEŞFET'E DÖN</ActionLink></section>;

  const isEden = game.slug === 'echoes-of-eden';
  return <div className={styles.page}>
    <Link className={styles.back} to={`/kesfet${catalogSearch}`}>← Keşfet'e dön<span className={styles.breadcrumb}> / {game.title}</span></Link>
    <section className={styles.summary} aria-labelledby="game-title">
      <picture className={styles.cover}>
        {isEden && <source media="(max-width: 899px)" srcSet="/assets/echoes-mobile-detail.svg" />}
        <img src={isEden ? '/assets/echoes-detail.svg' : game.cover} width={isEden ? '501.6' : '304'} height={isEden ? '330' : '200'} alt={`${game.title} kapak görseli`} />
      </picture>
      <div className={styles.info}>
        <h1 id="game-title">{game.title.toUpperCase()}</h1>
        <p className={styles.metadata}>{game.genre} / {game.theme} / Tek oyunculu</p>
        <p className={styles.rating}>★ {game.rating.toFixed(1)} / 5</p>
        <p className={styles.description}>{game.description}</p>
        <div className={styles.actions}>
          <button className={styles.statusButton} onClick={() => requireLogin('Oyun durumunu seçmek')}>Oynamak istiyorum ▾</button>
          <Action onClick={() => requireLogin('Oyununu kaydetmek')}><span className={styles.desktopSave}>KAYDETMEK İÇİN GİRİŞ YAP</span><span className={styles.mobileSave}>KÜTÜPHANEME EKLE</span></Action>
          <div className={styles.mobileReview}><Action onClick={() => requireLogin('Puan vermek ve inceleme yazmak')}>PUAN VER VE İNCELE</Action></div>
        </div>
        <p className={styles.tags}>{game.tags.join(' · ')}</p>
      </div>
    </section>

    <nav className={styles.sectionLinks} aria-label="Oyun detay bölümleri"><a href="#about">Genel bakış</a><a href="#reviews">İncelemeler ({game.reviews.length})</a></nav>

    <div className={styles.details}>
      <section id="about" className={styles.about} aria-labelledby="about-title">
        <h2 id="about-title">OYUN HAKKINDA</h2><p>{game.about}</p>
        <dl><div><dt>Platform</dt><dd>{game.platforms.join(' · ')}</dd></div><div><dt>Dil</dt><dd>Türkçe · İngilizce</dd></div></dl>
      </section>
      <section id="reviews" className={styles.reviews} aria-labelledby="reviews-title">
        <div className={styles.reviewHeading}><h2 id="reviews-title">OYUNCULAR NE DİYOR?</h2><div className={styles.desktopReview}><Action onClick={() => requireLogin('İnceleme yazmak')}>İNCELEME YAZ</Action></div></div>
        {game.reviews.map((review) => <article key={review.author} className={styles.review}>
          <div><h3>{review.author}</h3><span aria-label={`${review.rating} / 5 yıldız`}>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</span></div>
          <p>{review.text}</p>
        </article>)}
      </section>
    </div>
  </div>;
}
