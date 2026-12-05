import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../auth/AuthContext';
import { ApiError, mutateJson } from '../api/client';
import type { GameSummary, OwnReview } from '../types/catalog';
import { Modal } from './Modal';
import { Action } from './Action';
import styles from './Personal.module.css';

export function ReviewDialog({
  game,
  value,
  onClose,
  onSaved,
}: {
  game: GameSummary;
  value: OwnReview | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const auth = useAuth();
  const [rating, setRating] = useState(value?.rating ?? 0);
  const [text, setText] = useState(value?.text ?? '');
  const [spoiler, setSpoiler] = useState(value?.isSpoiler ?? false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!rating) {
      setError('Önce 1–5 yıldız seç.');
      return;
    }
    await write('PUT');
  }
  async function write(method: 'PUT' | 'DELETE') {
    setBusy(true);
    setError('');
    try {
      await mutateJson(
        `/api/me/reviews/${game.slug}`,
        method,
        method === 'PUT' ? { rating, text, isSpoiler: spoiler } : undefined,
        auth.csrfToken,
      );
      onSaved();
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
  return (
    <Modal
      wide
      locked={busy}
      title={
        confirmDelete
          ? 'PUAN VE İNCELEME SİLİNSİN Mİ?'
          : value
            ? 'İNCELEMENİ DÜZENLE'
            : 'PUAN VER VE İNCELE'
      }
      onClose={onClose}
    >
      {error && (
        <p className={styles.feedback} role="alert">
          {error}
        </p>
      )}
      {confirmDelete ? (
        <div className={styles.form}>
          <p>Bu oyuna verdiğin puan ve yazdığın inceleme kaldırılacak.</p>
          <Action
            disabled={busy}
            onClick={() => {
              void write('DELETE');
            }}
          >
            EVET, SİL
          </Action>
          <button
            className={styles.secondary}
            disabled={busy}
            onClick={() => setConfirmDelete(false)}
          >
            Vazgeç
          </button>
        </div>
      ) : (
        <form className={styles.form} onSubmit={save}>
          <div className={styles.game}>
            <img src={game.artwork.cardMobile} width="104" height="68.421" alt="" />
            <div>
              <h3>{game.title}</h3>
              <p>
                {game.genre} · {game.theme}
              </p>
            </div>
          </div>
          <fieldset className={styles.rating}>
            <legend>Puanın</legend>
            <div className={styles.stars}>
              {[1, 2, 3, 4, 5].map((star) => (
                <label key={star}>
                  <input
                    type="radio"
                    name="rating"
                    aria-label={`${star} yıldız`}
                    checked={rating === star}
                    onChange={() => {
                      setRating(star);
                      setError('');
                    }}
                    disabled={busy}
                  />
                  <span aria-hidden="true">{star <= rating ? '★' : '☆'}</span>
                </label>
              ))}
            </div>
            <p>{rating ? `${rating} / 5` : 'Henüz puan vermedin'}</p>
          </fieldset>
          <label className={styles.field} htmlFor="review-text">
            İncelemen · İsteğe bağlı
          </label>
          <textarea
            id="review-text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={5000}
            rows={5}
            disabled={busy}
            placeholder="Oyun deneyimini diğer oyuncularla paylaş…"
          />
          <p className={styles.hint}>
            İncelemen oyun sayfasında herkese açık görünür. {text.length}/5000
          </p>
          <label className={styles.checkbox}>
            <input
              type="checkbox"
              checked={spoiler}
              onChange={(event) => setSpoiler(event.target.checked)}
              disabled={busy}
            />
            İncelemem spoiler içeriyor.
          </label>
          <div className={styles.actions}>
            <button className={styles.secondary} type="button" disabled={busy} onClick={onClose}>
              VAZGEÇ
            </button>
            <Action type="submit" disabled={busy}>
              {busy ? 'KAYDEDİLİYOR…' : 'PUANI VE İNCELEMEYİ KAYDET'}
            </Action>
          </div>
          {value && (
            <button
              className={styles.secondary}
              type="button"
              disabled={busy}
              onClick={() => setConfirmDelete(true)}
            >
              PUANI VE İNCELEMEYİ SİL
            </button>
          )}
        </form>
      )}
    </Modal>
  );
}
