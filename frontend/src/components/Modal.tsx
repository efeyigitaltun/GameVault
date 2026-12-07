import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import styles from './Modal.module.css';
export function Modal({
  title,
  children,
  onClose,
  sheet = false,
  wide = false,
  locked = false,
  initialFocusSelector,
  tone = 'default',
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  sheet?: boolean;
  wide?: boolean;
  locked?: boolean;
  initialFocusSelector?: string;
  tone?: 'default' | 'light';
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog?.showModal();
    if (initialFocusSelector) dialog?.querySelector<HTMLElement>(initialFocusSelector)?.focus();
    return () => {
      dialog?.close();
      previous?.focus();
    };
  }, [initialFocusSelector]);
  return (
    <dialog
      ref={ref}
      className={`${styles.modal} ${sheet ? styles.sheet : ''} ${wide ? styles.wide : ''} ${tone === 'light' ? styles.light : ''}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        if (locked) event.preventDefault();
        else onClose();
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return;
        const controls = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>(
            'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
          ),
        ).filter((element) => element.getClientRects().length > 0);
        const first = controls[0];
        const last = controls.at(-1);
        if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        } else if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        }
      }}
      onClick={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        if (
          !locked &&
          event.target === event.currentTarget &&
          (event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom)
        )
          onClose();
      }}
    >
      <div className={styles.heading}>
        <h2 id={titleId}>{title}</h2>
        <button disabled={locked} className={styles.close} onClick={onClose} aria-label="Kapat">
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}
