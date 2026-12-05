import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { ApiError } from '../api/client';
import { Action } from '../components/Action';
import { Modal } from '../components/Modal';
import { GoogleFeedback, GoogleSignIn } from '../components/GoogleSignIn';
import { PublicLinks } from '../components/PublicLinks';
import styles from './AuthPage.module.css';

export function safeNext(value: string | null) {
  if (!value) return '/';

  const isKnownPage = [
    '/',
    '/kesfet',
    '/profil',
    '/kutuphanem',
    '/karakterim',
    '/yonetim',
  ].includes(value);
  const isGamePage = /^\/oyun\/[a-z0-9-]+$/.test(value);

  return isKnownPage || isGamePage ? value : '/';
}

export function AuthPage({ register = false }: { register?: boolean }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const next = safeNext(params.get('sonraki'));
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);
  const [registered, setRegistered] = useState(location.state?.registrationComplete === true);
  const alertRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    document.title = `${register ? 'Kayıt ol' : 'Giriş yap'} · GameVault`;
  }, [register]);
  useEffect(() => {
    if (message) alertRef.current?.focus();
  }, [message]);
  if (auth.user) return <Navigate to={next} replace />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const invalid: Record<string, string> = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      invalid.email = 'Geçerli bir e-posta adresi yaz.';
    if (!password) invalid.password = 'Şifreni yaz.';
    if (register && ([...password].length < 15 || [...password].length > 128))
      invalid.password = 'Şifren 15–128 karakter olmalı.';
    if (register && !/^[a-zA-Z0-9_]{3,24}$/.test(username.trim()))
      invalid.username = '3–24 karakter: A–Z, rakam veya alt çizgi kullan.';
    setErrors(invalid);
    if (Object.keys(invalid).length) {
      setMessage('İşaretli alanları kontrol et.');
      return;
    }
    setMessage('');
    setRegistered(false);
    setBusy(true);
    try {
      await auth.authenticate(register ? 'register' : 'login', {
        email: email.trim(),
        password,
        ...(register ? { username: username.trim() } : {}),
      });
      setPassword('');
      if (register)
        navigate(`/giris?sonraki=${encodeURIComponent(next)}`, {
          replace: true,
          state: { registrationComplete: true },
        });
      else navigate(next, { replace: true });
    } catch (error) {
      setMessage(
        error instanceof ApiError ? error.message : 'Bağlantı kurulamadı. Biraz sonra tekrar dene.',
      );
      setPassword('');
    } finally {
      setBusy(false);
    }
  }
  const switchLink = (
    <Link to={`${register ? '/giris' : '/kayit'}?sonraki=${encodeURIComponent(next)}`}>
      {register ? 'Zaten hesabın var mı? Giriş yap' : 'Hesabın yok mu? Kayıt ol'}
    </Link>
  );
  return (
    <main className={`${styles.auth} ${register ? styles.register : ''}`}>
      <img className={styles.rays} src="/assets/auth-rays.svg" width="1092" height="500" alt="" />
      <div className={styles.wordmark} aria-hidden="true">
        GAMEVAULT
      </div>
      <Link className={styles.kicker} to="/">
        GAMEVAULT / ANA EKRAN
      </Link>
      <header className={styles.mobileHeader}>
        <Link to="/">GAMEVAULT</Link>
        <button onClick={() => setMenu(true)} aria-haspopup="dialog">
          <img src="/assets/hamburger.svg" width="20" height="20" alt="" />
          MENÜ
        </button>
      </header>
      <div className={styles.layout}>
        <div className={styles.intro}>
          <p>
            OYUNLARI
            <br />
            KAYDET
            <br />
            PUANLA.
          </p>
          <img src="/assets/auth-accent.svg" width="114" height="7" alt="" />
          <span>
            Koleksiyonunu oluştur.
            <br />
            Oyun zevkini keşfet.
          </span>
        </div>
        <section className={styles.formArea} aria-labelledby="auth-title">
          <header className={styles.formHeading}>
            <p>{register ? 'OYUN ZEVKİNİ KEŞFET' : 'TEKRAR HOŞ GELDİN'}</p>
            <h1 id="auth-title">{register ? 'KAYIT OL' : 'GİRİŞ YAP'}</h1>
            {register ? (
              <span>Koleksiyonunu oluştur, oyun zevkini keşfet.</span>
            ) : (
              <span className={styles.mobileDescription}>Koleksiyonuna ve oyun evrenine dön.</span>
            )}
          </header>
          <form className={styles.formBody} onSubmit={submit} noValidate aria-busy={busy}>
            {registered && !register && (
              <div className={styles.success} role="status" aria-live="polite">
                <strong>HESABIN OLUŞTURULDU</strong>
                <p>Kaydın tamamlandı. Devam etmek için giriş yap.</p>
                <p>E-postanı giriş yaptıktan sonra Profil’den doğrulayabilirsin.</p>
              </div>
            )}
            {location.state?.passwordReset === true && !register && (
              <div className={styles.success} role="status">
                <strong>ŞİFREN YENİLENDİ</strong>
                <p>Yeni şifrenle giriş yapabilirsin. Eski oturumların kapatıldı.</p>
              </div>
            )}
            <GoogleFeedback />
            <GoogleSignIn nextPath={next} />
            <p className={styles.separator}>
              veya e-posta ile {register ? 'kayıt ol' : 'giriş yap'}
            </p>
            {message && (
              <div className={styles.error} role="alert" tabIndex={-1} ref={alertRef}>
                {message}
              </div>
            )}
            {register && (
              <div className={styles.field}>
                <label htmlFor="auth-username">Kullanıcı adı</label>
                <input
                  id="auth-username"
                  name="username"
                  autoComplete="username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  maxLength={24}
                  disabled={busy}
                  aria-invalid={Boolean(errors.username)}
                  aria-describedby={errors.username ? 'error-username' : undefined}
                  placeholder="Kullanıcı adını seç"
                />
                {errors.username && <small id="error-username">{errors.username}</small>}
              </div>
            )}
            <div className={styles.field}>
              <label htmlFor="auth-email">E-posta</label>
              <input
                id="auth-email"
                name="email"
                type="email"
                autoComplete={register ? 'email' : 'username'}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                maxLength={254}
                disabled={busy}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'error-email' : undefined}
                placeholder="ornek@eposta.com"
              />
              {errors.email && <small id="error-email">{errors.email}</small>}
            </div>
            <div className={styles.passwordHeading}>
              <label htmlFor="auth-password">Şifre</label>
              {!register && <Link to="/sifremi-unuttum">Şifremi unuttum</Link>}
            </div>
            <div className={styles.field}>
              <input
                id="auth-password"
                name="password"
                type="password"
                autoComplete={register ? 'new-password' : 'current-password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                maxLength={256}
                disabled={busy}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={
                  errors.password ? 'error-password' : register ? 'password-policy' : undefined
                }
                placeholder="••••••••••"
              />
              {errors.password && <small id="error-password">{errors.password}</small>}
              {register && (
                <p id="password-policy" className={styles.hint}>
                  15–128 karakter kullan. Uzun bir parola cümlesi seçebilirsin.
                </p>
              )}
            </div>
            {!register && (
              <Link className={styles.forgotMobile} to="/sifremi-unuttum">
                Şifremi unuttum
              </Link>
            )}
            <Action type="submit" disabled={busy || auth.loading}>
              {busy ? 'BEKLE…' : register ? 'HESAP OLUŞTUR' : 'GİRİŞ YAP'}
            </Action>
            <div className={styles.switchDesktop}>{switchLink}</div>
            {!register && (
              <>
                <Link className={styles.guest} to="/kesfet">
                  Konuk olarak devam et
                </Link>
                <p className={styles.guestHelp}>
                  Konuk olarak oyunları keşfedebilirsin.
                  <br />
                  Kütüphane ve oyuncu karakteri için giriş yap.
                </p>
              </>
            )}
          </form>
          <div className={styles.switchMobile}>{switchLink}</div>
          <div className={styles.publicLinks}>
            <PublicLinks />
          </div>
        </section>
      </div>
      <p className={styles.slogan}>KEŞFET. OYNA. KENDİNİ TANI.</p>
      {menu && (
        <Modal title="MENÜ" onClose={() => setMenu(false)}>
          <nav className={styles.authMenu}>
            <Link to="/">Ana ekran</Link>
            <Link to="/kesfet">Konuk olarak keşfet</Link>
            <Link to={register ? '/giris' : '/kayit'}>{register ? 'Giriş yap' : 'Kayıt ol'}</Link>
          </nav>
        </Modal>
      )}
    </main>
  );
}
