export const coverLabels = { vault: 'GameVault · Genel kapak', echoes: 'Echoes · Macera', neon: 'Neon · Yarış', ashen: 'Ashen · Fantastik', signal: 'Signal · Bilim kurgu' };
export interface AdminGameInput {
  slug: string; title: string; theme: string; description: string; about: string;
  genres: string[]; platforms: string[]; tags: string[]; languages: string[];
  mode: string; cover: keyof typeof coverLabels; popularity: number;
  isFeatured: boolean; featureText: string | null;
}
export interface AdminGame extends AdminGameInput { isArchived: boolean; isDemo: boolean }
export interface AdminList { items: AdminGame[]; total: number; offset: number; limit: number }
