import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { ApiError, getJson, mutateJson } from '../api/client';
import type { Game } from '../types/catalog';
import { RatingStars } from './RatingStars';
import { UserAvatar } from './UserAvatar';
import { TextExcerpt } from './TextExcerpt';
import styles from './ReviewThread.module.css';

interface Reply {
  id: number;
  author: string;
  authorDisplayName?: string;
  text: string;
  isSpoiler: boolean;
  updatedAt: string;
  authorAvatar?: { key: string; url: string } | null;
}
interface ReplyPage {
  items: Reply[];
  total: number;
  limit: number;
  offset: number;
}

export function ReviewThread({
  review,
  slug,
  archived,
  liked = false,
  requireLogin,
}: {
  review: Game['reviews'][number];
  slug: string;
  archived: boolean;
  liked?: boolean;
  requireLogin: (section: string) => void;
}) {
  const auth = useAuth();
  const reviewName =
    auth.user?.username === review.author
      ? auth.user.displayName
      : review.authorDisplayName || review.author;
  const [open, setOpen] = useState(false);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [total, setTotal] = useState(review.replyCount ?? 0);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [spoiler, setSpoiler] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [deleting, setDeleting] = useState<number | null>(null);
  const [likeState, setLikeState] = useState<{ liked: boolean; likeCount: number } | null>(null);
  const [likeBusy, setLikeBusy] = useState(false);
  const [likeError, setLikeError] = useState('');
  const currentLike = likeState ?? { liked, likeCount: review.likeCount ?? 0 };

  async function toggleLike() {
    if (!auth.user) {
      requireLogin('İncelemeyi beğenmek');
      return;
    }
    setLikeBusy(true);
    setLikeError('');
    try {
      const result = await mutateJson<{ liked: boolean; likeCount: number }>(
        `/api/me/reviews/${review.id}/like`,
        currentLike.liked ? 'DELETE' : 'PUT',
        undefined,
        auth.csrfToken,
      );
      setLikeState(result);
    } catch (failure) {
      setLikeError(
        failure instanceof ApiError ? failure.message : 'Beğeni kaydedilemedi. Tekrar dene.',
      );
      if (failure instanceof ApiError && [401, 403].includes(failure.status)) void auth.refresh();
    } finally {
      setLikeBusy(false);
    }
  }

  function fail(error: unknown) {
    setError(error instanceof ApiError ? error.message : 'İşlem tamamlanamadı. Tekrar dene.');
    if (error instanceof ApiError && [401, 403].includes(error.status)) void auth.refresh();
  }

  async function load(append = false) {
    setLoading(true);
    setError('');
    try {
      const page = await getJson<ReplyPage>(
        `/api/games/${encodeURIComponent(slug)}/reviews/${review.id}/replies?offset=${append ? replies.length : 0}`,
        new AbortController().signal,
      );
      setReplies((previous) => (append ? [...previous, ...page.items] : page.items));
      setTotal(page.total);
      setLoaded(true);
    } catch (error) {
      fail(error);
    } finally {
      setLoading(false);
    }
  }

  function toggle() {
    setOpen(!open);
    if (!open && !loaded) void load();
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const reply = await mutateJson<Reply>(
        editing ? `/api/me/replies/${editing}` : `/api/me/reviews/${review.id}/replies`,
        editing ? 'PUT' : 'POST',
        { text, isSpoiler: spoiler },
        auth.csrfToken,
      );
      if (editing)
        setReplies((previous) => previous.map((item) => (item.id === editing ? reply : item)));
      else {
        // A later reply must not jump ahead of pages that have not been loaded yet.
        if (replies.length === total) setReplies((previous) => [...previous, reply]);
        setTotal((previous) => previous + 1);
      }
      setText('');
      setSpoiler(false);
      setEditing(null);
      setNotice(editing ? 'Yanıtın güncellendi.' : 'Yanıtın eklendi.');
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await mutateJson(`/api/me/replies/${id}`, 'DELETE', undefined, auth.csrfToken);
      setReplies((previous) => previous.filter((item) => item.id !== id));
      setTotal((previous) => Math.max(0, previous - 1));
      setDeleting(null);
      if (editing === id) {
        setEditing(null);
        setText('');
        setSpoiler(false);
      }
      setNotice('Yanıtın silindi.');
    } catch (error) {
      fail(error);
    } finally {
      setBusy(false);
    }
  }

  const discussion = (
    <>
      <TextExcerpt text={review.text} />
      <div className={styles.toolbar}>
        <button
          className={styles.like}
          aria-pressed={currentLike.liked}
          aria-label={`${currentLike.liked ? 'Beğeniyi geri al' : 'İncelemeyi beğen'} (${currentLike.likeCount})`}
          disabled={auth.loading || likeBusy || (archived && !currentLike.liked)}
          onClick={() => {
            void toggleLike();
          }}
        >
          <span aria-hidden="true">{currentLike.liked ? '♥' : '♡'}</span>{' '}
          {currentLike.liked ? 'Beğendin' : 'Beğen'} <span>{currentLike.likeCount}</span>
        </button>
        <button
          className={styles.toggle}
          aria-expanded={open}
          aria-controls={`replies-${review.id}`}
          onClick={toggle}
        >
          <span aria-hidden="true">↳</span> Yanıtlar ({total}) {open ? '−' : '+'}
        </button>
      </div>
      {likeError && (
        <p role="alert" className={styles.feedback}>
          {likeError}
        </p>
      )}
      {open && (
        <div id={`replies-${review.id}`} className={styles.discussion}>
          {loading && <p role="status">Yanıtlar yükleniyor…</p>}
          {error && (
            <p role="alert" className={styles.feedback}>
              {error} {!loaded && <button onClick={() => void load()}>Yeniden dene</button>}
            </p>
          )}
          {notice && (
            <p role="status" className={styles.feedback}>
              {notice}
            </p>
          )}
          {replies.map((reply) => {
            const replyName =
              auth.user?.username === reply.author
                ? auth.user.displayName
                : reply.authorDisplayName || reply.author;
            return (
              <div className={styles.reply} key={reply.id}>
                <div className={styles.replyHeader}>
                  <UserAvatar
                    user={
                      auth.user?.username === reply.author
                        ? auth.user
                        : { displayName: replyName, avatar: reply.authorAvatar ?? null }
                    }
                    size={30}
                    label={`${replyName} profil fotoğrafı`}
                  />
                  <Link to={`/oyuncu/${encodeURIComponent(reply.author)}`}>{replyName}</Link>
                  <time dateTime={reply.updatedAt}>
                    {new Date(reply.updatedAt).toLocaleDateString('tr-TR')}
                  </time>
                </div>
                {reply.isSpoiler ? (
                  <details>
                    <summary>Spoiler — yanıtı göster</summary>
                    <TextExcerpt text={reply.text} />
                  </details>
                ) : (
                  <TextExcerpt text={reply.text} />
                )}
                {auth.user?.username === reply.author && (
                  <div className={styles.replyActions}>
                    {!archived && (
                      <button
                        disabled={busy}
                        onClick={() => {
                          setEditing(reply.id);
                          setText(reply.text);
                          setSpoiler(reply.isSpoiler);
                          setNotice('');
                        }}
                      >
                        Düzenle
                      </button>
                    )}
                    <button disabled={busy} onClick={() => setDeleting(reply.id)}>
                      Sil
                    </button>
                  </div>
                )}
                {deleting === reply.id && (
                  <div className={styles.confirm}>
                    <p>Bu yanıt silinsin mi?</p>
                    <button disabled={busy} onClick={() => void remove(reply.id)}>
                      Evet, yanıtı sil
                    </button>
                    <button disabled={busy} onClick={() => setDeleting(null)}>
                      Vazgeç
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          {loaded && replies.length < total && (
            <button
              className={styles.toggle}
              disabled={loading || busy}
              onClick={() => void load(true)}
            >
              Daha fazla yanıt
            </button>
          )}
          {loaded && !total && <p className={styles.hint}>Henüz yanıt yok. Sohbeti sen başlat.</p>}
          {archived ? (
            <p className={styles.hint}>Arşivlenmiş oyunlarda yeni yanıt yazılamaz.</p>
          ) : auth.user ? (
            <form className={styles.form} onSubmit={save}>
              <label htmlFor={`reply-text-${review.id}`}>
                {editing ? 'Yanıtını düzenle' : 'Bir yanıt yaz'}
              </label>
              <textarea
                id={`reply-text-${review.id}`}
                value={text}
                maxLength={2000}
                rows={3}
                required
                disabled={busy || !loaded}
                onChange={(event) => setText(event.target.value)}
                placeholder="Bu inceleme hakkında ne düşünüyorsun?"
              />
              <p className={styles.hint}>Yanıtın herkese açık görünür. {text.length}/2000</p>
              <label className={styles.checkbox}>
                <input
                  type="checkbox"
                  checked={spoiler}
                  disabled={busy}
                  onChange={(event) => setSpoiler(event.target.checked)}
                />
                Yanıtım spoiler içeriyor.
              </label>
              <div className={styles.formActions}>
                {editing && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setEditing(null);
                      setText('');
                      setSpoiler(false);
                    }}
                  >
                    Vazgeç
                  </button>
                )}
                <button className={styles.submit} disabled={busy || !loaded || !text.trim()}>
                  {busy ? 'Kaydediliyor…' : editing ? 'Yanıtı güncelle' : 'Yanıtı gönder'}
                </button>
              </div>
            </form>
          ) : (
            <button className={styles.toggle} onClick={() => requireLogin('Yanıt yazmak')}>
              Yanıt yazmak için giriş yap
            </button>
          )}
        </div>
      )}
    </>
  );

  return (
    <article className={styles.card}>
      <header className={styles.header}>
        <div className={styles.author}>
          <UserAvatar
            user={
              auth.user?.username === review.author
                ? auth.user
                : { displayName: reviewName, avatar: review.authorAvatar ?? null }
            }
            size={44}
            label={`${reviewName} profil fotoğrafı`}
          />
          <div>
            <h3>
              <Link to={`/oyuncu/${encodeURIComponent(review.author)}`}>{reviewName}</Link>
            </h3>
            <time dateTime={review.updatedAt}>
              {new Date(review.updatedAt).toLocaleDateString('tr-TR')}
            </time>
          </div>
        </div>
        <RatingStars rating={review.rating} badge />
      </header>
      {review.isSpoiler ? (
        <details>
          <summary>Spoiler — incelemeyi göster</summary>
          {discussion}
        </details>
      ) : (
        discussion
      )}
    </article>
  );
}
