import { test, expect, games } from './fixtures';

test('Escape returns every page to the game menu and preserves the member session', async ({
  page,
}) => {
  for (const path of [
    '/kesfet',
    '/oyun/wide-game',
    '/kutuphanem',
    '/profil',
    '/karakterim',
    '/listeler',
    '/yonetim',
    '/giris',
    '/kayit',
    '/sifremi-unuttum',
    '/eposta-dogrula',
    '/bilinmeyen-sayfa',
  ]) {
    await page.goto(path);
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL('/');
    const menu = page.getByRole('navigation', { name: 'Oyun menüsü', exact: true });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Profil', exact: true })).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('status').getByRole('heading')).toHaveText('Kütüphanem');
  }
});

test('Escape closes an open review dialog before returning home', async ({ page }) => {
  await page.goto('/oyun/wide-game');
  await page.getByRole('button', { name: /İNCELEME YAZ|PUAN VER VE İNCELE/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL('/oyun/wide-game');
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('/');
});

test('Escape preserves guest mode and cannot interrupt a pending save', async ({ page, ui }) => {
  ui.member = false;
  await page.goto('/kesfet');
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('button', { name: 'Profil (giriş gerekli)' })).toBeVisible();
  ui.member = true;
  await page.goto('/oyun/wide-game');
  let finish!: () => void;
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.route('**/api/me/reviews/wide-game', async (route) => {
    await pending;
    await route.fulfill({
      json: { status: null, review: { rating: 5, text: '', isSpoiler: false } },
    });
  });
  await page.getByRole('button', { name: /İNCELEME YAZ|PUAN VER VE İNCELE/ }).click();
  await page.getByRole('slider', { name: 'Puanın' }).press('End');
  await page.getByRole('button', { name: /KAYDET/, exact: true }).click();
  await expect(page.getByRole('button', { name: 'KAYDEDİLİYOR…', exact: true })).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page).toHaveURL('/oyun/wide-game');
  finish();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('campaign hours have a source and completion stats are absent for endless games', async ({
  page,
}, info) => {
  let campaign = true;
  await page.route('**/api/games/wide-game', (route) =>
    route.fulfill({
      json: {
        ...games[0],
        supportsCompletion: campaign,
        storyTime: campaign
          ? { hours: 26.5, source: 'https://www.gog.com/en/game/cyberpunk_2077' }
          : null,
      },
    }),
  );
  await page.goto('/oyun/wide-game');
  await expect(page.getByText('Yaklaşık 26,5 saat', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Süre kaynağı ↗' })).toHaveAttribute(
    'href',
    'https://www.gog.com/en/game/cyberpunk_2077',
  );
  const stats = page.getByRole('region', { name: 'Oyuncu istatistikleri', exact: true });
  await expect(stats.getByText('Bitirdim', { exact: true })).toBeVisible();
  await page.getByText('Yaklaşık 26,5 saat', { exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({
    path: `test-results/ui/story-time-${info.project.name}.png`,
    fullPage: true,
  });
  campaign = false;
  await page.reload();
  await expect(stats.getByText('Bitirdim', { exact: true })).toHaveCount(0);
  await expect(page.getByText('ANA HİKÂYE', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('saved review uses a compact dismissible toast above the mobile navigation', async ({
  page,
}, info) => {
  await page.goto('/oyun/wide-game');
  await page.getByRole('button', { name: /İNCELEME YAZ|PUAN VER VE İNCELE/ }).click();
  await page.getByRole('slider', { name: 'Puanın' }).press('End');
  await page.getByRole('button', { name: /KAYDET/, exact: true }).click();
  const toast = page
    .getByRole('status')
    .filter({ hasText: 'Puan ve inceleme bilgilerin güncellendi.' });
  await expect(toast).toBeVisible();
  await expect(toast.getByRole('link', { name: 'Kütüphaneme git →' })).toBeVisible();
  const box = await toast.boundingBox();
  expect(box!.width).toBeLessThanOrEqual(420);
  const nav = page.getByRole('navigation', { name: 'Mobil gezinme' });
  if (await nav.isVisible()) {
    const navBox = await nav.boundingBox();
    expect(box!.y + box!.height).toBeLessThan(navBox!.y);
  }
  await page.screenshot({ path: `test-results/ui/feedback-${info.project.name}.png` });
  await toast.getByRole('button', { name: 'Bildirimi kapat' }).click();
  await expect(toast).toHaveCount(0);
});

test('success toast waits for keyboard focus and then closes automatically', async ({ page }) => {
  await page.clock.install();
  await page.goto('/oyun/wide-game');
  await page.getByRole('button', { name: /İNCELEME YAZ|PUAN VER VE İNCELE/ }).click();
  await page.getByRole('slider', { name: 'Puanın' }).press('End');
  await page.getByRole('button', { name: /KAYDET/, exact: true }).click();
  const toast = page
    .getByRole('status')
    .filter({ hasText: 'Puan ve inceleme bilgilerin güncellendi.' });
  await expect(toast).toBeVisible();
  await toast.getByRole('link').focus();
  await page.clock.fastForward(10000);
  await expect(toast).toBeVisible();
  await page.getByRole('heading', { level: 1 }).click();
  await page.clock.fastForward(8100);
  await expect(toast).toHaveCount(0);
});
