export type Genre = 'Macera' | 'RPG' | 'Yarış' | 'Bilim kurgu';
export type Platform = 'PC' | 'Konsol';
export type SortOrder = 'popular' | 'rating' | 'name';
export interface Game {
  slug: string;
  title: string;
  genre: Genre;
  theme: string;
  platforms: Platform[];
  rating: number;
  popularity: number;
  cover: string;
  description: string;
  about: string;
  tags: string[];
  reviews: { author: string; rating: number; text: string }[];
}
// Figma'daki kurgusal örnek oyunlar. Gerçek katalog API aşamasında bağlanacak.
export const games: Game[] = [
  {
    slug: 'echoes-of-eden', title: 'Echoes of Eden', genre: 'Macera', theme: 'Hikâye',
    platforms: ['PC', 'Konsol'], rating: 4.8, popularity: 4, cover: '/assets/echoes-card.svg',
    description: 'Unutulmuş bir dünyada izleri takip et, karakterleri tanı ve seçimlerinle yolculuğunu şekillendir.',
    about: 'Yıkıntılar arasında yeni yollar keşfet, karşılaştığın karakterlerin hikâyelerine ortak ol ve verdiğin kararların dünyayı nasıl değiştirdiğini gör.',
    tags: ['Duygusal anlatı', 'Keşif', 'Seçim odaklı'],
    reviews: [
      { author: 'luna', rating: 5, text: 'Hikâyesi ve keşif hissi çok güçlü.' },
      { author: 'atlas', rating: 4, text: 'Hikâye odaklı oyunları sevenler için keyifli.' },
    ],
  },
  {
    slug: 'neon-rush', title: 'Neon Rush', genre: 'Yarış', theme: 'Rekabet',
    platforms: ['PC', 'Konsol'], rating: 4.5, popularity: 3, cover: '/assets/neon-card.svg',
    description: 'Neon ışıklarla dolu sokaklarda hızını göster, zorlu parkurlarda rakiplerini geride bırak.',
    about: 'Aracını seç, şehir pistlerini öğren ve her turda kendi rekorunu geliştir. Hız ve doğru zamanlama yarışın sonucunu belirliyor.',
    tags: ['Hız', 'Rekabet', 'Refleks'],
    reviews: [
      { author: 'luna', rating: 5, text: 'Yarışların temposu ve şehir atmosferi çok iyi.' },
      { author: 'atlas', rating: 4, text: 'Rekor geliştirmek için tekrar tekrar oynatıyor.' },
    ],
  },
  {
    slug: 'ashen-crown', title: 'Ashen Crown', genre: 'RPG', theme: 'Aksiyon',
    platforms: ['PC', 'Konsol'], rating: 4.7, popularity: 2, cover: '/assets/ashen-card.svg',
    description: 'Küller içindeki bir krallıkta yolunu bul, güçlü düşmanlarla karşılaş ve kendi savaş tarzını oluştur.',
    about: 'Unutulmuş kaleleri keşfet, karakterini geliştir ve krallığın geçmişini ortaya çıkar. Her karşılaşmada stratejini yeniden düşün.',
    tags: ['Karakter gelişimi', 'Mücadele', 'Fantastik dünya'],
    reviews: [
      { author: 'luna', rating: 5, text: 'Dünyasını keşfetmek ve karakter geliştirmek çok keyifli.' },
      { author: 'atlas', rating: 4, text: 'Dövüşlerde strateji kurmak karşılığını veriyor.' },
    ],
  },
  {
    slug: 'last-signal', title: 'Last Signal', genre: 'Bilim kurgu', theme: 'Keşif',
    platforms: ['PC'], rating: 4.3, popularity: 1, cover: '/assets/signal-card.svg',
    description: 'Uzak bir gezegenden gelen son sinyali takip et ve bilinmeyenin ardındaki hikâyeyi keşfet.',
    about: 'Sessiz bir uzay yolculuğunda terk edilmiş istasyonları araştır, ipuçlarını birleştir ve sinyalin kaynağına ulaş.',
    tags: ['Uzay', 'Gizem', 'Keşif'],
    reviews: [
      { author: 'luna', rating: 5, text: 'Atmosferi ve gizemi sonuna kadar merak ettiriyor.' },
      { author: 'atlas', rating: 4, text: 'Sakin keşif oyunlarını sevenler için güzel bir yolculuk.' },
    ],
  },
];
export const genres: Genre[] = ['Macera', 'RPG', 'Yarış', 'Bilim kurgu'];
export const platforms: Platform[] = ['PC', 'Konsol'];
export function readFilters(params: URLSearchParams) {
  const requestedGenre = params.get('tur');
  const requestedPlatform = params.get('platform');
  const requestedSort = params.get('sirala');
  return {
    query: params.get('ara') ?? '',
    genre: genres.find((genre) => genre === requestedGenre) ?? '',
    platform: platforms.find((platform) => platform === requestedPlatform) ?? '',
    sort: (['popular', 'rating', 'name'].includes(requestedSort ?? '') ? requestedSort : 'popular') as SortOrder,
  };
}
export type CatalogFilters = ReturnType<typeof readFilters>;
function searchKey(value: string) {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('ı', 'i');
}
export function filterGames(filters: CatalogFilters) {
  const query = searchKey(filters.query.trim());
  return games.filter((game) =>
    searchKey(game.title).includes(query)
    && (!filters.genre || game.genre === filters.genre)
    && (!filters.platform || game.platforms.some((platform) => platform === filters.platform)),
  ).sort((a, b) => {
    if (filters.sort === 'rating') return b.rating - a.rating;
    if (filters.sort === 'name') return a.title.localeCompare(b.title, 'tr');
    return b.popularity - a.popularity;
  });
}
