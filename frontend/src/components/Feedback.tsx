import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import styles from './Feedback.module.css';

export function Feedback({
  title,
  children,
  tone = 'success',
  onDismiss,
  dismissLabel = 'Bildirimi kapat',
}: {
  title: string;
  children: ReactNode;
  tone?: 'success' | 'info' | 'error';
  onDismiss?: () => void;
  dismissLabel?: string;
}) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!onDismiss || hovered || focused || tone !== 'success') return;
    const timer = setTimeout(onDismiss, 8000);
    return () => clearTimeout(timer);
  }, [onDismiss, hovered, focused, tone]);
  return (
    <div
      className={`${styles.card} ${styles[tone] ?? ''}`}
      role={tone === 'error' ? 'alert' : 'status'}
      aria-atomic="true"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <span className={styles.icon} aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {tone === 'success' ? (
            <path d="m6 12 4 4 8-8" />
          ) : (
            <>
              <path d="M12 7v6" />
              <path d="M12 17h.01" />
            </>
          )}
        </svg>
      </span>
      <div className={styles.body}>
        <strong>{title}</strong>
        <div>{children}</div>
      </div>
      {onDismiss && (
        <button
          type="button"
          className={styles.close}
          onClick={onDismiss}
          aria-label={dismissLabel}
        >
          ×
        </button>
      )}
    </div>
  );
}
