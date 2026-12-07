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
}
export interface AdminList {
  items: AdminGame[];
  total: number;
  offset: number;
  limit: number;
}
