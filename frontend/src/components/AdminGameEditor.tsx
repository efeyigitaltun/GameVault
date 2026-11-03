import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../auth/AuthContext';
import { ApiError, mutateJson } from '../api/client';
import { Action } from './Action';
import { Modal } from './Modal';
import { coverLabels, gameModes, gameThemes } from '../types/admin';
import type { AdminGame, AdminGameInput } from '../types/admin';
import styles from '../pages/AdminPage.module.css';

const empty: AdminGameInput = { slug: '', title: '', theme: '', description: '', about: '', genres: [], platforms: ['PC'], tags: [], languages: ['Türkçe'], mode: 'Tek oyunculu', cover: 'vault', popularity: 0, isFeatured: false, featureText: null };
const list = (value: string) => value.split(',').map((part) => part.trim()).filter(Boolean);

export function AdminGameEditor({ game, onClose, onSaved }: { game?: AdminGame; onClose: () => void; onSaved: (game: AdminGame) => void }) {
  const auth = useAuth();
  const [draft, setDraft] = useState<AdminGameInput>(() => ({ ...(game ?? empty) }));
  const [names, setNames] = useState(() => ({ genres: (game?.genres ?? []).join(', '), platforms: (game?.platforms ?? empty.platforms).join(', '), tags: (game?.tags ?? []).join(', '), languages: (game?.languages ?? empty.languages).join(', ') }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (error) errorRef.current?.focus(); }, [error]);
  const textField = (key: 'title' | 'slug' | 'description' | 'about' | 'featureText', label: string, max: number, multiline = false, required = true) => <label className={styles.field}>{label}{multiline
    ? <textarea value={draft[key] ?? ''} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} maxLength={max} required={required} rows={key === 'about' ? 5 : 3} />
    : <input value={draft[key] ?? ''} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} maxLength={max} required={required} readOnly={key === 'slug' && Boolean(game)} pattern={key === 'slug' ? '[a-z0-9]+(-[a-z0-9]+)*' : undefined} />}</label>;
  const selectField = (key: 'theme' | 'mode', label: string, choices: string[]) => {
    const options = [...new Set([...choices, ...(game?.[key] ? [game[key]] : [])])];
    return <div className={styles.field}><label htmlFor={`admin-game-${key}`}>{label}</label><select id={`admin-game-${key}`} required value={draft[key]} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}>
      <option value="" disabled>{label} seç</option>
      {options.map((value) => <option value={value} key={value}>{value}</option>)}
    </select></div>;
  };

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const grouped = { genres: list(names.genres), platforms: list(names.platforms), tags: list(names.tags), languages: list(names.languages) };
    if (grouped.genres.length !== 1) { setError('Oyun için tek bir ana tür yaz. Diğer özellikleri etiketlere ekleyebilirsin.'); return; }
    if (Object.entries(grouped).some(([key, values]) => (key !== 'tags' && !values.length) || values.length > 12 || values.some((value) => value.length > 64))) {
      setError('Tür, platform ve dil alanlarını doldur. Her alana virgülle ayırarak en fazla 12 değer yaz; her değer en fazla 64 karakter olsun.'); return;
    }
    // Whitelist request fields: server-owned archive/demo flags never leave the editor.
    const payload: AdminGameInput = { slug: draft.slug.trim(), title: draft.title.trim(), theme: draft.theme.trim(), description: draft.description.trim(), about: draft.about.trim(), mode: draft.mode.trim(), cover: draft.cover, popularity: draft.popularity, isFeatured: draft.isFeatured, featureText: draft.featureText?.trim() || null, ...grouped };
    setBusy(true); setError('');
    try {
      const result = await mutateJson<AdminGame>(game ? `/api/admin/games/${game.slug}` : '/api/admin/games', game ? 'PUT' : 'POST', payload, auth.csrfToken);
      onSaved(result);
    } catch (failure) { setError(failure instanceof ApiError ? failure.message : 'Oyun kaydedilemedi. Bağlantını kontrol edip tekrar dene.'); }
    finally { setBusy(false); }
  }

  return <Modal title={game ? 'OYUNU DÜZENLE' : 'YENİ OYUN'} onClose={onClose} wide locked={busy}>
    <form className={styles.form} onSubmit={(event) => { void save(event); }}>
      <fieldset disabled={busy} className={styles.fields}>
        {textField('title', 'Oyun adı', 200)}
        {textField('slug', 'Bağlantı adı', 120)}
        <p className={styles.hint}>Örnek: yeni-oyun. Küçük İngilizce harf, rakam ve tire kullan. Kaydettikten sonra değişmez.</p>
        <div className={styles.columns}>{selectField('theme', 'Tema', gameThemes)}{selectField('mode', 'Oynanış modu', gameModes)}</div>
        {textField('description', 'Kısa açıklama', 2000, true)}
        {textField('about', 'Oyun hakkında', 10000, true)}
        <div className={styles.columns}>{Object.entries({ genres: 'Ana tür', platforms: 'Platformlar', languages: 'Diller', tags: 'Etiketler · İsteğe bağlı' }).map(([key, label]) => <label className={styles.field} key={key}>{label}<input value={names[key as keyof typeof names]} onChange={(event) => setNames({ ...names, [key]: event.target.value })} maxLength={key === 'genres' ? 64 : 778} required={key !== 'tags'} /></label>)}</div>
        <p className={styles.hint}>Tek bir ana tür yaz. Birden fazla platform, dil ve etiketi virgülle ayır.</p>
        <div className={styles.coverPicker}><img src={`/assets/${draft.cover}-card.svg`} width="152" height="100" alt="Seçilen kapak önizlemesi" /><label className={styles.field}>Görsel şablonu<select value={draft.cover} onChange={(event) => setDraft({ ...draft, cover: event.target.value as AdminGameInput['cover'] })}>{Object.entries(coverLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label></div>
        <p className={styles.hint}>Yeni oyunlar için genel kapak hazır. Diğer görseller örnek oyunlara ait; özel kapak yükleme henüz eklenmedi.</p>
        <label className={styles.field}>Sıralama önceliği<input type="number" min="0" max="1000000" step="1" required value={draft.popularity} onChange={(event) => setDraft({ ...draft, popularity: Number(event.target.value) })} /></label>
        <p className={styles.hint}>Keşfet'teki popülerlik sırasını belirler; oyuncu puanını değiştirmez.</p>
        <label className={styles.checkbox}><input type="checkbox" checked={draft.isFeatured} disabled={game?.isArchived} onChange={(event) => setDraft({ ...draft, isFeatured: event.target.checked })} />Haftanın keşfi olarak göster</label>
        <p className={styles.hint}>{game?.isArchived ? 'Öne çıkarmak için önce oyunu yayına geri al.' : 'Açarsan önceki haftanın keşfi seçimi kalkar.'}</p>
        {textField('featureText', 'Haftanın keşfi açıklaması · İsteğe bağlı', 500, true, false)}
      </fieldset>
      {error && <p className={styles.feedback} ref={errorRef} role="alert" tabIndex={-1}>{error}</p>}
      <div className={styles.actions}><button type="button" className={styles.secondary} disabled={busy} onClick={onClose}>VAZGEÇ</button><Action type="submit" disabled={busy}>{busy ? 'KAYDEDİLİYOR…' : 'OYUNU KAYDET'}</Action></div>
    </form>
  </Modal>;
}
