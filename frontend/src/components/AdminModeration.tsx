import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { ApiError, mutateJson } from '../api/client';
import { useApi } from '../hooks/useApi';
import { Modal } from './Modal';
import { Pagination } from './Pagination';
import { RequestState } from './RequestState';
import { TextExcerpt } from './TextExcerpt';
import styles from '../pages/AdminPage.module.css';

type Kind = 'reviews' | 'review_replies' | 'list_comments' | 'list_replies';
interface Entry {
  id: number;
  kind: Kind;
  author: string;
  authorDisplayName: string;
  text: string;
  isSpoiler: boolean;
  updatedAt: string;
  context: string;
  path: string;
}
interface Entries {
  items: Entry[];
  total: number;
  limit: number;
  offset: number;
}
const labels: Record<Kind, string> = {
  reviews: 'Oyun incelemeleri',
  review_replies: 'İnceleme yanıtları',
  list_comments: 'Liste yorumları',
  list_replies: 'Liste yanıtları',
};

export function AdminModeration() {
  const auth = useAuth();
  const [kind, setKind] = useState<Kind>('reviews');
  const [query, setQuery] = useState('');
  const [offset, setOffset] = useState(0);
  const request = useApi<Entries>(
    `/api/admin/moderation?${new URLSearchParams({ kind, q: query, offset: String(offset), limit: '20' })}`,
    200,
  );
  const [removing, setRemoving] = useState<Entry | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function remove() {
    if (!removing || busy) return;
    setBusy(true);
    setError('');
    try {
      await mutateJson(
        `/api/admin/moderation/${removing.kind}/${removing.id}`,
        'DELETE',
        undefined,
        auth.csrfToken,
      );
      setNotice(
        removing.kind === 'reviews'
          ? 'İnceleme metni kaldırıldı. Oyuncunun puanı korundu.'
          : 'İçerik kaldırıldı.',
      );
      setRemoving(null);
      if (offset > 0 && request.data?.items.length === 1) setOffset(Math.max(0, offset - 20));
      else request.retry();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'İçerik kaldırılamadı. Tekrar dene.');
      if (e instanceof ApiError && [401, 403].includes(e.status)) void auth.refresh();
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={styles.page} aria-label="Yorum denetimi">
      <header className={styles.heading}>
        <div>
          <h1>YORUMLARI YÖNET</h1>
          <p>İncelemeleri, yorumları ve yanıtları incele.</p>
        </div>
      </header>
      <div className={styles.tools}>
        <label className={styles.field}>
          İçerik türü
          <select
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as Kind);
              setOffset(0);
              setNotice('');
            }}
          >
            {Object.entries(labels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          Yorum veya oyuncu ara
          <input
            type="search"
            maxLength={100}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOffset(0);
            }}
          />
        </label>
      </div>
      {notice && (
        <p className={styles.feedback} role="status">
          {notice}
        </p>
      )}
      {request.loading ? (
        <RequestState title="İÇERİKLER YÜKLENİYOR…" />
      ) : request.error ? (
        <RequestState error retry={request.retry} />
      ) : (
        <>
          <p className={styles.count}>{request.data?.total ?? 0} içerik</p>
          {request.data?.items.map((item) => (
            <article className={styles.moderationCard} key={`${item.kind}-${item.id}`}>
              <header className={styles.moderationHeading}>
                <div>
                  <Link to={`/oyuncu/${encodeURIComponent(item.author)}`}>
                    {item.authorDisplayName}
                  </Link>
                  <p>
                    {item.context} · {new Date(item.updatedAt).toLocaleDateString('tr-TR')}
                  </p>
                </div>
                <Link to={item.path}>İçeriğe git</Link>
              </header>
              {item.isSpoiler ? (
                <details>
                  <summary>Spoiler — metni göster</summary>
                  <TextExcerpt text={item.text} />
                </details>
              ) : (
                <TextExcerpt text={item.text} />
              )}
              <button
                className={styles.removeButton}
                onClick={() => {
                  setRemoving(item);
                  setError('');
                }}
              >
                İçeriği kaldır
              </button>
            </article>
          ))}
          {request.data?.total === 0 && <p className={styles.feedback}>Eşleşen içerik yok.</p>}
          {request.data && (
            <Pagination
              label="Yorum denetimi sayfaları"
              total={request.data.total}
              offset={offset}
              limit={20}
              onChange={setOffset}
            />
          )}
        </>
      )}
      {removing && (
        <Modal title="İÇERİĞİ KALDIR?" locked={busy} onClose={() => setRemoving(null)}>
          <div className={styles.confirm}>
            <p>
              <strong>{removing.authorDisplayName}</strong> tarafından yazılan içerik kaldırılacak.
            </p>
            <TextExcerpt text={removing.text} />
            <p>
              {removing.kind === 'reviews'
                ? 'İnceleme metni, beğenileri ve yanıtları kaldırılır. Verilen puan korunur.'
                : removing.kind === 'list_comments'
                  ? 'Yorum ve altındaki yanıtlar kaldırılır.'
                  : 'Yalnızca bu yanıt kaldırılır.'}
            </p>
            {error && (
              <p role="alert" className={styles.feedback}>
                {error}
              </p>
            )}
            <div className={styles.actions}>
              <button className={styles.removeButton} disabled={busy} onClick={() => void remove()}>
                {busy ? 'Kaldırılıyor…' : 'Evet, içeriği kaldır'}
              </button>
              <button
                className={styles.sectionButton}
                disabled={busy}
                onClick={() => setRemoving(null)}
              >
                Vazgeç
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
