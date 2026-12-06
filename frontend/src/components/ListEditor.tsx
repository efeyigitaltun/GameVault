import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { ApiError, mutateJson } from '../api/client';
import { useApi } from '../hooks/useApi';
import type { GameList, GameSummary } from '../types/catalog';
import type { PlayerList } from '../types/lists';
import { Action } from './Action';
import { Modal } from './Modal';
import { RequestState } from './RequestState';
import styles from './ListEditor.module.css';

export function ListEditor({
  list,
  onSaved,
  onClose,
}: {
  list?: PlayerList;
  onSaved: (list: PlayerList) => void;
  onClose: () => void;
}) {
  const auth = useAuth();
  const [title, setTitle] = useState(list?.title ?? '');
  const [description, setDescription] = useState(list?.description ?? '');
  const [isPublic, setPublic] = useState(list?.isPublic ?? false);
  const [selected, setSelected] = useState<GameSummary[]>(list?.games ?? []);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const catalog = useApi<GameList>(`/api/games?q=${encodeURIComponent(query)}&limit=12`, 200);

  function move(index: number, direction: number) {
    const next = [...selected];
    [next[index], next[index + direction]] = [next[index + direction], next[index]];
    setSelected(next);
  }

  async function save() {
    setBusy(true);
    setError('');
    try {
      const saved = await mutateJson<PlayerList>(
        list ? `/api/me/lists/${list.id}` : '/api/me/lists',
        list ? 'PUT' : 'POST',
        {
          title: title.trim(),
          description: description.trim(),
          isPublic,
          games: selected.map((game) => game.slug),
        },
        auth.csrfToken,
      );
      onSaved(saved);
    } catch (failure) {
      setError(
        failure instanceof ApiError
          ? failure.message
          : 'Liste kaydedilemedi. Seçimlerin korundu; tekrar deneyebilirsin.',
      );
      if (failure instanceof ApiError && [401, 403].includes(failure.status)) void auth.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={list ? 'LİSTEYİ DÜZENLE' : 'YENİ OYUN LİSTESİ'}
      onClose={onClose}
      locked={busy}
      wide
    >
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <fieldset disabled={busy}>
          <label>
            Liste adı
            <input
              required
              maxLength={100}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          <label>
            Açıklama
            <textarea
              maxLength={1000}
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>
          <label className={styles.sharing}>
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(event) => setPublic(event.target.checked)}
            />
            Herkesle paylaş
          </label>
          <p className={styles.hint}>
            Paylaştığında kullanıcı adın, liste açıklaman ve seçtiğin oyunlar herkes tarafından
            görülebilir. Başka üyeler listene puan verebilir. Profilinin ve kütüphanenin gizliliği
            ayrı kalır.
          </p>
          <h3>Seçilen oyunlar ({selected.length}/100)</h3>
          <p className={styles.hint}>
            İlk beş oyun liste kapağında görünür. Sıralamayı oklarla değiştirebilirsin.
          </p>
          {selected.length ? (
            <ol className={styles.selected}>
              {selected.map((game, index) => (
                <li key={game.slug}>
                  <span>
                    {index + 1}. {game.title}
                    {game.isArchived ? ' (Arşivde)' : ''}
                  </span>
                  <button
                    type="button"
                    disabled={index === 0}
                    aria-label={`${game.title} yukarı taşı`}
                    onClick={() => move(index, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={index === selected.length - 1}
                    aria-label={`${game.title} aşağı taşı`}
                    onClick={() => move(index, 1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    aria-label={`${game.title} listeden çıkar`}
                    onClick={() => setSelected(selected.filter((item) => item.slug !== game.slug))}
                  >
                    Çıkar
                  </button>
                </li>
              ))}
            </ol>
          ) : (
            <p className={styles.hint}>Aşağıdan en az bir oyun ekle.</p>
          )}
          <label>
            Listeye oyun ara
            <input
              type="search"
              maxLength={100}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Oyun adı..."
            />
          </label>
          {catalog.loading ? (
            <RequestState title="OYUNLAR ARANIYOR…" />
          ) : catalog.error ? (
            <RequestState error retry={catalog.retry} />
          ) : (
            <div className={styles.results}>
              {catalog.data?.items.map((game) => {
                const added = selected.some((item) => item.slug === game.slug);
                return (
                  <button
                    type="button"
                    key={game.slug}
                    disabled={added || selected.length >= 100}
                    onClick={() => setSelected([...selected, game])}
                  >
                    {game.title}
                    <span>{added ? '✓ Eklendi' : '+ Ekle'}</span>
                  </button>
                );
              })}
              {!catalog.data?.items.length && <p>Aramana uygun oyun bulunamadı.</p>}
            </div>
          )}
        </fieldset>
        {error && (
          <p role="alert" className={styles.feedback}>
            {error}
          </p>
        )}
        <div className={styles.actions}>
          <Action type="submit" disabled={busy || !title.trim() || !selected.length}>
            {busy ? 'KAYDEDİLİYOR…' : 'LİSTEYİ KAYDET'}
          </Action>
          <Action disabled={busy} onClick={onClose}>
            VAZGEÇ
          </Action>
        </div>
      </form>
    </Modal>
  );
}
