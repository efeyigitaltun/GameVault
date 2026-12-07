import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useApi } from '../hooks/useApi';
import { Action } from './Action';
import type { AiCharacterState, AiCharacterSaved } from '../types/catalog';
import styles from '../pages/CharacterPage.module.css';

const commentaryErrors: Record<number, string> = {
  409: 'Oyun puanların değişti. Güncel bilgilerinle tekrar deneyebilirsin.',
  429: 'Yorum oluşturma sınırına ulaşıldı. Biraz sonra tekrar dene.',
  502: 'Yorum hazırlanamadı. Mevcut yorumun korunuyor.',
  503: 'Yorum hizmeti şu an kullanılamıyor. Mevcut yorumun korunuyor.',
  504: 'Yorum beklenenden uzun sürdü. Biraz sonra tekrar dene.',
};

export function AiCharacter() {
  const { csrfToken, refresh } = useAuth();
  const request = useApi<AiCharacterState>('/api/me/character/ai');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [generated, setGenerated] = useState<AiCharacterSaved | null>(null);
  useEffect(() => {
    if (request.error?.status === 401) void refresh();
  }, [request.error, refresh]);
  const data = request.data;
  const saved = generated ?? data?.result;

  async function generate() {
    if (!data || busy) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/me/character/ai', {
        method: 'POST',
        credentials: 'same-origin',
        signal: AbortSignal.timeout(50000),
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken ?? '' },
        body: JSON.stringify({ inputHash: data.inputHash }),
      });
      const body = await response.json();
      if (!response.ok)
        throw new ApiError(
          response.status,
          typeof body.detail === 'string' ? body.detail : 'Yorum oluşturulamadı. Tekrar dene.',
        );
      setGenerated(body as AiCharacterSaved);
    } catch (failure) {
      setError(
        failure instanceof ApiError
          ? (commentaryErrors[failure.status] ?? 'Yorum oluşturulamadı. Tekrar deneyebilirsin.')
          : 'Yorum alınamadı. Bağlantını kontrol edip tekrar dene.',
      );
      if (failure instanceof ApiError && failure.status === 401) void refresh();
      if (failure instanceof ApiError && failure.status === 409) {
        setGenerated(null);
        request.retry();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.commentary} aria-labelledby="commentary-heading" aria-busy={busy}>
      <header className={styles.heading}>
        <div>
          <span className={styles.eyebrow}>SANA ÖZEL</span>
          <h2 id="commentary-heading">Oyun tarzını keşfet.</h2>
          <p>Puanladığın oyunlardan yola çıkarak sana özel bir yorum hazırlayalım.</p>
        </div>
        {data && <span className={styles.count}>{data.payload.games.length} oyun puanı</span>}
      </header>
      {request.loading ? (
        <p role="status">Yorumun yükleniyor…</p>
      ) : request.error ? (
        <div className={styles.empty}>
          <p className={styles.feedback} role="alert">
            Yorum bilgilerine ulaşılamadı.
          </p>
          <Action onClick={request.retry}>YENİDEN DENE</Action>
        </div>
      ) : (
        data && (
          <>
            {!data.configured && (
              <p className={styles.feedback}>
                Yorum oluşturma şu an kullanılamıyor. Varsa son yorumun aşağıda korunuyor.
              </p>
            )}
            {!data.eligible && (
              <div className={styles.empty}>
                <span className={styles.emptyIcon} aria-hidden="true">
                  ✦
                </span>
                <h3>Önce biraz oyun zevkini tanıyalım.</h3>
                <p>Yorumunu hazırlamak için en az 3 farklı oyuna puan ver.</p>
                <progress
                  aria-label="Puanlanan oyun ilerlemesi"
                  value={Math.min(data.payload.games.length, 3)}
                  max={3}
                />
                <small>{Math.min(data.payload.games.length, 3)} / 3 oyun puanlandı</small>
              </div>
            )}
            {data.inputTooLarge && (
              <p className={styles.feedback}>
                Oyun verilerin tek yorum sınırını aşıyor. Son yorumun korunuyor.
              </p>
            )}
            <div className={styles.toolbar}>
              <Action
                disabled={
                  busy ||
                  !data.configured ||
                  !data.eligible ||
                  data.inputTooLarge ||
                  (!!saved && !saved.stale)
                }
                onClick={() => {
                  void generate();
                }}
              >
                {busy
                  ? 'YORUM HAZIRLANIYOR…'
                  : saved && !saved.stale
                    ? 'YORUMUN GÜNCEL ✓'
                    : saved
                      ? 'YORUMUMU GÜNCELLE'
                      : 'YORUMUMU OLUŞTUR'}
              </Action>
              <span className={styles.liveStatus} role="status" aria-live="polite">
                {busy
                  ? 'Oyun puanların yorumlanıyor…'
                  : saved?.stale
                    ? 'Puanların değişti; yorumunu yenileyebilirsin.'
                    : ''}
              </span>
            </div>
            {error && (
              <p className={styles.feedback} role="alert">
                {error}
              </p>
            )}
            {saved && (
              <article className={styles.result} aria-labelledby="last-comment-heading">
                <div className={styles.resultMeta}>
                  <span id="last-comment-heading" className={styles.eyebrow}>
                    SON OYUN YORUMUN
                  </span>
                  <time dateTime={saved.generatedAt}>
                    {new Date(saved.generatedAt).toLocaleString('tr-TR', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </time>
                </div>
                <h3>{saved.report.title}</h3>
                <p className={styles.summary}>{saved.report.summary}</p>
                <div className={styles.observations}>
                  {saved.report.observations.map((item, index) => (
                    <section key={index} className={styles.observation}>
                      <span className={styles.observationNumber} aria-hidden="true">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <div>
                        <h4>{item.title}</h4>
                        <p>{item.description}</p>
                        <div
                          className={styles.evidence}
                          aria-label={`${item.title} için dayanak oyunlar`}
                        >
                          {item.evidence.map((game) => (
                            <Link to={`/oyun/${game.slug}`} key={game.slug}>
                              {game.title}
                              <span>★ {game.rating.toLocaleString('tr-TR')}</span>
                            </Link>
                          ))}
                        </div>
                      </div>
                    </section>
                  ))}
                </div>
              </article>
            )}
            <p className={styles.privacy}>
              Yalnızca sen istediğinde oyun puanların ve kütüphane durumların yorumlama hizmetine
              gönderilir. <a href="/gizlilik.html">Gizlilik bilgileri</a>
            </p>
          </>
        )
      )}
    </section>
  );
}
