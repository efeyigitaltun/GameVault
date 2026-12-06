import type { GameSummary } from './catalog';

export interface PlayerList {
  id: number;
  title: string;
  description: string;
  author: string;
  isOwner: boolean;
  isPublic: boolean;
  games: GameSummary[];
  gameCount: number;
  rating: number | null;
  ratingCount: number;
  myRating: number | null;
  updatedAt: string;
}

export interface PlayerLists {
  items: PlayerList[];
  total: number;
  limit: number;
  offset: number;
}
