import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { ApiError, mutateJson } from '../api/client';
import { Action, ActionLink } from '../components/Action';
import { GameCard } from '../components/GameCard';
import { Modal } from '../components/Modal';
import { RequestState } from '../components/RequestState';
import { useApi } from '../hooks/useApi';
import { statusLabels } from '../types/catalog';
import type { LibraryItem, LibraryList, LibraryStatus } from '../types/catalog';
import personalStyles from '../components/Personal.module.css';
import styles from './LibraryPage.module.css';

export function LibraryPage() {
  const auth = useAuth();
  const { refresh } = auth;
  const [params, setParams] = useSearchParams();
  const query = (params.get('q') ?? '').slice(0, 100);
  const status = params.get('durum') ?? '';
  const validStatus = Object.hasOwn(statusLabels, status) ? status : '';
  const sort = params.get('sirala') === 'name' ? 'name' : 'newest';
  const rawPage = Number(params.get('sayfa') ?? '1');
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? Math.min(rawPage, 100000) : 1;
  const apiParams = new URLSearchParams({ q: query, sort, limit: '24', offset: String((page - 1) * 24) });
  if (validStatus) apiParams.set('status', validStatus);
  const request = useApi<LibraryList>(`/api/me/library?${apiParams}`, 150);
  const [removal, setRemoval] = useState<LibraryItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { document.title = 'Kütüphanem · GameVault'; }, []);
  useEffect(() => { if (request.error?.status === 401) void refresh(); }, [request.error, refresh]);

  function filter(key: string, value: string) {
    setParams((previous) => { const next = new URLSearchParams(previous); if (value) next.set(key, value); else next.delete(key); if (key !== 'sayfa') next.delete('sayfa'); return next; }, { replace: true });
  }
  async function change(item: LibraryItem, method: 'PUT' | 'DELETE', next?: LibraryStatus) {
    setBusy(true); setError(''); setNotice('');
    try {
      await mutateJson(`/api/me/library/${item.game.slug}`, method, next ? { status: next } : undefined, auth.csrfToken);
      setRemoval(null); setNotice(method === 'DELETE' ? `${item.game.title} kütüphanenden çıkarıldı. Puan ve incelemen korundu.` : `${item.game.title}: ${statusLabels[next!]} olarak kaydedildi.`);
      request.retry();
    } catch (error) {
      setError(error instanceof ApiError ? error.message : 'İşlem tamamlanamadı. Bağlantını kontrol edip tekrar dene.');
      if (error instanceof ApiError && [401, 403].includes(error.status)) void auth.refresh();
    } finally { setBusy(false); }
  }
  const data = request.data;
  const all = data ? Object.values(data.counts).reduce((sum, count) => sum + count, 0) : 0;
  return <section className={styles.page}>
    <div className={styles.heading}><div><h1>KÜTÜPHANEM</h1><p>Sahip olduğun oyunlar ve koleksiyonların burada.</p></div><ActionLink to="/kesfet">OYUN KEŞFET ↗</ActionLink></div>
    {notice && <p className={personalStyles.feedback} role="status">{notice}</p>}
    {error && !removal && <p className={personalStyles.feedback} role="alert">{error}</p>}
    <div className={styles.stats} aria-label="Kütüphane özeti"><p><strong>{data ? all : '—'}</strong> TOPLAM OYUN</p><p><strong>{data?.counts.playing ?? '—'}</strong> OYNUYORUM</p><p><strong>{data?.counts.completed ?? '—'}</strong> BİTİRDİM</p></div>
    <div className={styles.tabs} role="group" aria-label="Oyun durumuna göre filtrele">{[['', 'Tümü'], ...Object.entries(statusLabels)].map(([value, label]) => <button key={value} aria-pressed={validStatus === value} onClick={() => filter('durum', value)}>{label} <span>{data ? (value ? data.counts[value as LibraryStatus] : all) : '—'}</span></button>)}</div>
    <div className={styles.filters}><input type="search" aria-label="Kütüphanende ara" placeholder="Kütüphanende ara…" value={query} maxLength={100} onChange={(event) => filter('q', event.target.value)} /><select className={personalStyles.select} aria-label="Kütüphane sıralaması" value={sort} onChange={(event) => filter('sirala', event.target.value)}><option value="newest">Son eklenen</option><option value="name">İsim A–Z</option></select></div>
    {request.loading ? <RequestState title="KÜTÜPHANEN YÜKLENİYOR…" /> : request.error ? <RequestState error retry={request.retry} /> : data && <>
      {data.items.length ? <div className={styles.grid}>{data.items.map((item) => <article key={item.game.slug} className={styles.item} aria-label={item.game.title}>
        <GameCard game={item.game} search="" />
        {item.game.isArchived && <p className={styles.archived}>ARŞİVLENDİ · Geçmiş kayıt</p>}
        {item.myRating !== null && <p className={styles.myRating}>Senin puanın: ★ {item.myRating} / 5</p>}
        <select className={personalStyles.select} aria-label={`${item.game.title} oyun durumu`} value={item.status} disabled={busy || item.game.isArchived} onChange={(event) => { void change(item, 'PUT', event.target.value as LibraryStatus); }}>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
        <button disabled={busy} className={personalStyles.secondary} onClick={() => { setError(''); setRemoval(item); }} aria-label={`${item.game.title} oyununu kütüphaneden çıkar`}>KÜTÜPHANEDEN ÇIKAR</button>
      </article>)}</div> : <div className={styles.empty}><h2>{all === 0 ? 'İLK OYUNUNU KEŞFET.' : 'SONUÇ BULUNAMADI.'}</h2><p>{all === 0 ? 'Henüz kayıtlı oyunun yok.' : 'Bu arama ve duruma uygun oyun yok.'}</p>{all === 0 ? <ActionLink to="/kesfet">OYUNLARI KEŞFET</ActionLink> : <Action onClick={() => setParams({})}>ARAMAYI VE FİLTRELERİ TEMİZLE</Action>}</div>}
      {(page > 1 || data.total > 24) && <nav className={styles.pagination} aria-label="Kütüphane sayfaları"><button disabled={page === 1} className={personalStyles.secondary} onClick={() => filter('sayfa', String(page - 1))}>← Önceki</button><span>Sayfa {page}</span><button disabled={page * 24 >= data.total} className={personalStyles.secondary} onClick={() => filter('sayfa', String(page + 1))}>Sonraki →</button></nav>}
    </>}
    {removal && <Modal locked={busy} title="KÜTÜPHANEDEN ÇIKAR?" onClose={() => setRemoval(null)}><div className={personalStyles.form}><p><strong>{removal.game.title}</strong> kütüphanenden çıkarılacak. Puanın ve incelemen korunacak.</p>{error && <p className={personalStyles.feedback} role="alert">{error}</p>}<Action disabled={busy} onClick={() => { void change(removal, 'DELETE'); }}>{busy ? 'ÇIKARILIYOR…' : 'EVET, ÇIKAR'}</Action><button disabled={busy} className={personalStyles.secondary} onClick={() => setRemoval(null)}>Vazgeç</button></div></Modal>}
  </section>;
}
