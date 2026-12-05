import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { ApiError, mutateJson } from '../api/client';
import { Action } from '../components/Action';
import styles from './AuthPage.module.css';

export function EmailVerificationPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const auth = useAuth();
  const [token, setToken] = useState(
    () => new URLSearchParams(location.hash.slice(1)).get('token') ?? '',
  );
  const [previousHash, setPreviousHash] = useState(location.hash);
  const [invalid, setInvalid] = useState(!/^[a-zA-Z0-9_-]{43}$/.test(token));
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const alert = useRef<HTMLDivElement>(null);
  // A second email link may arrive as a hash-only navigation on this same page.
  // Reset link-specific state before rendering, while preserving it when the URL is cleaned.
  if (location.hash !== previousHash) {
    setPreviousHash(location.hash);
    if (location.hash) {
      const incoming = new URLSearchParams(location.hash.slice(1)).get('token') ?? '';
      setToken(incoming);
      setInvalid(!/^[a-zA-Z0-9_-]{43}$/.test(incoming));
      setDone(false);
      setError('');
    }
  }
  useEffect(() => {
    document.title = 'E-posta doğrulama · GameVault';
  }, []);
  useEffect(() => {
    if (location.hash) void navigate({ pathname: location.pathname, hash: '' }, { replace: true });
  }, [location.hash, location.pathname, navigate]);
  useEffect(() => {
    if (error) alert.current?.focus();
  }, [error]);
  async function verify() {
    if (busy || invalid || done) return;
    setBusy(true);
    setError('');
    try {
      await mutateJson('/api/auth/verify-email', 'POST', { token }, null);
      setDone(true);
      // Refresh only the current session. A link never signs in or switches accounts.
      await auth.refresh();
    } catch (failure) {
      setError(
        failure instanceof ApiError
          ? failure.message
          : 'Bağlantı kurulamadı. Biraz sonra tekrar dene.',
      );
      if (failure instanceof ApiError && failure.status === 400) setInvalid(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className={`${styles.auth} ${styles.recovery}`}>
      <img className={styles.rays} src="/assets/auth-rays.svg" width="1092" height="500" alt="" />
      <div className={styles.wordmark} aria-hidden="true">
        GAMEVAULT
      </div>
      <Link className={styles.kicker} to="/">
        GAMEVAULT / ANA EKRAN
      </Link>
      <header className={styles.mobileHeader}>
        <Link to="/">GAMEVAULT</Link>
        <Link className={styles.recoveryHeaderLink} to="/giris">
          GİRİŞ YAP
        </Link>
      </header>
      <div className={styles.layout}>
        <div className={styles.intro}>
          <p>
            OYUN
            <br />
            EVRENİN
            <br />
            HAZIR.
          </p>
          <img src="/assets/auth-accent.svg" width="114" height="7" alt="" />
          <span>
            E-posta adresini doğrula.
            <br />
            Hesabına devam et.
          </span>
        </div>
        <section className={styles.formArea} aria-labelledby="verification-title">
          <header className={styles.formHeading}>
            <p>HESAP DOĞRULAMA</p>
            <h1 id="verification-title">E-POSTA DOĞRULAMA</h1>
            <span>Bu bağlantının ait olduğu e-posta adresini doğrula.</span>
          </header>
          <div className={styles.formBody} aria-busy={busy}>
            {done ? (
              <div className={styles.success} role="status">
                <strong>E-POSTA ADRESİ DOĞRULANDI</strong>
                <p>İşlem tamamlandı. Hesabına devam edebilirsin.</p>
              </div>
            ) : (
              <>
                {(error || invalid) && (
                  <div ref={alert} className={styles.error} role="alert" tabIndex={-1}>
                    {error ||
                      'Bu bağlantı geçersiz veya eksik. Giriş yapıp Profil’den yeni bir bağlantı iste.'}
                  </div>
                )}
                {!invalid && (
                  <>
                    <p className={styles.hint}>
                      Bağlantı 24 saat geçerlidir. Onayladığında e-posta adresi doğrulanmış olarak
                      kaydedilir.
                    </p>
                    <Action
                      disabled={busy}
                      onClick={() => {
                        void verify();
                      }}
                    >
                      {busy ? 'DOĞRULANIYOR…' : 'E-POSTAMI DOĞRULA'}
                    </Action>
                  </>
                )}
              </>
            )}
            <Link className={styles.guest} to={auth.user ? '/profil' : '/giris?sonraki=%2Fprofil'}>
              {auth.user ? 'PROFİLE DÖN' : 'GİRİŞ YAP'}
            </Link>
            <Link className={styles.guest} to="/">
              ANA EKRANA DÖN
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
