import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

export async function exercisePrivacy(page: Page, name: string) {
  const account = await (await page.request.get('/api/account')).json();
  const { csrfToken } = await (await page.request.get('/api/auth/me')).json();
  const headers = { Origin: 'http://127.0.0.1:5174', 'X-CSRF-Token': csrfToken };
  expect(account.isPublic).toBe(false); expect(account.libraryIsPublic).toBe(false);
  for (const [slug, status] of [['echoes-of-eden', 'completed'], ['neon-rush', 'playing']]) {
    expect((await page.request.put(`/api/me/library/${slug}`, { headers, data: { status } })).ok()).toBe(true);
  }
  expect((await page.request.post('/api/account/avatar/upload', { headers: { ...headers, 'Content-Type': 'image/png' }, data: readFileSync(new URL('./fixtures/avatar-crop.png', import.meta.url)) })).ok()).toBe(true);
  await page.reload();
  const guestContext = await page.context().browser()!.newContext({ baseURL: 'http://127.0.0.1:5174', viewport: page.viewportSize()! });
  try {
    const guest = await guestContext.newPage();
    const url = `http://127.0.0.1:5174/oyuncu/${account.username}`;
    await guest.goto(url);
    await expect(guest.getByRole('heading', { level: 1 })).toHaveText('PROFİL GÖRÜNTÜLENEMİYOR.');
    const dialog = page.getByRole('dialog');
    async function openSettings() {
      await page.getByRole('button', { name: 'PROFİLİ DÜZENLE', exact: true }).click();
      await dialog.getByRole('button', { name: 'GİZLİLİĞİ DÜZENLE', exact: true }).click();
      await expect(dialog.getByRole('heading', { name: 'GİZLİLİK AYARLARI', exact: true })).toBeVisible();
    }
    async function saveAndReturn() {
      await dialog.getByRole('button', { name: 'GİZLİLİĞİ KAYDET', exact: true }).click();
      await expect(dialog.getByRole('heading', { name: 'PROFİLİNİ DÜZENLE', exact: true })).toBeVisible();
      await expect(dialog.getByRole('button', { name: 'GİZLİLİĞİ DÜZENLE', exact: true })).toBeFocused();
    }
    await page.getByRole('button', { name: 'PROFİLİ DÜZENLE', exact: true }).click();
    await dialog.getByLabel('Görünen ad', { exact: true }).fill('Korunan gizlilik taslağı');
    await dialog.getByRole('button', { name: 'GİZLİLİĞİ DÜZENLE', exact: true }).click();
    await expect(dialog.getByLabel('Kütüphane görünürlüğü', { exact: true })).toBeDisabled();
    await dialog.getByLabel('Profil görünürlüğü', { exact: true }).selectOption('public');
    await dialog.getByRole('button', { name: 'VAZGEÇ', exact: true }).click();
    await expect(dialog.getByLabel('Görünen ad', { exact: true })).toHaveValue('Korunan gizlilik taslağı');
    expect((await (await page.request.get('/api/account')).json()).isPublic).toBe(false);
    await dialog.getByRole('button', { name: 'GİZLİLİĞİ DÜZENLE', exact: true }).click();
    await dialog.getByLabel('Profil görünürlüğü', { exact: true }).selectOption('public');
    await saveAndReturn();
    await expect(dialog.getByLabel('Görünen ad', { exact: true })).toHaveValue('Korunan gizlilik taslağı');
    await dialog.getByRole('button', { name: 'VAZGEÇ', exact: true }).click();
    await guest.reload();
    await expect(guest.getByRole('heading', { level: 2, name: account.displayName, exact: true })).toBeVisible();
    await expect(guest.getByRole('heading', { name: 'KÜTÜPHANE GİZLİ.', exact: true })).toBeVisible();
    expect(await guest.getByText(account.email, { exact: true }).count()).toBe(0);
    const photo = guest.getByRole('img', { name: `${account.displayName} profil görseli`, exact: true });
    await expect(photo).toHaveAttribute('src', new RegExp(`^/api/players/${account.username}/avatar\\?v=`));
    const photoUrl = (await (await guest.request.get(`/api/players/${account.username}`)).json()).avatar.url;
    expect((await guest.request.get(photoUrl)).status()).toBe(200);
    expect((await guest.request.get(`/api/players/${account.username}/library`)).status()).toBe(403);
    await openSettings();
    await dialog.getByLabel('Kütüphane görünürlüğü', { exact: true }).selectOption('public');
    await page.route('**/api/account/privacy', (route) => route.fulfill({ status: 503, json: { detail: 'Gizlilik ayarları kaydedilemedi.' } }));
    await dialog.getByRole('button', { name: 'GİZLİLİĞİ KAYDET', exact: true }).click();
    await expect(dialog.getByRole('alert')).toHaveText('Gizlilik ayarları kaydedilemedi.');
    await expect(dialog.getByLabel('Kütüphane görünürlüğü', { exact: true })).toHaveValue('public');
    expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    await page.screenshot({ path: `test-results/visual/${name}-privacy-settings.png`, fullPage: true });
    await page.unroute('**/api/account/privacy');
    await saveAndReturn();
    await dialog.getByRole('button', { name: 'VAZGEÇ', exact: true }).click();
    await guest.reload();
    await expect(guest.getByRole('article', { name: 'Echoes of Eden', exact: true })).toBeVisible();
    await expect(guest.getByRole('article', { name: 'Neon Rush', exact: true })).toBeVisible();
    expect(await guest.getByRole('button', { name: /KÜTÜPHANEDEN ÇIKAR/ }).count()).toBe(0);
    expect(await guest.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await guest.screenshot({ path: `test-results/visual/${name}-public-profile.png`, fullPage: true });
    await guest.getByRole('searchbox', { name: 'Paylaşılan kütüphanede ara', exact: true }).fill('olmayan');
    await expect(guest.getByRole('heading', { name: 'SONUÇ BULUNAMADI.', exact: true })).toBeVisible();
    await guest.getByRole('button', { name: 'ARAMAYI TEMİZLE', exact: true }).click();
    await expect(guest.getByRole('article', { name: 'Echoes of Eden', exact: true })).toBeVisible();
    await openSettings();
    await dialog.getByLabel('Kütüphane görünürlüğü', { exact: true }).selectOption('private');
    await saveAndReturn();
    await dialog.getByRole('button', { name: 'VAZGEÇ', exact: true }).click();
    expect((await guest.request.get(`/api/players/${account.username}/library`)).status()).toBe(403);
    await guest.reload();
    await expect(guest.getByRole('heading', { name: 'KÜTÜPHANE GİZLİ.', exact: true })).toBeVisible();
    await openSettings();
    await dialog.getByLabel('Profil görünürlüğü', { exact: true }).selectOption('private');
    await expect(dialog.getByLabel('Kütüphane görünürlüğü', { exact: true })).toBeDisabled();
    await saveAndReturn();
    await dialog.getByRole('button', { name: 'VAZGEÇ', exact: true }).click();
    await guest.reload();
    await expect(guest.getByRole('heading', { level: 1 })).toHaveText('PROFİL GÖRÜNTÜLENEMİYOR.');
    expect((await guest.request.get(photoUrl)).status()).toBe(404);
    expect((await guest.request.get(`/api/players/${account.username}/library`)).status()).toBe(404);
    expect((await (await page.request.get('/api/me/library')).json()).total).toBe(2);
    for (const slug of ['echoes-of-eden', 'neon-rush']) expect((await page.request.delete(`/api/me/library/${slug}`, { headers })).status()).toBe(204);
  } finally { await guestContext.close(); }
}
