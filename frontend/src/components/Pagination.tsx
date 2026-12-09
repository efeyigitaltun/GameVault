import styles from './Pagination.module.css';

export function Pagination({
  total,
  limit,
  offset,
  onChange,
  label = 'Sayfalar',
  disabled = false,
}: {
  total: number;
  limit: number;
  offset: number;
  onChange: (offset: number) => void;
  label?: string;
  disabled?: boolean;
}) {
  const pages = Math.max(1, Math.ceil(total / limit));
  const current = Math.floor(offset / limit) + 1;
  if (pages <= 1 && current === 1) return null;
  const numbers = [...new Set([1, ...Array.from({ length: 3 }, (_, i) => current - 1 + i), pages])]
    .filter((page) => page >= 1 && page <= pages)
    .sort((a, b) => a - b);
  return (
    <nav className={styles.pagination} aria-label={label}>
      <button
        disabled={disabled || current <= 1}
        onClick={() => onChange(Math.max(0, offset - limit))}
      >
        ÖNCEKİ
      </button>
      <div className={styles.numbers}>
        {numbers.map((page, i) => (
          <span className={styles.item} key={page}>
            {i > 0 && page - numbers[i - 1] > 1 && (
              <span className={styles.ellipsis} aria-hidden="true">
                …
              </span>
            )}
            <button
              aria-label={`${page}. sayfaya git`}
              aria-current={page === current ? 'page' : undefined}
              disabled={disabled}
              onClick={() => onChange((page - 1) * limit)}
            >
              {page}
            </button>
          </span>
        ))}
      </div>
      <button disabled={disabled || current >= pages} onClick={() => onChange(offset + limit)}>
        SONRAKİ
      </button>
      <small className={styles.summary}>
        Sayfa {current} / {pages} · {total} sonuç
      </small>
    </nav>
  );
}
