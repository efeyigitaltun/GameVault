import { useState } from 'react';
import type { Account } from '../auth/AuthContext';
import styles from './UserAvatar.module.css';

export function UserAvatar({ user, size = 80, label }: { user: Pick<Account, 'avatar' | 'displayName'>; size?: number; label?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const url = user.avatar?.url;
  return url && failed !== url
    ? <img className={styles.avatar} style={{ width: size, height: size }} src={url} alt={label ?? 'Profil fotoğrafın'} onError={() => setFailed(url)} />
    : <span className={styles.avatar} style={{ width: size, height: size, fontSize: size * .4 }} role="img" aria-label={label ?? 'Profil başharfin'}>{[...user.displayName][0]?.toLocaleUpperCase('tr-TR') ?? '?'}</span>;
}
