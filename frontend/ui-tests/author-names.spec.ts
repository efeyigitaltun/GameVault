import { test, expect, games } from './fixtures';

test('reviews and replies use current display names without changing profile links', async ({
  page,
  ui,
}) => {
  ui.member = false;
  let displayName = 'Deniz';
  const username = 'Oyuncu_abc123';
  await page.route('**/api/games/wide-game', (route) =>
    route.fulfill({
      json: {
        ...games[0],
        reviewCount: 1,
        reviews: [
          {
            id: 17,
            author: username,
            authorDisplayName: displayName,
            rating: 4,
            text: 'Eski bir inceleme.',
            isSpoiler: false,
            updatedAt: '2026-12-08T12:00:00Z',
            replyCount: 1,
          },
        ],
      },
    }),
  );
  await page.route('**/api/games/wide-game/reviews/17/replies*', (route) =>
    route.fulfill({
      json: {
        total: 1,
        limit: 20,
        offset: 0,
        items: [
          {
            id: 18,
            author: username,
            authorDisplayName: displayName,
            text: 'Eski bir yanıt.',
            isSpoiler: false,
            updatedAt: '2026-12-08T12:00:00Z',
          },
        ],
      },
    }),
  );
  for (const name of ['Deniz', 'Deniz Oyuncu']) {
    displayName = name;
    await page.goto('/oyun/wide-game#reviews');
    if (name === 'Deniz Oyuncu') await page.reload();
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    await page.getByRole('button', { name: /Yanıtlar \(1\)/ }).click();
    const authors = page.getByRole('link', { name, exact: true });
    await expect(authors).toHaveCount(2);
    for (const author of await authors.all())
      await expect(author).toHaveAttribute('href', `/oyuncu/${username}`);
    await expect(page.getByText(username, { exact: true })).toHaveCount(0);
  }
});

test('list comments show display names and keep the author editing controls', async ({
  page,
  ui,
}) => {
  ui.lists.push({
    id: 7,
    title: 'Favoriler',
    description: '',
    author: 'OtherPlayer',
    isOwner: false,
    isPublic: true,
    games,
    gameCount: games.length,
    rating: null,
    ratingCount: 0,
    myRating: null,
    updatedAt: '2026-12-08T12:00:00Z',
  });
  await page.route('**/api/lists/7/comments*', (route) =>
    route.fulfill({
      json: {
        total: 2,
        limit: 20,
        offset: 0,
        items: [
          {
            id: 1,
            author: 'Oyuncu_abc123',
            authorDisplayName: 'Deniz Oyuncu',
            authorAvatar: null,
            text: 'Bir yorum.',
            isSpoiler: false,
            updatedAt: '2026-12-08T12:00:00Z',
          },
          {
            id: 2,
            author: 'UiPlayer',
            authorDisplayName: 'Eski görünen ad',
            authorAvatar: null,
            text: 'Kendi yorumum.',
            isSpoiler: false,
            updatedAt: '2026-12-08T12:00:00Z',
          },
        ],
      },
    }),
  );
  await page.goto('/liste/7');
  const comments = page.getByRole('region', { name: 'Liste yorumları' });
  await expect(comments.getByRole('link', { name: 'Deniz Oyuncu', exact: true })).toHaveAttribute(
    'href',
    '/oyuncu/Oyuncu_abc123',
  );
  await expect(comments.getByRole('link', { name: 'Test oyuncusu', exact: true })).toHaveAttribute(
    'href',
    '/oyuncu/UiPlayer',
  );
  await expect(comments.getByRole('button', { name: 'Yorumu düzenle', exact: true })).toHaveCount(
    1,
  );
  await expect(comments.getByRole('button', { name: 'Yorumu kaldır', exact: true })).toHaveCount(1);
});
