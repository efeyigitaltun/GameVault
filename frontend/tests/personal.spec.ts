import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

// Reuse one account sequentially; exercise the production registration limit unchanged.
test.describe.configure({ mode: 'serial' });
const username = `lib_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
let registered = false;

for (const [name, width, height] of [['desktop', 1440, 1080], ['tablet', 768, 1024], ['mobile', 390, 844], ['narrow', 320, 780]] as const) {
  test(`${name}: library, persistent ratings, spoilers, failures, edits and removal`, async ({ page }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width, height });
    const review = `Kalıcı inceleme ${username}`;
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(`/${registered ? 'giris' : 'kayit'}?sonraki=%2Foyun%2Fechoes-of-eden`);
    if (!registered) await page.getByLabel('Kullanıcı adı', { exact: true }).fill(username);
    await page.getByLabel('E-posta', { exact: true }).fill(`${username}@example.com`);
    await page.getByLabel('Şifre', { exact: true }).fill('Personal browser test passphrase 2026!');
    await page.getByRole('button', { name: registered ? 'GİRİŞ YAP' : 'HESAP OLUŞTUR', exact: true }).click();
    if (!registered) {
      await expect(page.getByRole('status')).toContainText('HESABIN OLUŞTURULDU');
      await page.getByLabel('E-posta', { exact: true }).fill(`${username}@example.com`);
      await page.getByLabel('Şifre', { exact: true }).fill('Personal browser test passphrase 2026!');
      await page.getByRole('button', { name: 'GİRİŞ YAP', exact: true }).click();
    }
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('ECHOES OF EDEN');
    registered = true;
    await page.getByRole('combobox', { name: 'Oyun durumu', exact: true }).selectOption('playing');
    await page.getByRole('button', { name: 'KÜTÜPHANEME EKLE', exact: true }).click();
    await expect(page.getByRole('button', { name: 'KÜTÜPHANEYE EKLENDİ ✓', exact: true })).toBeDisabled();
    await page.reload();
    await expect(page.getByRole('combobox', { name: 'Oyun durumu', exact: true })).toHaveValue('playing');
    await page.getByRole('combobox', { name: 'Oyun durumu', exact: true }).selectOption('completed');
    await page.getByRole('button', { name: 'DURUMU KAYDET', exact: true }).click();
    await expect(page.getByRole('button', { name: 'KÜTÜPHANEYE EKLENDİ ✓', exact: true })).toBeDisabled();

    await page.getByRole('button', { name: width >= 900 ? 'İNCELEME YAZ' : 'PUAN VER VE İNCELE', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'PUANI VE İNCELEMEYİ KAYDET', exact: true }).click();
    await expect(dialog.getByRole('alert')).toHaveText('Önce 0,5–5 arasında bir puan seç.');
    await dialog.getByRole('slider', { name: 'Puanın', exact: true }).press('End');
    await dialog.getByRole('textbox', { name: 'İncelemen · İsteğe bağlı', exact: true }).fill(review);
    await dialog.getByRole('checkbox').check();
    expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    await page.screenshot({ path: `test-results/visual/${name}-review.png`, fullPage: true });
    await page.route('**/api/me/reviews/echoes-of-eden', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ detail: 'Kayıt başarısız. Tekrar dene.' }) }));
    await dialog.getByRole('button', { name: 'PUANI VE İNCELEMEYİ KAYDET', exact: true }).click();
    await expect(dialog.getByRole('alert')).toHaveText('Kayıt başarısız. Tekrar dene.');
    await expect(dialog.getByRole('textbox')).toHaveValue(review);
    await page.unroute('**/api/me/reviews/echoes-of-eden');
    await dialog.getByRole('button', { name: 'PUANI VE İNCELEMEYİ KAYDET', exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await expect(page.getByText('Senin puanın: 5 / 5', { exact: true })).toBeVisible();
    let ownArticle = page.getByRole('article').filter({ has: page.getByRole('heading', { name: username, exact: true }) });
    await expect(ownArticle.getByText(review, { exact: true })).not.toBeVisible();
    await ownArticle.getByText('Spoiler — incelemeyi göster', { exact: true }).click();
    await expect(ownArticle.getByText(review, { exact: true })).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: 'İNCELEMEMİ DÜZENLE', exact: true }).click();
    await expect(dialog.getByRole('slider', { name: 'Puanın', exact: true })).toHaveValue('5');
    await expect(dialog.getByRole('textbox')).toHaveValue(review);
    await dialog.getByRole('textbox').fill('Kaydedilmeyecek taslak');
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await page.getByRole('button', { name: 'İNCELEMEMİ DÜZENLE', exact: true }).click();
    await expect(dialog.getByRole('textbox')).toHaveValue(review);
    await dialog.getByRole('slider', { name: 'Puanın', exact: true }).press('End');
    await dialog.getByRole('slider', { name: 'Puanın', exact: true }).press('ArrowLeft');
    await dialog.getByRole('slider', { name: 'Puanın', exact: true }).press('ArrowLeft');
    await dialog.getByRole('textbox').fill(`${review} düzenlendi`);
    await dialog.getByRole('button', { name: 'PUANI VE İNCELEMEYİ KAYDET', exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await expect(page.getByText('Senin puanın: 4 / 5', { exact: true })).toBeVisible();

    await page.goto('/kutuphanem');
    const card = page.getByRole('article', { name: 'Echoes of Eden', exact: true });
    const status = card.getByRole('combobox');
    await expect(status).toHaveValue('completed');
    await expect(card.getByText('Senin puanın: ★ 4 / 5', { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/visual/${name}-library.png`, fullPage: true });
    await page.getByRole('searchbox', { name: 'Kütüphanende ara', exact: true }).fill('olmayan');
    await expect(page.getByRole('heading', { name: 'SONUÇ BULUNAMADI.', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'ARAMAYI VE FİLTRELERİ TEMİZLE', exact: true }).click();
    await expect(status).toHaveValue('completed');
    await page.route('**/api/me/library/echoes-of-eden', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ detail: 'Durum kaydedilemedi.' }) }));
    await status.selectOption('paused');
    await expect(page.getByRole('alert')).toHaveText('Durum kaydedilemedi.');
    await expect(status).toHaveValue('completed');
    await page.unroute('**/api/me/library/echoes-of-eden');
    await status.selectOption('paused');
    await expect(status).toHaveValue('paused');
    await page.getByRole('group', { name: 'Oyun durumuna göre filtrele', exact: true }).getByRole('button', { name: /^Bitirdim/ }).click();
    await expect(page.getByRole('heading', { name: 'SONUÇ BULUNAMADI.', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'ARAMAYI VE FİLTRELERİ TEMİZLE', exact: true }).click();
    await expect(status).toHaveValue('paused');
    await card.getByRole('button', { name: /oyununu kütüphaneden çıkar/ }).click();
    await dialog.getByRole('button', { name: 'Vazgeç', exact: true }).click();
    await expect(card).toBeVisible();
    await card.getByRole('button', { name: /oyununu kütüphaneden çıkar/ }).click();
    await dialog.getByRole('button', { name: 'EVET, ÇIKAR', exact: true }).click();
    await expect(page.getByText('Henüz kayıtlı oyunun yok.', { exact: true })).toBeVisible();
    await page.goto('/karakterim');
    await expect(page.getByText(/İlerlemen: 1 \/ 3/)).toBeVisible();
    await expect(page.getByRole('progressbar', { name: 'Puanlanan oyun ilerlemesi' })).toHaveAttribute('value', '1');
    await page.screenshot({ path: `test-results/visual/${name}-character-start.png`, fullPage: true });
    const { csrfToken } = await (await page.request.get('/api/auth/me')).json();
    const headers = { Origin: 'http://127.0.0.1:5174', 'X-CSRF-Token': csrfToken };
    for (const [slug, rating] of [['neon-rush', 2], ['last-signal', 5]] as const) {
      expect((await page.request.put(`/api/me/reviews/${slug}`, { headers, data: { rating } })).ok()).toBe(true);
    }
    await page.reload();
    const exploration = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Keşif', exact: true }) });
    await expect(exploration.getByText('ORTAK TERCİH', { exact: true })).toBeVisible();
    await expect(exploration.getByRole('link', { name: /Echoes of Eden/ })).toBeVisible();
    await expect(exploration.getByRole('link', { name: /Last Signal/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Rekabet', exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/visual/${name}-character-ready.png`, fullPage: true });
    await page.getByText('Temel özet nasıl hesaplanıyor?', { exact: true }).click();
    await expect(page.getByText(/Sıralamada 5 yıldız 2/)).toBeVisible();
    await exploration.getByRole('link', { name: /Last Signal/ }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('LAST SIGNAL');
    await page.goto('/karakterim');
    expect((await page.request.put('/api/me/reviews/last-signal', { headers, data: { rating: 1 } })).ok()).toBe(true);
    await Promise.all([
      page.waitForResponse(response => new URL(response.url()).pathname === '/api/me/character' && response.ok()),
      page.getByRole('button', { name: 'YENİDEN HESAPLA', exact: true }).click(),
    ]);
    await expect(page.getByRole('button', { name: 'YENİDEN HESAPLA', exact: true })).toBeVisible();
    await expect(exploration.getByText('İLK İPUCU · 1 OYUN', { exact: true })).toBeVisible();
    await expect(exploration.getByRole('link', { name: /Last Signal/ })).toHaveCount(0);
    await page.route('**/api/me/character', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }));
    await page.getByRole('button', { name: 'YENİDEN HESAPLA', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('ŞU AN ULAŞILAMIYOR.');
    await page.unroute('**/api/me/character');
    await page.getByRole('button', { name: 'YENİDEN DENE', exact: true }).click();
    await expect(exploration).toBeVisible();
    for (const slug of ['neon-rush', 'last-signal']) {
      expect((await page.request.delete(`/api/me/reviews/${slug}`, { headers })).status()).toBe(204);
    }
    await page.getByRole('button', { name: 'YENİDEN HESAPLA', exact: true }).click();
    await expect(page.getByText(/İlerlemen: 1 \/ 3/)).toBeVisible();
    await page.goto('/profil');
    await expect(page.getByText('Puan verdiğin oyun', { exact: true }).locator('..').locator('dd')).toHaveText('1');
    await expect(page.getByText('Kütüphanendeki oyun', { exact: true }).locator('..').locator('dd')).toHaveText('0');
    await page.goto('/oyun/echoes-of-eden');
    await page.getByRole('button', { name: 'İNCELEMEMİ DÜZENLE', exact: true }).click();
    await expect(dialog.getByRole('textbox')).toHaveValue(`${review} düzenlendi`);
    await dialog.getByRole('button', { name: 'PUANI VE İNCELEMEYİ SİL', exact: true }).click();
    await dialog.getByRole('button', { name: 'EVET, SİL', exact: true }).click();
    await expect(dialog).not.toBeVisible();
    const stats = await (await page.request.get('/api/me/stats')).json();
    expect(stats).toEqual({ libraryCount: 0, completedCount: 0, ratingCount: 0, reviewCount: 0 });
    ownArticle = page.getByRole('article').filter({ has: page.getByRole('heading', { name: username, exact: true }) });
    await expect(ownArticle).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}


test('online-only games reject completion and narrative games keep the option', async ({ page }) => {
  const response = await page.request.post('/api/auth/login', { headers: { Origin: 'http://127.0.0.1:5174' }, data: { email: 'catalog-admin@example.com', password: 'Disposable admin test passphrase!' } });
  expect(response.ok()).toBe(true);
  const { csrfToken } = await response.json();
  await page.goto('/oyun/neon-rush');
  const status = page.getByRole('combobox', { name: 'Oyun durumu', exact: true });
  await expect(status.locator('option[value="completed"]')).toHaveCount(0);
  expect((await page.request.put('/api/me/library/neon-rush', { headers: { Origin: 'http://127.0.0.1:5174', 'X-CSRF-Token': csrfToken }, data: { status: 'completed' } })).status()).toBe(422);
  await page.goto('/oyun/echoes-of-eden');
  await expect(status.locator('option[value="completed"]')).toBeEnabled();
});
