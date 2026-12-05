import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ApiError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useApi } from '../hooks/useApi';
import { Action } from './Action';
import type { AiCharacterState, AiCharacterSaved } from '../types/catalog';
import styles from '../pages/CharacterPage.module.css';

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
          ? failure.message
          : 'Gemini yanıtı alınamadı. Bağlantını kontrol edip tekrar dene.',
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
    <section className={styles.ai} aria-labelledby="gemini-heading" aria-busy={busy}>
      <span className={styles.eyebrow}>YAPAY ZEKÂ YORUMU</span>
      <h2 id="gemini-heading">GEMINI İLE OYUN ZEVKİNİ TANI.</h2>
      <p>Tüm oyun puanlarını birlikte değerlendirerek sana özel bir yorum hazırlayalım.</p>
      {request.loading ? (
        <p role="status">Yorum bilgilerin yükleniyor…</p>
      ) : request.error ? (
        <>
          <p className={styles.feedback} role="alert">
            Gemini bölümüne ulaşılamadı.
          </p>
          <Action onClick={request.retry}>GEMINI BÖLÜMÜNÜ YENİDEN DENE</Action>
        </>
      ) : (
        data && (
          <>
            {!data.configured && (
              <p className={styles.feedback}>
                Gemini yorumu henüz kullanıma açılmadı. Aşağıdaki temel tercih özetini
                kullanabilirsin.
              </p>
            )}
            {!data.eligible && <p>Gemini yorumu için en az 3 farklı oyuna puan ver.</p>}
            {data.inputTooLarge && (
              <p className={styles.feedback}>
                Oyun verilerin tek yorum sınırını aşıyor. Hiçbir oyun gönderilmeyecek.
              </p>
            )}
            <p className={styles.disclosure}>
              Yalnızca bu düğmeye bastığında oyun adları, türleri, temaları, etiketleri, tüm
              puanların ve varsa kütüphane durumların Google Gemini’ye gönderilir. E-posta,
              kullanıcı adı ve inceleme metni gönderilmez.
            </p>
            <details className={styles.preview}>
              <summary>Gönderilecek oyun verilerini gör · {data.payload.games.length} oyun</summary>
              <pre tabIndex={0} aria-label="Gemini’ye gönderilecek JSON">
                {JSON.stringify(data.payload, null, 2)}
              </pre>
            </details>
            {saved && (
              <div className={styles.aiResult}>
                <span className={styles.eyebrow}>
                  GEMINI YORUMU · {new Date(saved.generatedAt).toLocaleString('tr-TR')}
                </span>
                {saved.stale && (
                  <p className={styles.feedback} role="status">
                    Bu yorum önceki oyun verilerine ait. Güncel puanlarınla yeniden
                    yorumlatabilirsin.
                  </p>
                )}
                <h3>{saved.report.title}</h3>
                <p>{saved.report.summary}</p>
                <div className={styles.grid}>
                  {saved.report.observations.map((item, index) => (
                    <article className={styles.card} key={index}>
                      <h3>{item.title}</h3>
                      <p>{item.description}</p>
                      <h4>Dayanak oyunlar</h4>
                      <ul>
                        {item.evidence.map((game) => (
                          <li key={game.slug}>
                            <Link to={`/oyun/${game.slug}`}>{game.title} ↗</Link>
                            <span>★ {game.rating} / 5</span>
                          </li>
                        ))}
                      </ul>
                    </article>
                  ))}
                </div>
                <p className={styles.disclosure}>
                  Bu yorum yapay zekâ tarafından üretildi; oyun tercihlerini hatalı yorumlayabilir.
                  Dayanak oyunları ve puanlarını kontrol edebilirsin.
                </p>
              </div>
            )}
            {error && (
              <p className={styles.feedback} role="alert">
                {error}
              </p>
            )}
            <div role="status" aria-live="polite">
              {busy ? 'Gemini oyun puanlarını yorumluyor…' : ''}
            </div>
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
                  ? 'GEMINI YORUMUN GÜNCEL ✓'
                  : saved
                    ? 'GEMINI YORUMUNU GÜNCELLE'
                    : 'GEMINI İLE YORUMLA'}
            </Action>
          </>
        )
      )}
    </section>
  );
}
