import { useEffect } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { useApi } from '../hooks/useApi';
import { Action, ActionLink } from '../components/Action';
import { RequestState } from '../components/RequestState';
import { AiCharacter } from '../components/AiCharacter';
import type { CharacterResult } from '../types/catalog';
import styles from './CharacterPage.module.css';

export function CharacterPage() {
  const { refresh } = useAuth();
  const request = useApi<CharacterResult>('/api/me/character');
  useEffect(() => {
    document.title = 'OYUNCU KARAKTERİM · GameVault';
  }, []);
  useEffect(() => {
    if (request.error?.status === 401) void refresh();
  }, [request.error, refresh]);
  const result = request.data;
  return (
    <section className={styles.page}>
      <h1>OYUNCU KARAKTERİM</h1>
      {request.loading ? (
        <RequestState title="OYUN TERCİHLERİN YÜKLENİYOR…" />
      ) : request.error ? (
        <RequestState error retry={request.retry} />
      ) : (
        result && (
          <>
            <AiCharacter />
            <div className={styles.intro}>
              <span className={styles.eyebrow}>TEMEL TERCİH ÖZETİ</span>
              <h2>{result.title}</h2>
              <p>{result.summary}</p>
              {result.status === 'insufficient' ? (
                <>
                  <p>
                    İlerlemen: {result.ratingCount} / {result.minimumRatings}.
                  </p>
                  <progress
                    aria-label="Puanlanan oyun ilerlemesi"
                    value={result.ratingCount}
                    max={result.minimumRatings}
                  />
                </>
              ) : (
                <dl className={styles.stats}>
                  <div>
                    <dt>Puanladığın oyun</dt>
                    <dd>{result.ratingCount}</dd>
                  </div>
                  <div>
                    <dt>4–5 yıldız verdiğin oyun</dt>
                    <dd>{result.likedCount}</dd>
                  </div>
                </dl>
              )}
              <div className={styles.actions}>
                <ActionLink to="/kesfet">OYUNLARI KEŞFET</ActionLink>
                {result.status === 'ready' && (
                  <Action onClick={request.retry}>YENİDEN HESAPLA</Action>
                )}
              </div>
            </div>
            {result.preferences.length > 0 && (
              <div className={styles.grid}>
                {result.preferences.map((preference) => (
                  <article className={styles.card} key={preference.key}>
                    <span className={styles.eyebrow}>
                      {preference.strength === 'trend' ? 'ORTAK TERCİH' : 'İLK İPUCU · 1 OYUN'}
                    </span>
                    <h2>{preference.label}</h2>
                    <p>{preference.description}</p>
                    <h3>Bu yorumun dayanağı</h3>
                    <ul>
                      {preference.evidence.map((game) => (
                        <li key={game.slug}>
                          <Link to={`/oyun/${game.slug}`}>
                            {game.title} <span>↗</span>
                          </Link>
                          <span aria-label={`${game.rating} / 5 yıldız`}>★ {game.rating} / 5</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            )}
            {result.status === 'ready' && result.unmappedLikedCount > 0 && (
              <p className={styles.note}>
                Beğendiğin {result.unmappedLikedCount} oyunun etiketleri mevcut tercih başlıklarıyla
                eşleşmedi; bu oyunlardan yorum üretilmedi.
              </p>
            )}
            <details className={styles.method}>
              <summary>Temel özet nasıl hesaplanıyor?</summary>
              <p>
                En az {result.minimumRatings} farklı oyuna verdiğin puan kullanılır. Yorumlar, 4–5
                yıldız verdiğin oyunların tür, tema ve etiketlerine dayanır. Sıralamada 5 yıldız 2,
                4,5 yıldız 1,5, 4 yıldız 1 ağırlık taşır. Bir oyun aynı başlığa yalnızca bir kez
                katkı verir.
              </p>
              <p>
                4 yıldızın altında puan verdiğin oyunlardan sevdiğin özellikler hakkında çıkarım
                yapılmaz. Tek oyun ilk ipucu, iki veya daha fazla oyun ortak tercih olarak
                gösterilir. Bunlar oyun zevkine ilişkin ipuçlarıdır; kişilik testi değildir.
              </p>
              <p>
                Puanlarını değiştirip bu sayfaya döndüğünde veya yeniden hesapladığında sonuç
                güncellenir. Kütüphaneden çıkardığın ve arşivlenmiş oyunların puanları, puanı silene
                kadar hesaba katılır. İnceleme metnin ve oynama süren kullanılmaz. Sonuç yalnızca
                kendi hesabına görünür.
              </p>
            </details>
          </>
        )
      )}
    </section>
  );
}
