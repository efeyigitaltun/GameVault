import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import type { Account } from '../auth/AuthContext';
import { useApi } from '../hooks/useApi';
import { Action, ActionLink } from '../components/Action';
import { Modal } from '../components/Modal';
import { Feedback } from '../components/Feedback';
import { RequestState } from '../components/RequestState';
import { ProfileEditor } from '../components/ProfileEditor';
import { AvatarEditor } from '../components/AvatarEditor';
import { UserAvatar } from '../components/UserAvatar';
import { EmailVerificationRequest } from '../components/EmailVerificationRequest';
import { GoogleFeedback, GoogleSignIn } from '../components/GoogleSignIn';
import { LibraryPage } from './LibraryPage';
import { CharacterPage } from './CharacterPage';
import type { PersonalStats } from '../types/catalog';
import styles from './AccountPage.module.css';

export function ProtectedPage({ section }: { section: 'profile' | 'library' | 'character' }) {
  const auth = useAuth();
  const location = useLocation();
  if (auth.loading) return <RequestState title="OTURUM KONTROL EDİLİYOR…" />;
  if (auth.error)
    return (
      <RequestState
        error
        retry={() => {
          void auth.refresh();
        }}
      />
    );
  if (!auth.user)
    return <Navigate to={`/giris?sonraki=${encodeURIComponent(location.pathname)}`} replace />;
  if (section === 'library') return <LibraryPage key={auth.user.id} />;
  if (section === 'character') return <CharacterPage key={auth.user.id} />;
  return <AccountPage key={auth.user.id} />;
}

function AccountPage() {
  const auth = useAuth();
  const { refresh } = auth;
  const navigate = useNavigate();
  const request = useApi<Account>('/api/account');
  const stats = useApi<PersonalStats>('/api/me/stats');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [editingAvatar, setEditingAvatar] = useState(false);
  const [saved, setSaved] = useState<Account | null>(null);
  const [notice, setNotice] = useState('');
  const title = 'PROFİL';
  useEffect(() => {
    document.title = `${title} · GameVault`;
  }, [title]);
  useEffect(() => {
    if (request.error?.status === 401) void refresh();
  }, [request.error, refresh]);
  if (request.loading) return <RequestState title="HESABIN YÜKLENİYOR…" />;
  if (request.error) return <RequestState error retry={request.retry} />;
  const user = saved ?? request.data;
  if (!user) return null;
  // Verification is monotonic for the same email. Refresh on window focus also updates saved profile drafts.
  const emailVerified =
    user.isEmailVerified ||
    Boolean(
      auth.user?.id === user.id && auth.user.email === user.email && auth.user.isEmailVerified,
    );

  async function logout() {
    setBusy(true);
    setError('');
    try {
      await auth.logout();
      navigate('/giris', { replace: true });
    } catch {
      setError('Çıkış yapılamadı. Bağlantını kontrol edip tekrar dene.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.page}>
      <h1>{title}</h1>
      <GoogleFeedback profile />
      {notice && (
        <Feedback title="Profilin güncellendi" onDismiss={() => setNotice('')}>
          {notice}
        </Feedback>
      )}
      <div className={styles.hero}>
        <div className={styles.identity}>
          <button
            className={styles.avatarTrigger}
            aria-label="Profil fotoğrafını değiştir"
            onClick={() => {
              setNotice('');
              setEditingAvatar(true);
            }}
          >
            <UserAvatar user={user} />
            <span className={styles.cameraBadge} aria-hidden="true">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M3 7h5l2-3h4l2 3h5v13H3z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </span>
          </button>
          <div>
            <h2>{user.displayName}</h2>
            <p>@{user.username}</p>
          </div>
        </div>
        <div className={styles.biography}>
          <h3>HAKKIMDA</h3>
          <p>{user.bio || 'Henüz biyografi eklemedin.'}</p>
        </div>
        <div className={styles.profileActions}>
          <Action
            onClick={() => {
              setNotice('');
              setEditing(true);
            }}
          >
            PROFİLİ DÜZENLE
          </Action>
          <button className={styles.secondary} onClick={() => setConfirm(true)}>
            ÇIKIŞ YAP
          </button>
        </div>
      </div>
      {stats.data && (
        <dl className={styles.stats}>
          <div>
            <dt>Kütüphanendeki oyun</dt>
            <dd>{stats.data.libraryCount}</dd>
          </div>
          <div>
            <dt>Bitirdiğin oyun</dt>
            <dd>{stats.data.completedCount}</dd>
          </div>
          <div>
            <dt>Puan verdiğin oyun</dt>
            <dd>{stats.data.ratingCount}</dd>
          </div>
          <div>
            <dt>Yazdığın inceleme</dt>
            <dd>{stats.data.reviewCount}</dd>
          </div>
        </dl>
      )}
      {stats.error && (
        <p role="alert">
          Oyun istatistiklerin yüklenemedi. <button onClick={stats.retry}>Yeniden dene</button>
        </p>
      )}
      <div className={styles.accountGrid}>
        <section className={styles.panel} aria-label="Hesap bilgileri">
          <h2>Hesap bilgileri</h2>
          <dl>
            <div>
              <dt>E-posta</dt>
              <dd>{user.email}</dd>
            </div>
            <div>
              <dt>Doğrulama</dt>
              <dd>{emailVerified ? 'Doğrulandı' : 'E-posta henüz doğrulanmadı'}</dd>
            </div>
          </dl>
          <EmailVerificationRequest verified={emailVerified} />
          <GoogleSignIn link nextPath="/profil" />
        </section>
        <section className={styles.panel} aria-label="Profil görünürlüğü">
          <div className={styles.privacySummary}>
            <h3>GİZLİLİK</h3>
            <p>
              Profil: {user.isPublic ? 'Herkese açık' : 'Yalnızca ben'} · Kütüphane:{' '}
              {user.libraryIsPublic ? 'Herkese açık' : 'Yalnızca ben'}
            </p>
            {user.isPublic && (
              <ActionLink to={`/oyuncu/${encodeURIComponent(user.username)}`}>
                PAYLAŞILAN GÖRÜNÜMÜ AÇ
              </ActionLink>
            )}
          </div>
        </section>
      </div>
      {editing && (
        <ProfileEditor
          user={user}
          onClose={() => setEditing(false)}
          onSaved={(updated) => {
            setSaved(updated);
            setEditing(false);
            setNotice('Profilin kaydedildi.');
          }}
          onAvatarSaved={(updated) => {
            setSaved(updated);
            setNotice('Profil görselin kaydedildi.');
          }}
          onPrivacySaved={(updated) => {
            setSaved(updated);
            setNotice('Gizlilik ayarların kaydedildi.');
          }}
        />
      )}
      {editingAvatar && (
        <AvatarEditor
          user={user}
          onClose={() => setEditingAvatar(false)}
          onSaved={(updated) => {
            setSaved(updated);
            setEditingAvatar(false);
            setNotice('Profil görselin kaydedildi.');
          }}
        />
      )}
      {confirm && (
        <Modal
          locked={busy}
          title="ÇIKIŞ YAPILSIN MI?"
          onClose={() => {
            if (!busy) setConfirm(false);
          }}
        >
          <div className={styles.confirm}>
            <p>Bu cihazdaki oturumun kapanacak.</p>
            {error && <p role="alert">{error}</p>}
            <Action
              disabled={busy}
              onClick={() => {
                void logout();
              }}
            >
              {busy ? 'ÇIKIŞ YAPILIYOR…' : 'EVET, ÇIKIŞ YAP'}
            </Action>
            <button disabled={busy} onClick={() => setConfirm(false)}>
              Vazgeç
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
