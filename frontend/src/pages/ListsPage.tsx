import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { Action, ActionLink } from '../components/Action';
import { ListEditor } from '../components/ListEditor';
import { PlayerListCard } from '../components/PlayerListCard';
import { RequestState } from '../components/RequestState';
import { useApi } from '../hooks/useApi';
import type { PlayerLists } from '../types/lists';
import styles from './ListsPage.module.css';

export function ListsPage() {
  const auth = useAuth();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const mine = params.get('benim') === '1';
  const rawPage = Number(params.get('sayfa') ?? 1);
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? Math.min(rawPage, 8334) : 1;
  const [editing, setEditing] = useState(false);
  const lists = useApi<PlayerLists>(
    `/api/lists?scope=${mine ? 'mine' : 'public'}&limit=12&offset=${(page - 1) * 12}`,
    0,
    !auth.loading && (!mine || Boolean(auth.user)),
  );
  useEffect(() => {
    document.title = 'Oyun listeleri · GameVault';
  }, []);
  return (
    <section className={styles.page}>
      <div className={styles.heading}>
        <div>
          <h1>OYUN LİSTELERİ</h1>
          <p>Favorilerini bir araya getir, yeni listeler keşfet.</p>
        </div>
        {auth.user ? (
          <Action onClick={() => setEditing(true)}>+ LİSTE OLUŞTUR</Action>
        ) : (
          <ActionLink to="/giris?sonraki=%2Flisteler">LİSTE OLUŞTURMAK İÇİN GİRİŞ YAP</ActionLink>
        )}
      </div>
      <div className={styles.switcher} aria-label="Liste görünümü">
        <button aria-pressed={!mine} onClick={() => setParams({})}>
          Topluluk listeleri
        </button>
        <button aria-pressed={mine} onClick={() => setParams({ benim: '1' })}>
          Listelerim
        </button>
      </div>
      {auth.loading ? (
        <RequestState />
      ) : mine && !auth.user ? (
        <div className={styles.panel}>
          <p>Listelerini görmek için giriş yapmalısın.</p>
          <ActionLink to="/giris?sonraki=%2Flisteler%3Fbenim%3D1">GİRİŞ YAP</ActionLink>
        </div>
      ) : lists.loading ? (
        <RequestState title="LİSTELER YÜKLENİYOR…" />
      ) : lists.error ? (
        <RequestState error retry={lists.retry} />
      ) : lists.data?.items.length ? (
        <div className={styles.grid}>
          {lists.data.items.map((list) => (
            <PlayerListCard key={list.id} list={list} />
          ))}
        </div>
      ) : (
        <div className={styles.panel}>
          <h2>{mine ? 'HENÜZ LİSTEN YOK.' : 'İLK LİSTEYİ SEN PAYLAŞ.'}</h2>
          <p>
            {mine
              ? 'Sevdiğin oyunlardan ilk listeni oluşturabilirsin.'
              : 'Paylaşılan oyun listeleri burada görünecek.'}
          </p>
        </div>
      )}
      {lists.data && lists.data.total > 12 && (
        <nav className={styles.heading} aria-label="Liste sayfaları">
          <Action
            disabled={page === 1}
            onClick={() => setParams({ ...(mine ? { benim: '1' } : {}), sayfa: String(page - 1) })}
          >
            ÖNCEKİ
          </Action>
          <span>Sayfa {page}</span>
          <Action
            disabled={page * 12 >= lists.data.total}
            onClick={() => setParams({ ...(mine ? { benim: '1' } : {}), sayfa: String(page + 1) })}
          >
            SONRAKİ
          </Action>
        </nav>
      )}
      {editing && auth.user && (
        <ListEditor
          onClose={() => setEditing(false)}
          onSaved={(list) =>
            navigate(`/liste/${list.id}`, { state: { notice: 'Listen kaydedildi.' } })
          }
        />
      )}
    </section>
  );
}
