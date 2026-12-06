import { useId, useState } from 'react';
import styles from './TextExcerpt.module.css';

export function TextExcerpt({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const long = text.length > 420 || text.split('\n').length > 5;
  return (
    <div className={styles.wrapper}>
      <p id={id} className={`${styles.text} ${long && !expanded ? styles.clamped : ''}`}>
        {text}
      </p>
      {long && (
        <button
          type="button"
          className={styles.more}
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? 'Daha az göster ↑' : 'Devamını oku ↓'}
        </button>
      )}
    </div>
  );
}
