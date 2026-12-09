import { test, expect, games } from './fixtures';

test('catalog pages have direct numbered navigation and preserve filters', async ({ page }) => {
  await page.route('**/api/games?**', (route) => {
    const q = new URL(route.request().url()).searchParams;
    const limit = Number(q.get('limit') ?? 24),
      offset = Number(q.get('offset') ?? 0);
    return route.fulfill({ json: { items: games, total: 362, limit, offset } });
  });
  await page.goto('/kesfet?ara=oyun');
  const nav = page.getByRole('navigation', { name: 'Katalog sayfaları' });
  await expect(nav.getByRole('button', { name: '1. sayfaya git', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await nav.getByRole('button', { name: '2. sayfaya git', exact: true }).click();
  await expect(page).toHaveURL(/ara=oyun.*sayfa=2/);
  await expect(nav.getByRole('button', { name: '2. sayfaya git', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await nav.getByRole('button', { name: '16. sayfaya git', exact: true }).click();
  await expect(nav).toContainText('Sayfa 16 / 16');
  await expect(nav.getByRole('button', { name: 'SONRAKİ', exact: true })).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await nav.screenshot({
    path: `test-results/ui/numbered-pages-${await page.viewportSize()?.width}.png`,
  });
});

test('list comments support reply, edit and confirmed removal', async ({ page, ui }, testInfo) => {
  ui.lists.push({
    id: 7,
    title: 'Favoriler',
    description: '',
    author: 'OtherPlayer',
    isOwner: false,
    isPublic: true,
    games,
    gameCount: 2,
    rating: null,
    ratingCount: 0,
    myRating: null,
    updatedAt: new Date().toISOString(),
  });
  await page.route('**/api/lists/7/comments', (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: 11,
            author: 'OtherPlayer',
            authorDisplayName: 'Deniz',
            authorAvatar: null,
            replyCount: 0,
            text: 'Bir liste yorumu.',
            isSpoiler: false,
            updatedAt: '2026-12-09T12:00:00Z',
          },
        ],
        total: 1,
        limit: 20,
        offset: 0,
      },
    }),
  );
  let replies: any[] = [];
  await page.route('**/api/lists/7/comments/11/replies?**', (route) =>
    route.fulfill({ json: { items: replies, total: replies.length, limit: 20, offset: 0 } }),
  );
  await page.route('**/api/me/list-comments/11/replies', (route) => {
    const saved = {
      id: 1,
      author: 'UiPlayer',
      authorDisplayName: 'Test oyuncusu',
      authorAvatar: null,
      ...route.request().postDataJSON(),
      updatedAt: '2026-12-09T12:00:00Z',
    };
    replies = [saved];
    return route.fulfill({ status: 201, json: saved });
  });
  await page.route('**/api/me/list-replies/1', (route) => {
    if (route.request().method() === 'DELETE') {
      replies = [];
      return route.fulfill({ status: 204 });
    }
    replies = [{ ...replies[0], ...route.request().postDataJSON() }];
    return route.fulfill({ json: replies[0] });
  });
  await page.goto('/liste/7');
  await page.getByRole('button', { name: '↳ Yanıtla (0)', exact: true }).click();
  const discussion = page.getByRole('region', { name: 'Yorum yanıtları' });
  await discussion
    .getByRole('textbox', { name: 'Yoruma yanıt yaz', exact: true })
    .fill('Ben de bu oyunları seviyorum.');
  await discussion.getByRole('button', { name: 'Yanıtı gönder', exact: true }).click();
  await expect(
    discussion.getByText('Ben de bu oyunları seviyorum.', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: '↳ Yanıtla (1)', exact: true })).toBeVisible();
  await page.screenshot({
    path: `test-results/ui/list-replies-${testInfo.project.name}.png`,
    fullPage: true,
  });
  await discussion.getByRole('button', { name: 'Yanıtı düzenle', exact: true }).click();
  await discussion
    .getByRole('textbox', { name: 'Yanıtını düzenle', exact: true })
    .fill('Özellikle son oyun güzel.');
  await discussion.getByRole('checkbox').check();
  await discussion.getByRole('button', { name: 'Yanıtı güncelle', exact: true }).click();
  await discussion.getByText('Spoiler — yanıtı göster', { exact: true }).click();
  await expect(discussion.getByText('Özellikle son oyun güzel.', { exact: true })).toBeVisible();
  await discussion.getByRole('button', { name: 'Yanıtı kaldır', exact: true }).click();
  await expect(discussion.getByText('Özellikle son oyun güzel.', { exact: true })).toBeVisible();
  await discussion.getByRole('button', { name: 'Evet, yanıtı kaldır', exact: true }).click();
  await expect(discussion.getByText('Özellikle son oyun güzel.', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '↳ Yanıtla (0)', exact: true })).toBeVisible();
});

test('administrator moderation requires a confirmation and keeps rating explanation', async ({
  page,
}, testInfo) => {
  let items = [
    {
      id: 7,
      kind: 'reviews',
      author: 'OtherPlayer',
      authorDisplayName: 'Deniz',
      text: 'Kaldırılacak bir inceleme.',
      isSpoiler: false,
      updatedAt: '2026-12-09T12:00:00Z',
      context: 'Geniş Kapak',
      path: '/oyun/wide-game#reviews',
    },
  ];
  await page.route('**/api/admin/games?**', (route) =>
    route.fulfill({ json: { items: [], total: 0, limit: 20, offset: 0 } }),
  );
  await page.route('**/api/admin/moderation?**', (route) =>
    route.fulfill({ json: { items, total: items.length, limit: 20, offset: 0 } }),
  );
  await page.route('**/api/admin/moderation/reviews/7', (route) => {
    items = [];
    return route.fulfill({ status: 204 });
  });
  await page.goto('/yonetim');
  await page.getByRole('button', { name: 'Yorum denetimi', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'YORUMLARI YÖNET', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'İçeriği kaldır', exact: true }).click();
  const modal = page.getByRole('dialog');
  await expect(modal).toContainText('Verilen puan korunur.');
  await page.screenshot({
    path: `test-results/ui/moderation-confirm-${testInfo.project.name}.png`,
    fullPage: true,
  });
  await modal.getByRole('button', { name: 'Vazgeç', exact: true }).click();
  await expect(page.getByText('Kaldırılacak bir inceleme.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'İçeriği kaldır', exact: true }).click();
  await modal.getByRole('button', { name: 'Evet, içeriği kaldır', exact: true }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Oyuncunun puanı korundu.' }),
  ).toBeVisible();
  await expect(page.getByText('Kaldırılacak bir inceleme.', { exact: true })).toHaveCount(0);
});
