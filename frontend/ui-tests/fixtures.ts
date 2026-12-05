import { test as base, expect } from '@playwright/test';
import type { Game, OwnReview } from '../src/types/catalog';
import type { Account } from '../src/auth/AuthContext';

const player: Account = {
  id: 1, username: 'UiPlayer', displayName: 'Test oyuncusu', email: 'ui@example.com',
  role: 'admin', bio: '', avatar: null, isPublic: false, libraryIsPublic: false, isEmailVerified: true,
};

function game(slug: string, title: string, image: string): Game {
  return {
    slug, title, genre: 'Macera', theme: 'Keşif', mode: 'Tek oyunculu', platforms: ['PC'], languages: ['Türkçe'],
    description: 'Test açıklaması.', about: 'Oyunu keşfet ve deneyimini paylaş.', tags: ['Keşif'],
    rating: 0, ratingCount: 0, reviewCount: 0, isDemoRating: false, isArchived: false,
    reviews: [], previewReviews: [], featureText: 'Haftanın oyunu.',
    artwork: { card: image, cardMobile: image, detail: image, detailMobile: image, feature: image, featureMobile: image },
  };
}

export const games = [game('wide-game', 'Geniş Kapak', '/ui-covers/wide.svg'), game('tall-game', 'Diğer Kapak', '/ui-covers/tall.svg')];
interface UiState { member: boolean; review: OwnReview | null; writes: OwnReview[]; failSave: boolean }

export const test = base.extend<{ ui: UiState }>({
  ui: [async ({ page }, use) => {
    const state: UiState = { member: true, review: null, writes: [], failSave: false };
    await page.route('**/ui-covers/*.svg', route => {
      const [width, height] = route.request().url().endsWith('wide.svg') ? [460, 215] : [616, 353];
      return route.fulfill({ contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#4b9bba"/><rect x="2" y="2" width="${width - 4}" height="${height - 4}" fill="none" stroke="#fff" stroke-width="4"/></svg>` });
    });
    await page.route('**/api/**', async route => {
      const { pathname } = new URL(route.request().url());
      const json = (value: unknown, status = 200) => route.fulfill({ status, json: value });
      if (pathname === '/api/auth/me') return json({ user: state.member ? player : null, csrfToken: state.member ? 'ui-fixture' : null });
      if (pathname === '/api/account') return json(player);
      if (pathname === '/api/auth/google') return json({ enabled: false });
      if (pathname === '/api/me/stats') return json({ libraryCount: 0, completedCount: 0, ratingCount: state.review ? 1 : 0, reviewCount: 0 });
      if (pathname === '/api/catalog/options') return json({ genres: ['Macera'], platforms: ['PC'] });
      if (pathname === '/api/games/featured') return json(games[0]);
      if (pathname === '/api/games') return json({ items: games, total: 2, limit: 24, offset: 0 });
      if (pathname === '/api/me/library') return json({ items: [], counts: {}, total: 0, limit: 24, offset: 0 });
      if (pathname === '/api/admin/games') return json({ items: games.map(g => ({ ...g, genres: [g.genre], cover: 'upload', coverUrl: g.artwork.card, popularity: 0, isFeatured: false, isDemo: false })), total: 2, offset: 0, limit: 20 });
      if (pathname.startsWith('/api/me/games/')) return json({ status: null, review: state.review });
      if (pathname.startsWith('/api/me/reviews/')) {
        if (state.failSave) return json({ detail: 'Kaydedilemedi.' }, 503);
        state.review = route.request().postDataJSON() as OwnReview;
        state.writes.push(state.review);
        return json({ status: null, review: state.review });
      }
      const selected = games.find(g => pathname === `/api/games/${g.slug}`);
      if (selected) return json({ ...selected, rating: state.review?.rating ?? 0, ratingCount: state.review ? 1 : 0 });
      return json({ detail: 'UI fixture not found.' }, 404);
    });
    await use(state);
  }, { auto: true }],
});
export { expect };
