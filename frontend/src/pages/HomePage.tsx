import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import { ActionLink } from '../components/Action';
import { RequestState } from '../components/RequestState';
import { UserAvatar } from '../components/UserAvatar';
import { PublicLinks } from '../components/PublicLinks';
import { useMenuSound } from '../hooks/useMenuSound';
import styles from './HomePage.module.css';

const sections = [
  {
    title: 'Keşfet',
    path: '/kesfet',
    description: 'Oyunları ve oyuncu incelemelerini bul.',
  },
  {
    title: 'Kütüphanem',
    path: '/kutuphanem',
    description: 'Oyunların ve oynama durumların.',
  },
  {
    title: 'Oyuncu Karakterim',
    path: '/karakterim',
    description: 'Puanlarına göre oyun tercihlerin.',
  },
  {
    title: 'Profil',
    path: '/profil',
    description: 'Hesap bilgilerin, profil görselin ve ayarların.',
  },
];

export function HomePage() {
  const auth = useAuth();
  const [selected, setSelected] = useState(0);
  const [lockedNotice, setLockedNotice] = useState(false);
  const firstItem = useRef<HTMLAnchorElement>(null);
  const menu = useRef<HTMLElement>(null);
  const sound = useMenuSound();
  const { activate, play } = sound;
  const lastSelection = useRef(0);
  const items =
    auth.user?.role === 'admin'
      ? [
          ...sections,
          {
            title: 'Yönetim',
            path: '/yonetim',
            description: 'Oyun kataloğunu ve haftanın keşfini yönet.',
          },
        ]
      : sections;
  const activeIndex = selected < items.length ? selected : 0;
  const current = items[activeIndex];
  const locked = !auth.user && activeIndex > 0;
  const choose = useCallback(
    (index: number) => {
      if (lastSelection.current !== index) play();
      lastSelection.current = index;
      setSelected(index);
      setLockedNotice(false);
    },
    [play],
  );
  useEffect(() => {
    document.title = 'GameVault · Ana Ekran';
  }, []);
  useEffect(() => {
    if (!auth.loading && !auth.error) firstItem.current?.focus({ preventScroll: true });
  }, [auth.loading, auth.error]);
  useEffect(() => {
    if (auth.loading || auth.error) return;
    function handleKey(event: KeyboardEvent) {
      if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
        return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.isContentEditable || target?.closest('input, textarea, select, [role="dialog"]'))
        return;
      const controls = Array.from(menu.current?.querySelectorAll<HTMLElement>('a, button') ?? []);
      if (!controls.length) return;
      if (event.key === 'Enter') {
        // Footer and sign-in links keep Enter; the menu follows its visible selection.
        if (target?.closest('a, button') && !menu.current?.contains(target)) return;
        event.preventDefault();
        activate();
        controls[Math.min(lastSelection.current, controls.length - 1)]?.click();
        return;
      }
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      activate();
      // Hover and keyboard share the visible selection, even if focus stayed on an older link.
      const index = Math.min(lastSelection.current, controls.length - 1);
      const next =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? controls.length - 1
            : (index + (event.key === 'ArrowDown' ? 1 : -1) + controls.length) % controls.length;
      choose(next);
      controls[next]?.focus({ preventScroll: true });
    }
    // Capture keeps page navigation working when focus moves to the background.
    document.addEventListener('keydown', handleKey, true);
    return () => document.removeEventListener('keydown', handleKey, true);
  }, [auth.loading, auth.error, activate, choose]);

  if (auth.loading)
    return (
      <div className={styles.loading}>
        <RequestState title="OYUN EVRENİN HAZIRLANIYOR…" />
      </div>
    );
  if (auth.error)
    return (
      <div className={styles.loading}>
        <RequestState
          error
          retry={() => {
            void auth.refresh();
          }}
        />
        <ActionLink to="/kesfet">KONUK OLARAK KEŞFET</ActionLink>
      </div>
    );
  return (
    <main className={styles.home} onPointerDownCapture={sound.activate}>
      <div className={styles.wordmark} aria-hidden="true">
        GAMEVAULT
      </div>
      <header className={styles.header}>
        <h1 className={styles.brand}>
          GAMEVAULT<span className="sr-only"> Ana Ekran</span>
        </h1>
        <div className={styles.welcome}>
          <span>{auth.user ? 'HOŞ GELDİN' : 'OYUN EVRENİNE HOŞ GELDİN'}</span>
          <strong>{auth.user?.username ?? 'KONUK OYUNCU'}</strong>
        </div>
        {!auth.user && (
          <Link className={styles.signIn} to="/giris">
            GİRİŞ YAP ↗
          </Link>
        )}
      </header>
      <div className={styles.content}>
        <div className={styles.player}>
          <div className={styles.avatarStage}>
            <div className={styles.avatarWaves} aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <div className={styles.portrait}>
              {auth.user ? (
                <UserAvatar user={auth.user} responsive />
              ) : (
                <img
                  src="/assets/home-guest-avatar.svg"
                  width="280"
                  height="280"
                  alt="Konuk oyuncu avatarı"
                />
              )}
            </div>
          </div>
          <p>{auth.user ? `@${auth.user.username}` : 'BİR SONRAKİ OYUNUNU BUL.'}</p>
          <span>
            {auth.user ? 'OYUN EVRENİN SENİ BEKLİYOR' : 'Keşfetmek için bir hesap şart değil.'}
          </span>
        </div>
        <nav ref={menu} className={styles.menu} aria-label="Oyun menüsü">
          {items.map((item, index) => {
            const shared = {
              className: `${styles.menuItem} ${activeIndex === index ? styles.selected : ''}`,
              onMouseEnter: () => choose(index),
              onFocus: () => choose(index),
            };
            return auth.user || index === 0 ? (
              <Link
                key={item.path}
                {...shared}
                ref={index === 0 ? firstItem : undefined}
                to={auth.user ? item.path : '/giris?sonraki=%2Fkesfet'}
              >
                {item.title}
                <span aria-hidden="true" className={styles.arrow}>
                  ↗
                </span>
              </Link>
            ) : (
              <button
                key={item.path}
                {...shared}
                aria-label={`${item.title} (giriş gerekli)`}
                onClick={() => {
                  setSelected(index);
                  setLockedNotice(true);
                }}
              >
                <s>{item.title}</s>
                <svg
                  width="24"
                  height="24"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <rect x="5" y="10" width="14" height="11" rx="2" />
                  <path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3" />
                </svg>
              </button>
            );
          })}
        </nav>
      </div>
      <footer className={styles.footer}>
        <div className={styles.selectionSlot}>
          {/* Açıklama değişirken menü bağlantıları fare imlecinin altından kaymasın. */}
          <div className={styles.selectionMeasure} aria-hidden="true">
            {items.map((item, index) => {
              const isLocked = !auth.user && index > 0;
              return (
                <div
                  key={item.path}
                  className={`${styles.selection} ${isLocked ? styles.warning : ''}`}
                >
                  <p className={styles.eyebrow}>{isLocked ? 'GİRİŞ GEREKLİ' : 'SEÇİLİ BÖLÜM'}</p>
                  <h2>{item.title}</h2>
                  <p>
                    {isLocked
                      ? 'Bu bölümü kullanmak için önce giriş yapmalısın.'
                      : item.description}
                  </p>
                  {isLocked && <span className={styles.selectionLinkSpace} />}
                </div>
              );
            })}
          </div>
          <section
            className={`${styles.selection} ${lockedNotice ? styles.warning : ''}`}
            aria-label="Seçili bölüm"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            <p className={styles.eyebrow}>{locked ? 'GİRİŞ GEREKLİ' : 'SEÇİLİ BÖLÜM'}</p>
            <h2>{current.title}</h2>
            <p>
              {locked ? 'Bu bölümü kullanmak için önce giriş yapmalısın.' : current.description}
            </p>
            {locked && (
              <Link to={`/giris?sonraki=${encodeURIComponent(current.path)}`}>GİRİŞ YAP →</Link>
            )}
          </section>
        </div>
        <div className={styles.footerAside}>
          <p className={styles.keyboard}>
            <span>
              <kbd>↑</kbd>
              <kbd>↓</kbd> Seç
            </span>
            <span>
              <kbd>Enter ↵</kbd> Onayla
            </span>
          </p>
          <div className={styles.footerLinks}>
            {sound.available && (
              <button
                className={styles.soundToggle}
                type="button"
                onClick={sound.toggle}
                aria-pressed={!sound.muted}
                aria-label="Menü sesi"
                title={sound.muted ? 'Menü sesini aç' : 'Menü sesini kapat'}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <path d="M11 5 6 9H3v6h3l5 4V5Z" />
                  {sound.muted ? (
                    <path d="m16 9 6 6m0-6-6 6" />
                  ) : (
                    <path d="M15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" />
                  )}
                </svg>
              </button>
            )}
            <PublicLinks />
          </div>
        </div>
      </footer>
    </main>
  );
}
