import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { ApiError, mutateJson } from '../api/client';
import { Action } from './Action';
import styles from '../pages/AccountPage.module.css';

export function EmailVerificationRequest({ verified }: { verified: boolean }) {
  const auth = useAuth();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  async function send() {
    if (busy) return;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      const result = await mutateJson<{ message: string; isEmailVerified: boolean }>(
        '/api/account/email-verification',
        'POST',
        undefined,
        auth.csrfToken,
      );
      setNotice(result.message);
      if (result.isEmailVerified) await auth.refresh();
    } catch (failure) {
      setError(
        failure instanceof ApiError
          ? failure.message
          : 'Bağlantı kurulamadı. Biraz sonra tekrar dene.',
      );
      if (failure instanceof ApiError && failure.status === 401) await auth.refresh();
    } finally {
      setBusy(false);
    }
  }
  if (verified) return null;
  return (
    <section
      className={styles.verification}
      aria-labelledby="email-verification-heading"
      aria-busy={busy}
    >
      <h3 id="email-verification-heading">E-POSTANI DOĞRULA</h3>
      <p>
        Hesabındaki e-posta adresine bir doğrulama bağlantısı iste. Gelen bağlantıyı açıp e-postanı
        doğrulayabilirsin.
      </p>
      {notice && (
        <div className={styles.feedback} role="status">
          {notice}
        </div>
      )}
      {error && (
        <div className={styles.feedback} role="alert">
          {error}
        </div>
      )}
      <Action
        disabled={busy}
        onClick={() => {
          void send();
        }}
      >
        {busy ? 'İSTENİYOR…' : 'DOĞRULAMA BAĞLANTISI GÖNDER'}
      </Action>
      <p>Yeni bağlantı istediğinde önceki bağlantı geçersiz olur.</p>
    </section>
  );
}
