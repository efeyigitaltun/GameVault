import { ListCommentReplies } from './ListCommentReplies';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { ApiError, getJson, mutateJson } from '../api/client';
import { useApi } from '../hooks/useApi';
import { RequestState } from './RequestState';
import { TextExcerpt } from './TextExcerpt';
import { UserAvatar } from './UserAvatar';
import styles from './ReviewThread.module.css';

interface Comment {
  id: number;
  author: string;
  authorDisplayName?: string;
  replyCount?: number;
  authorAvatar: { key: string; url: string } | null;
  text: string;
  isSpoiler: boolean;
  updatedAt: string;
}
interface CommentPage {
  items: Comment[];
  total: number;
  limit: number;
  offset: number;
}

export function ListComments({ listId, isOwner }: { listId: number; isOwner: boolean }) {
  const auth = useAuth();
  const request = useApi<CommentPage>(`/api/lists/${listId}/comments`);
  const [local, setLocal] = useState<CommentPage | null>(null);
  const [text, setText] = useState('');
  const [spoiler, setSpoiler] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const data = local ?? request.data;

  function fail(failure: unknown) {
    setError(
      failure instanceof ApiError ? failure.message : 'Yorum işlemi tamamlanamadı. Tekrar dene.',
    );
    if (failure instanceof ApiError && [401, 403].includes(failure.status)) void auth.refresh();
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!data || !text.trim()) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const saved = await mutateJson<Comment>(
        editing ? `/api/me/list-comments/${editing}` : `/api/me/lists/${listId}/comments`,
        editing ? 'PUT' : 'POST',
        { text, isSpoiler: spoiler },
        auth.csrfToken,
      );
      setLocal({
        ...data,
        items: editing
          ? data.items.map((item) => (item.id === editing ? saved : item))
          : [saved, ...data.items],
        total: data.total + (editing ? 0 : 1),
      });
      setText('');
      setSpoiler(false);
      setEditing(null);
      setNotice(editing ? 'Yorumun güncellendi.' : 'Yorumun eklendi.');
    } catch (failure) {
      fail(failure);
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    if (!data) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await mutateJson(`/api/me/list-comments/${id}`, 'DELETE', undefined, auth.csrfToken);
      setLocal({
        ...data,
        items: data.items.filter((item) => item.id !== id),
        total: Math.max(0, data.total - 1),
      });
      if (editing === id) {
        setEditing(null);
        setText('');
        setSpoiler(false);
      }
      setDeleting(null);
      setNotice('Yorum kaldırıldı.');
    } catch (failure) {
      fail(failure);
    } finally {
      setBusy(false);
    }
  }

  async function more() {
    if (!data) return;
    setBusy(true);
    setError('');
    try {
      const next = await getJson<CommentPage>(
        `/api/lists/${listId}/comments?offset=${data.items.length}`,
        new AbortController().signal,
      );
      const known = new Set(data.items.map((item) => item.id));
      setLocal({
        ...next,
        items: [...data.items, ...next.items.filter((item) => !known.has(item.id))],
      });
    } catch (failure) {
      fail(failure);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.listComments} aria-label="Liste yorumları">
      <h2>LİSTE HAKKINDA YORUMLAR {data ? `(${data.total})` : ''}</h2>
      {request.loading && !data ? (
        <RequestState title="YORUMLAR YÜKLENİYOR…" />
      ) : request.error && !data ? (
        <RequestState error retry={request.retry} />
      ) : (
        <>
          {error && (
            <p className={styles.feedback} role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className={styles.feedback} role="status">
              {notice}
            </p>
          )}
          {data?.items.map((comment) => {
            const commentName =
              auth.user?.username === comment.author
                ? auth.user.displayName
                : comment.authorDisplayName || comment.author;
            return (
              <article className={styles.card} key={comment.id}>
                <header className={styles.header}>
                  <div className={styles.author}>
                    <UserAvatar
                      user={
                        auth.user?.username === comment.author
                          ? auth.user
                          : { displayName: commentName, avatar: comment.authorAvatar }
                      }
                      size={40}
                      label={`${commentName} profil fotoğrafı`}
                    />
                    <div>
                      <h3>
                        <Link to={`/oyuncu/${comment.author}`}>{commentName}</Link>
                      </h3>
                      <time dateTime={comment.updatedAt}>
                        {new Date(comment.updatedAt).toLocaleDateString('tr-TR')}
                      </time>
                    </div>
                  </div>
                </header>
                {comment.isSpoiler ? (
                  <details>
                    <summary>Spoiler — yorumu göster</summary>
                    <TextExcerpt text={comment.text} />
                  </details>
                ) : (
                  <TextExcerpt text={comment.text} />
                )}
                <div className={styles.replyActions}>
                  {auth.user?.username === comment.author && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        setEditing(comment.id);
                        setText(comment.text);
                        setSpoiler(comment.isSpoiler);
                        setNotice('');
                      }}
                    >
                      Yorumu düzenle
                    </button>
                  )}
                  {(isOwner || auth.user?.username === comment.author) && (
                    <button disabled={busy} onClick={() => setDeleting(comment.id)}>
                      Yorumu kaldır
                    </button>
                  )}
                </div>
                <ListCommentReplies
                  listId={listId}
                  commentId={comment.id}
                  initialCount={comment.replyCount ?? 0}
                />
                {deleting === comment.id && (
                  <div className={styles.confirm}>
                    <p>Bu yorum kaldırılsın mı?</p>
                    <button
                      disabled={busy}
                      onClick={() => {
                        void remove(comment.id);
                      }}
                    >
                      Evet, yorumu kaldır
                    </button>
                    <button disabled={busy} onClick={() => setDeleting(null)}>
                      Vazgeç
                    </button>
                  </div>
                )}
              </article>
            );
          })}
          {data && !data.total && (
            <p className={styles.listHint}>
              Henüz yorum yok. Bu liste hakkındaki düşünceni paylaş.
            </p>
          )}
          {data && data.items.length < data.total && (
            <button
              className={styles.toggle}
              disabled={busy}
              onClick={() => {
                void more();
              }}
            >
              Daha fazla yorum
            </button>
          )}
          <div className={styles.card}>
            {auth.user ? (
              <form className={styles.form} onSubmit={save}>
                <label htmlFor={`list-comment-${listId}`}>
                  {editing ? 'Liste yorumunu düzenle' : 'Listeye yorum yaz'}
                </label>
                <textarea
                  id={`list-comment-${listId}`}
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  maxLength={2000}
                  rows={3}
                  required
                  disabled={busy || !data}
                  placeholder="Bu oyun listesi hakkında ne düşünüyorsun?"
                />
                <p className={styles.hint}>
                  {text.length}/2000 · Yorumun, listeyi görebilen kişilere görünür.
                </p>
                <label className={styles.checkbox}>
                  <input
                    type="checkbox"
                    checked={spoiler}
                    disabled={busy}
                    onChange={(event) => setSpoiler(event.target.checked)}
                  />
                  Yorumum spoiler içeriyor.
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
                  <button className={styles.submit} disabled={busy || !data || !text.trim()}>
                    {busy ? 'Kaydediliyor…' : editing ? 'Yorumu güncelle' : 'Yorumu gönder'}
                  </button>
                </div>
              </form>
            ) : (
              <Link
                className={styles.toggle}
                to={`/giris?sonraki=${encodeURIComponent(`/liste/${listId}`)}`}
              >
                Yorum yazmak için giriş yap
              </Link>
            )}
          </div>
        </>
      )}
    </section>
  );
}
