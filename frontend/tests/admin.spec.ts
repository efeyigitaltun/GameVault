import { expect, test } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const coverFile = fileURLToPath(new URL('./fixtures/avatar-crop.png', import.meta.url));
const backdropFile = fileURLToPath(new URL('../public/assets/backdrops/cyberpunk-2077.webp', import.meta.url));

test('admin can create, edit, feature, archive and restore games on desktop and mobile', async ({ page, browser }, testInfo) => {
  test.setTimeout(150000);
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
      await dialog.getByRole('combobox', { name: 'Tema', exact: true }).selectOption('Keşif');
      await dialog.getByRole('combobox', { name: 'Oynanış modu', exact: true }).selectOption('Kooperatif');
      await dialog.getByLabel('Bitirilebilir hikâye veya kampanya var', { exact: true }).check();
      await dialog.getByLabel('Ana hikâye süresi · Saat', { exact: true }).fill('12.5');
      await dialog.getByLabel('Hikâye süresinin kaynak bağlantısı', { exact: true }).fill('https://example.com/story-time');
      await dialog.getByLabel('Kısa açıklama', { exact: true }).fill('Yeni bir yolculuğa çık.');
      await dialog.getByLabel('Oyun hakkında', { exact: true }).fill('Bu, tarayıcı testi için oluşturulmuş bir oyundur.');
      await dialog.getByLabel('Ana tür', { exact: true }).fill('Macera');
      await dialog.getByRole('checkbox', { name: 'PlayStation 5', exact: true }).check();
      await dialog.getByRole('checkbox', { name: 'Nintendo Switch 2', exact: true }).check();
      await dialog.getByLabel('Diğer platform', { exact: true }).fill('Özel konsol');
      await dialog.getByRole('button', { name: 'PLATFORM EKLE', exact: true }).click();
      await dialog.getByLabel('Etiketler · İsteğe bağlı', { exact: true }).fill('Keşif, Yolculuk');
      await dialog.getByLabel('Haftanın keşfi olarak göster', { exact: true }).check();
      const uploaded = width === 1440 || width === 390;
      if (uploaded) {
        const picker = dialog.getByLabel('Kapak görseli yükle', { exact: true });
        await picker.setInputFiles({ name: 'invalid.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg/>') });
        await expect(dialog.getByRole('alert')).toContainText('JPG, PNG veya WebP');
        await picker.setInputFiles(coverFile);
        await expect(dialog.getByRole('combobox', { name: 'Görsel şablonu', exact: true })).toHaveValue('upload');
        await expect(dialog.getByRole('img', { name: 'Seçilen kapak önizlemesi' })).toHaveAttribute('src', /^blob:/);
        await dialog.getByRole('button', { name: 'GÖRSEL SEÇİMİNDEN VAZGEÇ', exact: true }).click();
        await expect(dialog.getByRole('combobox', { name: 'Görsel şablonu', exact: true })).toHaveValue('vault');
        await picker.setInputFiles(coverFile);
        await dialog.getByLabel('Arka plan görseli yükle', { exact: true }).setInputFiles(backdropFile);
        await expect(dialog.getByRole('img', { name: 'Arka plan önizlemesi' })).toHaveAttribute('src', /^blob:/);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await page.screenshot({ path: testInfo.outputPath(`cover-preview-${width}.png`), fullPage: true });
      }
      const savePath = uploaded ? '**/api/admin/games-with-artwork' : '**/api/admin/games';
      await page.route(savePath, (route) => route.request().method() === 'POST' ? route.abort() : route.continue());
      await dialog.getByRole('button', { name: 'OYUNU KAYDET', exact: true }).click();
      await expect(dialog.getByRole('alert')).toBeVisible();
      await expect(dialog.getByLabel('Oyun adı', { exact: true })).toHaveValue(name);
      await page.unroute(savePath);
      await dialog.getByRole('button', { name: 'OYUNU KAYDET', exact: true }).click();
      await expect(dialog).not.toBeVisible();
      await page.getByLabel('Oyun ara', { exact: true }).fill(name);
      const card = page.getByRole('article', { name, exact: true });
      await expect(card).toBeVisible();
      await expect(card.getByText('HAFTANIN KEŞFİ', { exact: true })).toBeVisible();
      const detail = await guest.request.get(`/api/games/${slug}`);
      expect(detail.status()).toBe(200);
      expect((await detail.json()).ratingCount).toBe(0);
      expect((await detail.json()).theme).toBe('Keşif');
      expect((await detail.json()).mode).toBe('Kooperatif');
      expect((await detail.json()).platforms).toEqual(['PC', 'PlayStation 5', 'Nintendo Switch 2', 'Özel konsol']);
      expect((await detail.json()).artwork.backdropMode).toBe(uploaded ? 'upload' : 'auto');
      expect((await detail.json()).storyTime).toEqual({ hours: 12.5, source: 'https://example.com/story-time' });
      expect((await (await guest.request.get('/api/games/featured')).json()).slug).toBe(slug);
      const coverUrl = (await detail.json()).artwork.card;
      if (uploaded) {
        expect(coverUrl).toMatch(/^\/api\/games\/.*\/cover\/[a-f0-9]{64}\.webp$/);
        const image = await guest.request.get(coverUrl);
        expect(image.status()).toBe(200);
        expect(image.headers()['content-type']).toBe('image/webp');
        await expect(card.locator('img')).toHaveJSProperty('complete', true);
        expect(await card.locator('img').evaluate(element => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
      }
      await card.getByRole('button', { name: 'DÜZENLE', exact: true }).click();
      await expect(dialog.getByLabel('Bağlantı adı', { exact: true })).toHaveAttribute('readonly', '');
      await expect(dialog.getByRole('combobox', { name: 'Tema', exact: true })).toHaveValue('Keşif');
      await expect(dialog.getByRole('combobox', { name: 'Oynanış modu', exact: true })).toHaveValue('Kooperatif');
      if (uploaded) {
        await expect(dialog.getByRole('combobox', { name: 'Görsel şablonu', exact: true })).toHaveValue('upload');
        await expect(dialog.getByRole('img', { name: 'Seçilen kapak önizlemesi' })).toHaveAttribute('src', /^\/api\/admin\/games\//);
      }
      await dialog.getByLabel('Arka plan görseli yükle', { exact: true }).setInputFiles(backdropFile);
      await dialog.getByRole('combobox', { name: 'Tema', exact: true }).selectOption('Strateji');
      await dialog.getByRole('combobox', { name: 'Oynanış modu', exact: true }).selectOption('Tek ve çok oyunculu');
      await dialog.getByRole('button', { name: 'OYUNU KAYDET', exact: true }).click();
      await expect(dialog).not.toBeVisible();
      expect((await (await guest.request.get(`/api/games/${slug}`)).json()).theme).toBe('Strateji');
      expect((await (await guest.request.get(`/api/games/${slug}`)).json()).mode).toBe('Tek ve çok oyunculu');
      expect((await (await guest.request.get(`/api/games/${slug}`)).json()).artwork.backdropMode).toBe('upload');
      expect((await (await guest.request.get(`/api/games/${slug}`)).json()).storyTime.hours).toBe(12.5);
      expect((await (await guest.request.get(`/api/games/${slug}`)).json()).artwork.card).toBe(coverUrl);
      if (uploaded) {
        await card.getByRole('button', { name: 'DÜZENLE', exact: true }).click();
        await dialog.getByLabel('Kapak görseli yükle', { exact: true }).setInputFiles(coverFile);
        const replaced = page.waitForResponse(response => response.url().endsWith(`/api/admin/games/${slug}/with-artwork`) && response.request().method() === 'PUT');
        await dialog.getByRole('button', { name: 'OYUNU KAYDET', exact: true }).click();
        expect((await replaced).status()).toBe(200);
        await expect(dialog).not.toBeVisible();
        await card.getByRole('button', { name: 'DÜZENLE', exact: true }).click();
        await dialog.getByRole('combobox', { name: 'Görsel şablonu', exact: true }).selectOption('neon');
        await dialog.getByRole('button', { name: 'VAZGEÇ', exact: true }).click();
        expect((await (await guest.request.get(`/api/games/${slug}`)).json()).artwork.card).toBe(coverUrl);
        await card.getByRole('button', { name: 'DÜZENLE', exact: true }).click();
        await dialog.getByRole('combobox', { name: 'Görsel şablonu', exact: true }).selectOption('neon');
        await dialog.getByRole('button', { name: 'OYUNU KAYDET', exact: true }).click();
        await expect(dialog).not.toBeVisible();
        expect((await guest.request.get(coverUrl)).status()).toBe(404);
        expect((await (await guest.request.get(`/api/games/${slug}`)).json()).artwork.card).toBe('/assets/neon-card.svg');
      }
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
