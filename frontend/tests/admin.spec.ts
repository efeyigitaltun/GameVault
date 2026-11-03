import { expect, test } from '@playwright/test';

test('admin can create, edit, feature, archive and restore games on desktop and mobile', async ({ page, browser }, testInfo) => {
  test.setTimeout(90000);
  await page.goto('/yonetim');
  await expect(page).toHaveURL(/\/giris\?sonraki=/);
  await page.getByLabel('E-posta', { exact: true }).fill('catalog-admin@example.com');
  await page.getByLabel('Şifre', { exact: true }).fill('Disposable admin test passphrase!');
  await page.getByRole('button', { name: 'GİRİŞ YAP', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('OYUNLARI YÖNET');
  await expect(page.getByRole('link', { name: 'Yönetim', exact: true })).toBeVisible();
  const guest = await browser.newContext({ baseURL: 'http://127.0.0.1:5174' });
  try {
    const dialog = page.getByRole('dialog');
    await page.getByRole('button', { name: 'YENİ OYUN EKLE' }).click();
    await dialog.getByLabel('Oyun adı', { exact: true }).fill('Kayıtsız taslak');
    await dialog.getByRole('button', { name: 'VAZGEÇ', exact: true }).click();
    await expect(page.getByRole('button', { name: 'YENİ OYUN EKLE' })).toBeFocused();
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.getByRole('button', { name: 'YENİ OYUN EKLE' }).click();
      const slug = `browser-adventure-${width}`;
      const name = `Tarayıcı Macerası ${width}`;
      await dialog.getByLabel('Oyun adı', { exact: true }).fill(name);
      await dialog.getByLabel('Bağlantı adı', { exact: true }).fill(slug);
      await dialog.getByLabel('Tema', { exact: true }).fill('Keşif');
      await dialog.getByLabel('Kısa açıklama', { exact: true }).fill('Yeni bir yolculuğa çık.');
      await dialog.getByLabel('Oyun hakkında', { exact: true }).fill('Bu, tarayıcı testi için oluşturulmuş bir oyundur.');
      await dialog.getByLabel('Ana tür', { exact: true }).fill('Macera');
      await dialog.getByLabel('Etiketler · İsteğe bağlı', { exact: true }).fill('Keşif, Yolculuk');
      await dialog.getByLabel('Haftanın keşfi olarak göster', { exact: true }).check();
      await page.route('**/api/admin/games', (route) => route.request().method() === 'POST' ? route.abort() : route.continue());
      await dialog.getByRole('button', { name: 'OYUNU KAYDET', exact: true }).click();
      await expect(dialog.getByRole('alert')).toBeVisible();
      await expect(dialog.getByLabel('Oyun adı', { exact: true })).toHaveValue(name);
      await page.unroute('**/api/admin/games');
      await dialog.getByRole('button', { name: 'OYUNU KAYDET', exact: true }).click();
      await expect(dialog).not.toBeVisible();
      await page.getByLabel('Oyun ara', { exact: true }).fill(name);
      const card = page.getByRole('article', { name, exact: true });
      await expect(card).toBeVisible();
      await expect(card.getByText('HAFTANIN KEŞFİ', { exact: true })).toBeVisible();
      const detail = await guest.request.get(`/api/games/${slug}`);
      expect(detail.status()).toBe(200);
      expect((await detail.json()).ratingCount).toBe(0);
      expect((await (await guest.request.get('/api/games/featured')).json()).slug).toBe(slug);
      await card.getByRole('button', { name: 'DÜZENLE', exact: true }).click();
      await expect(dialog.getByLabel('Bağlantı adı', { exact: true })).toHaveAttribute('readonly', '');
      await dialog.getByLabel('Tema', { exact: true }).fill('Strateji');
      await dialog.getByRole('button', { name: 'OYUNU KAYDET', exact: true }).click();
      await expect(dialog).not.toBeVisible();
      expect((await (await guest.request.get(`/api/games/${slug}`)).json()).theme).toBe('Strateji');
      await card.getByRole('button', { name: 'ARŞİVLE', exact: true }).click();
      await dialog.getByRole('button', { name: 'VAZGEÇ', exact: true }).click();
      await expect(card.getByRole('button', { name: 'ARŞİVLE', exact: true })).toBeFocused();
      await card.getByRole('button', { name: 'ARŞİVLE', exact: true }).click();
      await dialog.getByRole('button', { name: 'EVET, ARŞİVLE', exact: true }).click();
      await expect(card.getByText('ARŞİVDE', { exact: true })).toBeVisible();
      expect((await guest.request.get(`/api/games/${slug}`)).status()).toBe(404);
      await card.getByRole('button', { name: 'YAYINA GERİ AL', exact: true }).click();
      await dialog.getByRole('button', { name: 'EVET, YAYINA AL', exact: true }).click();
      await expect(card.getByText('YAYINDA', { exact: true })).toBeVisible();
      expect((await guest.request.get(`/api/games/${slug}`)).status()).toBe(200);
      await expect(card.getByText('HAFTANIN KEŞFİ', { exact: true })).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (width === 1440 || width === 390) await page.screenshot({ path: testInfo.outputPath(`admin-${width}.png`), fullPage: true });
      // Leave new test games archived; all changes live in the disposable schema.
      await card.getByRole('button', { name: 'ARŞİVLE', exact: true }).click();
      await dialog.getByRole('button', { name: 'EVET, ARŞİVLE', exact: true }).click();
      await expect(card.getByText('ARŞİVDE', { exact: true })).toBeVisible();
    }
    await page.getByRole('combobox', { name: 'Yayın durumu', exact: true }).selectOption('active');
    await expect(page.getByRole('heading', { name: 'OYUN BULUNAMADI' })).toBeVisible();
    await page.getByRole('button', { name: 'FİLTRELERİ TEMİZLE' }).click();
    await expect(page.getByRole('article', { name: 'Echoes of Eden', exact: true })).toBeVisible();
  } finally { await guest.close(); }
});
