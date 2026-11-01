import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Action, ActionLink } from '../components/Action';
import { GameCard } from '../components/GameCard';
import { Modal } from '../components/Modal';
import { filterGames, genres, platforms, readFilters } from '../data/games';
import type { CatalogFilters } from '../data/games';
import styles from './DiscoverPage.module.css';

const sortLabels = { popular: 'Popülerlik', rating: 'Puan', name: 'Ad' };

export function DiscoverPage() {
  const [params, setParams] = useSearchParams();
  const filters = readFilters(params);
  const [draft, setDraft] = useState<CatalogFilters | null>(null);
  const visibleGames = filterGames(filters);
  const hasFilters = Boolean(filters.genre || filters.platform || filters.sort !== 'popular');

  useEffect(() => { document.title = 'Keşfet · GameVault'; }, []);

  function updateFilters(next: CatalogFilters, replace = false) {
    const nextParams = new URLSearchParams();
    if (next.query) nextParams.set('ara', next.query);
    if (next.genre) nextParams.set('tur', next.genre);
    if (next.platform) nextParams.set('platform', next.platform);
    if (next.sort !== 'popular') nextParams.set('sirala', next.sort);
    setParams(nextParams, { replace });
  }

  return <div className={styles.page}>
    <div className={styles.heading}>
      <h1>SIRADAKİ FAVORİNİ BUL.</h1>
      <p><span className={styles.desktopSubtitle}>Yeni oyunları, öne çıkanları ve toplulukları keşfet.</span><span className={styles.mobileSubtitle}>Yeni oyunları ve öne çıkanları keşfet.</span></p>
    </div>

    <section className={styles.feature} aria-labelledby="featured-game">
      <div className={styles.featureInfo}>
        <p className={styles.eyebrow}>HAFTANIN KEŞFİ</p>
        <h2 id="featured-game">ECHOES OF EDEN</h2>
        <p className={styles.featureDescription}>Unutulmuş bir dünyanın izini sür. Her seçimde kendi hikâyeni yaz.</p>
        <img className={styles.mobileFeatureCover} src="/assets/echoes-mobile-feature.svg" width="140" height="92.105" alt="" />
        <ActionLink to="/oyun/echoes-of-eden" state={{ catalogSearch: params.size ? `?${params}` : '' }}>OYUNU İNCELE</ActionLink>
      </div>
      <img className={styles.featureCover} src="/assets/echoes-feature.svg" width="364.8" height="240" alt="" />
    </section>

    <div className={styles.tools}>
      <label className={styles.search}><span>Oyun ara</span><input type="search" aria-label="Oyun ara" placeholder="Oyun adı ara..." value={filters.query} onChange={(event) => updateFilters({ ...filters, query: event.target.value }, true)} /></label>
      <div className={styles.desktopFilters}>
        <label><span className="sr-only">Tür</span><select value={filters.genre} onChange={(event) => updateFilters({ ...filters, genre: event.target.value as CatalogFilters['genre'] })}>
          <option value="">Tüm türler</option>{genres.map((genre) => <option key={genre}>{genre}</option>)}
        </select></label>
        <label><span className="sr-only">Platform</span><select value={filters.platform} onChange={(event) => updateFilters({ ...filters, platform: event.target.value as CatalogFilters['platform'] })}>
          <option value="">Platform</option>{platforms.map((platform) => <option key={platform}>{platform}</option>)}
        </select></label>
        <label><span className="sr-only">Sıralama</span><select value={filters.sort} onChange={(event) => updateFilters({ ...filters, sort: event.target.value as CatalogFilters['sort'] })}>
          {Object.entries(sortLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <button onClick={() => setParams({})}>Filtreleri temizle</button>
      </div>
      <div className={styles.mobileFilters}><Action onClick={() => setDraft({ ...filters })} aria-haspopup="dialog">TÜR · PLATFORM · SIRALAMA</Action></div>
    </div>

    {hasFilters && <div className={styles.filterSummary}><p>{filters.genre || 'Tüm türler'} · {filters.platform || 'Tüm platformlar'} · {sortLabels[filters.sort]}</p><button onClick={() => setParams({})}>Filtreleri temizle</button></div>}

    {visibleGames.length ? <div className={styles.catalog} aria-label="Oyun kataloğu">
      {visibleGames.map((game) => <GameCard key={game.slug} game={game} search={params.size ? `?${params}` : ''} />)}
    </div> : <section className={styles.empty}><h2>SONUÇ BULUNAMADI.</h2><p>Aramanı veya filtrelerini değiştirerek yeniden dene.</p><Action onClick={() => setParams({})}>ARAMAYI VE FİLTRELERİ TEMİZLE</Action></section>}

    <div className={styles.catalogFooter}><p role="status" aria-live="polite">{visibleGames.length} oyun gösteriliyor</p><span aria-label="Sayfa 1">01</span></div>

    {draft && <Modal title="FİLTRELER" sheet onClose={() => setDraft(null)}>
      <form className={styles.filterForm} onSubmit={(event) => { event.preventDefault(); updateFilters(draft); setDraft(null); }}>
        <fieldset><legend>Tür</legend><div className={styles.genreOptions}>
          {['', ...genres].map((genre) => <label className={styles.option} key={genre}><input type="radio" name="genre" aria-label={genre || 'Tümü'} value={genre} checked={draft.genre === genre} onChange={() => setDraft({ ...draft, genre: genre as CatalogFilters['genre'] })} /><span>{genre || 'Tümü'}</span></label>)}
        </div></fieldset>
        <fieldset><legend>Platform</legend><div className={styles.options}>
          {['', ...platforms].map((platform) => <label className={styles.option} key={platform}><input type="radio" name="platform" aria-label={platform || 'Tümü'} value={platform} checked={draft.platform === platform} onChange={() => setDraft({ ...draft, platform: platform as CatalogFilters['platform'] })} /><span>{platform || 'Tümü'}</span></label>)}
        </div></fieldset>
        <fieldset><legend>Sıralama</legend><div className={styles.options}>
          {Object.entries(sortLabels).map(([value, label]) => <label className={styles.option} key={value}><input type="radio" name="sort" aria-label={label} value={value} checked={draft.sort === value} onChange={() => setDraft({ ...draft, sort: value as CatalogFilters['sort'] })} /><span>{label}</span></label>)}
        </div></fieldset>
        <Action type="submit">FİLTRELERİ UYGULA</Action>
        <Action onClick={() => setDraft({ ...draft, genre: '', platform: '', sort: 'popular' })}>FİLTRELERİ TEMİZLE</Action>
      </form>
    </Modal>}
  </div>;
}
