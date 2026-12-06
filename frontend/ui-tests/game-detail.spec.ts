import { test, expect, games } from './fixtures';
import type { Game } from '../src/types/catalog';

test('wide backdrop, portrait and community statistics work with accessible review tabs', async ({ page, ui }, testInfo) => {
  ui.member = false;
  const counts = [0, 0, 0, 0, 1, 2, 5, 10, 6, 6];
  const game: Game = { ...games[0], slug: 'cyberpunk-2077', title: 'Cyberpunk 2077', genre: 'RPG', theme: 'Hikâye', description: 'Night City sokaklarında kendi yolunu seç. Kararların, hikâyeni ve şehrin sana verdiği karşılığı değiştirir.', about: 'Geniş bir şehir, farklı karakterler ve seçimlerinle şekillenen bir macera.', platforms: ['PC', 'PlayStation 5', 'Xbox Series X|S'], rating: 4.1, ratingCount: 30, reviewCount: 1,
    artwork: { ...games[0].artwork, card: '/api/games/cyberpunk-2077/cover/1f70cc7c9fd9b71fdcfc69929fb69420b1ecf7b6fa7a22e6a6413511e9a7d322.webp' },
    statistics: { ratingDistribution: counts.map((count,index) => ({ rating: (index+1)/2, count })), libraryCount: 50, libraryStatuses: { want_to_play: 23, playing: 8, completed: 16, paused: 2, dropped: 1 }, publicListCount: 7 },
    reviews: [{ id: 17, author: 'TestOyuncusu', rating: 4.5, text: 'Şehrin atmosferi ve karakterlerin hikâyeleri çok iyi.', isSpoiler: false, updatedAt: '2026-12-06T00:00:00Z', replyCount: 0 }],
  };
  await page.route('**/api/games/cyberpunk-2077', route => route.fulfill({ json: game }));
  await page.goto('/oyun/cyberpunk-2077');
  await expect(page.getByRole('heading', { name: 'CYBERPUNK 2077', exact: true })).toBeVisible();
  const cover = page.getByRole('img', { name: 'Cyberpunk 2077 kapak görseli', exact: true });
  await expect(cover).toHaveAttribute('src', '/assets/covers/cyberpunk-2077.webp');
  await expect.poll(() => page.locator('main img[src="/assets/backdrops/cyberpunk-2077.webp"]').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth)).toBe(1920);
  const stats = page.getByRole('region', { name: 'Oyuncu istatistikleri', exact: true });
  await expect(stats.getByRole('heading', { name: 'Ortalama puan', exact: true })).toBeVisible();
  await expect(stats.getByRole('img', { name: /^Yıldız dağılımı/ })).toBeVisible();
  await expect(stats.getByRole('heading', { name: 'Açık listede', exact: true }).locator('..')).toContainText('7');
  await expect(stats.getByRole('heading', { name: /Paylaşılan kütüphaneler/ })).toContainText('50');
  await page.getByRole('tab', { name: /İncelemeler/ }).click();
  await expect(page.getByRole('heading', { name: 'TestOyuncusu', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'OYUN HAKKINDA', exact: true })).not.toBeVisible();
  await page.getByRole('tab', { name: /İncelemeler/ }).press('ArrowLeft');
  await expect(page.getByRole('tab', { name: 'Genel bakış', exact: true })).toHaveAttribute('aria-selected','true');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.getByRole('heading', { name: 'CYBERPUNK 2077', exact: true }).click();
  await page.screenshot({ path: `test-results/ui/game-detail-${testInfo.project.name}.png`, fullPage: true });
});

test('GTA VI has a full-height official portrait and newer uploads keep priority', async ({ page }, testInfo) => {
  let updated = false;
  const game = { ...games[0], slug: 'grand-theft-auto-vi', title: 'Grand Theft Auto VI', artwork: { ...games[0].artwork, card: '/api/games/grand-theft-auto-vi/cover/ad1a62eb1c51783821a14b8e25ca46bd6a1749485c9d86f9cbd88e6268cd7a6a.webp' } };
  await page.route('**/api/games?**', route => route.fulfill({ json: { items: [{ ...game, artwork: { ...game.artwork, card: updated ? '/ui-covers/wide.svg' : game.artwork.card } }], total: 1, offset: 0, limit: 24 } }));
  await page.goto('/kesfet');
  const card = page.getByRole('link', { name: 'Grand Theft Auto VI oyununu incele', exact: true });
  await expect(card.locator('img')).toHaveCount(1);
  await expect(card.locator('img')).toHaveAttribute('src','/assets/covers/grand-theft-auto-vi.webp');
  await expect.poll(() => card.locator('img').evaluate((img: HTMLImageElement) => img.complete && img.naturalHeight)).toBeGreaterThan(900);
  const frame = await card.boundingBox();
  expect(Math.abs(frame!.height/frame!.width-1.5)).toBeLessThan(.03);
  await expect(card.locator('img')).toHaveCSS('object-position','50% 0%');
  await expect(card.locator('img')).toHaveCSS('transform', 'matrix(1.075, 0, 0, 1.075, 0, 0)');
  await card.screenshot({ path: `test-results/ui/gta-vi-${testInfo.project.name}.png` });
  updated = true;
  await page.reload();
  await expect(card.locator('img')).toHaveCount(2);
  await expect(card.locator('img').last()).toHaveAttribute('src','/ui-covers/wide.svg');
});
