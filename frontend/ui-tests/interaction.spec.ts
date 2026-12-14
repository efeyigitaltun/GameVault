import { test, expect } from './fixtures';
import type { Locator, Page } from '@playwright/test';

async function clickBackground(page: Page) {
  await page.locator('main').click({ position: { x: 3, y: 3 } });
}

async function expectNaturalRatio(image: Locator) {
  await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.complete && node.naturalWidth > 0)).toBe(true);
  const geometry = await image.evaluate((node: HTMLImageElement) => ({
    width: node.getBoundingClientRect().width, height: node.getBoundingClientRect().height,
    expected: node.naturalWidth / node.naturalHeight,
  }));
  expect(Math.abs(geometry.height - geometry.width / geometry.expected)).toBeLessThan(1);
}

test('menu keys keep working after background clicks and Enter opens the selected section', async ({ page }) => {
  await page.goto('/');
  const menu = page.getByRole('navigation', { name: 'Oyun menüsü', exact: true });
  const section = page.getByRole('status').getByRole('heading');
  await expect(menu.getByRole('link', { name: 'Keşfet', exact: true })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(section).toHaveText('Kütüphanem');
  // Hover changes selection without moving focus. Keys must follow what is highlighted.
  await menu.getByRole('link', { name: 'Oyuncu Karakterim', exact: true }).hover();
  await expect(menu.getByRole('link', { name: 'Kütüphanem', exact: true })).toHaveCSS('outline-style', 'none');
  await page.keyboard.press('ArrowUp');
  await expect(section).toHaveText('Kütüphanem');
  await menu.getByRole('link', { name: 'Profil', exact: true }).hover();
  await page.keyboard.press('Home');
  await expect(section).toHaveText('Keşfet');
  await page.keyboard.press('ArrowDown');
  await clickBackground(page);
  await page.keyboard.press('ArrowDown');
  await expect(section).toHaveText('Oyuncu Karakterim');
  await clickBackground(page);
  await page.keyboard.press('ArrowUp');
  await expect(section).toHaveText('Kütüphanem');
  await menu.getByRole('link', { name: 'Profil', exact: true }).hover();
  await clickBackground(page);
  await page.keyboard.press('ArrowUp');
  await expect(section).toHaveText('Oyuncu Karakterim');
  await page.keyboard.press('End');
  await expect(section).toHaveText('Yönetim');
  await page.keyboard.press('Home');
  await expect(section).toHaveText('Keşfet');
  await page.keyboard.press('ArrowUp');
  await expect(section).toHaveText('Yönetim');
  await page.keyboard.press('ArrowUp');
  await expect(section).toHaveText('Profil');
  await clickBackground(page);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/profil$/);
  await expect(page.getByRole('heading', { name: 'PROFİL', exact: true })).toBeVisible();
  await clickBackground(page);
  await page.keyboard.press('ArrowDown');
  await expect(page).toHaveURL(/\/profil$/);
  await page.goto('/');
  await expect(menu.getByRole('link', { name: 'Keşfet', exact: true })).toBeFocused();
  await menu.getByRole('link', { name: 'Profil', exact: true }).hover();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/profil$/);
});

test('guest keyboard fallback respects locked sections and normal footer controls', async ({ page, ui }) => {
  ui.member = false;
  await page.goto('/');
  await expect(page.getByText('KONUK OYUNCU', { exact: true })).toBeVisible();
  await clickBackground(page);
  await page.keyboard.press('ArrowDown');
  await clickBackground(page);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toContainText('önce giriş yapmalısın');
  await expect(page).toHaveURL(/\/$/);
  const sound = page.getByRole('button', { name: 'Menü sesi', exact: true });
  if (await sound.isVisible()) {
    await sound.focus();
    await page.keyboard.press('Enter');
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
  } else {
    await expect(sound).toHaveCount(0);
  }
  await expect(page).toHaveURL(/\/$/);
  await clickBackground(page);
  await page.keyboard.press('Home');
  await clickBackground(page);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/giris\?sonraki=%2Fkesfet$/);
});

test('stars fill while dragging, support touch and half scores, persist and retain failed drafts', async ({ page, ui }, testInfo) => {
  await page.goto('/oyun/wide-game');
  await page.getByRole('button', { name: /^(İNCELEME YAZ|PUAN VER VE İNCELE)$/ }).click();
  const dialog = page.getByRole('dialog');
  const slider = dialog.getByRole('slider', { name: 'Puanın', exact: true });
  await expect(dialog.getByRole('radio')).toHaveCount(0);
  const box = (await slider.boundingBox())!;
  await page.mouse.move(box.x + 8, box.y + box.height / 2);
  await expect(slider).toHaveAttribute('aria-valuetext', 'Henüz puan vermedin');
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .45, box.y + box.height / 2, { steps: 6 });
  await expect(slider).toHaveValue('2.5');
  await page.mouse.move(box.x + box.width - 8, box.y + box.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect(slider).toHaveValue('5');
  await page.mouse.click(box.x + box.width * .09, box.y + box.height / 2);
  await expect(slider).toHaveValue('0.5');
  await page.mouse.click(box.x + box.width * .11, box.y + box.height / 2);
  await expect(slider).toHaveValue('1');
  if (testInfo.project.use.hasTouch) {
    const touchBox = (await slider.boundingBox())!;
    await page.touchscreen.tap(touchBox.x + 8, touchBox.y + touchBox.height / 2);
    await expect(slider).toHaveValue('0.5');
    const touch = await page.context().newCDPSession(page);
    try {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: touchBox.x + 8, y: touchBox.y + touchBox.height / 2 }] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: touchBox.x + touchBox.width * .85, y: touchBox.y + touchBox.height / 2 }] });
      await expect(slider).toHaveValue('4.5');
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } finally { await touch.detach(); }
  }
  await slider.press('Home');
  await expect(slider).toHaveValue('0.5');
  await slider.press('End');
  await slider.press('ArrowLeft');
  await expect(slider).toHaveValue('4.5');
  await expect(dialog.locator('svg path').nth(1)).toHaveCSS('fill', 'rgb(255, 255, 255)');
  await expect(slider).toHaveAttribute('aria-valuetext', '4,5 / 5 yıldız');
  await dialog.locator('legend').click();
  await dialog.getByRole('group', { name: 'Puanın', exact: true }).screenshot({ path: `test-results/ui/star-control-${testInfo.project.name}.png` });
  await page.screenshot({ path: `test-results/ui/stars-${testInfo.project.name}.png` });
  ui.failSave = true;
  await dialog.getByRole('button', { name: 'PUANI VE İNCELEMEYİ KAYDET', exact: true }).click();
  await expect(dialog.getByRole('alert')).toHaveText('Kaydedilemedi.');
  await expect(slider).toHaveValue('4.5');
  ui.failSave = false;
  await page.screenshot({ path: `test-results/ui/slider-${testInfo.project.name}.png` });
  await dialog.getByRole('button', { name: 'PUANI VE İNCELEMEYİ KAYDET', exact: true }).click();
  await expect(dialog).not.toBeVisible();
  expect(ui.writes).toHaveLength(1);
  expect(ui.writes[0].rating).toBe(4.5);
  await page.reload();
  await page.getByRole('button', { name: 'İNCELEMEMİ DÜZENLE', exact: true }).click();
  await expect(slider).toHaveValue('4.5');
});

test('different cover ratios have no letterboxing in catalog, details, dialog and admin', async ({ page }) => {
  await page.goto('/kesfet');
  for (const image of await page.locator('picture img').all()) await expectNaturalRatio(image);
  const feature = page.getByRole('region', { name: 'Haftanın keşfi', exact: true });
  await expect(feature).toBeVisible();
  await expect(feature.locator('img').first()).toHaveCSS('object-fit', 'cover');
  await page.getByRole('link', { name: 'Geniş Kapak oyununu incele', exact: true }).click();
  const detailCover = page.getByRole('img', { name: 'Geniş Kapak kapak görseli', exact: true });
  await expect(detailCover).toHaveCSS('object-fit', 'contain');
  const coverFrame = await detailCover.locator('..').boundingBox();
  expect(Math.abs(coverFrame!.height / coverFrame!.width - 1.5)).toBeLessThan(.01);
  await page.getByRole('button', { name: /^(İNCELEME YAZ|PUAN VER VE İNCELE)$/ }).click();
  await expectNaturalRatio(page.getByRole('dialog').locator('img'));
  await page.getByRole('button', { name: 'VAZGEÇ', exact: true }).click();
  await page.goto('/yonetim');
  await expect(page.getByRole('heading', { name: 'Geniş Kapak', exact: true })).toBeVisible();
  for (const image of await page.locator('main article > img').all()) await expectNaturalRatio(image);
  const article = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Geniş Kapak', exact: true }) });
  await article.getByRole('button', { name: 'DÜZENLE', exact: true }).click();
  await expectNaturalRatio(page.getByRole('img', { name: 'Seçilen kapak önizlemesi', exact: true }));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});
