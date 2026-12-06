import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const catalogue = (page: Page) => page.getByRole('link', { name: /oyununu incele/ });

test('all cards and the weekly feature open their own game; deep links survive reload', async ({ page }) => {
  await page.goto('/giris');
  await page.getByRole('link', { name: 'Konuk olarak devam et', exact: true }).click();
  await expect(page).toHaveURL(/\/kesfet$/);
  for (const title of ['Echoes of Eden', 'Neon Rush', 'Ashen Crown', 'Last Signal']) {
    await page.getByRole('link', { name: `${title} oyununu incele`, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title.toUpperCase());
    await expect(page.getByRole('img', { name: `${title} kapak görseli` })).toBeVisible();
    await expect(page.getByRole('img', { name: `${title} kapak görseli` })).toHaveCSS('object-fit', 'contain');
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title.toUpperCase());
    await page.getByRole('link', { name: /Keşfet'e dön/ }).click();
    await expect(catalogue(page)).toHaveCount(4);
  }
  await page.getByRole('link', { name: 'Echoes of Eden · OYUNU İNCELE', exact: true }).click();
  await expect(page).toHaveURL(/\/oyun\/echoes-of-eden$/);
});

test('search, no results and clearing filters work', async ({ page }) => {
  await page.goto('/kesfet');
  await page.getByRole('searchbox', { name: 'Oyun ara', exact: true }).fill('NeOn');
  await expect(catalogue(page)).toHaveCount(1);
  await expect(catalogue(page)).toHaveText(/Neon Rush/);
  for (const query of ['SIGNAL', 'SİGNAL']) {
    await page.getByRole('searchbox').fill(query);
    await expect(catalogue(page)).toHaveCount(1);
    await expect(catalogue(page)).toHaveText(/Last Signal/);
  }
  await page.getByRole('searchbox').fill('olmayan-oyun');
  await expect(page.getByRole('heading', { name: 'SONUÇ BULUNAMADI.' })).toBeVisible();
  await page.getByRole('button', { name: 'ARAMAYI VE FİLTRELERİ TEMİZLE' }).click();
  await expect(catalogue(page)).toHaveCount(4);
  await expect(page.getByRole('searchbox')).toHaveValue('');
});

test('filters combine, sorting changes order, and return keeps filters', async ({ page }, testInfo) => {
  await page.goto('/kesfet');
  const mobile = testInfo.project.name !== 'desktop';
  if (mobile) {
    await page.getByRole('button', { name: 'TÜR · PLATFORM · SIRALAMA' }).click();
    await page.getByRole('group', { name: 'Sıralama', exact: true }).getByRole('radio', { name: 'Puan', exact: true }).check();
    await page.getByRole('button', { name: 'FİLTRELERİ UYGULA' }).click();
  } else {
    await page.getByRole('combobox', { name: 'Sıralama', exact: true }).selectOption('rating');
  }
  await expect(catalogue(page)).toHaveText([/Echoes of Eden/, /Ashen Crown/, /Neon Rush/, /Last Signal/]);
  if (mobile) {
    await page.getByRole('button', { name: 'TÜR · PLATFORM · SIRALAMA' }).click();
    await page.getByRole('group', { name: 'Tür', exact: true }).getByRole('radio', { name: 'Bilim kurgu', exact: true }).check();
    await page.getByRole('group', { name: 'Platform', exact: true }).getByRole('radio', { name: 'Konsol', exact: true }).check();
    await page.getByRole('button', { name: 'FİLTRELERİ UYGULA' }).click();
  } else {
    await page.getByRole('combobox', { name: 'Tür', exact: true }).selectOption('Bilim kurgu');
    await page.getByRole('combobox', { name: 'Platform', exact: true }).selectOption('Konsol');
  }
  await expect(catalogue(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'ARAMAYI VE FİLTRELERİ TEMİZLE' }).click();
  await page.goto('/kesfet?tur=RPG&sirala=name');
  await expect(catalogue(page)).toHaveCount(1);
  await catalogue(page).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ASHEN CROWN');
  await page.getByRole('link', { name: /Keşfet'e dön/ }).click();
  await expect(page).toHaveURL(/tur=RPG&sirala=name/);
  await expect(catalogue(page)).toHaveCount(1);
});

test('guest personal navigation and save actions require sign in', async ({ page }, testInfo) => {
  await page.goto('/kesfet');
  const nav = page.getByRole('navigation', { name: testInfo.project.name === 'desktop' ? 'Ana gezinme' : 'Mobil gezinme', exact: true });
  await nav.getByRole('button', { name: 'Kütüphanem (giriş gerekli)', exact: true }).click();
  await expect(page.getByText('ÖNCE GİRİŞ YAPMALISIN', { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/kesfet$/);
  await page.screenshot({ path: `test-results/visual/${testInfo.project.name}-guest-notice.png` });
  await page.getByRole('button', { name: 'Uyarıyı kapat' }).click();
  await page.goto('/oyun/neon-rush');
  await page.getByRole('button', { name: /KAYDETMEK İÇİN GİRİŞ YAP|KÜTÜPHANEME EKLE/ }).click();
  await expect(page.getByText('Oyununu kaydetmek için önce giriş yapmalısın.')).toBeVisible();
});

test('filter drafts cancel with Escape and restore keyboard focus', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'desktop', 'Desktop uses native selects.');
  await page.goto('/kesfet');
  const opener = page.getByRole('button', { name: 'TÜR · PLATFORM · SIRALAMA' });
  await opener.click();
  await page.getByRole('radio', { name: 'RPG', exact: true }).check();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(opener).toBeFocused();
  await expect(catalogue(page)).toHaveCount(4);
  await opener.press('Enter');
  await expect(page.getByRole('group', { name: 'Tür', exact: true }).getByRole('radio', { name: 'Tümü', exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'FİLTRELERİ TEMİZLE', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Kapat', exact: true })).toBeFocused();
  await page.screenshot({ path: `test-results/visual/${testInfo.project.name}-filters.png` });
  await page.getByRole('button', { name: 'Kapat', exact: true }).click();
  await page.getByRole('button', { name: 'MENÜ', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'MENÜ', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'MENÜ', exact: true })).toBeFocused();
});

test('screens have no horizontal overflow, broken assets or runtime errors', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => {
    const expectedMissingGame = response.status() === 404 && response.url().endsWith('/api/games/bilinmeyen');
    if (response.status() >= 400 && !expectedMissingGame) errors.push(`${response.status()} ${response.url()}`);
  });
  for (const path of ['/kesfet', '/oyun/echoes-of-eden', '/oyun/last-signal', '/oyun/bilinmeyen', '/bulunamayan-sayfa']) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    if (path === '/kesfet') await expect(catalogue(page)).toHaveCount(4);
    await expect(page.locator('h1')).toBeVisible();
    await expect.poll(() => page.evaluate(() => [...document.images].filter((image) => image.getBoundingClientRect().width > 0).every((image) => image.complete && image.naturalWidth > 0))).toBe(true);
    const geometry = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, width: document.documentElement.scrollWidth }));
    expect(geometry.width).toBeLessThanOrEqual(geometry.viewport);
    if (path === '/kesfet' || path === '/oyun/echoes-of-eden') {
      await page.screenshot({ path: `test-results/visual/${testInfo.project.name}-${path.includes('/oyun/') ? 'detail' : 'discover'}.png`, fullPage: true });
    }
  }
  expect(errors).toEqual([]);
});

test('catalog loading and service failure recover with retry', async ({ page }, testInfo) => {
  let release = () => {};
  const gate = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/api/games?*', async (route) => {
    await gate;
    await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ detail: 'Temporarily unavailable' }) });
  });
  try {
    await page.goto('/kesfet');
    await expect(page.getByRole('heading', { name: 'OYUNLAR YÜKLENİYOR…', exact: true })).toBeVisible();
  } finally { release(); }
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'SONUÇ BULUNAMADI.' })).not.toBeVisible();
  await page.screenshot({ path: `test-results/visual/${testInfo.project.name}-catalog-error.png` });
  await page.unroute('**/api/games?*');
  await page.getByRole('button', { name: 'YENİDEN DENE' }).click();
  await expect(catalogue(page)).toHaveCount(4);
});

test('detail connection failure is different from a missing game', async ({ page }) => {
  await page.route('**/api/games/neon-rush', (route) => route.abort());
  await page.goto('/oyun/neon-rush');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'OYUN BULUNAMADI.' })).not.toBeVisible();
  await page.unroute('**/api/games/neon-rush');
  await page.getByRole('button', { name: 'YENİDEN DENE' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('NEON RUSH');
});

test('catalog metadata failure recovers without reloading the page', async ({ page }) => {
  await page.route('**/api/catalog/options', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }));
  await page.goto('/kesfet');
  await expect(page.getByRole('alert')).toBeVisible();
  await page.unroute('**/api/catalog/options');
  await page.getByRole('button', { name: 'YENİDEN DENE' }).click();
  await expect(catalogue(page)).toHaveCount(4);
});
