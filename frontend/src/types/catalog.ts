export type SortOrder = 'popular' | 'rating' | 'name';

export interface Artwork {
  card: string;
  cardMobile: string;
  detail: string;
  detailMobile: string;
  feature: string;
  featureMobile: string;
}

export interface GameSummary {
  slug: string;
  title: string;
  genre: string;
  theme: string;
  platforms: string[];
  rating: number;
  artwork: Artwork;
}

export interface Game extends GameSummary {
  description: string;
  about: string;
  languages: string[];
  mode: string;
  tags: string[];
  reviews: { author: string; rating: number; text: string }[];
  featureText: string | null;
}

export interface GameList {
  items: GameSummary[];
  total: number;
  limit: number;
  offset: number;
}

export interface CatalogOptions {
  genres: string[];
  platforms: string[];
}

export interface CatalogFilters {
  query: string;
  genre: string;
  platform: string;
  sort: SortOrder;
}
