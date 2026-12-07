import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../auth/AuthContext';
import { ApiError, mutateJson, readJsonResponse } from '../api/client';
import { Action } from './Action';
import { Modal } from './Modal';
import { backdropCover } from '../lib/portraitCovers';
import { coverLabels, gameModes, gameThemes, gamePlatforms } from '../types/admin';
import type { AdminGame, AdminGameInput } from '../types/admin';
import styles from '../pages/AdminPage.module.css';

const DEFAULT_GAME: AdminGameInput = {
  slug: '',
  title: '',
  theme: '',
  description: '',
  about: '',
  genres: [],
  platforms: ['PC'],
  tags: [],
  languages: ['Türkçe'],
  mode: 'Tek oyunculu',
  cover: 'vault',
  backdropMode: 'auto',
  popularity: 0,
  isFeatured: false,
  supportsCompletion: false,
  mainStoryHours: null,
  storyTimeSource: null,
  featureText: null,
};
const parseCommaSeparatedValues = (value: string) =>
  value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

export function AdminGameEditor({
  game,
  onClose,
  onSaved,
}: {
  game?: AdminGame;
  onClose: () => void;
  onSaved: (game: AdminGame) => void;
}) {
  const auth = useAuth();
  const [draft, setDraft] = useState<AdminGameInput>(() => ({ ...(game ?? DEFAULT_GAME) }));
  const [listFields, setListFields] = useState(() => ({
    genres: (game?.genres ?? []).join(', '),
    tags: (game?.tags ?? []).join(', '),
    languages: (game?.languages ?? DEFAULT_GAME.languages).join(', '),
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const [backdropFile, setBackdropFile] = useState<File | null>(null);
  const [backdropPreview, setBackdropPreview] = useState('');
  const backdropRef = useRef<HTMLInputElement>(null);
  const [extraPlatforms, setExtraPlatforms] = useState(game?.platforms ?? []);
  const [platformName, setPlatformName] = useState('');
  const platformOptions = [...new Set([...gamePlatforms, ...extraPlatforms])];
  const backdropMode = draft.backdropMode ?? 'auto';
  const backdropSource =
    backdropMode === 'upload'
      ? backdropPreview || game?.backdropUrl
      : backdropMode === 'auto' && game
        ? backdropCover(game.slug, game.coverUrl.replace('/api/admin/', '/api/'))
        : null;
  useEffect(() => {
    if (backdropPreview) return () => URL.revokeObjectURL(backdropPreview);
  }, [backdropPreview]);

  function chooseBackdrop(file: File | undefined) {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('JPG, PNG veya WebP dosyası seç.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Arka plan görseli en fazla 5 MB olabilir.');
      return;
    }
    setBackdropFile(file);
    setBackdropPreview(URL.createObjectURL(file));
    setDraft({ ...draft, backdropMode: 'upload' });
    setError('');
  }

  function addPlatform() {
    const value = platformName.trim();
    if (!value) return;
    if (value.length > 64 || draft.platforms.length >= 12) {
      setError('En fazla 12 platform seçebilirsin. Platform adı en fazla 64 karakter olmalı.');
      return;
    }
    const existing = platformOptions.find(
      (option) => option.toLocaleLowerCase('tr-TR') === value.toLocaleLowerCase('tr-TR'),
    );
    const platform = existing ?? value;
    if (!existing) setExtraPlatforms([...extraPlatforms, value]);
    if (!draft.platforms.includes(platform))
      setDraft({ ...draft, platforms: [...draft.platforms, platform] });
    setPlatformName('');
  }

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);
  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);
  function chooseCover(file: File | undefined) {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('JPG, PNG veya WebP dosyası seç.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Kapak görseli en fazla 5 MB olabilir.');
      return;
    }
    setCoverFile(file);
    setPreview(URL.createObjectURL(file));
    setDraft({ ...draft, cover: 'upload' });
    setError('');
  }

  async function saveWithArtwork(payload: AdminGameInput) {
    const form = new FormData();
    form.append('game', JSON.stringify(payload));
    if (coverFile && draft.cover === 'upload') form.append('cover', coverFile);
    if (backdropFile && backdropMode === 'upload') form.append('backdrop', backdropFile);
    const response = await fetch(
      game ? `/api/admin/games/${game.slug}/with-artwork` : '/api/admin/games-with-artwork',
      {
        method: game ? 'PUT' : 'POST',
        credentials: 'same-origin',
        headers: { 'X-CSRF-Token': auth.csrfToken ?? '' },
        body: form,
        signal: AbortSignal.timeout(30000),
      },
    );
    return readJsonResponse<AdminGame>(
      response,
      'Oyun ve görsel kaydedilemedi. Bilgileri kontrol et.',
    );
  }
  const textField = (
    key: 'title' | 'slug' | 'description' | 'about' | 'featureText',
    label: string,
    max: number,
    multiline = false,
    required = true,
  ) => (
    <label className={styles.field}>
      {label}
      {multiline ? (
        <textarea
          value={draft[key] ?? ''}
          onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
          maxLength={max}
          required={required}
          rows={key === 'about' ? 5 : 3}
        />
      ) : (
        <input
          value={draft[key] ?? ''}
          onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
          maxLength={max}
          required={required}
          readOnly={key === 'slug' && Boolean(game)}
          pattern={key === 'slug' ? '[a-z0-9]+(-[a-z0-9]+)*' : undefined}
        />
      )}
    </label>
  );
  const selectField = (key: 'theme' | 'mode', label: string, choices: string[]) => {
    const options = [...new Set([...choices, ...(game?.[key] ? [game[key]] : [])])];
    return (
      <div className={styles.field}>
        <label htmlFor={`admin-game-${key}`}>{label}</label>
        <select
          id={`admin-game-${key}`}
          required
          value={draft[key]}
          onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
        >
          <option value="" disabled>
            {label} seç
          </option>
          {options.map((value) => (
            <option value={value} key={value}>
              {value}
            </option>
          ))}
        </select>
      </div>
    );
  };

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const grouped = {
      genres: parseCommaSeparatedValues(listFields.genres),
      platforms: draft.platforms,
      tags: parseCommaSeparatedValues(listFields.tags),
      languages: parseCommaSeparatedValues(listFields.languages),
    };
    if (grouped.genres.length !== 1) {
      setError('Oyun için tek bir ana tür yaz. Diğer özellikleri etiketlere ekleyebilirsin.');
      return;
    }
    if (
      Object.entries(grouped).some(
        ([key, values]) =>
          (key !== 'tags' && !values.length) ||
          values.length > 12 ||
          values.some((value) => value.length > 64),
      )
    ) {
      setError(
        'Tür, platform ve dil alanlarını doldur. Her alana virgülle ayırarak en fazla 12 değer yaz; her değer en fazla 64 karakter olsun.',
      );
      return;
    }
    if (
      draft.supportsCompletion &&
      (draft.mainStoryHours == null) !== !draft.storyTimeSource?.trim()
    ) {
      setError('Hikâye süresi ve kaynak bağlantısını birlikte doldur veya ikisini de boş bırak.');
      return;
    }
    // Arşiv ve örnek oyun durumu sunucunun alanları; form verisine eklenmez.
    const payload: AdminGameInput = {
      slug: draft.slug.trim(),
      title: draft.title.trim(),
      theme: draft.theme.trim(),
      description: draft.description.trim(),
      about: draft.about.trim(),
      mode: draft.mode.trim(),
      cover: draft.cover,
      backdropMode,
      popularity: draft.popularity,
      isFeatured: draft.isFeatured,
      supportsCompletion: draft.supportsCompletion,
      mainStoryHours: draft.supportsCompletion ? (draft.mainStoryHours ?? null) : null,
      storyTimeSource: draft.supportsCompletion ? draft.storyTimeSource?.trim() || null : null,
      featureText: draft.featureText?.trim() || null,
      ...grouped,
    };
    setBusy(true);
    setError('');
    try {
      const result =
        (coverFile && draft.cover === 'upload') || (backdropFile && backdropMode === 'upload')
          ? await saveWithArtwork(payload)
          : await mutateJson<AdminGame>(
              game ? `/api/admin/games/${game.slug}` : '/api/admin/games',
              game ? 'PUT' : 'POST',
              payload,
              auth.csrfToken,
            );
      onSaved(result);
    } catch (failure) {
      setError(
        failure instanceof ApiError
          ? failure.message
          : 'Oyun kaydedilemedi. Bağlantını kontrol edip tekrar dene.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={game ? 'OYUNU DÜZENLE' : 'YENİ OYUN'}
      onClose={onClose}
      wide
      locked={busy}
      tone="light"
    >
      <form
        className={styles.form}
        onSubmit={(event) => {
          void save(event);
        }}
      >
        <fieldset disabled={busy} className={styles.fields}>
          {textField('title', 'Oyun adı', 200)}
          {textField('slug', 'Bağlantı adı', 120)}
          <p className={styles.hint}>
            Örnek: yeni-oyun. Küçük İngilizce harf, rakam ve tire kullan. Kaydettikten sonra
            değişmez.
          </p>
          <div className={styles.columns}>
            {selectField('theme', 'Tema', gameThemes)}
            {selectField('mode', 'Oynanış modu', gameModes)}
            <label className={styles.checkbox}>
              <input
                type="checkbox"
                checked={draft.supportsCompletion}
                onChange={(event) =>
                  setDraft({ ...draft, supportsCompletion: event.target.checked })
                }
              />
              Bitirilebilir hikâye veya kampanya var
            </label>
            <p className={styles.hint}>
              “Bitirdim” yalnızca bu seçenek açıkken kullanılabilir. Sadece rekabetçi veya sürekli
              oynanan oyunlarda kapalı bırak.
            </p>
          </div>
          {draft.supportsCompletion && (
            <div className={styles.columns}>
              <label className={styles.field}>
                Ana hikâye süresi · Saat
                <input
                  type="number"
                  min="0.5"
                  max="10000"
                  step="0.5"
                  value={draft.mainStoryHours ?? ''}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      mainStoryHours: event.target.value === '' ? null : event.target.valueAsNumber,
                    })
                  }
                />
              </label>
              <label className={styles.field}>
                Hikâye süresinin kaynak bağlantısı
                <input
                  type="url"
                  maxLength={1000}
                  value={draft.storyTimeSource ?? ''}
                  placeholder="https://..."
                  onChange={(event) =>
                    setDraft({ ...draft, storyTimeSource: event.target.value || null })
                  }
                />
              </label>
              <p className={styles.hint}>
                İsteğe bağlı. Ana hikâye için yaklaşık süreyi ve bunu doğruladığın sayfayı birlikte
                ekle. Yan görev ve DLC sürelerini dahil etme.
              </p>
            </div>
          )}
          {textField('description', 'Kısa açıklama', 2000, true)}
          {textField('about', 'Oyun hakkında', 10000, true)}
          <div className={styles.columns}>
            {Object.entries({
              genres: 'Ana tür',
              languages: 'Diller',
              tags: 'Etiketler · İsteğe bağlı',
            }).map(([key, label]) => (
              <label className={styles.field} key={key}>
                {label}
                <input
                  value={listFields[key as keyof typeof listFields]}
                  onChange={(event) => setListFields({ ...listFields, [key]: event.target.value })}
                  maxLength={key === 'genres' ? 64 : 778}
                  required={key !== 'tags'}
                />
              </label>
            ))}
          </div>
          <p className={styles.hint}>
            Tek bir ana tür yaz. Birden fazla dil ve etiketi virgülle ayır.
          </p>
          <fieldset className={styles.platformPicker}>
            <legend>Platformlar</legend>
            <p className={styles.hint}>
              Oyunun çıktığı platformları seç. Listede olmayan bir platform da ekleyebilirsin.
            </p>
            <div className={styles.platformOptions}>
              {platformOptions.map((platform) => (
                <label key={platform}>
                  <input
                    type="checkbox"
                    checked={draft.platforms.includes(platform)}
                    disabled={!draft.platforms.includes(platform) && draft.platforms.length >= 12}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        platforms: event.target.checked
                          ? [...draft.platforms, platform]
                          : draft.platforms.filter((value) => value !== platform),
                      })
                    }
                  />
                  {platform}
                </label>
              ))}
            </div>
            <div className={styles.customPlatform}>
              <label className={styles.field}>
                Diğer platform
                <input
                  value={platformName}
                  maxLength={64}
                  onChange={(event) => setPlatformName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      addPlatform();
                    }
                  }}
                />
              </label>
              <button
                type="button"
                className={styles.secondary}
                disabled={!platformName.trim()}
                onClick={addPlatform}
              >
                PLATFORM EKLE
              </button>
            </div>
          </fieldset>
          <div className={styles.coverSettings}>
            <h3>OYUN KAPAĞI</h3>
            <div className={styles.coverPicker}>
              <img
                src={
                  draft.cover === 'upload'
                    ? coverFile
                      ? preview
                      : game?.coverUrl
                    : `/assets/${draft.cover}-card.svg`
                }
                width="152"
                height="100"
                alt="Seçilen kapak önizlemesi"
              />
              <label className={styles.field}>
                Görsel şablonu
                <select
                  value={draft.cover}
                  onChange={(event) =>
                    setDraft({ ...draft, cover: event.target.value as AdminGameInput['cover'] })
                  }
                >
                  {Object.entries(coverLabels).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                  {(coverFile || game?.cover === 'upload') && (
                    <option value="upload">Yüklenen kapak</option>
                  )}
                </select>
              </label>
            </div>
            <label className={styles.field}>
              Kapak görseli yükle
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                aria-describedby="cover-file-hint"
                onChange={(event) => {
                  chooseCover(event.target.files?.[0]);
                }}
              />
            </label>
            <p id="cover-file-hint" className={styles.hint}>
              JPG, PNG veya WebP · En fazla 5 MB · Oyun kartları için 600 × 900 gibi dikey bir
              görsel önerilir. En az 320 × 180 piksel olmalı. Görsel, oyunu kaydettiğinde uygulanır.
            </p>
            {coverFile && (
              <div className={styles.coverDraft}>
                <p>{coverFile.name}</p>
                <button
                  type="button"
                  className={styles.secondary}
                  onClick={() => {
                    setCoverFile(null);
                    setPreview('');
                    if (fileRef.current) fileRef.current.value = '';
                    setDraft({ ...draft, cover: game?.cover ?? 'vault' });
                  }}
                >
                  GÖRSEL SEÇİMİNDEN VAZGEÇ
                </button>
              </div>
            )}
            {game?.cover === 'upload' && (
              <p className={styles.hint}>
                Hazır bir şablon seçip kaydedersen yüklediğin kapak kaldırılır.
              </p>
            )}
          </div>
          <div className={styles.coverSettings}>
            <h3>ARKA PLAN GÖRSELİ</h3>
            <p className={styles.hint}>
              Oyun detayının üstünde ve haftanın keşfinde kullanılır. Oyun kapağından bağımsızdır.
            </p>
            <div className={styles.field}>
              <label htmlFor="admin-backdrop-mode">Arka plan görünümü</label>
              <select
                id="admin-backdrop-mode"
                value={backdropMode}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    backdropMode: event.target.value as AdminGameInput['backdropMode'],
                  })
                }
              >
                <option value="auto">Otomatik görsel</option>
                <option value="upload">Yüklediğim görsel</option>
                <option value="none">Arka plan görselini gizle</option>
              </select>
            </div>
            {game?.backdropUrl && backdropMode === 'auto' && (
              <p className={styles.hint}>
                Kaydettiğinde yüklenen arka plan kaldırılır ve otomatik görsele dönülür. Yalnızca
                gizlemek istersen “Arka plan görselini gizle” seçeneğini kullan.
              </p>
            )}
            {backdropSource && (
              <img
                className={styles.backdropPreview}
                src={backdropSource}
                alt="Arka plan önizlemesi"
              />
            )}
            <label className={styles.field}>
              Arka plan görseli yükle
              <input
                ref={backdropRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => chooseBackdrop(event.target.files?.[0])}
                aria-describedby="backdrop-file-hint"
              />
            </label>
            <p className={styles.hint} id="backdrop-file-hint">
              JPG, PNG veya WebP · En fazla 5 MB · En az 640 × 360 piksel. 1920 × 1080 yatay görsel
              önerilir. Değişiklikler oyunu kaydettiğinde uygulanır.
            </p>
            {backdropFile && (
              <div className={styles.coverDraft}>
                <p>{backdropFile.name}</p>
                <button
                  type="button"
                  className={styles.secondary}
                  onClick={() => {
                    setBackdropFile(null);
                    setBackdropPreview('');
                    if (backdropRef.current) backdropRef.current.value = '';
                    setDraft({ ...draft, backdropMode: game?.backdropMode ?? 'auto' });
                  }}
                >
                  ARKA PLAN SEÇİMİNDEN VAZGEÇ
                </button>
              </div>
            )}
          </div>
          <label className={styles.field}>
            Sıralama önceliği
            <input
              type="number"
              min="0"
              max="1000000"
              step="1"
              required
              value={draft.popularity}
              onChange={(event) => setDraft({ ...draft, popularity: Number(event.target.value) })}
            />
          </label>
          <p className={styles.hint}>
            Keşfet'teki popülerlik sırasını belirler; oyuncu puanını değiştirmez.
          </p>
          <label className={styles.checkbox}>
            <input
              type="checkbox"
              checked={draft.isFeatured}
              disabled={game?.isArchived}
              onChange={(event) => setDraft({ ...draft, isFeatured: event.target.checked })}
            />
            Haftanın keşfi olarak göster
          </label>
          <p className={styles.hint}>
            {game?.isArchived
              ? 'Öne çıkarmak için önce oyunu yayına geri al.'
              : 'Açarsan önceki haftanın keşfi seçimi kalkar.'}
          </p>
          {textField('featureText', 'Haftanın keşfi açıklaması · İsteğe bağlı', 500, true, false)}
        </fieldset>
        {error && (
          <p className={styles.feedback} ref={errorRef} role="alert" tabIndex={-1}>
            {error}
          </p>
        )}
        <div className={styles.actions}>
          <button type="button" className={styles.secondary} disabled={busy} onClick={onClose}>
            VAZGEÇ
          </button>
          <Action type="submit" disabled={busy}>
            {busy ? 'KAYDEDİLİYOR…' : 'OYUNU KAYDET'}
          </Action>
        </div>
      </form>
    </Modal>
  );
}
