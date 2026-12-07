import type { Game } from '../types/catalog';
import { statusLabels } from '../types/catalog';
import styles from './GameStatistics.module.css';

export function GameStatistics({ game }: { game: Game }) {
  const stats = game.statistics;
  const max = Math.max(1, ...stats.ratingDistribution.map((bin) => bin.count));
  const distribution = stats.ratingDistribution
    .map((bin) => `${bin.rating.toLocaleString('tr-TR')} yıldız: ${bin.count} puan`)
    .join(', ');
  return (
    <section className={styles.section} aria-label="Oyuncu istatistikleri">
      <div className={styles.grid}>
        <article className={styles.average}>
          <h2>Ortalama puan</h2>
          <p className={styles.score}>
            {game.ratingCount
              ? game.rating.toLocaleString('tr-TR', { maximumFractionDigits: 1 })
              : '—'}
            <small> / 5</small>
          </p>
          <div className={styles.chart} role="img" aria-label={`Yıldız dağılımı. ${distribution}`}>
            {stats.ratingDistribution.map((bin) => (
              <span
                key={bin.rating}
                title={`${bin.rating.toLocaleString('tr-TR')} ★ · ${bin.count} puan`}
              >
                <i style={{ height: `${(bin.count / max) * 100}%` }} />
              </span>
            ))}
          </div>
          <div className={styles.axis} aria-hidden="true">
            <span>0,5 ★</span>
            <span>5 ★</span>
          </div>
          <p className={styles.note}>
            {game.ratingCount ? `${game.ratingCount} oyuncu puanı` : 'Henüz oyuncu puanı yok.'}
          </p>
        </article>
        <article className={styles.activity}>
          <h2>
            Paylaşılan kütüphaneler <strong>{stats.libraryCount}</strong>
          </h2>
          <dl>
            {Object.entries(statusLabels)
              .filter(([key]) => key !== 'completed' || game.supportsCompletion)
              .map(([key, label]) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>{stats.libraryStatuses[key as keyof typeof statusLabels]}</dd>
                </div>
              ))}
          </dl>
        </article>
        <div className={styles.totals}>
          <article>
            <span aria-hidden="true">✎</span>
            <strong>{game.reviewCount}</strong>
            <h2>İnceleme</h2>
          </article>
          <article>
            <span aria-hidden="true">▤</span>
            <strong>{stats.publicListCount}</strong>
            <h2>Açık listede</h2>
          </article>
        </div>
      </div>
      <p className={styles.note}>
        Oyun durumları yalnızca paylaşımı açık kütüphanelerden gösterilir.
      </p>
    </section>
  );
}
