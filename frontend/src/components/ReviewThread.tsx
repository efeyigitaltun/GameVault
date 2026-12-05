import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { ApiError, getJson, mutateJson } from '../api/client';
import type { Game } from '../types/catalog';
import { RatingStars } from './RatingStars';
import styles from './ReviewThread.module.css';

interface Reply {
  id: number;
  author: string;
  text: string;
  isSpoiler: boolean;
  updatedAt: string;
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
  requireLogin,
}: {
  review: Game['reviews'][number];
  slug: string;
  archived: boolean;
  requireLogin: (section: string) => void;
}) {
  const auth = useAuth();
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
      <p className={styles.text}>{review.text}</p>
      <button
        className={styles.toggle}
        aria-expanded={open}
        aria-controls={`replies-${review.id}`}
        onClick={toggle}
      >
        <span aria-hidden="true">↳</span> Yanıtlar ({total}) {open ? '−' : '+'}
      </button>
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
          {replies.map((reply) => (
            <div className={styles.reply} key={reply.id}>
              <div className={styles.replyHeader}>
                <Link to={`/oyuncu/${encodeURIComponent(reply.author)}`}>{reply.author}</Link>
                <time dateTime={reply.updatedAt}>
                  {new Date(reply.updatedAt).toLocaleDateString('tr-TR')}
                </time>
              </div>
              {reply.isSpoiler ? (
                <details>
                  <summary>Spoiler — yanıtı göster</summary>
                  <p className={styles.text}>{reply.text}</p>
                </details>
              ) : (
                <p className={styles.text}>{reply.text}</p>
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
          ))}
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
          <span className={styles.initial} aria-hidden="true">
            {review.author.slice(0, 1).toUpperCase()}
          </span>
          <div>
            <h3>
              <Link to={`/oyuncu/${encodeURIComponent(review.author)}`}>{review.author}</Link>
            </h3>
            <time dateTime={review.updatedAt}>
              {new Date(review.updatedAt).toLocaleDateString('tr-TR')}
            </time>
          </div>
        </div>
        <RatingStars rating={review.rating} />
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
