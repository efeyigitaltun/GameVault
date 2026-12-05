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
      <div className={styles.slider}>
        <input
          type="range"
          min="0.5"
          max="5"
          step="0.5"
          value={value || 0.5}
          aria-label="Puanın"
          aria-valuetext={
            value ? `${value.toLocaleString('tr-TR')} / 5 yıldız` : 'Henüz puan vermedin'
          }
          onChange={(event) => onChange(Number(event.target.value))}
          onPointerUp={(event) => {
            if (!disabled) onChange(Number(event.currentTarget.value));
          }}
          onKeyDown={(event) => {
            if (!value && ['ArrowLeft', 'ArrowDown', 'Home'].includes(event.key)) onChange(0.5);
          }}
          disabled={disabled}
        />
        <div className={styles.ends} aria-hidden="true">
          <span>0,5</span>
          <span>5</span>
        </div>
      </div>
      <div className={styles.value} aria-live="polite" aria-atomic="true">
        {value ? <RatingStars rating={value} /> : <p>Henüz puan vermedin</p>}
      </div>
      <p className={styles.hint}>
        Kaydırarak puan ver. Ok tuşlarıyla yarım yıldız artırıp azaltabilirsin.
      </p>
    </fieldset>
  );
}
