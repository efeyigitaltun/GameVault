import { test, expect, games } from './fixtures';

test('review excerpts, public avatar and saved likes work on blue detail pages', async ({
  page,
}, testInfo) => {
  const review = {
    id: 17,
    author: 'OtherPlayer',
    rating: 4.5,
    text: 'Oyun dünyasını keşfetmek ve karakterlerin hikâyelerini takip etmek çok keyifli. '.repeat(
      18,
    ),
    isSpoiler: false,
    updatedAt: '2026-12-06T00:00:00Z',
    likeCount: 0,
    authorAvatar: { key: 'robot', url: '/assets/avatars/robot.svg' },
  };
  await page.route('**/api/games/wide-game', (route) =>
    route.fulfill({ json: { ...games[0], reviews: [review], reviewCount: 1 } }),
  );
  await page.goto('/oyun/wide-game#reviews');
  const thread = page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: 'OtherPlayer', exact: true }) });
  await expect(thread.getByRole('img', { name: 'OtherPlayer profil fotoğrafı' })).toHaveAttribute(
    'src',
    '/assets/avatars/robot.svg',
  );
  const expand = thread.getByRole('button', { name: 'Devamını oku' });
  await expect(expand).toHaveAttribute('aria-expanded', 'false');
  const before = (await thread.boundingBox())!.height;
  await expand.click();
  await expect(thread.getByRole('button', { name: 'Daha az göster' })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  expect((await thread.boundingBox())!.height).toBeGreaterThan(before + 20);
  await thread.getByRole('button', { name: 'Daha az göster' }).click();
  await thread.getByRole('button', { name: 'İncelemeyi beğen (0)', exact: true }).click();
  await expect(
    thread.getByRole('button', { name: 'Beğeniyi geri al (1)', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(thread.getByRole('button', { name: /Beğeniyi geri al/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.route('**/api/me/reviews/17/like', (route) =>
    route.fulfill({ status: 503, json: { detail: 'Beğeni kaydedilemedi.' } }),
  );
  await thread.getByRole('button', { name: /Beğeniyi geri al/ }).click();
  await expect(thread.getByRole('alert')).toHaveText('Beğeni kaydedilemedi.');
  await expect(thread.getByRole('button', { name: /Beğeniyi geri al/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.unroute('**/api/me/reviews/17/like');
  await thread.getByRole('button', { name: /Beğeniyi geri al/ }).click();
  await expect(thread.getByRole('button', { name: /İncelemeyi beğen/ })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(thread).toHaveCSS('border-radius', '18px');
  await expect(
    page
      .getByRole('button', { name: 'İNCELEME YAZ', exact: true })
      .or(page.getByRole('button', { name: 'PUAN VER VE İNCELE', exact: true }))
      .first(),
  ).toHaveCSS('border-radius', '12px');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({
    path: `test-results/ui/community-${testInfo.project.name}.png`,
    fullPage: true,
  });
});

test('list comments can be posted, edited, hidden as spoilers and removed', async ({
  page,
  ui,
}) => {
  ui.lists.push({
    id: 7,
    title: 'Keşif oyunları',
    description: '',
    author: 'OtherPlayer',
    isOwner: false,
    isPublic: true,
    games,
    gameCount: games.length,
    rating: null,
    ratingCount: 0,
    myRating: null,
    updatedAt: new Date().toISOString(),
  });
  await page.goto('/liste/7');
  const section = page.getByRole('region', { name: 'Liste yorumları' });
  await section
    .getByRole('textbox', { name: 'Listeye yorum yaz' })
    .fill('Hafta sonu bu oyunlara başlayacağım.');
  await section.getByRole('button', { name: 'Yorumu gönder', exact: true }).click();
  await expect(section.getByRole('status')).toHaveText('Yorumun eklendi.');
  await page.reload();
  await expect(
    section.getByText('Hafta sonu bu oyunlara başlayacağım.', { exact: true }),
  ).toBeVisible();
  await section.getByRole('button', { name: 'Yorumu düzenle', exact: true }).click();
  await section
    .getByRole('textbox', { name: 'Liste yorumunu düzenle' })
    .fill('Son bölüm hakkında bir yorum.');
  await section.getByRole('checkbox').check();
  await section.getByRole('button', { name: 'Yorumu güncelle', exact: true }).click();
  await expect(
    section.getByText('Son bölüm hakkında bir yorum.', { exact: true }),
  ).not.toBeVisible();
  await section.getByText('Spoiler — yorumu göster', { exact: true }).click();
  await expect(section.getByText('Son bölüm hakkında bir yorum.', { exact: true })).toBeVisible();
  await section.getByRole('button', { name: 'Yorumu kaldır', exact: true }).click();
  await section.getByRole('button', { name: 'Evet, yorumu kaldır', exact: true }).click();
  await expect(section.getByRole('status')).toHaveText('Yorum kaldırıldı.');
  ui.member = false;
  await page.reload();
  await expect(section.getByRole('link', { name: 'Yorum yazmak için giriş yap' })).toBeVisible();
  await expect(section.getByRole('textbox')).toHaveCount(0);
});
