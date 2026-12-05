import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../auth/AuthContext';
import type { Account } from '../auth/AuthContext';
import { ApiError, mutateJson } from '../api/client';
import { Action } from './Action';
import { Modal } from './Modal';
import { AvatarEditor } from './AvatarEditor';
import { UserAvatar } from './UserAvatar';
import { PrivacyEditor } from './PrivacyEditor';
import styles from '../pages/AccountPage.module.css';

export function ProfileEditor({
  user,
  onClose,
  onSaved,
  onAvatarSaved,
  onPrivacySaved,
}: {
  user: Account;
  onClose: () => void;
  onSaved: (user: Account) => void;
  onAvatarSaved: (user: Account) => void;
  onPrivacySaved: (user: Account) => void;
}) {
  const auth = useAuth();
  const [displayName, setDisplayName] = useState(user.displayName);
  const [bio, setBio] = useState(user.bio);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [invalidName, setInvalidName] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [returnFocus, setReturnFocus] = useState<string>();
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const name = displayName.trim();
    const characters = [...name];
    const invalid =
      !name ||
      characters.length > 80 ||
      characters.some(
        (character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127,
      );
    setInvalidName(invalid);
    if (invalid) {
      setError('Görünen adın 1–80 karakter ve tek satır olmalı.');
      return;
    }
    if ([...bio.trim()].length > 500) {
      setError('Biyografin en fazla 500 karakter olabilir.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const saved = await mutateJson<Account>(
        '/api/account/profile',
        'PUT',
        { displayName: name, bio: bio.trim() },
        auth.csrfToken,
      );
      onSaved(saved);
      void auth.refresh();
    } catch (failure) {
      setError(
        failure instanceof ApiError
          ? failure.message
          : 'Profilin kaydedilemedi. Bağlantını kontrol edip tekrar dene.',
      );
      if (failure instanceof ApiError && [401, 403].includes(failure.status)) void auth.refresh();
    } finally {
      setBusy(false);
    }
  }

  function returnToProfile(selector: string) {
    setAvatarOpen(false);
    setPrivacyOpen(false);
    setReturnFocus(selector);
  }
  if (avatarOpen)
    return (
      <AvatarEditor
        user={user}
        onClose={() => returnToProfile('#profile-avatar-change')}
        onSaved={(updated) => {
          onAvatarSaved(updated);
          returnToProfile('#profile-avatar-change');
        }}
      />
    );
  if (privacyOpen)
    return (
      <PrivacyEditor
        user={user}
        onClose={() => returnToProfile('#profile-privacy-change')}
        onSaved={(updated) => {
          onPrivacySaved(updated);
          returnToProfile('#profile-privacy-change');
        }}
      />
    );

  return (
    <Modal
      locked={busy}
      title="PROFİLİNİ DÜZENLE"
      onClose={onClose}
      initialFocusSelector={returnFocus}
    >
      <form className={styles.form} onSubmit={save} noValidate aria-busy={busy}>
        {error && (
          <p
            ref={errorRef}
            tabIndex={-1}
            className={styles.feedback}
            role="alert"
            id="profile-error"
          >
            {error}
          </p>
        )}
        <div className={styles.avatarSettings}>
          <UserAvatar user={user} size={64} />
          <div>
            <h3>Profil fotoğrafı</h3>
            <button
              id="profile-avatar-change"
              type="button"
              className={styles.avatarButton}
              disabled={busy}
              onClick={() => setAvatarOpen(true)}
            >
              GÖRSELİ DEĞİŞTİR
            </button>
            <p>Görselin kendi penceresinde kaydedilir.</p>
          </div>
        </div>
        <div className={styles.field}>
          <label htmlFor="profile-name">Görünen ad</label>
          <input
            id="profile-name"
            value={displayName}
            onChange={(event) => {
              setDisplayName(event.target.value);
              setInvalidName(false);
            }}
            maxLength={80}
            autoComplete="nickname"
            disabled={busy}
            aria-invalid={invalidName}
            aria-describedby={invalidName ? 'profile-error profile-name-hint' : 'profile-name-hint'}
          />
          <p className={styles.hint} id="profile-name-hint">
            Profilinde görünecek ad. Kullanıcı adın: @{user.username}
          </p>
        </div>
        <div className={styles.field}>
          <label htmlFor="profile-bio">Biyografi · İsteğe bağlı</label>
          <textarea
            id="profile-bio"
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            maxLength={500}
            rows={5}
            disabled={busy}
            aria-describedby="profile-bio-hint"
            placeholder="Kendini ve sevdiğin oyunları kısaca anlat…"
          />
          <p className={styles.hint} id="profile-bio-hint">
            {[...bio].length}/500 karakter
          </p>
        </div>
        <div className={styles.formActions}>
          <button type="button" className={styles.secondary} disabled={busy} onClick={onClose}>
            VAZGEÇ
          </button>
          <Action type="submit" disabled={busy}>
            {busy ? 'KAYDEDİLİYOR…' : 'PROFİLİ KAYDET'}
          </Action>
        </div>
        <div className={styles.privacySettings}>
          <h3>Gizlilik</h3>
          <p>
            Profil: {user.isPublic ? 'Herkese açık' : 'Yalnızca ben'} · Kütüphane:{' '}
            {user.libraryIsPublic ? 'Herkese açık' : 'Yalnızca ben'}
          </p>
          <button
            id="profile-privacy-change"
            type="button"
            className={styles.secondary}
            disabled={busy}
            onClick={() => setPrivacyOpen(true)}
          >
            GİZLİLİĞİ DÜZENLE
          </button>
          <p>Gizlilik ayarın kendi penceresinde kaydedilir.</p>
        </div>
      </form>
    </Modal>
  );
}
