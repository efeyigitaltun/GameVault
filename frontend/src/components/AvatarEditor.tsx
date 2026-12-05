import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../auth/AuthContext';
import type { Account } from '../auth/AuthContext';
import { ApiError, mutateJson } from '../api/client';
import { useApi } from '../hooks/useApi';
import { croppedPhoto, cropGeometry } from '../lib/avatarCrop';
import { Action } from './Action';
import { Modal } from './Modal';
import { UserAvatar } from './UserAvatar';
import styles from './AvatarEditor.module.css';

type Choice =
  { kind: 'preset'; key: string; url: string } | { kind: 'upload' } | { kind: 'initials' };
type Preset = { key: string; name: string; url: string };

export function AvatarEditor({
  user,
  onClose,
  onSaved,
}: {
  user: Account;
  onClose: () => void;
  onSaved: (user: Account) => void;
}) {
  const auth = useAuth();
  const presets = useApi<{ items: Preset[] }>('/api/avatars');
  const [mode, setMode] = useState<'presets' | 'upload'>('presets');
  const [choice, setChoice] = useState<Choice | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [x, setX] = useState(0);
  const [y, setY] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!file) return;
    let active = true;
    const url = URL.createObjectURL(file);
    const photo = new Image();
    photo.onload = () => {
      if (!active) return;
      if (
        photo.naturalWidth * photo.naturalHeight > 16_000_000 ||
        Math.max(photo.naturalWidth, photo.naturalHeight) > 8192
      ) {
        setError('Fotoğraf en fazla 16 megapiksel ve 8192 piksel kenar uzunluğunda olabilir.');
      } else {
        setImage(photo);
        setChoice({ kind: 'upload' });
      }
      setLoading(false);
    };
    photo.onerror = () => {
      if (active) {
        setLoading(false);
        setError('Fotoğraf açılamadı. Başka bir dosya seç.');
      }
    };
    photo.src = url;
    return () => {
      active = false;
      URL.revokeObjectURL(url);
    };
  }, [file]);

  function changeMode(next: 'presets' | 'upload') {
    setMode(next);
    setChoice(null);
    setFile(null);
    setImage(null);
    setLoading(false);
    setError('');
  }
  function chooseFile(next: File | undefined) {
    if (!next) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(next.type)) {
      setError('JPG, PNG veya WebP dosyası seç.');
      return;
    }
    if (next.size > 5 * 1024 * 1024) {
      setError('Fotoğraf en fazla 5 MB olabilir.');
      return;
    }
    setError('');
    setChoice(null);
    setImage(null);
    setZoom(1);
    setX(0);
    setY(0);
    setLoading(true);
    setFile(next);
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!choice || busy || loading) return;
    setBusy(true);
    setError('');
    try {
      let saved: Account;
      if (choice.kind === 'preset')
        saved = await mutateJson<Account>(
          '/api/account/avatar',
          'PUT',
          { key: choice.key },
          auth.csrfToken,
        );
      else if (choice.kind === 'initials')
        saved = await mutateJson<Account>(
          '/api/account/avatar',
          'DELETE',
          undefined,
          auth.csrfToken,
        );
      else {
        if (!image) throw new Error('Önce bir fotoğraf seç.');
        const blob = await croppedPhoto(image, zoom, x, y);
        const response = await fetch('/api/account/avatar/upload', {
          method: 'POST',
          credentials: 'same-origin',
          signal: AbortSignal.timeout(15000),
          headers: { 'Content-Type': 'image/png', 'X-CSRF-Token': auth.csrfToken ?? '' },
          body: blob,
        });
        const data = await response.json();
        if (!response.ok)
          throw new ApiError(
            response.status,
            typeof data.detail === 'string' ? data.detail : 'Fotoğraf kaydedilemedi.',
          );
        saved = data as Account;
      }
      onSaved(saved);
      void auth.refresh();
    } catch (failure) {
      setError(
        failure instanceof ApiError
          ? failure.message
          : 'Görsel kaydedilemedi. Bağlantını kontrol edip tekrar dene.',
      );
      if (failure instanceof ApiError && [401, 403].includes(failure.status)) void auth.refresh();
    } finally {
      setBusy(false);
    }
  }
  const selectedAvatar =
    choice?.kind === 'preset'
      ? { key: choice.key, url: choice.url }
      : choice?.kind === 'initials'
        ? null
        : user.avatar;
  const geometry = image ? cropGeometry(image.naturalWidth, image.naturalHeight, zoom, x, y) : null;
  return (
    <Modal wide locked={busy} title="PROFİL GÖRSELİNİ SEÇ" onClose={onClose}>
      <form className={styles.form} onSubmit={save} aria-busy={busy}>
        {error && (
          <p className={styles.feedback} role="alert">
            {error}
          </p>
        )}
        <div className={styles.sources} role="group" aria-label="Görsel kaynağı">
          <button
            type="button"
            disabled={busy}
            aria-pressed={mode === 'presets'}
            onClick={() => changeMode('presets')}
          >
            HAZIR AVATARLAR
          </button>
          <button
            type="button"
            disabled={busy}
            aria-pressed={mode === 'upload'}
            onClick={() => changeMode('upload')}
          >
            FOTOĞRAF YÜKLE
          </button>
        </div>
        <div className={styles.preview}>
          {image && geometry && choice?.kind === 'upload' ? (
            <div className={styles.crop} role="img" aria-label="Kırpılmış fotoğraf önizlemesi">
              <img
                src={image.src}
                alt=""
                draggable={false}
                style={{
                  width: `${(image.naturalWidth / geometry.side) * 100}%`,
                  height: `${(image.naturalHeight / geometry.side) * 100}%`,
                  left: `${(-geometry.sx / geometry.side) * 100}%`,
                  top: `${(-geometry.sy / geometry.side) * 100}%`,
                }}
              />
            </div>
          ) : (
            <UserAvatar user={{ ...user, avatar: selectedAvatar }} size={112} />
          )}
          <p>Yalnızca kaydettiğinde profil görselin değişir.</p>
        </div>
        {mode === 'presets' ? (
          <>
            {presets.loading ? (
              <p role="status">Avatarlar yükleniyor…</p>
            ) : presets.error ? (
              <div>
                <p>Avatarlar yüklenemedi.</p>
                <button className={styles.secondary} type="button" onClick={presets.retry}>
                  AVATARLARI YENİDEN DENE
                </button>
              </div>
            ) : (
              <div className={styles.presets} role="group" aria-label="Hazır avatarlar">
                {presets.data?.items.map((preset) => (
                  <button
                    type="button"
                    key={preset.key}
                    disabled={busy}
                    aria-pressed={
                      (choice?.kind === 'preset'
                        ? choice.key
                        : !choice
                          ? user.avatar?.key
                          : null) === preset.key
                    }
                    onClick={() => {
                      setChoice({ kind: 'preset', key: preset.key, url: preset.url });
                      setError('');
                    }}
                  >
                    <img src={preset.url} alt="" width="80" height="80" />
                    <span>{preset.name}</span>
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className={styles.upload}>
            <label htmlFor="avatar-file">Fotoğraf seç</label>
            <input
              id="avatar-file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              onChange={(event) => {
                chooseFile(event.target.files?.[0]);
                event.target.value = '';
              }}
              aria-describedby="avatar-file-hint"
            />
            <p id="avatar-file-hint">JPG, PNG veya WebP · En fazla 5 MB ve 16 megapiksel.</p>
            {loading && <p role="status">Fotoğraf hazırlanıyor…</p>}
            {image && choice?.kind === 'upload' && (
              <div className={styles.sliders}>
                <label>
                  Yakınlaştır
                  <input
                    type="range"
                    min="1"
                    max="3"
                    step="0.01"
                    value={zoom}
                    disabled={busy}
                    onChange={(event) => setZoom(Number(event.target.value))}
                  />
                </label>
                <label>
                  Yatay konum
                  <input
                    type="range"
                    min="-100"
                    max="100"
                    value={x}
                    disabled={busy}
                    onChange={(event) => setX(Number(event.target.value))}
                  />
                </label>
                <label>
                  Dikey konum
                  <input
                    type="range"
                    min="-100"
                    max="100"
                    value={y}
                    disabled={busy}
                    onChange={(event) => setY(Number(event.target.value))}
                  />
                </label>
              </div>
            )}
          </div>
        )}
        <button
          className={styles.secondary}
          type="button"
          disabled={busy}
          onClick={() => {
            setFile(null);
            setImage(null);
            setLoading(false);
            setChoice({ kind: 'initials' });
            setError('');
          }}
        >
          BAŞHARFİMİ KULLAN
        </button>
        <div className={styles.actions}>
          <button className={styles.secondary} type="button" disabled={busy} onClick={onClose}>
            VAZGEÇ
          </button>
          <Action type="submit" disabled={!choice || busy || loading}>
            {busy ? 'KAYDEDİLİYOR…' : 'GÖRSELİ KAYDET'}
          </Action>
        </div>
      </form>
    </Modal>
  );
}
