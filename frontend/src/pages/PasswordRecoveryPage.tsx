import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { ApiError, mutateJson } from '../api/client';
import { Action } from '../components/Action';
import styles from './AuthPage.module.css';

export function PasswordRecoveryPage({ reset = false }: { reset?: boolean }) {
  const location = useLocation();
  const navigate = useNavigate();
  const auth = useAuth();
  const [token] = useState(() => new URLSearchParams(location.hash.slice(1)).get('token') ?? '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [invalidLink, setInvalidLink] = useState(reset && !/^[a-zA-Z0-9_-]{43}$/.test(token));
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => {
    document.title = `${reset ? 'Şifreni yenile' : 'Şifremi unuttum'} · GameVault`;
  }, [reset]);
  useEffect(() => {
    // Keep the link secret out of browser history screenshots and later navigation.
    if (reset && location.hash)
      void navigate({ pathname: location.pathname, hash: '' }, { replace: true });
  }, [reset, location.hash, location.pathname, navigate]);
  useEffect(() => {
    if (error) feedback.current?.focus();
  }, [error]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || invalidLink) return;
    setError('');
    setNotice('');
    if (!reset && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Geçerli bir e-posta adresi yaz.');
      return;
    }
    if (reset && ([...password].length < 15 || [...password].length > 128)) {
      setError('Şifren 15–128 karakter olmalı.');
      return;
    }
    if (reset && password !== confirmation) {
      setError('Yazdığın şifreler aynı olmalı.');
      return;
    }
    setBusy(true);
    try {
      const result = await mutateJson<{ message: string }>(
        `/api/auth/${reset ? 'reset-password' : 'forgot-password'}`,
        'POST',
        reset ? { token, password } : { email: email.trim() },
        null,
      );
      if (reset) {
        setPassword('');
        setConfirmation('');
        auth.clearSession();
        void navigate('/giris', { replace: true, state: { passwordReset: true } });
      } else setNotice(result.message);
    } catch (failure) {
      setError(
        failure instanceof ApiError
          ? failure.message
          : 'Bağlantı kurulamadı. Biraz sonra tekrar dene.',
      );
      if (reset && failure instanceof ApiError && failure.status === 400) setInvalidLink(true);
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
            EVRENİNE
            <br />
            GERİ DÖN.
          </p>
          <img src="/assets/auth-accent.svg" width="114" height="7" alt="" />
          <span>
            Hesabına yeniden eriş.
            <br />
            Koleksiyonun seni bekliyor.
          </span>
        </div>
        <section className={styles.formArea} aria-labelledby="recovery-title">
          <header className={styles.formHeading}>
            <p>HESABINA YENİDEN ERİŞ</p>
            <h1 id="recovery-title">{reset ? 'ŞİFRENİ YENİLE' : 'ŞİFREMİ UNUTTUM'}</h1>
            <span>
              {reset
                ? 'Yeni şifreni belirle. Sonrasında yeniden giriş yapacaksın.'
                : 'Hesabındaki e-posta adresine şifre yenileme bağlantısı iste.'}
            </span>
          </header>
          <form
            className={styles.formBody}
            onSubmit={(event) => {
              void submit(event);
            }}
            noValidate
            aria-busy={busy}
          >
            {notice && (
              <div className={styles.success} role="status">
                <strong>İSTEĞİN ALINDI</strong>
                <p>{notice}</p>
                <p>
                  Bağlantı 15 dakika geçerlidir. E-posta gelmezse adresini ve spam klasörünü kontrol
                  et.
                </p>
              </div>
            )}
            {(error || invalidLink) && (
              <div ref={feedback} className={styles.error} role="alert" tabIndex={-1}>
                {error ||
                  'Bu bağlantı geçersiz veya eksik. Yeni bir şifre yenileme bağlantısı iste.'}
              </div>
            )}
            {invalidLink ? (
              <Link className={styles.guest} to="/sifremi-unuttum">
                YENİ BAĞLANTI İSTE
              </Link>
            ) : (
              <>
                {reset ? (
                  <>
                    <div className={styles.field}>
                      <label htmlFor="new-password">Yeni şifre</label>
                      <input
                        id="new-password"
                        type="password"
                        autoComplete="new-password"
                        maxLength={128}
                        value={password}
                        disabled={busy}
                        onChange={(e) => setPassword(e.target.value)}
                        aria-describedby="reset-password-policy"
                      />
                      <p id="reset-password-policy" className={styles.hint}>
                        15–128 karakter kullan.
                      </p>
                    </div>
                    <div className={styles.field}>
                      <label htmlFor="confirm-password">Yeni şifre tekrar</label>
                      <input
                        id="confirm-password"
                        type="password"
                        autoComplete="new-password"
                        maxLength={128}
                        value={confirmation}
                        disabled={busy}
                        onChange={(e) => setConfirmation(e.target.value)}
                      />
                    </div>
                    <p className={styles.hint}>
                      Şifren değiştiğinde tüm cihazlardaki eski oturumların kapanır.
                    </p>
                  </>
                ) : (
                  <div className={styles.field}>
                    <label htmlFor="recovery-email">E-posta</label>
                    <input
                      id="recovery-email"
                      type="email"
                      autoComplete="email"
                      maxLength={254}
                      value={email}
                      disabled={busy}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                )}
                <Action type="submit" disabled={busy}>
                  {busy ? 'BEKLE…' : reset ? 'YENİ ŞİFREYİ KAYDET' : 'YENİLEME BAĞLANTISI GÖNDER'}
                </Action>
              </>
            )}
            <Link className={styles.guest} to="/giris">
              GİRİŞE DÖN
            </Link>
          </form>
        </section>
      </div>
    </main>
  );
}
