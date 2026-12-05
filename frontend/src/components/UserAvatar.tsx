import { useState } from 'react';
import type { Account } from '../auth/AuthContext';
import styles from './UserAvatar.module.css';

export function UserAvatar({
  user,
  size = 80,
  label,
  responsive = false,
}: {
  user: Pick<Account, 'avatar' | 'displayName'>;
  size?: number;
  label?: string;
  responsive?: boolean;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const url = user.avatar?.url;
  return url && failed !== url ? (
    <img
      className={styles.avatar}
      style={{ width: responsive ? '100%' : size, height: responsive ? '100%' : size }}
      src={url}
      alt={label ?? 'Profil fotoğrafın'}
      onError={() => setFailed(url)}
    />
  ) : (
    <span
      className={styles.avatar}
      style={{
        width: responsive ? '100%' : size,
        height: responsive ? '100%' : size,
        fontSize: responsive ? 'inherit' : size * 0.4,
      }}
      role="img"
      aria-label={label ?? 'Profil başharfin'}
    >
      {[...user.displayName][0]?.toLocaleUpperCase('tr-TR') ?? '?'}
    </span>
  );
}
