import { test as base, expect } from '@playwright/test';
import type { Game, OwnReview } from '../src/types/catalog';
import type { Account } from '../src/auth/AuthContext';
import type { PlayerList } from '../src/types/lists';

const player: Account = {
  id: 1,
  username: 'UiPlayer',
  displayName: 'Test oyuncusu',
  email: 'ui@example.com',
  role: 'admin',
  bio: '',
  avatar: null,
  isPublic: false,
  libraryIsPublic: false,
  isEmailVerified: true,
};

function game(slug: string, title: string, image: string): Game {
  return {
    slug,
    title,
    genre: 'Macera',
    theme: 'Keşif',
    mode: 'Tek oyunculu',
    platforms: ['PC'],
    languages: ['Türkçe'],
    description: 'Test açıklaması.',
    about: 'Oyunu keşfet ve deneyimini paylaş.',
    tags: ['Keşif'],
    rating: 0,
    ratingCount: 0,
    reviewCount: 0,
    isDemoRating: false,
    isArchived: false,
    supportsCompletion: true,
    statistics: {
      ratingDistribution: Array.from({ length: 10 }, (_, i) => ({ rating: (i + 1) / 2, count: 0 })),
      libraryCount: 0,
      libraryStatuses: { want_to_play: 0, playing: 0, completed: 0, paused: 0, dropped: 0 },
      publicListCount: 0,
    },
    reviews: [],
    previewReviews: [],
    featureText: 'Haftanın oyunu.',
    artwork: {
      card: image,
      cardMobile: image,
      detail: image,
      detailMobile: image,
      feature: image,
      featureMobile: image,
    },
  };
}

export const games = [
  game('wide-game', 'Geniş Kapak', '/ui-covers/wide.svg'),
  game('tall-game', 'Diğer Kapak', '/ui-covers/tall.svg'),
];
interface UiState {
  member: boolean;
  review: OwnReview | null;
  writes: OwnReview[];
  failSave: boolean;
  lists: PlayerList[];
  failListSave: boolean;
}

export const test = base.extend<{ ui: UiState }>({
  ui: [
    async ({ page }, use) => {
      const state: UiState = {
        member: true,
        review: null,
        writes: [],
        failSave: false,
        lists: [],
        failListSave: false,
      };
      await page.route('**/ui-covers/*.svg', (route) => {
        const [width, height] = route.request().url().endsWith('wide.svg')
          ? [460, 215]
          : [616, 353];
        return route.fulfill({
          contentType: 'image/svg+xml',
          body: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#4b9bba"/><rect x="2" y="2" width="${width - 4}" height="${height - 4}" fill="none" stroke="#fff" stroke-width="4"/></svg>`,
        });
      });
      const likes = new Set<number>();
      let comments: {
        id: number;
        author: string;
        authorAvatar: null;
        text: string;
        isSpoiler: boolean;
        updatedAt: string;
      }[] = [];
      let nextCommentId = 1;
      await page.route('**/api/**', async (route) => {
        const { pathname, searchParams } = new URL(route.request().url());
        const json = (value: unknown, status = 200) => route.fulfill({ status, json: value });
        if (pathname === '/api/me/review-likes') return json({ reviewIds: [...likes] });
        const like = pathname.match(/^\/api\/me\/reviews\/(\d+)\/like$/);
        if (like) {
          const id = Number(like[1]);
          if (route.request().method() === 'DELETE') likes.delete(id);
          else likes.add(id);
          return json({ liked: likes.has(id), likeCount: likes.has(id) ? 1 : 0 });
        }
        if (/^\/api\/lists\/\d+\/comments$/.test(pathname))
          return json({ items: comments, total: comments.length, limit: 20, offset: 0 });
        if (/^\/api\/me\/(?:lists\/\d+\/comments|list-comments\/\d+)$/.test(pathname)) {
          const method = route.request().method();
          const id = Number(pathname.split('/').at(-1));
          if (method === 'DELETE') {
            comments = comments.filter((item) => item.id !== id);
            return route.fulfill({ status: 204 });
          }
          const saved = {
            id: method === 'POST' ? nextCommentId++ : id,
            author: 'UiPlayer',
            authorAvatar: null,
            ...route.request().postDataJSON(),
            updatedAt: new Date().toISOString(),
          };
          comments =
            method === 'POST'
              ? [saved, ...comments]
              : comments.map((item) => (item.id === id ? saved : item));
          return json(saved, method === 'POST' ? 201 : 200);
        }
        if (pathname === '/api/auth/me')
          return json({
            user: state.member ? player : null,
            csrfToken: state.member ? 'ui-fixture' : null,
          });
        if (pathname === '/api/account') return json(player);
        if (pathname === '/api/auth/google') return json({ enabled: false });
        if (pathname === '/api/lists') {
          const mine = searchParams.get('scope') === 'mine';
          const items = state.lists.filter((list) => (mine ? list.isOwner : list.isPublic));
          return json({ items, total: items.length, limit: 12, offset: 0 });
        }
        const listId = pathname.match(/^\/api\/(?:me\/)?lists\/(\d+)/)?.[1];
        const existing = state.lists.find((list) => list.id === Number(listId));
        if (pathname === '/api/me/lists' || (existing && pathname.startsWith('/api/me/lists/'))) {
          const request = route.request();
          if (state.failListSave) return json({ detail: 'Liste kaydedilemedi.' }, 503);
          if (pathname.endsWith('/rating')) {
            if (!existing) return json({}, 404);
            const rating = request.method() === 'DELETE' ? null : request.postDataJSON().rating;
            Object.assign(existing, {
              myRating: rating,
              rating,
              ratingCount: rating === null ? 0 : 1,
            });
            return request.method() === 'DELETE' ? route.fulfill({ status: 204 }) : json(existing);
          }
          if (request.method() === 'DELETE') {
            state.lists = state.lists.filter((list) => list !== existing);
            return route.fulfill({ status: 204 });
          }
          const data = request.postDataJSON();
          const saved: PlayerList = {
            id: existing?.id ?? 100,
            title: data.title,
            description: data.description,
            author: 'UiPlayer',
            isOwner: true,
            isPublic: data.isPublic,
            games: data.games.map((slug: string) => games.find((game) => game.slug === slug)),
            gameCount: data.games.length,
            rating: existing?.rating ?? null,
            ratingCount: existing?.ratingCount ?? 0,
            myRating: null,
            updatedAt: new Date().toISOString(),
          };
          if (existing) Object.assign(existing, saved);
          else state.lists.push(saved);
          return json(saved, existing ? 200 : 201);
        }
        if (pathname.startsWith('/api/lists/'))
          return existing ? json(existing) : json({ detail: 'Liste bulunamadı.' }, 404);
        if (pathname === '/api/me/stats')
          return json({
            libraryCount: 0,
            completedCount: 0,
            ratingCount: state.review ? 1 : 0,
            reviewCount: 0,
          });
        if (pathname === '/api/catalog/options')
          return json({ genres: ['Macera'], platforms: ['PC'] });
        if (pathname === '/api/games/featured') return json(games[0]);
        if (pathname === '/api/games')
          return json({ items: games, total: 2, limit: 24, offset: 0 });
        if (pathname === '/api/me/library')
          return json({ items: [], counts: {}, total: 0, limit: 24, offset: 0 });
        if (pathname === '/api/admin/games')
          return json({
            items: games.map((g) => ({
              ...g,
              genres: [g.genre],
              cover: 'upload',
              coverUrl: g.artwork.card,
              popularity: 0,
              isFeatured: false,
              isDemo: false,
            })),
            total: 2,
            offset: 0,
            limit: 20,
          });
        if (pathname.startsWith('/api/me/games/'))
          return json({ status: null, review: state.review });
        if (pathname.startsWith('/api/me/reviews/')) {
          if (state.failSave) return json({ detail: 'Kaydedilemedi.' }, 503);
          state.review = route.request().postDataJSON() as OwnReview;
          state.writes.push(state.review);
          return json({ status: null, review: state.review });
        }
        const selected = games.find((g) => pathname === `/api/games/${g.slug}`);
        if (selected)
          return json({
            ...selected,
            rating: state.review?.rating ?? 0,
            ratingCount: state.review ? 1 : 0,
          });
        return json({ detail: 'UI fixture not found.' }, 404);
      });
      await use(state);
    },
    { auto: true },
  ],
});
export { expect };
