import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { ApiError, getJson, mutateJson } from '../api/client';
import { UserAvatar } from './UserAvatar';
import { TextExcerpt } from './TextExcerpt';
import styles from './ReviewThread.module.css';

interface Reply {
  id: number;
  author: string;
  authorDisplayName?: string;
  authorAvatar?: { key: string; url: string } | null;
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

export function ListCommentReplies({
  listId,
  commentId,
  initialCount,
}: {
  listId: number;
  commentId: number;
  initialCount: number;
}) {
  const auth = useAuth();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<ReplyPage | null>(null);
  const [busy, setBusy] = useState(false);
  const [nextOffset, setNextOffset] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [text, setText] = useState('');
  const [spoiler, setSpoiler] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const base = `/api/lists/${listId}/comments/${commentId}/replies`;
  function fail(e: unknown) {
    setError(e instanceof ApiError ? e.message : 'Yanıt işlemi tamamlanamadı. Tekrar dene.');
    if (e instanceof ApiError && [401, 403].includes(e.status)) void auth.refresh();
  }
  async function load(append = false) {
    setBusy(true);
    setError('');
    try {
      const next = await getJson<ReplyPage>(
        `${base}?offset=${append ? nextOffset : 0}`,
        new AbortController().signal,
      );
      setNextOffset(next.offset + next.items.length);
      setData((old) => ({
        ...next,
        items:
          append && old
            ? [
                ...old.items,
                ...next.items.filter((x) => !old.items.some((y) => y.id === x.id)),
              ].sort((a, b) => a.id - b.id)
            : next.items,
      }));
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  function reset() {
    setText('');
    setSpoiler(false);
    setEditing(null);
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!data || !text.trim() || busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const saved = await mutateJson<Reply>(
        editing ? `/api/me/list-replies/${editing}` : `/api/me/list-comments/${commentId}/replies`,
        editing ? 'PUT' : 'POST',
        { text, isSpoiler: spoiler },
        auth.csrfToken,
      );
      setNotice(editing ? 'Yanıtın güncellendi.' : 'Yanıtın eklendi.');
      setData({
        ...data,
        items: editing
          ? data.items.map((item) => (item.id === editing ? saved : item))
          : [...data.items, saved],
        total: data.total + (editing ? 0 : 1),
      });
      reset();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  async function remove(id: number) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await mutateJson(`/api/me/list-replies/${id}`, 'DELETE', undefined, auth.csrfToken);
      if (editing === id) reset();
      setDeleting(null);
      setNotice('Yanıt kaldırıldı.');
      if (data) {
        const index = data.items.findIndex((item) => item.id === id);
        if (index >= 0 && index < nextOffset) setNextOffset(Math.max(0, nextOffset - 1));
        setData({
          ...data,
          items: data.items.filter((item) => item.id !== id),
          total: Math.max(0, data.total - 1),
        });
      }
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <button
        className={styles.toggle}
        aria-expanded={open}
        aria-controls={`list-replies-${commentId}`}
        disabled={busy}
        onClick={() => {
          setOpen(!open);
          if (!open && !data) void load();
        }}
      >
        ↳ Yanıtla ({data?.total ?? initialCount})
      </button>
      {open && (
        <section
          className={styles.discussion}
          id={`list-replies-${commentId}`}
          aria-label="Yorum yanıtları"
        >
          {error && (
            <p className={styles.feedback} role="alert">
              {error} <button onClick={() => void load()}>Yeniden dene</button>
            </p>
          )}
          {notice && (
            <p className={styles.feedback} role="status">
              {notice}
            </p>
          )}
          {busy && !data && <p role="status">Yanıtlar yükleniyor…</p>}
          {data?.items.map((reply) => {
            const name =
              auth.user?.username === reply.author
                ? auth.user.displayName
                : reply.authorDisplayName || reply.author;
            return (
              <article className={styles.reply} key={reply.id}>
                <header className={styles.replyHeader}>
                  <UserAvatar
                    user={
                      auth.user?.username === reply.author
                        ? auth.user
                        : { displayName: name, avatar: reply.authorAvatar ?? null }
                    }
                    size={30}
                    label={`${name} profil fotoğrafı`}
                  />
                  <Link to={`/oyuncu/${encodeURIComponent(reply.author)}`}>{name}</Link>
                  <time dateTime={reply.updatedAt}>
                    {new Date(reply.updatedAt).toLocaleDateString('tr-TR')}
                  </time>
                </header>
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
                    <button
                      disabled={busy}
                      onClick={() => {
                        setEditing(reply.id);
                        setText(reply.text);
                        setSpoiler(reply.isSpoiler);
                        setNotice('');
                      }}
                    >
                      Yanıtı düzenle
                    </button>
                    <button disabled={busy} onClick={() => setDeleting(reply.id)}>
                      Yanıtı kaldır
                    </button>
                  </div>
                )}
                {deleting === reply.id && (
                  <div className={styles.confirm}>
                    <p>Bu yanıt kaldırılsın mı?</p>
                    <button disabled={busy} onClick={() => void remove(reply.id)}>
                      Evet, yanıtı kaldır
                    </button>
                    <button disabled={busy} onClick={() => setDeleting(null)}>
                      Vazgeç
                    </button>
                  </div>
                )}
              </article>
            );
          })}
          {data && data.items.length < data.total && (
            <button className={styles.toggle} disabled={busy} onClick={() => void load(true)}>
              Daha fazla yanıt
            </button>
          )}
          {auth.user ? (
            <form className={styles.form} onSubmit={save}>
              <label htmlFor={`list-reply-text-${commentId}`}>
                {editing ? 'Yanıtını düzenle' : 'Yoruma yanıt yaz'}
              </label>
              <textarea
                id={`list-reply-text-${commentId}`}
                rows={3}
                maxLength={2000}
                required
                disabled={busy || !data}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <label className={styles.checkbox}>
                <input
                  type="checkbox"
                  checked={spoiler}
                  disabled={busy}
                  onChange={(e) => setSpoiler(e.target.checked)}
                />
                Yanıtım spoiler içeriyor.
              </label>
              <div className={styles.formActions}>
                {editing && (
                  <button type="button" disabled={busy} onClick={reset}>
                    Vazgeç
                  </button>
                )}
                <button className={styles.submit} disabled={busy || !data || !text.trim()}>
                  {busy ? 'Kaydediliyor…' : editing ? 'Yanıtı güncelle' : 'Yanıtı gönder'}
                </button>
              </div>
            </form>
          ) : (
            <Link
              className={styles.toggle}
              to={`/giris?sonraki=${encodeURIComponent(`/liste/${listId}`)}`}
            >
              Yanıt yazmak için giriş yap
            </Link>
          )}
        </section>
      )}
    </div>
  );
}
