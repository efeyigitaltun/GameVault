import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { Action, ActionLink } from '../components/Action';
import { RequestState } from '../components/RequestState';
import { ReviewDialog } from '../components/ReviewDialog';
import { ReviewThread } from '../components/ReviewThread';
import { RatingStars } from '../components/RatingStars';
import { GameCover } from '../components/GameCover';
import { GameStatistics } from '../components/GameStatistics';
import { backdropCover } from '../lib/portraitCovers';
import { useApi } from '../hooks/useApi';
import { ApiError, mutateJson } from '../api/client';
import { GameStatusSelect } from '../components/GameStatusSelect';
import type { Game, LibraryStatus, PersonalGame } from '../types/catalog';
import { useAuth } from '../auth/AuthContext';
import personalStyles from '../components/Personal.module.css';
import { Feedback } from '../components/Feedback';
import styles from './GameDetailPage.module.css';

export function GameDetailPage({ requireLogin }: { requireLogin: (section: string) => void }) {
  const { slug = '' } = useParams();
  return <Detail key={slug} slug={slug} requireLogin={requireLogin} />;
}

function Detail({ slug, requireLogin }: { slug: string; requireLogin: (section: string) => void }) {
  const auth = useAuth();
  const { refresh } = auth;
  const location = useLocation();
  const navigate = useNavigate();
  const activeTab = location.hash === '#reviews' ? 'reviews' : 'about';
  function selectTab(tab: 'about' | 'reviews') {
    void navigate(
      { pathname: location.pathname, search: location.search, hash: `#${tab}` },
      { replace: true, preventScrollReset: true },
    );
  }
  const request = useApi<Game>(`/api/games/${encodeURIComponent(slug)}`);
  const personal = useApi<PersonalGame>(
    `/api/me/games/${encodeURIComponent(slug)}`,
    0,
    Boolean(auth.user),
  );
  const likes = useApi<{ reviewIds: number[] }>(
    `/api/me/review-likes?game=${encodeURIComponent(slug)}`,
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
      <div className={styles.banner} aria-hidden="true">
        <img src={backdropCover(game.slug, game.artwork.card) ?? game.artwork.detail} alt="" />
      </div>
      <div className={styles.content}>
        <Link className={styles.back} to={`/kesfet${catalogSearch}`}>
          ← Keşfet'e dön<span className={styles.breadcrumb}> / {game.title}</span>
        </Link>
        {notice && (
          <Feedback title="Kaydedildi" onDismiss={() => setNotice('')}>
            {notice} <Link to="/kutuphanem">Kütüphaneme git →</Link>
          </Feedback>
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
            Bu oyun arşivlendi. Geçmiş kayıtlarını görüntüleyebilir ve kütüphanenden
            kaldırabilirsin.
          </p>
        )}
        <section className={styles.summary} aria-labelledby="game-title">
          <div className={styles.cover}>
            <GameCover game={game} alt={`${game.title} kapak görseli`} eager />
          </div>
          <div className={styles.info}>
            <h1 id="game-title">{game.title.toUpperCase()}</h1>
            <p className={styles.metadata}>
              {game.genre} / {game.theme} / {game.mode}
            </p>
            <p className={styles.description}>{game.description}</p>
            <div className={styles.platforms} aria-label="Platformlar">
              {game.platforms.map((platform) => (
                <span key={platform}>{platform}</span>
              ))}
            </div>
            <div className={styles.actions}>
              {auth.user ? (
                <GameStatusSelect
                  value={status}
                  disabled={disabled}
                  onChange={setDraftStatus}
                  supportsCompletion={game.supportsCompletion}
                />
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
              <div>
                <Action disabled={auth.loading || disabled} onClick={openReview}>
                  {own?.review ? (
                    'İNCELEMEMİ DÜZENLE'
                  ) : (
                    <>
                      <span className={styles.desktopSave}>İNCELEME YAZ</span>
                      <span className={styles.mobileSave}>PUAN VER VE İNCELE</span>
                    </>
                  )}
                </Action>
              </div>
            </div>
            <p className={styles.tags}>{game.tags.join(' · ')}</p>
            {own?.review && (
              <p className={styles.metadata}>Senin puanın: {own.review.rating} / 5</p>
            )}
          </div>
        </section>
        <div className={styles.statistics}>
          <GameStatistics game={game} />
        </div>
        <div className={styles.contentPanel}>
          <div
            className={styles.sectionLinks}
            role="tablist"
            aria-label="Oyun detay bölümleri"
            onKeyDown={(event) => {
              if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
              event.preventDefault();
              const tabs = Array.from(
                event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
              );
              const next =
                event.key === 'Home' ? 0 : event.key === 'End' ? 1 : activeTab === 'about' ? 1 : 0;
              tabs[next]?.focus();
              selectTab(next === 0 ? 'about' : 'reviews');
            }}
          >
            <button
              id="tab-about"
              role="tab"
              aria-selected={activeTab === 'about'}
              aria-controls="panel-about"
              tabIndex={activeTab === 'about' ? 0 : -1}
              onClick={() => selectTab('about')}
            >
              Genel bakış
            </button>
            <button
              id="tab-reviews"
              role="tab"
              aria-selected={activeTab === 'reviews'}
              aria-controls="panel-reviews"
              tabIndex={activeTab === 'reviews' ? 0 : -1}
              onClick={() => selectTab('reviews')}
            >
              İncelemeler <span>{game.reviewCount}</span>
            </button>
          </div>
          <section
            id="panel-about"
            role="tabpanel"
            aria-labelledby="tab-about"
            hidden={activeTab !== 'about'}
            tabIndex={0}
          >
            <div className={styles.overviewGrid}>
              <div className={styles.about}>
                <p className={styles.eyebrow}>OYUN DÜNYASINA YAKINDAN BAK</p>
                <h2>OYUN HAKKINDA</h2>
                <p>{game.about}</p>
                <div className={styles.tagList}>
                  {game.tags.map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                </div>
              </div>
              <aside className={styles.facts} aria-label="Oyun bilgileri">
                <h2>BİR BAKIŞTA</h2>
                {game.supportsCompletion && (
                  <div className={styles.storyTime}>
                    <span className={styles.storyIcon} aria-hidden="true">
                      ◷
                    </span>
                    <div>
                      <span>ANA HİKÂYE</span>
                      <strong>
                        {game.storyTime
                          ? `Yaklaşık ${game.storyTime.hours.toLocaleString('tr-TR')} saat`
                          : 'Süre bilgisi henüz yok'}
                      </strong>
                      {game.storyTime && (
                        <>
                          <p>Yan görevler ve DLC hariç. Oynama tarzına göre değişir.</p>
                          <a href={game.storyTime.source} target="_blank" rel="noopener noreferrer">
                            Süre kaynağı ↗
                          </a>
                        </>
                      )}
                    </div>
                  </div>
                )}
                <dl>
                  <div>
                    <dt>Platform</dt>
                    <dd>{game.platforms.join(' · ')}</dd>
                  </div>
                  <div>
                    <dt>Oynanış</dt>
                    <dd>{game.mode}</dd>
                  </div>
                  <div>
                    <dt>Tema</dt>
                    <dd>{game.theme}</dd>
                  </div>
                  <div>
                    <dt>Dil</dt>
                    <dd>{game.languages.join(' · ')}</dd>
                  </div>
                </dl>
                <button className={styles.readReviews} onClick={() => selectTab('reviews')}>
                  Oyuncu incelemelerine bak →
                </button>
              </aside>
            </div>
          </section>
          <section
            id="panel-reviews"
            role="tabpanel"
            aria-labelledby="tab-reviews"
            hidden={activeTab !== 'reviews'}
            tabIndex={0}
          >
            <div className={styles.reviews}>
              <div className={styles.reviewHeading}>
                <div>
                  <p className={styles.eyebrow}>TOPLULUKTAN</p>
                  <h2>OYUNCULAR NE DİYOR?</h2>
                  <p className={styles.reviewSubtitle}>
                    {game.reviewCount} inceleme · {game.ratingCount} oyuncu puanı
                  </p>
                </div>
                {game.ratingCount > 0 && <RatingStars rating={game.rating} />}
              </div>
              {!game.reviews.length && (
                <div className={styles.emptyReviews}>
                  <span aria-hidden="true">✎</span>
                  <h3>İlk sözü sen söyle.</h3>
                  <p>Oyun deneyimini paylaş, diğer oyuncuların seçim yapmasına yardımcı ol.</p>
                  <Action disabled={auth.loading || disabled} onClick={openReview}>
                    İLK İNCELEMEYİ YAZ
                  </Action>
                </div>
              )}
              {game.reviews.map((review) => (
                <ReviewThread
                  key={`${review.id}-${auth.user?.id ?? 'guest'}`}
                  review={review}
                  slug={slug}
                  archived={game.isArchived}
                  liked={likes.data?.reviewIds.includes(review.id) ?? false}
                  requireLogin={requireLogin}
                />
              ))}
              {game.reviewCount > game.reviews.length && (
                <p className={styles.reviewSubtitle}>
                  Son {game.reviews.length} inceleme gösteriliyor.
                </p>
              )}
              {!game.reviews.length && game.previewReviews.length > 0 && (
                <>
                  <p className={styles.reviewSubtitle}>ÖRNEK İNCELEMELER · TASARIM ÖNİZLEMESİ</p>
                  {game.previewReviews.map((review) => (
                    <article key={review.author} className={styles.previewReview}>
                      <h3>{review.author} · Örnek</h3>
                      <RatingStars rating={review.rating} />
                      <p>{review.text}</p>
                    </article>
                  ))}
                </>
              )}
            </div>
          </section>
        </div>
      </div>
      {reviewOpen && (
        <ReviewDialog
          game={game}
          value={own?.review ?? null}
          onClose={() => setReviewOpen(false)}
          onSaved={() => {
            setReviewOpen(false);
            setNotice('Puan ve inceleme bilgilerin güncellendi.');
            selectTab('reviews');
            personal.retry();
            request.retry();
          }}
        />
      )}
    </div>
  );
}
