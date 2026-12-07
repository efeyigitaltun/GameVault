export const coverLabels = {
  vault: 'GameVault · Genel kapak',
  echoes: 'Echoes · Macera',
  neon: 'Neon · Yarış',
  ashen: 'Ashen · Fantastik',
  signal: 'Signal · Bilim kurgu',
};
export const gameThemes = [
  'Hikâye',
  'Rekabet',
  'Aksiyon',
  'Keşif',
  'Strateji',
  'Gizem',
  'Hayatta kalma',
  'İş birliği',
  'Rahatlatıcı',
  'Yaratıcılık',
];
export const gameModes = [
  'Tek oyunculu',
  'Çevrimiçi çok oyunculu',
  'Yerel çok oyunculu',
  'Kooperatif',
  'Tek ve çok oyunculu',
];
export const gamePlatforms = [
  'PC',
  'macOS',
  'Linux',
  'PlayStation 5',
  'PlayStation 4',
  'Xbox Series X|S',
  'Xbox One',
  'Nintendo Switch 2',
  'Nintendo Switch',
  'Android',
  'iOS',
];

export interface AdminGameInput {
  slug: string;
  title: string;
  theme: string;
  description: string;
  about: string;
  genres: string[];
  platforms: string[];
  tags: string[];
  languages: string[];
  mode: string;
  cover: keyof typeof coverLabels | 'upload';
  backdropMode: 'auto' | 'upload' | 'none';
  popularity: number;
  isFeatured: boolean;
  supportsCompletion: boolean;
  mainStoryHours: number | null;
  storyTimeSource: string | null;
  featureText: string | null;
}
export interface AdminGame extends AdminGameInput {
  isArchived: boolean;
  isDemo: boolean;
  coverUrl: string;
  backdropUrl: string | null;
}
export interface AdminList {
  items: AdminGame[];
  total: number;
  offset: number;
  limit: number;
}
