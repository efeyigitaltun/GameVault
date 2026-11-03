import { expect, test } from '@playwright/test';

test('guest starts on the game menu, sees locked sections and can discover without registering', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page).toHaveURL('http://127.0.0.1:5174/');
  await expect(page.getByText('KONUK OYUNCU', { exact: true })).toBeVisible();
  const menu = page.getByRole('navigation', { name: 'Oyun menüsü', exact: true });
  const discover = menu.getByRole('link', { name: 'Keşfet', exact: true });
  await expect(discover).toBeFocused();
  await discover.press('ArrowDown');
  const library = menu.getByRole('button', { name: 'Kütüphanem (giriş gerekli)', exact: true });
  await expect(library).toBeFocused();
  await library.press('Enter');
  await expect(page.getByRole('status')).toContainText('önce giriş yapmalısın');
  await expect(page).toHaveURL('http://127.0.0.1:5174/');
  await expect(menu.getByRole('button')).toHaveCount(3);
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `test-results/visual/${testInfo.project.name}-home-guest.png`, fullPage: true });
  await page.getByRole('status').getByRole('link', { name: 'GİRİŞ YAP →' }).click();
  await expect(page).toHaveURL(/\/giris\?sonraki=%2Fkutuphanem$/);
  await page.goto('/');
  await discover.click();
  await expect(page).toHaveURL(/\/giris\?sonraki=%2Fkesfet$/);
  await page.getByRole('link', { name: 'Konuk olarak devam et', exact: true }).click();
  await expect(page).toHaveURL(/\/kesfet$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('SIRADAKİ FAVORİNİ BUL.');
  await page.getByRole('link', { name: 'GameVault ana sayfa', exact: true }).click();
  await expect(page).toHaveURL('http://127.0.0.1:5174/');
  await page.getByRole('link', { name: 'GİRİŞ YAP ↗', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('GİRİŞ YAP');
  expect(errors).toEqual([]);
});

test('home session check has a retry state instead of showing authenticated links', async ({ page }) => {
  await page.route('**/api/auth/me', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Oyun menüsü', exact: true })).toHaveCount(0);
  await page.unroute('**/api/auth/me');
  await page.getByRole('button', { name: 'YENİDEN DENE', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Oyun menüsü', exact: true })).toBeVisible();
});

test('avatar waves move automatically without a button for either motion preference', async ({ page }) => {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    await page.emulateMedia({ reducedMotion });
    await page.goto('/');
    await expect(page.getByRole('navigation', { name: 'Oyun menüsü', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /Dalgaları/ })).toHaveCount(0);
    const states = () => page.evaluate(() => document.getAnimations().map(animation => ({ state: animation.playState, time: Number(animation.currentTime) })));
    expect(await states()).toHaveLength(3);
    expect((await states()).every(animation => animation.state === 'running')).toBe(true);
    const before = (await states())[0].time;
    await expect.poll(async () => (await states())[0].time).toBeGreaterThan(before + 100);
  }
});
