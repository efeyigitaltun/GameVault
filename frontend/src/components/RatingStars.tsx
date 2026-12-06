import type { PointerEvent } from 'react';
import styles from './RatingStars.module.css';

export function RatingStars({ rating, badge = false }: { rating: number; badge?: boolean }) {
  return (
    <span
      className={`${styles.rating} ${badge ? styles.badge : ''}`}
      aria-label={`${rating} / 5 yıldız`}
    >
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
  function selectAtPointer(event: PointerEvent<HTMLInputElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const position = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    onChange(Math.max(0.5, Math.ceil(position * 10) / 2));
  }

  return (
    <fieldset className={styles.picker}>
      <legend>Puanın</legend>
      <div className={styles.starControl}>
        <div className={styles.starRow} aria-hidden="true">
          {[0, 1, 2, 3, 4].map((index) => (
            <svg key={index} viewBox="0 0 24 24" fill="none">
              <path
                className={styles.emptyStar}
                d="m12 2.5 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9Z"
              />
              <path
                className={styles.filledStar}
                d="m12 2.5 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9Z"
                style={{
                  clipPath: `inset(0 ${(1 - Math.max(0, Math.min(1, value - index))) * 100}% 0 0)`,
                }}
              />
            </svg>
          ))}
        </div>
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
          onPointerDown={(event) => {
            if (disabled || event.button !== 0 || !event.isPrimary) return;
            event.preventDefault();
            event.currentTarget.focus({ preventScroll: true });
            event.currentTarget.setPointerCapture(event.pointerId);
            selectAtPointer(event);
          }}
          onPointerMove={(event) => {
            if (!disabled && event.currentTarget.hasPointerCapture(event.pointerId))
              selectAtPointer(event);
          }}
          onPointerUp={(event) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) {
              if (!disabled) selectAtPointer(event);
              event.currentTarget.releasePointerCapture(event.pointerId);
            }
          }}
          onPointerCancel={(event) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId))
              event.currentTarget.releasePointerCapture(event.pointerId);
          }}
          onKeyDown={(event) => {
            if (!value && ['ArrowLeft', 'ArrowDown', 'Home'].includes(event.key)) onChange(0.5);
          }}
          disabled={disabled}
        />
      </div>
      <div className={styles.value} aria-live="polite" aria-atomic="true">
        {value ? <strong>{value.toLocaleString('tr-TR')} / 5</strong> : <p>Henüz puan vermedin</p>}
      </div>
      <p className={styles.hint}>
        Yıldızların üzerinde sürükleyerek puan ver. Yarım yıldız da seçebilirsin.
      </p>
    </fieldset>
  );
}
