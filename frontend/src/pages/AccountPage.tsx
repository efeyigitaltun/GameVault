import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../auth/AuthContext';
import type { Account } from '../auth/AuthContext';
import { useApi } from '../hooks/useApi';
import { Action, ActionLink } from '../components/Action';
import { Modal } from '../components/Modal';
import { RequestState } from '../components/RequestState';
import styles from './AccountPage.module.css';

export function ProtectedPage({ section }: { section: 'profile' | 'library' | 'character' }) {
  const auth = useAuth();
  const location = useLocation();
  if (auth.loading) return <RequestState title="OTURUM KONTROL EDİLİYOR…" />;
  if (auth.error) return <RequestState error retry={() => { void auth.refresh(); }} />;
  if (!auth.user) return <Navigate to={`/giris?sonraki=${encodeURIComponent(location.pathname)}`} replace />;
  return <AccountPage key={`${auth.user.id}:${section}`} section={section} />;
}

function AccountPage({ section }: { section: 'profile' | 'library' | 'character' }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const request = useApi<Account>('/api/account');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const title = { profile: 'PROFİL', library: 'KÜTÜPHANEM', character: 'OYUNCU KARAKTERİM' }[section];
  useEffect(() => { document.title = `${title} · GameVault`; }, [title]);
  useEffect(() => { if (request.error?.status === 401) void auth.refresh(); }, [request.error, auth.refresh]);
  if (request.loading) return <RequestState title="HESABIN YÜKLENİYOR…" />;
  if (request.error) return <RequestState error retry={request.retry} />;
  const user = request.data;
  if (!user) return null;

  async function logout() {
    setBusy(true); setError('');
    try { await auth.logout(); navigate('/giris', { replace: true }); }
    catch { setError('Çıkış yapılamadı. Bağlantını kontrol edip tekrar dene.'); }
    finally { setBusy(false); }
  }

  return <section className={styles.page}>
    <h1>{title}</h1>
    {section === 'profile' ? <div className={styles.panel}>
      <div className={styles.identity}><span className={styles.avatar} aria-hidden="true">{user.displayName[0].toUpperCase()}</span><div><h2>{user.displayName}</h2><p>@{user.username}</p></div></div>
      <dl><div><dt>E-posta</dt><dd>{user.email}</dd></div><div><dt>Doğrulama</dt><dd>{user.isEmailVerified ? 'Doğrulandı' : 'E-posta henüz doğrulanmadı'}</dd></div></dl>
      <Action onClick={() => setConfirm(true)}>ÇIKIŞ YAP</Action>
    </div> : <div className={styles.panel}>
      <h2>{section === 'library' ? 'İLK OYUNUNU KEŞFET.' : 'OYUN ZEVKİNİ KEŞFET.'}</h2>
      <p>{section === 'library' ? 'Henüz kayıtlı oyunun yok.' : 'Oyuncu karakterin, en az 3 farklı oyuna puan verdikten sonra oluşacak.'}</p>
      <ActionLink to="/kesfet">OYUNLARI KEŞFET</ActionLink>
    </div>}
    {confirm && <Modal title="ÇIKIŞ YAPILSIN MI?" onClose={() => { if (!busy) setConfirm(false); }}><div className={styles.confirm}><p>Bu cihazdaki oturumun kapanacak.</p>{error && <p role="alert">{error}</p>}<Action disabled={busy} onClick={() => { void logout(); }}>{busy ? 'ÇIKIŞ YAPILIYOR…' : 'EVET, ÇIKIŞ YAP'}</Action><button disabled={busy} onClick={() => setConfirm(false)}>Vazgeç</button></div></Modal>}
  </section>;
}
