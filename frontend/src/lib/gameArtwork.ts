import type { GameSummary } from '../types/catalog';
import { backdropCover } from './portraitCovers';

export function gameBackdrop(game: GameSummary, fallback = game.artwork.detail): string | null {
  if (game.artwork.backdropMode === 'none') return null;
  if (game.artwork.backdropMode === 'upload') return game.artwork.backdrop ?? null;
  return backdropCover(game.slug, game.artwork.card) ?? fallback;
}
