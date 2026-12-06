import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { ApiError, getJson, mutateJson } from '../api/client';
import { Action, ActionLink } from '../components/Action';
import { GameCard } from '../components/GameCard';
import { ListEditor } from '../components/ListEditor';
import { ListComments } from '../components/ListComments';
import { Modal } from '../components/Modal';
import { RatingPicker, RatingStars } from '../components/RatingStars';
import { RequestState } from '../components/RequestState';
import { useApi } from '../hooks/useApi';
import type { PlayerList } from '../types/lists';
import styles from './ListsPage.module.css';

export function ListDetailPage() {
  const { id } = useParams();
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const api = useApi<PlayerList>(`/api/lists/${id}`, 0, !auth.loading);
  const [saved, setSaved] = useState<PlayerList | null>(null);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [draftRating, setDraftRating] = useState<number | null>(null);
  const [notice, setNotice] = useState<string>(location.state?.notice ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const list = saved ?? api.data;
  useEffect(() => {
    document.title = `${list?.title ?? 'Oyun listesi'} · GameVault`;
  }, [list?.title]);

  async function change(action: 'rate' | 'unrate' | 'delete') {
    if (!list) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (action === 'rate') {
        const result = await mutateJson<PlayerList>(
          `/api/me/lists/${list.id}/rating`,
          'PUT',
          { rating: draftRating ?? list.myRating },
          auth.csrfToken,
        );
        setSaved(result);
        setDraftRating(null);
        setNotice('Liste puanın kaydedildi.');
      } else {
        await mutateJson(
          `/api/me/lists/${list.id}${action === 'unrate' ? '/rating' : ''}`,
          'DELETE',
          undefined,
          auth.csrfToken,
        );
        if (action === 'delete') {
          navigate('/listeler?benim=1', { replace: true });
          return;
        }
        setSaved(await getJson<PlayerList>(`/api/lists/${list.id}`, new AbortController().signal));
        setDraftRating(null);
        setNotice('Liste puanın kaldırıldı.');
      }
    } catch (failure) {
      setError(
        failure instanceof ApiError
          ? failure.message
          : 'İşlem tamamlanamadı. Tekrar deneyebilirsin.',
      );
      if (failure instanceof ApiError && [401, 403].includes(failure.status)) void auth.refresh();
    } finally {
      setBusy(false);
    }
  }

  if (auth.loading || api.loading) return <RequestState title="LİSTE YÜKLENİYOR…" />;
  if (api.error)
    return (
      <section className={styles.panel}>
        {api.error.status === 404 ? (
          <>
            <h1>LİSTE BULUNAMADI.</h1>
            <p>Liste özel olabilir veya kaldırılmış olabilir.</p>
          </>
        ) : (
          <RequestState error retry={api.retry} />
        )}
        <ActionLink to="/listeler">LİSTELERE DÖN</ActionLink>
      </section>
    );
  if (!list) return null;
  const rating = draftRating ?? list.myRating ?? 0;
  return (
    <section className={styles.page}>
      <ActionLink to="/listeler">← OYUN LİSTELERİ</ActionLink>
      <div className={styles.heading}>
        <div>
          <p>
            @{list.author} · {list.gameCount} oyun ·{' '}
            {list.isPublic ? 'Herkese açık' : 'Yalnızca sen'}
          </p>
          <h1>{list.title}</h1>
          <p className={styles.description}>{list.description}</p>
        </div>
        {list.isOwner && (
          <div className={styles.actions}>
            <Action onClick={() => setEditing(true)}>LİSTEYİ DÜZENLE</Action>
            <Action onClick={() => setDeleting(true)}>LİSTEYİ SİL</Action>
          </div>
        )}
      </div>
      {notice && (
        <p role="status" className={styles.feedback}>
          {notice}
        </p>
      )}
      {error && !deleting && (
        <p role="alert" className={styles.feedback}>
          {error}
        </p>
      )}
      <section className={styles.panel} aria-label="Liste puanı">
        <h2>TOPLULUK PUANI</h2>
        {list.rating === null ? (
          <p>Henüz puan verilmedi.</p>
        ) : (
          <>
            <RatingStars rating={list.rating} />
            <p>{list.ratingCount} oyuncu puanı</p>
          </>
        )}
        {!list.isOwner &&
          (auth.user ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void change('rate');
              }}
              className={styles.ratingForm}
            >
              <RatingPicker value={rating} onChange={setDraftRating} disabled={busy} />
              <div className={styles.actions}>
                <Action type="submit" disabled={busy || !rating}>
                  {busy ? 'KAYDEDİLİYOR…' : 'LİSTE PUANINI KAYDET'}
                </Action>
                {list.myRating !== null && (
                  <Action
                    disabled={busy}
                    onClick={() => {
                      void change('unrate');
                    }}
                  >
                    PUANIMI KALDIR
                  </Action>
                )}
              </div>
            </form>
          ) : (
            <ActionLink to={`/giris?sonraki=${encodeURIComponent(`/liste/${list.id}`)}`}>
              PUAN VERMEK İÇİN GİRİŞ YAP
            </ActionLink>
          ))}
        {list.isOwner && (
          <p>
            Kendi listene puan veremezsin.{' '}
            {list.isPublic
              ? 'Diğer üyeler bu listeye puan verebilir.'
              : 'Puan alabilmek için düzenleme ekranından listeni paylaşabilirsin.'}
          </p>
        )}
      </section>
      {list.games.length ? (
        <div className={styles.games} aria-label="Listedeki oyunlar">
          {list.games.map((game) => (
            <GameCard key={game.slug} game={game} search="" />
          ))}
        </div>
      ) : (
        <div className={styles.panel}>
          <p>Bu listedeki oyunlar şu anda katalogda görünmüyor.</p>
        </div>
      )}
      <ListComments
        key={`${list.id}-${auth.user?.id ?? 'guest'}`}
        listId={list.id}
        isOwner={list.isOwner}
      />
      {editing && (
        <ListEditor
          list={list}
          onClose={() => setEditing(false)}
          onSaved={(result) => {
            setSaved(result);
            setEditing(false);
            setNotice('Listen güncellendi.');
          }}
        />
      )}
      {deleting && (
        <Modal title="LİSTEYİ SİL?" locked={busy} onClose={() => setDeleting(false)}>
          <div className={styles.panel}>
            <p>
              “{list.title}”, liste yorumları ve listeye verilen puanlar silinecek. Oyunların, oyun
              puanların ve kütüphanen korunur.
            </p>
            {error && <p role="alert">{error}</p>}
            <div className={styles.actions}>
              <Action
                disabled={busy}
                onClick={() => {
                  void change('delete');
                }}
              >
                EVET, LİSTEYİ SİL
              </Action>
              <Action disabled={busy} onClick={() => setDeleting(false)}>
                VAZGEÇ
              </Action>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
