import { test, expect, games } from './fixtures';

test('new uploaded portraits fill cards without blurred borders', async ({ page }) => {
  const game = {
    ...games[0],
    slug: 'new-portrait',
    title: 'Yeni kapak',
    artwork: { ...games[0].artwork, card: '/portrait-test.svg' },
  };
  await page.route('**/portrait-test.svg', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900"><rect width="600" height="900" fill="#ba5026"/></svg>',
    }),
  );
  await page.route('**/api/games?**', (route) =>
    route.fulfill({ json: { items: [game], total: 1, limit: 24, offset: 0 } }),
  );
  await page.goto('/kesfet');
  const card = page.getByRole('link', { name: 'Yeni kapak oyununu incele', exact: true });
  await expect(card.locator('img')).toHaveCount(1);
  await expect(card.locator('img')).toHaveCSS('object-fit', 'cover');
  const frame = (await card.locator('img').boundingBox())!;
  expect(Math.abs(frame.height / frame.width - 1.5)).toBeLessThan(0.01);
});

test('missing artwork has a clean fallback without a broken image', async ({ page }) => {
  const game = {
    ...games[0],
    slug: 'missing-portrait',
    title: 'Eksik kapak',
    artwork: { ...games[0].artwork, card: '/missing-artwork.webp' },
  };
  await page.route('**/missing-artwork.webp', (route) => route.fulfill({ status: 404 }));
  await page.route('**/api/games?**', (route) =>
    route.fulfill({ json: { items: [game], total: 1, limit: 24, offset: 0 } }),
  );
  await page.goto('/kesfet');
  const card = page.getByRole('link', { name: 'Eksik kapak oyununu incele', exact: true });
  await expect(card.getByRole('img', { name: 'Eksik kapak kapağı yüklenemedi' })).toBeVisible();
  await expect(card.locator('img')).toHaveCount(0);
});
