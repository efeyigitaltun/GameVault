import { useEffect } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { Action, ActionLink } from '../components/Action';
import { RequestState } from '../components/RequestState';
import { useApi } from '../hooks/useApi';
import type { Game } from '../types/catalog';
import { useAuth } from '../auth/AuthContext';
import styles from './GameDetailPage.module.css';

export function GameDetailPage({ requireLogin }: { requireLogin: (section: string) => void }) {
  const auth = useAuth();
  const { slug } = useParams();
  const location = useLocation();
  const request = useApi<Game>(`/api/games/${encodeURIComponent(slug ?? '')}`);
  const game = request.data;
  const catalogSearch = typeof location.state?.catalogSearch === 'string' && location.state.catalogSearch.startsWith('?') ? location.state.catalogSearch : '';
  useEffect(() => { document.title = `${game?.title ?? 'Oyun detayı'} · GameVault`; }, [game]);

  if (request.loading) return <RequestState title="OYUN DETAYI YÜKLENİYOR…" />;
  if (request.error && request.error.status !== 404) return <RequestState error retry={request.retry} />;

  if (!game) return <section className={styles.missing}><h1>OYUN BULUNAMADI.</h1><p>Bu oyun katalogda yer almıyor.</p><ActionLink to="/kesfet">KEŞFET'E DÖN</ActionLink></section>;

  return <div className={styles.page}>
    <Link className={styles.back} to={`/kesfet${catalogSearch}`}>← Keşfet'e dön<span className={styles.breadcrumb}> / {game.title}</span></Link>
    <section className={styles.summary} aria-labelledby="game-title">
      <picture className={styles.cover}>
        <source media="(max-width: 899px)" srcSet={game.artwork.detailMobile} />
        <img src={game.artwork.detail} width="501.6" height="330" alt={`${game.title} kapak görseli`} />
      </picture>
      <div className={styles.info}>
        <h1 id="game-title">{game.title.toUpperCase()}</h1>
        <p className={styles.metadata}>{game.genre} / {game.theme} / {game.mode}</p>
        <p className={styles.rating}>★ {game.rating.toFixed(1)} / 5</p>
        <p className={styles.description}>{game.description}</p>
        <div className={styles.actions}>
          <button disabled={Boolean(auth.user)} className={styles.statusButton} onClick={() => requireLogin('Oyun durumunu seçmek')}>Oynamak istiyorum ▾</button>
          <Action disabled={Boolean(auth.user)} onClick={() => requireLogin('Oyununu kaydetmek')}><span className={styles.desktopSave}>{auth.user ? 'KÜTÜPHANEME EKLE' : 'KAYDETMEK İÇİN GİRİŞ YAP'}</span><span className={styles.mobileSave}>KÜTÜPHANEME EKLE</span></Action>
          <div className={styles.mobileReview}><Action disabled={Boolean(auth.user)} onClick={() => requireLogin('Puan vermek ve inceleme yazmak')}>PUAN VER VE İNCELE</Action></div>
        </div>
        <p className={styles.tags}>{game.tags.join(' · ')}</p>
        {auth.user && <p className={styles.description}>Oyun kaydetme ve puanlama henüz kullanıma açılmadı.</p>}
      </div>
    </section>

    <nav className={styles.sectionLinks} aria-label="Oyun detay bölümleri"><a href="#about">Genel bakış</a><a href="#reviews">İncelemeler ({game.reviews.length})</a></nav>

    <div className={styles.details}>
      <section id="about" className={styles.about} aria-labelledby="about-title">
        <h2 id="about-title">OYUN HAKKINDA</h2><p>{game.about}</p>
        <dl><div><dt>Platform</dt><dd>{game.platforms.join(' · ')}</dd></div><div><dt>Dil</dt><dd>{game.languages.join(' · ')}</dd></div></dl>
      </section>
      <section id="reviews" className={styles.reviews} aria-labelledby="reviews-title">
        <div className={styles.reviewHeading}><h2 id="reviews-title">OYUNCULAR NE DİYOR?</h2><div className={styles.desktopReview}><Action disabled={Boolean(auth.user)} onClick={() => requireLogin('İnceleme yazmak')}>İNCELEME YAZ</Action></div></div>
        {game.reviews.map((review) => <article key={review.author} className={styles.review}>
          <div><h3>{review.author}</h3><span aria-label={`${review.rating} / 5 yıldız`}>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</span></div>
          <p>{review.text}</p>
        </article>)}
      </section>
    </div>
  </div>;
}
