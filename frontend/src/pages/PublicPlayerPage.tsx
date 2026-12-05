import { useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router';
import { useApi } from '../hooks/useApi';
import { UserAvatar } from '../components/UserAvatar';
import { GameCard } from '../components/GameCard';
import { Action, ActionLink } from '../components/Action';
import { RequestState } from '../components/RequestState';
import { statusLabels } from '../types/catalog';
import type { LibraryList } from '../types/catalog';
import type { Account } from '../auth/AuthContext';
import styles from './PublicPlayerPage.module.css';

type PublicPlayer = Pick<
  Account,
  'username' | 'displayName' | 'bio' | 'avatar' | 'libraryIsPublic'
>;

export function PublicPlayerPage() {
  const { username = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const query = (params.get('ara') ?? '').slice(0, 100);
  const requestedPage = Number(params.get('sayfa'));
  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0 ? Math.min(10000, requestedPage) : 1;
  const path = `/api/players/${encodeURIComponent(username)}`;
  const profile = useApi<PublicPlayer>(path);
  const player = profile.data;
  const library = useApi<LibraryList>(
    `${path}/library?${new URLSearchParams({ q: query, limit: '24', offset: String((page - 1) * 24) })}`,
    180,
    Boolean(player?.libraryIsPublic),
  );
  useEffect(() => {
    document.title = `${player?.displayName ?? 'Oyuncu profili'} · GameVault`;
  }, [player?.displayName]);
  if (profile.loading) return <RequestState title="OYUNCU PROFİLİ YÜKLENİYOR…" />;
  if (profile.error && [404, 422].includes(profile.error.status))
    return (
      <section className={styles.page}>
        <h1>PROFİL GÖRÜNTÜLENEMİYOR.</h1>
        <p>Bu profil gizli, kullanılamıyor veya bulunamıyor.</p>
        <ActionLink to="/kesfet">KEŞFET'E DÖN</ActionLink>
      </section>
    );
  if (profile.error) return <RequestState error retry={profile.retry} />;
  if (!player) return null;
  function change(key: string, value: string) {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (value) next.set(key, value);
        else next.delete(key);
        if (key !== 'sayfa') next.delete('sayfa');
        return next;
      },
      { replace: true },
    );
  }
  return (
    <section className={styles.page}>
      <h1>OYUNCU PROFİLİ</h1>
      <div className={styles.panel}>
        <div className={styles.identity}>
          <UserAvatar user={player} label={`${player.displayName} profil görseli`} />
          <div>
            <h2>{player.displayName}</h2>
            <p>@{player.username}</p>
          </div>
        </div>
        <h3>HAKKINDA</h3>
        <p className={styles.bio}>{player.bio || 'Henüz biyografi eklenmemiş.'}</p>
      </div>
      <h2>PAYLAŞILAN KÜTÜPHANE</h2>
      {!player.libraryIsPublic ? (
        <div className={styles.panel}>
          <h3>KÜTÜPHANE GİZLİ.</h3>
          <p>Bu oyuncu kütüphanesini paylaşmıyor.</p>
        </div>
      ) : (
        <>
          <input
            className={styles.search}
            type="search"
            aria-label="Paylaşılan kütüphanede ara"
            placeholder="Kütüphanede oyun ara…"
            value={query}
            maxLength={100}
            onChange={(event) => change('ara', event.target.value)}
          />
          {library.loading ? (
            <RequestState title="KÜTÜPHANE YÜKLENİYOR…" />
          ) : library.error?.status === 403 ? (
            <div className={styles.panel}>
              <h3>KÜTÜPHANE GİZLİ.</h3>
              <p>Bu oyuncu kütüphanesini paylaşmıyor.</p>
            </div>
          ) : library.error?.status === 404 ? (
            <div className={styles.panel}>
              <h3>PROFİL GÖRÜNTÜLENEMİYOR.</h3>
              <p>Profilin görünürlüğü değişmiş olabilir.</p>
              <Action onClick={profile.retry}>PROFİLİ YENİLE</Action>
            </div>
          ) : library.error ? (
            <RequestState error retry={library.retry} />
          ) : (
            library.data && (
              <>
                {library.data.items.length ? (
                  <div className={styles.grid}>
                    {library.data.items.map((item) => (
                      <article
                        key={item.game.slug}
                        className={styles.game}
                        aria-label={item.game.title}
                      >
                        <GameCard game={item.game} search="" />
                        <p>{statusLabels[item.status]}</p>
                        {item.myRating !== null && <p>Oyuncunun puanı: ★ {item.myRating} / 5</p>}
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className={styles.panel}>
                    <h3>{query ? 'SONUÇ BULUNAMADI.' : 'PAYLAŞILAN OYUN YOK.'}</h3>
                    <p>
                      {query
                        ? 'Bu aramaya uygun oyun yok.'
                        : 'Bu kütüphanede gösterilecek oyun bulunmuyor.'}
                    </p>
                    {query && <Action onClick={() => setParams({})}>ARAMAYI TEMİZLE</Action>}
                  </div>
                )}
                {(page > 1 || library.data.total > 24) && (
                  <nav className={styles.pagination} aria-label="Paylaşılan kütüphane sayfaları">
                    <button disabled={page === 1} onClick={() => change('sayfa', String(page - 1))}>
                      ← Önceki
                    </button>
                    <span>Sayfa {page}</span>
                    <button
                      disabled={page * 24 >= library.data.total}
                      onClick={() => change('sayfa', String(page + 1))}
                    >
                      Sonraki →
                    </button>
                  </nav>
                )}
              </>
            )
          )}
        </>
      )}
    </section>
  );
}
