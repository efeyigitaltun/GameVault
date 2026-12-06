import { test, expect } from '@playwright/test';

test('tabs, half-star ratings and editable spoiler replies work on desktop and phone', async ({ page }) => {
  const login = await page.request.post('/api/auth/login', {
    headers: { Origin: 'http://127.0.0.1:5174' },
    data: { email: 'catalog-admin@example.com', password: 'Disposable admin test passphrase!' },
  });
  expect(login.ok()).toBe(true);
  const { csrfToken } = await login.json();
  const headers = { Origin: 'http://127.0.0.1:5174', 'X-CSRF-Token': csrfToken };
  expect((await page.request.put('/api/account/avatar', { headers, data: { key: 'robot' } })).ok()).toBe(true);
  for (const [width, height] of [[1440, 1080], [390, 844], [320, 780]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/oyun/ashen-crown');
    const about = page.getByRole('tab', { name: 'Genel bakış', exact: true });
    const reviews = page.getByRole('tab', { name: /İncelemeler/ });
    await expect(about).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('heading', { name: 'OYUN HAKKINDA', exact: true })).toBeVisible();
    await reviews.click();
    await expect(reviews).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('heading', { name: 'OYUN HAKKINDA', exact: true })).not.toBeVisible();
    await reviews.press('ArrowLeft');
    await expect(about).toBeFocused();
    await expect(about).toHaveAttribute('aria-selected', 'true');
    await page.getByRole('button', { name: width >= 900 ? 'İNCELEME YAZ' : 'PUAN VER VE İNCELE', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('slider', { name: 'Puanın', exact: true }).press('End');
    await dialog.getByRole('slider', { name: 'Puanın', exact: true }).press('ArrowLeft');
    await dialog.getByRole('textbox').fill('Yarım puanla değerlendirdiğim bir oyun. '.repeat(25));
    await dialog.getByRole('button', { name: 'PUANI VE İNCELEMEYİ KAYDET', exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await expect(reviews).toHaveAttribute('aria-selected', 'true');
    const thread = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'CatalogAdmin', exact: true }) });
    await expect(thread.getByLabel('4.5 / 5 yıldız', { exact: true })).toBeVisible();
    await expect(thread.getByRole('img', { name: 'CatalogAdmin profil fotoğrafı' })).toHaveAttribute('src', '/assets/avatars/robot.svg');
    await thread.getByRole('button', { name: 'Devamını oku' }).click();
    await thread.getByRole('button', { name: 'Daha az göster' }).click();
    await thread.getByRole('button', { name: 'İncelemeyi beğen (0)', exact: true }).click();
    await expect(thread.getByRole('button', { name: 'Beğeniyi geri al (1)', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await thread.getByRole('button', { name: /Yanıtlar/ }).click();
    await thread.getByRole('textbox', { name: 'Bir yanıt yaz', exact: true }).fill('Yanıt testi: son bölüm sürprizli.');
    await thread.getByRole('checkbox').check();
    await thread.getByRole('button', { name: 'Yanıtı gönder', exact: true }).click();
    await expect(thread.getByRole('status')).toHaveText('Yanıtın eklendi.');
    await expect(thread.getByText('Yanıt testi: son bölüm sürprizli.', { exact: true })).not.toBeVisible();
    await thread.getByText('Spoiler — yanıtı göster', { exact: true }).click();
    await expect(thread.getByText('Yanıt testi: son bölüm sürprizli.', { exact: true })).toBeVisible();
    await thread.getByRole('button', { name: 'Düzenle', exact: true }).click();
    await thread.getByRole('textbox', { name: 'Yanıtını düzenle', exact: true }).fill('Düzenlenmiş yanıt.');
    await thread.getByRole('checkbox').uncheck();
    await page.route('**/api/me/replies/*', route => route.request().method() === 'PUT'
      ? route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ detail: 'Yanıt kaydedilemedi.' }) }) : route.continue());
    await thread.getByRole('button', { name: 'Yanıtı güncelle', exact: true }).click();
    await expect(thread.getByRole('alert')).toHaveText('Yanıt kaydedilemedi.');
    await expect(thread.getByRole('textbox')).toHaveValue('Düzenlenmiş yanıt.');
    await page.unroute('**/api/me/replies/*');
    await thread.getByRole('button', { name: 'Yanıtı güncelle', exact: true }).click();
    await expect(thread.getByText('Düzenlenmiş yanıt.', { exact: true })).toBeVisible();
    await page.reload();
    await expect(reviews).toHaveAttribute('aria-selected', 'true');
    await expect(thread.getByRole('button', { name: 'Beğeniyi geri al (1)', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await thread.getByRole('button', { name: /Yanıtlar/ }).click();
    await expect(thread.getByText('Düzenlenmiş yanıt.', { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await page.screenshot({ path: `test-results/visual/discussion-${width}.png`, fullPage: true });
    await thread.getByRole('button', { name: 'Sil', exact: true }).click();
    await thread.getByRole('button', { name: 'Evet, yanıtı sil', exact: true }).click();
    await expect(thread.getByRole('status')).toHaveText('Yanıtın silindi.');
    expect((await page.request.delete('/api/me/reviews/ashen-crown', { headers })).status()).toBe(204);
  }
});
