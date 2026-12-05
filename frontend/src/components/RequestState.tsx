import { Action } from './Action';
import styles from './RequestState.module.css';

export function RequestState({
  error = false,
  retry,
  title,
}: {
  error?: boolean;
  retry?: () => void;
  title?: string;
}) {
  return (
    <section
      className={`${styles.panel} ${error ? styles.error : ''}`}
      role={error ? 'alert' : 'status'}
      aria-live="polite"
    >
      <h2>{title ?? (error ? 'ŞU AN ULAŞILAMIYOR.' : 'OYUNLAR YÜKLENİYOR…')}</h2>
      {error ? (
        <>
          <p>Bir bağlantı sorunu oluştu. Biraz sonra tekrar deneyebilirsin.</p>
          <Action onClick={retry}>YENİDEN DENE</Action>
        </>
      ) : (
        <div className={styles.skeleton} aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      )}
    </section>
  );
}
