export type SortOrder = 'popular' | 'rating' | 'name';

export interface Artwork {
  backdrop?: string | null;
  backdropMode?: 'auto' | 'upload' | 'none';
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
  ratingCount: number;
  isDemoRating: boolean;
  isArchived: boolean;
  supportsCompletion: boolean;
}

export interface Game extends GameSummary {
  storyTime?: { hours: number; source: string } | null;
  statistics: {
    ratingDistribution: { rating: number; count: number }[];
    libraryCount: number;
    libraryStatuses: Record<LibraryStatus, number>;
    publicListCount: number;
  };
  description: string;
  about: string;
  languages: string[];
  mode: string;
  tags: string[];
  reviews: {
    id: number;
    author: string;
    authorDisplayName?: string;
    rating: number;
    text: string;
    isSpoiler: boolean;
    updatedAt: string;
    replyCount: number;
    likeCount?: number;
    authorAvatar?: { key: string; url: string } | null;
  }[];
  previewReviews: { author: string; rating: number; text: string }[];
  reviewCount: number;
  featureText: string | null;
}

export type LibraryStatus = 'want_to_play' | 'playing' | 'completed' | 'paused' | 'dropped';
export interface OwnReview {
  rating: number;
  text: string;
  isSpoiler: boolean;
}
export interface PersonalGame {
  status: LibraryStatus | null;
  review: OwnReview | null;
}
export interface LibraryItem {
  game: GameSummary;
  status: LibraryStatus;
  myRating: number | null;
}
export interface LibraryList {
  items: LibraryItem[];
  total: number;
  counts: Record<LibraryStatus, number>;
  limit: number;
  offset: number;
}
export interface PersonalStats {
  libraryCount: number;
  completedCount: number;
  ratingCount: number;
  reviewCount: number;
}
export interface AiCharacterSaved {
  model: string;
  generatedAt: string;
  stale: boolean;
  report: {
    title: string;
    summary: string;
    observations: {
      title: string;
      description: string;
      evidence: { slug: string; title: string; rating: number }[];
    }[];
  };
}
export interface AiCharacterState {
  configured: boolean;
  eligible: boolean;
  inputTooLarge: boolean;
  inputHash: string;
  payload: {
    rating_scale: { minimum: number; maximum: number };
    games: {
      slug: string;
      title: string;
      rating: number;
      library_status: LibraryStatus | null;
      genres: string[];
      theme: string;
      tags: string[];
    }[];
  };
  result: AiCharacterSaved | null;
}
export interface CharacterResult {
  status: 'insufficient' | 'ready';
  minimumRatings: number;
  ratingCount: number;
  likedCount: number;
  unmappedLikedCount: number;
  title: string;
  summary: string;
  preferences: {
    key: string;
    label: string;
    description: string;
    strength: 'hint' | 'trend';
    evidence: { slug: string; title: string; rating: number }[];
  }[];
}
export const statusLabels: Record<LibraryStatus, string> = {
  want_to_play: 'Oynamak istiyorum',
  playing: 'Oynuyorum',
  completed: 'Bitirdim',
  paused: 'Ara verdim',
  dropped: 'Bıraktım',
};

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
