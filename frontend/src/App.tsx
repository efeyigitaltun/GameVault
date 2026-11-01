import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router';
import { Modal } from './components/Modal';
import { DiscoverPage } from './pages/DiscoverPage';
import { GameDetailPage } from './pages/GameDetailPage';
import { ActionLink } from './components/Action';
import styles from './App.module.css';

const lockedSections = [
  { title: 'Kütüphanem', short: 'Kütüphane' },
  { title: 'Oyuncu Karakterim', short: 'Karakterim' },
  { title: 'Profil', short: 'Profil' },
];

export default function App() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousPath = useRef(location.pathname);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useEffect(() => {
    if (previousPath.current !== location.pathname) {
      window.scrollTo(0, 0);
      mainRef.current?.focus({ preventScroll: true });
      previousPath.current = location.pathname;
    }
  }, [location.pathname]);

  const requireLogin = (section = 'Bu işlem') => {
    setMenuOpen(false);
    setNotice(`${section} için önce giriş yapmalısın.`);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setNotice(''), 7000);
  };

  return (
    <div className={styles.app}>
      <a href="#main" className={styles.skip}>İçeriğe geç</a>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link to="/kesfet" className={styles.logo} aria-label="GameVault ana sayfa">GAMEVAULT</Link>
          <nav className={styles.desktopNav} aria-label="Ana gezinme">
            <Link to="/kesfet" className={styles.active} aria-current={location.pathname === '/kesfet' ? 'page' : undefined}>Keşfet</Link>
            {lockedSections.map(({ title }) => <button key={title} onClick={() => requireLogin(title)} aria-label={`${title} (giriş gerekli)`}>
              <s>{title}</s><img src="/assets/lock.svg" width="14" height="14" alt="" />
            </button>)}
          </nav>
          <div className={styles.guest}><img src="/assets/guest-avatar.svg" width="38" height="38" alt="" /><span>KONUK</span></div>
          <button className={styles.menuButton} onClick={() => setMenuOpen(true)} aria-haspopup="dialog" aria-expanded={menuOpen}>
            <img src="/assets/hamburger.svg" width="20" height="20" alt="" />MENÜ
          </button>
        </div>
      </header>

      <main id="main" className={styles.main} tabIndex={-1} ref={mainRef}>
        <Routes>
          <Route path="/" element={<Navigate to="/kesfet" replace />} />
          <Route path="/kesfet" element={<DiscoverPage />} />
          <Route path="/oyun/:slug" element={<GameDetailPage requireLogin={requireLogin} />} />
          <Route path="*" element={<section className={styles.notFound}><h1>SAYFA BULUNAMADI.</h1><p>Aradığın sayfaya ulaşılamıyor.</p><ActionLink to="/kesfet">KEŞFET'E DÖN</ActionLink></section>} />
        </Routes>
      </main>

      <nav className={styles.bottomNav} aria-label="Mobil gezinme">
        <Link to="/kesfet" className={styles.active} aria-current={location.pathname === '/kesfet' ? 'page' : undefined}>Keşfet</Link>
        {lockedSections.map(({ title, short }) => <button key={title} onClick={() => requireLogin(title)} aria-label={`${title} (giriş gerekli)`}>
          <img src="/assets/lock-mobile.svg" width="16" height="16" alt="" /><s>{short}</s>
        </button>)}
      </nav>

      <div className={styles.noticeRegion} role="status" aria-live="polite" aria-atomic="true">
        {notice && <div className={styles.notice}><div><strong>ÖNCE GİRİŞ YAPMALISIN</strong><p>{notice}</p></div><button onClick={() => setNotice('')} aria-label="Uyarıyı kapat">×</button></div>}
      </div>

      {menuOpen && <Modal title="MENÜ" onClose={() => setMenuOpen(false)}>
        <div className={styles.mobileMenu}>
          <p className={styles.menuGuest}>KONUK OYUNCU</p>
          <Link to="/kesfet" onClick={() => setMenuOpen(false)}>Keşfet <span>↗</span></Link>
          {lockedSections.map(({ title }) => <button key={title} onClick={() => requireLogin(title)} aria-label={`${title} (giriş gerekli)`}><s>{title}</s><img src="/assets/lock.svg" width="14" height="14" alt="" /></button>)}
        </div>
      </Modal>}
    </div>
  );
}
