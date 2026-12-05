import styles from './RatingStars.module.css';

export function RatingStars({ rating }: { rating: number }) {
  return (
    <span className={styles.rating} aria-label={`${rating} / 5 yıldız`}>
      <span className={styles.track} aria-hidden="true">
        ☆☆☆☆☆
        <span className={styles.fill} style={{ width: `${rating * 20}%` }}>
          ★★★★★
        </span>
      </span>
      <span aria-hidden="true">{rating.toLocaleString('tr-TR')} / 5</span>
    </span>
  );
}

export function RatingPicker({
  value,
  disabled,
  onChange,
}: {
  value: number;
  disabled: boolean;
  onChange: (rating: number) => void;
}) {
  return (
    <fieldset className={styles.picker}>
      <legend>Puanın</legend>
      <div className={styles.options}>
        {Array.from({ length: 10 }, (_, i) => (i + 1) / 2).map((rating) => (
          <label key={rating}>
            <input
              type="radio"
              name="rating"
              aria-label={`${rating.toLocaleString('tr-TR')} yıldız`}
              checked={value === rating}
              onChange={() => onChange(rating)}
              disabled={disabled}
            />
            <span aria-hidden="true">{rating.toLocaleString('tr-TR')} ★</span>
          </label>
        ))}
      </div>
      {value ? <RatingStars rating={value} /> : <p>Henüz puan vermedin</p>}
      <p className={styles.hint}>Yarım yıldız aralıklarıyla 0,5–5 puan seçebilirsin.</p>
    </fieldset>
  );
}
