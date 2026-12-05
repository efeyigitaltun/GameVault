import { useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../auth/AuthContext';
import type { Account } from '../auth/AuthContext';
import { ApiError, mutateJson } from '../api/client';
import { Action } from './Action';
import { Modal } from './Modal';
import styles from '../pages/AccountPage.module.css';

export function PrivacyEditor({
  user,
  onClose,
  onSaved,
}: {
  user: Account;
  onClose: () => void;
  onSaved: (user: Account) => void;
}) {
  const auth = useAuth();
  const [profilePublic, setProfilePublic] = useState(Boolean(user.isPublic));
  const [libraryPublic, setLibraryPublic] = useState(Boolean(user.libraryIsPublic));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const updated = await mutateJson<Account>(
        '/api/account/privacy',
        'PUT',
        { isPublic: profilePublic, libraryIsPublic: profilePublic && libraryPublic },
        auth.csrfToken,
      );
      onSaved(updated);
      void auth.refresh();
    } catch (failure) {
      setError(
        failure instanceof ApiError
          ? failure.message
          : 'Gizlilik ayarların kaydedilemedi. Tekrar dene.',
      );
      if (failure instanceof ApiError && [401, 403].includes(failure.status)) void auth.refresh();
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal locked={busy} title="GİZLİLİK AYARLARI" onClose={onClose}>
      <form className={styles.form} onSubmit={save} aria-busy={busy}>
        {error && (
          <p className={styles.feedback} role="alert">
            {error}
          </p>
        )}
        <div className={styles.field}>
          <label htmlFor="profile-visibility">Profil görünürlüğü</label>
          <select
            id="profile-visibility"
            value={profilePublic ? 'public' : 'private'}
            disabled={busy}
            aria-describedby="profile-visibility-hint"
            onChange={(event) => {
              const value = event.target.value === 'public';
              setProfilePublic(value);
              if (!value) setLibraryPublic(false);
            }}
          >
            <option value="private">Yalnızca ben</option>
            <option value="public">Herkese açık</option>
          </select>
          <p className={styles.hint} id="profile-visibility-hint">
            Herkese açık seçersen görünen adın, kullanıcı adın, biyografin ve profil görselin
            başkalarına görünür.
          </p>
        </div>
        <div className={styles.field}>
          <label htmlFor="library-visibility">Kütüphane görünürlüğü</label>
          <select
            id="library-visibility"
            value={libraryPublic ? 'public' : 'private'}
            disabled={busy || !profilePublic}
            aria-describedby="library-visibility-hint"
            onChange={(event) => setLibraryPublic(event.target.value === 'public')}
          >
            <option value="private">Yalnızca ben</option>
            <option value="public">Herkese açık</option>
          </select>
          <p className={styles.hint} id="library-visibility-hint">
            {profilePublic
              ? 'Herkese açık seçersen kütüphanendeki oyunlar, oyun durumları ve bu oyunlara verdiğin puanlar görünür.'
              : 'Kütüphaneni paylaşmak için önce profilini herkese açık yapmalısın.'}
          </p>
        </div>
        <p className={styles.privacyHint}>
          E-postan ve oyuncu karakteri/Gemini yorumun yalnızca sana görünür. Bu ayarlar, oyun
          sayfalarında yayımladığın herkese açık incelemeleri gizlemez.
        </p>
        <div className={styles.formActions}>
          <button type="button" className={styles.secondary} disabled={busy} onClick={onClose}>
            VAZGEÇ
          </button>
          <Action type="submit" disabled={busy}>
            {busy ? 'KAYDEDİLİYOR…' : 'GİZLİLİĞİ KAYDET'}
          </Action>
        </div>
      </form>
    </Modal>
  );
}
