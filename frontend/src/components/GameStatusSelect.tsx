import { statusLabels } from '../types/catalog';
import type { LibraryStatus } from '../types/catalog';
import styles from './GameStatusSelect.module.css';

export function GameStatusSelect({
  value,
  onChange,
  disabled,
  label = 'Oyun durumu',
  supportsCompletion,
}: {
  value: LibraryStatus;
  onChange: (status: LibraryStatus) => void;
  disabled?: boolean;
  label?: string;
  supportsCompletion: boolean;
}) {
  return (
    <div className={styles.control} data-status={value}>
      <span className={styles.dot} aria-hidden="true" />
      <select
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value as LibraryStatus)}
      >
        {Object.entries(statusLabels)
          .filter(([key]) => key !== 'completed' || supportsCompletion || value === 'completed')
          .map(([key, title]) => (
            <option key={key} value={key} disabled={key === 'completed' && !supportsCompletion}>
              {key === 'completed' && !supportsCompletion ? 'Bitirdim · Önceki kayıt' : title}
            </option>
          ))}
      </select>
      <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16">
        <path
          d="m4 6 4 4 4-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
