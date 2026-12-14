import { useEffect, useRef, useState } from 'react';
import { Link, Route, Routes, useLocation } from 'react-router';
import { useAuth } from './auth/AuthContext';
import { AuthPage } from './pages/AuthPage';
import { ProtectedPage } from './pages/AccountPage';
import { Modal } from './components/Modal';
import { Feedback } from './components/Feedback';
import { SiteFooter } from './components/SiteFooter';
import { useEscapeToHome } from './hooks/useEscapeToHome';
import { DiscoverPage } from './pages/DiscoverPage';
import { GameDetailPage } from './pages/GameDetailPage';
import { ActionLink } from './components/Action';
import { UserAvatar } from './components/UserAvatar';
import { PublicPlayerPage } from './pages/PublicPlayerPage';
import { AdminPage } from './pages/AdminPage';
import { HomePage } from './pages/HomePage';
import { ListsPage } from './pages/ListsPage';
import { ListDetailPage } from './pages/ListDetailPage';
import { PasswordRecoveryPage } from './pages/PasswordRecoveryPage';
import { EmailVerificationPage } from './pages/EmailVerificationPage';
import styles from './App.module.css';

const sections = [
  { title: 'Kütüphanem', short: 'Kütüphane', path: '/kutuphanem' },
  { title: 'Oyuncu Karakterim', short: 'Karakterim', path: '/karakterim' },
  { title: 'Profil', short: 'Profil', path: '/profil' },
];

export default function App() {
  useEscapeToHome();
  const auth = useAuth();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [loginTarget, setLoginTarget] = useState('/kesfet');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousPath = useRef(location.pathname);
  const mainRef = useRef<HTMLElement>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  useEffect(() => {
    if (previousPath.current !== location.pathname) {
      window.scrollTo(0, 0);
      mainRef.current?.focus({ preventScroll: true });
      setNotice('');
      setMenuOpen(false);
      previousPath.current = location.pathname;
    }
  }, [location.pathname]);

  const requireLogin = (section = 'Bu işlem') => {
    setMenuOpen(false);
    setLoginTarget(sections.find((item) => item.title === section)?.path ?? location.pathname);
    setNotice(`${section} için önce giriş yapmalısın.`);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(''), 10000);
  };
  if (location.pathname === '/eposta-dogrula') return <EmailVerificationPage />;
  if (location.pathname === '/sifremi-unuttum' || location.pathname === '/sifre-yenile')
    return (
      <PasswordRecoveryPage key={location.pathname} reset={location.pathname === '/sifre-yenile'} />
    );
  if (location.pathname === '/giris' || location.pathname === '/kayit')
    return <AuthPage key={location.pathname} register={location.pathname === '/kayit'} />;
  if (location.pathname === '/') return <HomePage />;

  const activeExplore = location.pathname === '/kesfet' || location.pathname.startsWith('/oyun/');
  const navItem = (item: (typeof sections)[number], mobile = false) =>
    auth.user ? (
      <Link
        key={item.path}
        to={item.path}
        className={location.pathname === item.path ? styles.active : ''}
        aria-current={location.pathname === item.path ? 'page' : undefined}
      >
        {mobile ? item.short : item.title}
      </Link>
    ) : (
      <button
        key={item.path}
        disabled={auth.loading}
        onClick={() => requireLogin(item.title)}
        aria-label={`${item.title} (giriş gerekli)`}
      >
        {mobile && <img src="/assets/lock-mobile.svg" width="16" height="16" alt="" />}
        <s>{mobile ? item.short : item.title}</s>
        {!mobile && <img src="/assets/lock.svg" width="14" height="14" alt="" />}
      </button>
    );

  return (
    <div
      className={`${styles.app} ${location.pathname.startsWith('/oyun/') ? styles.gameDetail : ''}`}
    >
      <a href="#main" className={styles.skip}>
        İçeriğe geç
      </a>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link to="/" className={styles.logo} aria-label="GameVault ana sayfa">
            GAMEVAULT
          </Link>
          <nav className={styles.desktopNav} aria-label="Ana gezinme">
            <Link to="/kesfet" className={activeExplore ? styles.active : ''}>
              Keşfet
            </Link>
            <Link
              to="/listeler"
              className={location.pathname.startsWith('/liste') ? styles.active : ''}
            >
              Listeler
            </Link>
            {sections.map((item) => navItem(item))}
          </nav>
          <div className={styles.guest}>
            {auth.user?.role === 'admin' && <Link to="/yonetim">Yönetim</Link>}
            {auth.user ? (
              <UserAvatar user={auth.user} size={38} />
            ) : (
              <img src="/assets/guest-avatar.svg" width="38" height="38" alt="" />
            )}
            {auth.user ? (
              <Link to="/profil">{auth.user.username}</Link>
            ) : (
              <>
                <span>KONUK</span>
                <Link to="/giris">Giriş yap</Link>
              </>
            )}
          </div>
          <button
            className={styles.menuButton}
            onClick={() => setMenuOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
          >
            <img src="/assets/hamburger.svg" width="20" height="20" alt="" />
            MENÜ
          </button>
        </div>
      </header>
      <main id="main" className={styles.main} tabIndex={-1} ref={mainRef}>
        <Routes>
          <Route path="/kesfet" element={<DiscoverPage />} />
          <Route path="/listeler" element={<ListsPage key={auth.user?.id ?? 'guest'} />} />
          <Route
            path="/liste/:id"
            element={<ListDetailPage key={`${location.pathname}-${auth.user?.id ?? 'guest'}`} />}
          />
          <Route
            path="/oyun/:slug"
            element={<GameDetailPage key={auth.user?.id ?? 'guest'} requireLogin={requireLogin} />}
          />
          <Route path="/profil" element={<ProtectedPage section="profile" />} />
          <Route path="/oyuncu/:username" element={<PublicPlayerPage />} />
          <Route path="/kutuphanem" element={<ProtectedPage section="library" />} />
          <Route path="/karakterim" element={<ProtectedPage section="character" />} />
          <Route path="/yonetim" element={<AdminPage />} />
          <Route
            path="*"
            element={
              <section className={styles.notFound}>
                <h1>SAYFA BULUNAMADI.</h1>
                <p>Aradığın sayfaya ulaşılamıyor.</p>
                <ActionLink to="/kesfet">KEŞFET'E DÖN</ActionLink>
              </section>
            }
          />
        </Routes>
      </main>
      <SiteFooter />
      <nav className={styles.bottomNav} aria-label="Mobil gezinme">
        <Link to="/kesfet" className={activeExplore ? styles.active : ''}>
          Keşfet
        </Link>
        {sections.map((item) => navItem(item, true))}
      </nav>
      {notice && (
        <Feedback
          title="ÖNCE GİRİŞ YAPMALISIN"
          tone="info"
          onDismiss={() => setNotice('')}
          dismissLabel="Uyarıyı kapat"
        >
          <p>{notice}</p>
          <Link to={`/giris?sonraki=${encodeURIComponent(loginTarget)}`}>GİRİŞ YAP →</Link>
        </Feedback>
      )}
      {menuOpen && (
        <Modal title="MENÜ" onClose={() => setMenuOpen(false)} tone="light">
          <div className={styles.mobileMenu}>
            <div className={styles.menuIdentity}>
              {auth.user ? (
                <UserAvatar user={auth.user} size={48} />
              ) : (
                <img src="/assets/guest-avatar.svg" alt="" width="48" height="48" />
              )}
              <div>
                <strong>{auth.user?.displayName || auth.user?.username || 'Konuk oyuncu'}</strong>
                <p>{auth.user ? `@${auth.user.username}` : 'Keşfetmeye hazırsın.'}</p>
              </div>
            </div>
            <Link to="/kesfet" onClick={() => setMenuOpen(false)}>
              Keşfet
            </Link>
            <Link to="/listeler" onClick={() => setMenuOpen(false)}>
              Oyun listeleri
            </Link>
            {sections.map((item) =>
              auth.user ? (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={location.pathname === item.path ? 'page' : undefined}
                >
                  {item.title}
                </Link>
              ) : (
                <button
                  key={item.path}
                  disabled={auth.loading}
                  onClick={() => requireLogin(item.title)}
                  aria-label={`${item.title} (giriş gerekli)`}
                >
                  <s>{item.title}</s>
                  <img src="/assets/lock.svg" width="14" height="14" alt="" />
                </button>
              ),
            )}
            {auth.user?.role === 'admin' && (
              <Link to="/yonetim" onClick={() => setMenuOpen(false)}>
                Yönetim
              </Link>
            )}
            {!auth.user && <Link to="/giris">Giriş yap</Link>}
          </div>
        </Modal>
      )}
    </div>
  );
}
