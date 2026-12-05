import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ApiError, mutateJson } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useApi } from '../hooks/useApi';
import styles from '../pages/AuthPage.module.css';
import accountStyles from '../pages/AccountPage.module.css';

const messages: Record<string, string> = {
  cancelled: 'Google işlemini iptal ettin. İstersen yeniden deneyebilirsin.',
  expired: 'Google bağlantısının süresi dolmuş veya bu tarayıcıya ait değil. Yeniden dene.',
  failed: 'Google ile doğrulama tamamlanamadı. Yeniden dene veya e-posta ile giriş yap.',
  unavailable: 'Google ile giriş henüz yapılandırılmadı. E-posta ile devam edebilirsin.',
  existing_account:
    'Bu e-postayla bir hesabın var. Şifrenle giriş yap, ardından Profil’den Google hesabını bağla.',
  link_session:
    'Bağlantı sırasında oturumun değişti. Kendi hesabına giriş yapıp Profil’den yeniden dene.',
  link_email: 'Seçtiğin Google hesabının e-postası GameVault hesabınla aynı olmalı.',
  conflict: 'Bu Google hesabı bağlanamadı. Mevcut hesabına giriş yapıp Profil’den kontrol et.',
};

export function GoogleFeedback({ profile = false }: { profile?: boolean }) {
  const [params] = useSearchParams();
  const code = params.get('google');
  const text =
    code === 'linked' && profile
      ? 'Google hesabın bağlandı. Bundan sonra Google ile de giriş yapabilirsin.'
      : code
        ? messages[code]
        : null;
  if (!text) return null;
  return (
    <p
      className={profile ? accountStyles.feedback : styles.error}
      role={code === 'linked' ? 'status' : 'alert'}
    >
      {text}
    </p>
  );
}

export function GoogleSignIn({
  nextPath = '/',
  link = false,
}: {
  nextPath?: string;
  link?: boolean;
}) {
  const auth = useAuth();
  const request = useApi<{ enabled: boolean; linked: boolean }>('/api/auth/google');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const restore = () => setBusy(false);
    window.addEventListener('pageshow', restore);
    return () => window.removeEventListener('pageshow', restore);
  }, []);

  async function start() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await mutateJson<{ url: string }>(
        '/api/auth/google/start',
        'POST',
        { nextPath, link },
        auth.csrfToken,
      );
      const destination = new URL(result.url);
      if (
        destination.origin !== 'https://accounts.google.com' ||
        destination.pathname !== '/o/oauth2/v2/auth'
      )
        throw new Error('Invalid provider URL');
      window.location.assign(destination.href);
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'Google bağlantısı kurulamadı. Biraz sonra tekrar dene.',
      );
      setBusy(false);
      if (caught instanceof ApiError && caught.status === 401) void auth.refresh();
    }
  }

  const linked = link && request.data?.linked;
  return (
    <div className={link ? accountStyles.verification : styles.googleSection}>
      {link && (
        <>
          <h3>GOOGLE İLE GİRİŞ</h3>
          <p>
            {linked
              ? 'Google hesabın bağlı. Giriş ekranında Google ile devam edebilirsin.'
              : 'Aynı e-postayı kullandığın Google hesabını bağlayarak bu hesabına Google ile de giriş yapabilirsin.'}
          </p>
        </>
      )}
      {!linked && (
        <button
          className={styles.google}
          type="button"
          onClick={() => {
            void start();
          }}
          disabled={busy || auth.loading || request.loading || !request.data?.enabled}
          aria-busy={busy}
        >
          <img src="/assets/google.svg" width="24" height="24" alt="" />
          {busy
            ? 'Google’a yönlendiriliyor…'
            : link
              ? 'Google hesabını bağla'
              : 'Google ile devam et'}
        </button>
      )}
      {!request.loading && !request.error && !request.data?.enabled && !linked && (
        <p className={styles.hint}>
          Google bağlantısı henüz etkin değil. E-posta ile devam edebilirsin.
        </p>
      )}
      {request.error && (
        <p className={styles.hint}>
          Google seçeneği yüklenemedi.{' '}
          <button type="button" onClick={request.retry}>
            Yeniden dene
          </button>
        </p>
      )}
      {error && (
        <p className={link ? accountStyles.feedback : styles.error} role="alert">
          {error}
        </p>
      )}
      {!link && <p className={styles.hint}>İlk Google girişinde hesabın oluşturulur.</p>}
    </div>
  );
}
