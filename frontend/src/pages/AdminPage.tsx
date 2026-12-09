import { Pagination } from '../components/Pagination';
import { AdminModeration } from '../components/AdminModeration';
import { useEffect, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { ApiError, mutateJson } from '../api/client';
import { useApi } from '../hooks/useApi';
import { Action, ActionLink } from '../components/Action';
import { AdminGameEditor } from '../components/AdminGameEditor';
import { Modal } from '../components/Modal';
import { RequestState } from '../components/RequestState';
import type { AdminGame, AdminList } from '../types/admin';
import styles from './AdminPage.module.css';

export function AdminPage() {
  const auth = useAuth();
  useEffect(() => {
    document.title = 'Yönetim · GameVault';
  }, []);
  if (auth.loading) return <RequestState title="YETKİ KONTROL EDİLİYOR…" />;
  if (auth.error)
    return (
      <RequestState
        error
        retry={() => {
          void auth.refresh();
        }}
      />
    );
  if (!auth.user) return <Navigate to="/giris?sonraki=%2Fyonetim" replace />;
  if (auth.user.role !== 'admin')
    return (
      <section className={styles.page}>
        <h1>YÖNETİCİ YETKİSİ GEREKLİ</h1>
        <p>Bu alan yalnızca yöneticilere açık.</p>
        <div>
          <ActionLink to="/kesfet">KEŞFET'E DÖN</ActionLink>
        </div>
      </section>
    );
  return <AdminWorkspace />;
}

function AdminWorkspace() {
  const [section, setSection] = useState('games');
  return (
    <section className={styles.page}>
      <div className={styles.actions} aria-label="Yönetim bölümleri">
        <button
          className={styles.sectionButton}
          aria-pressed={section === 'games'}
          onClick={() => setSection('games')}
        >
          Oyun kataloğu
        </button>
        <button
          className={styles.sectionButton}
          aria-pressed={section === 'comments'}
          onClick={() => setSection('comments')}
        >
          Yorum denetimi
        </button>
      </div>
      {section === 'games' ? <AdminCatalog /> : <AdminModeration />}
    </section>
  );
}

function AdminCatalog() {
  const auth = useAuth();
  const [params, setParams] = useSearchParams();
  const q = (params.get('q') ?? '').slice(0, 100);
  const status = ['active', 'archived'].includes(params.get('status') ?? '')
    ? params.get('status')!
    : 'all';
  const rawOffset = Number(params.get('offset') ?? 0);
  const offset = Number.isSafeInteger(rawOffset) && rawOffset >= 0 ? rawOffset : 0;
  const query = new URLSearchParams({ q, status, offset: String(offset), limit: '20' });
  const catalog = useApi<AdminList>(`/api/admin/games?${query}`, 200);
  const [editing, setEditing] = useState<AdminGame | 'new' | null>(null);
  const [archiving, setArchiving] = useState<AdminGame | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  function filter(next: Record<string, string>) {
    setParams({ q, status, ...next }, { replace: true });
  }
  async function archive() {
    if (!archiving || busy) return;
    setBusy(true);
    setError('');
    try {
      await mutateJson(
        `/api/admin/games/${archiving.slug}/archive`,
        'PUT',
        { isArchived: !archiving.isArchived },
        auth.csrfToken,
      );
      setNotice(
        archiving.isArchived
          ? 'Oyun yeniden yayında.'
          : 'Oyun arşivlendi. Oyuncuların kayıtları korundu.',
      );
      setArchiving(null);
      catalog.retry();
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'İşlem tamamlanamadı. Tekrar dene.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>YÖNETİM / OYUN KATALOĞU</p>
          <h1>OYUNLARI YÖNET</h1>
          <p>Kataloğu düzenle, haftanın keşfini seç ve oyunları arşivle.</p>
        </div>
        <Action
          onClick={() => {
            setNotice('');
            setEditing('new');
          }}
        >
          YENİ OYUN EKLE
        </Action>
      </header>
      <div className={styles.tools}>
        <label className={styles.field}>
          Oyun ara
          <input
            type="search"
            value={q}
            maxLength={100}
            placeholder="Oyun adı…"
            onChange={(event) => filter({ q: event.target.value })}
          />
        </label>
        <label className={styles.field}>
          Yayın durumu
          <select value={status} onChange={(event) => filter({ status: event.target.value })}>
            <option value="all">Tümü</option>
            <option value="active">Yayında</option>
            <option value="archived">Arşivde</option>
          </select>
        </label>
      </div>
      <div role="status" aria-live="polite">
        {notice && <p className={styles.feedback}>{notice}</p>}
      </div>
      {catalog.loading ? (
        <RequestState title="KATALOG YÜKLENİYOR…" />
      ) : catalog.error ? (
        catalog.error.status === 403 ? (
          <p role="alert" className={styles.feedback}>
            Yönetici yetkin bulunmuyor. Sayfayı yenile.
          </p>
        ) : (
          <RequestState error retry={catalog.retry} />
        )
      ) : (
        catalog.data && (
          <>
            <p className={styles.count}>
              {catalog.data.total} oyun ·{' '}
              {catalog.data.items.length
                ? `${offset + 1}–${offset + catalog.data.items.length} gösteriliyor`
                : 'Eşleşen oyun yok'}
            </p>
            <div className={styles.catalog}>
              {catalog.data.items.map((game) => (
                <article className={styles.card} key={game.slug} aria-label={game.title}>
                  <img src={game.coverUrl} width="152" height="100" alt="" />
                  <div className={styles.info}>
                    <div className={styles.badges}>
                      <span>{game.isArchived ? 'ARŞİVDE' : 'YAYINDA'}</span>
                      {game.isFeatured && <span>HAFTANIN KEŞFİ</span>}
                      {game.isDemo && <span>ÖRNEK OYUN</span>}
                    </div>
                    <h2>{game.title}</h2>
                    <p>
                      {game.genres.join(' · ')} / {game.platforms.join(' · ')}
                    </p>
                  </div>
                  <div className={styles.cardActions}>
                    <button
                      className={styles.secondary}
                      onClick={() => {
                        setNotice('');
                        setEditing(game);
                      }}
                    >
                      DÜZENLE
                    </button>
                    <button
                      className={styles.secondary}
                      onClick={() => {
                        setError('');
                        setArchiving(game);
                      }}
                    >
                      {game.isArchived ? 'YAYINA GERİ AL' : 'ARŞİVLE'}
                    </button>
                    {!game.isArchived && (
                      <ActionLink to={`/oyun/${game.slug}`}>GÖRÜNTÜLE</ActionLink>
                    )}
                  </div>
                </article>
              ))}
            </div>
            {!catalog.data.items.length && (
              <section className={styles.empty}>
                <h2>OYUN BULUNAMADI</h2>
                <p>Aramayı veya yayın durumunu değiştirebilirsin.</p>
                <Action onClick={() => setParams({})}>FİLTRELERİ TEMİZLE</Action>
              </section>
            )}
            <Pagination
              label="Yönetim katalog sayfaları"
              total={catalog.data.total}
              limit={20}
              offset={offset}
              onChange={(next) => filter({ offset: String(next) })}
            />
          </>
        )
      )}
      {editing && (
        <AdminGameEditor
          game={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={(game) => {
            setEditing(null);
            setNotice(`${game.title} kaydedildi.`);
            catalog.retry();
          }}
        />
      )}
      {archiving && (
        <Modal
          title={archiving.isArchived ? 'YAYINA GERİ AL' : 'OYUNU ARŞİVLE'}
          onClose={() => setArchiving(null)}
          locked={busy}
        >
          <div className={styles.confirm}>
            <p>
              <strong>{archiving.title}</strong>
            </p>
            <p>
              {archiving.isArchived
                ? 'Oyun yeniden Keşfet’te görünecek. Haftanın keşfi seçimi ayrıca yapılır.'
                : 'Oyun Keşfet’ten kalkacak. Oyuncuların kütüphane geçmişi ve puanları korunacak. Varsa haftanın keşfi seçimi kaldırılacak.'}
            </p>
            {error && (
              <p className={styles.feedback} role="alert">
                {error}
              </p>
            )}
            <Action
              disabled={busy}
              onClick={() => {
                void archive();
              }}
            >
              {busy ? 'İŞLENİYOR…' : archiving.isArchived ? 'EVET, YAYINA AL' : 'EVET, ARŞİVLE'}
            </Action>
            <button className={styles.secondary} disabled={busy} onClick={() => setArchiving(null)}>
              VAZGEÇ
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
