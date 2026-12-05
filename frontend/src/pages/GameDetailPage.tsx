import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { Action, ActionLink } from '../components/Action';
import { RequestState } from '../components/RequestState';
import { ReviewDialog } from '../components/ReviewDialog';
import { useApi } from '../hooks/useApi';
import { ApiError, mutateJson } from '../api/client';
import { statusLabels } from '../types/catalog';
import type { Game, LibraryStatus, PersonalGame } from '../types/catalog';
import { useAuth } from '../auth/AuthContext';
import personalStyles from '../components/Personal.module.css';
import styles from './GameDetailPage.module.css';

export function GameDetailPage({ requireLogin }: { requireLogin: (section: string) => void }) {
  const { slug = '' } = useParams();
  return <Detail key={slug} slug={slug} requireLogin={requireLogin} />;
}

function Detail({ slug, requireLogin }: { slug: string; requireLogin: (section: string) => void }) {
  const auth = useAuth();
  const { refresh } = auth;
  const location = useLocation();
  const request = useApi<Game>(`/api/games/${encodeURIComponent(slug)}`);
  const personal = useApi<PersonalGame>(
    `/api/me/games/${encodeURIComponent(slug)}`,
    0,
    Boolean(auth.user),
  );
  const [draftStatus, setDraftStatus] = useState<LibraryStatus>();
  const [reviewOpen, setReviewOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const game = request.data;
  const own = personal.data;
  const status = draftStatus ?? own?.status ?? 'want_to_play';
  const catalogSearch =
    typeof location.state?.catalogSearch === 'string' &&
    location.state.catalogSearch.startsWith('?')
      ? location.state.catalogSearch
      : '';
  useEffect(() => {
    document.title = `${game?.title ?? 'Oyun detayı'} · GameVault`;
  }, [game]);
  useEffect(() => {
    if (personal.error?.status === 401) void refresh();
  }, [personal.error, refresh]);

  async function save() {
    if (!auth.user) {
      requireLogin('Oyununu kaydetmek');
      return;
    }
    setBusy(true);
    setNotice('');
    setError('');
    try {
      await mutateJson(`/api/me/library/${slug}`, 'PUT', { status }, auth.csrfToken);
      setNotice('Oyun durumun kütüphanene kaydedildi.');
      personal.retry();
      setDraftStatus(undefined);
    } catch (error) {
      setError(
        error instanceof ApiError
          ? error.message
          : 'Kaydedilemedi. Bağlantını kontrol edip tekrar dene.',
      );
      if (error instanceof ApiError && [401, 403].includes(error.status)) void auth.refresh();
    } finally {
      setBusy(false);
    }
  }
  function openReview() {
    if (!auth.user) {
      requireLogin('Puan vermek ve inceleme yazmak');
      return;
    }
    setNotice('');
    setError('');
    setReviewOpen(true);
  }
  if (request.loading && !game) return <RequestState title="OYUN DETAYI YÜKLENİYOR…" />;
  if (request.error && request.error.status !== 404)
    return <RequestState error retry={request.retry} />;
  if (!game)
    return (
      <section className={styles.missing}>
        <h1>OYUN BULUNAMADI.</h1>
        <p>Bu oyun katalogda yer almıyor.</p>
        <ActionLink to="/kesfet">KEŞFET'E DÖN</ActionLink>
      </section>
    );
  const disabled = Boolean(auth.user) && (busy || personal.loading || !own || game.isArchived);
  const saved = own?.status === status;

  return (
    <div className={styles.page}>
      <Link className={styles.back} to={`/kesfet${catalogSearch}`}>
        ← Keşfet'e dön<span className={styles.breadcrumb}> / {game.title}</span>
      </Link>
      {notice && (
        <p className={personalStyles.feedback} role="status">
          {notice} <Link to="/kutuphanem">Kütüphaneme git →</Link>
        </p>
      )}
      {error && (
        <p className={personalStyles.feedback} role="alert">
          {error}
        </p>
      )}
      {personal.error && (
        <div className={personalStyles.feedback} role="alert">
          Kişisel oyun bilgilerin yüklenemedi.{' '}
          <button onClick={personal.retry}>Yeniden dene</button>
        </div>
      )}
      {game.isArchived && (
        <p className={personalStyles.feedback}>
          Bu oyun arşivlendi. Geçmiş kayıtlarını görüntüleyebilir ve kütüphanenden kaldırabilirsin.
        </p>
      )}
      <section className={styles.summary} aria-labelledby="game-title">
        <picture className={styles.cover}>
          <source media="(max-width: 899px)" srcSet={game.artwork.detailMobile} />
          <img
            src={game.artwork.detail}
            width="501.6"
            height="330"
            alt={`${game.title} kapak görseli`}
          />
        </picture>
        <div className={styles.info}>
          <h1 id="game-title">{game.title.toUpperCase()}</h1>
          <p className={styles.metadata}>
            {game.genre} / {game.theme} / {game.mode}
          </p>
          <p className={styles.rating}>
            ★ {game.rating.toFixed(1)} / 5{' '}
            <small>{game.isDemoRating ? 'Örnek puan' : `${game.ratingCount} oyuncu puanı`}</small>
          </p>
          <p className={styles.description}>{game.description}</p>
          <div className={styles.actions}>
            {auth.user ? (
              <select
                className={`${styles.memberStatus} ${personalStyles.select}`}
                aria-label="Oyun durumu"
                value={status}
                disabled={disabled}
                onChange={(event) => setDraftStatus(event.target.value as LibraryStatus)}
              >
                {Object.entries(statusLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            ) : (
              <button
                className={styles.statusButton}
                disabled={auth.loading}
                onClick={() => requireLogin('Oyun durumunu seçmek')}
              >
                Oynamak istiyorum ▾
              </button>
            )}
            <Action
              disabled={auth.loading || disabled || Boolean(auth.user && saved)}
              onClick={() => {
                void save();
              }}
            >
              <span className={styles.desktopSave}>
                {auth.user
                  ? busy
                    ? 'KAYDEDİLİYOR…'
                    : saved
                      ? 'KÜTÜPHANEYE EKLENDİ ✓'
                      : own?.status
                        ? 'DURUMU KAYDET'
                        : 'KÜTÜPHANEME EKLE'
                  : 'KAYDETMEK İÇİN GİRİŞ YAP'}
              </span>
              <span className={styles.mobileSave}>
                {busy
                  ? 'KAYDEDİLİYOR…'
                  : saved
                    ? 'KÜTÜPHANEYE EKLENDİ ✓'
                    : own?.status
                      ? 'DURUMU KAYDET'
                      : 'KÜTÜPHANEME EKLE'}
              </span>
            </Action>
            <div className={styles.mobileReview}>
              <Action disabled={auth.loading || disabled} onClick={openReview}>
                {own?.review ? 'İNCELEMEMİ DÜZENLE' : 'PUAN VER VE İNCELE'}
              </Action>
            </div>
          </div>
          <p className={styles.tags}>{game.tags.join(' · ')}</p>
          {own?.review && <p className={styles.metadata}>Senin puanın: {own.review.rating} / 5</p>}
        </div>
      </section>
      <nav className={styles.sectionLinks} aria-label="Oyun detay bölümleri">
        <a href="#about">Genel bakış</a>
        <a href="#reviews">İncelemeler ({game.reviewCount})</a>
      </nav>
      <div className={styles.details}>
        <section id="about" className={styles.about} aria-labelledby="about-title">
          <h2 id="about-title">OYUN HAKKINDA</h2>
          <p>{game.about}</p>
          <dl>
            <div>
              <dt>Platform</dt>
              <dd>{game.platforms.join(' · ')}</dd>
            </div>
            <div>
              <dt>Dil</dt>
              <dd>{game.languages.join(' · ')}</dd>
            </div>
          </dl>
        </section>
        <section id="reviews" className={styles.reviews} aria-labelledby="reviews-title">
          <div className={styles.reviewHeading}>
            <h2 id="reviews-title">OYUNCULAR NE DİYOR?</h2>
            <div className={styles.desktopReview}>
              <Action disabled={auth.loading || disabled} onClick={openReview}>
                {own?.review ? 'İNCELEMEMİ DÜZENLE' : 'İNCELEME YAZ'}
              </Action>
            </div>
          </div>
          {!game.reviews.length && (
            <p className={styles.description}>
              Henüz oyuncu incelemesi yok. İlk incelemeyi sen yaz.
            </p>
          )}
          {game.reviews.map((review) => (
            <article key={review.id} className={styles.review}>
              <div>
                <h3>
                  <Link to={`/oyuncu/${encodeURIComponent(review.author)}`}>{review.author}</Link>
                </h3>
                <span aria-label={`${review.rating} / 5 yıldız`}>
                  {'★'.repeat(review.rating)}
                  {'☆'.repeat(5 - review.rating)}
                </span>
              </div>
              {review.isSpoiler ? (
                <details>
                  <summary>Spoiler — incelemeyi göster</summary>
                  <p>{review.text}</p>
                </details>
              ) : (
                <p>{review.text}</p>
              )}
            </article>
          ))}
          {game.reviewCount > game.reviews.length && (
            <p className={styles.tags}>Son {game.reviews.length} inceleme gösteriliyor.</p>
          )}
          {!game.reviews.length && game.previewReviews.length > 0 && (
            <>
              <p className={styles.tags}>ÖRNEK İNCELEMELER · TASARIM ÖNİZLEMESİ</p>
              {game.previewReviews.map((review) => (
                <article key={review.author} className={styles.review}>
                  <div>
                    <h3>{review.author} · Örnek</h3>
                    <span>{'★'.repeat(review.rating)}</span>
                  </div>
                  <p>{review.text}</p>
                </article>
              ))}
            </>
          )}
        </section>
      </div>
      {reviewOpen && (
        <ReviewDialog
          game={game}
          value={own?.review ?? null}
          onClose={() => setReviewOpen(false)}
          onSaved={() => {
            setReviewOpen(false);
            setNotice('Puan ve inceleme bilgilerin güncellendi.');
            personal.retry();
            request.retry();
          }}
        />
      )}
    </div>
  );
}
