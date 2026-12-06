import { test, expect } from '@playwright/test';

test('saved lists and half-star list votes persist between two real accounts', async ({ page }) => {
  const origin = { Origin: 'http://127.0.0.1:5174' };
  const adminLogin = async () => {
    const response = await page.request.post('/api/auth/login', { headers: origin, data: { email: 'catalog-admin@example.com', password: 'Disposable admin test passphrase!' } });
    expect(response.status()).toBe(200);
    return (await response.json()).csrfToken as string;
  };
  const logout = async (csrf: string) => {
    expect((await page.request.post('/api/auth/logout', { headers: { ...origin, 'X-CSRF-Token': csrf }, data: {} })).status()).toBe(204);
  };
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1080 });
    const adminCsrf = await adminLogin();
    await page.goto('/listeler');
    await page.getByRole('button', { name: '+ LİSTE OLUŞTUR', exact: true }).click();
    const dialog = page.getByRole('dialog');
    const title = `Birlikte oynayalım ${width}`;
    await dialog.getByLabel('Liste adı', { exact: true }).fill(title);
    await dialog.getByRole('button', { name: /Echoes of Eden.*Ekle/ }).click();
    await dialog.getByRole('button', { name: /Neon Rush.*Ekle/ }).click();
    await dialog.getByLabel('Herkesle paylaş', { exact: true }).check();
    await dialog.getByRole('button', { name: 'LİSTEYİ KAYDET', exact: true }).click();
    await expect(page).toHaveURL(/\/liste\/\d+$/);
    const path = new URL(page.url()).pathname;
    const id = path.split('/').at(-1);
    await page.reload();
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
    await expect(page.locator('[aria-label="Listedeki oyunlar"] > a')).toHaveCount(2);
    await logout(adminCsrf);
    const username = `ListReader${width}${Date.now().toString().slice(-6)}`;
    const credentials = { email: `${username.toLowerCase()}@example.com`, password: 'Temporary list test passphrase!' };
    expect((await page.request.post('/api/auth/register', { headers: origin, data: { username, ...credentials } })).status()).toBe(201);
    const login = await page.request.post('/api/auth/login', { headers: origin, data: credentials });
    expect(login.status()).toBe(200);
    const readerCsrf = (await login.json()).csrfToken;
    await page.goto(path);
    await expect(page.getByRole('button', { name: 'LİSTEYİ DÜZENLE', exact: true })).toHaveCount(0);
    const stars = page.getByRole('slider', { name: 'Puanın', exact: true });
    await stars.press('End');
    await stars.press('ArrowLeft');
    await page.getByRole('button', { name: 'LİSTE PUANINI KAYDET', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Liste puanın kaydedildi.' })).toBeVisible();
    await page.reload();
    await expect(stars).toHaveValue('4.5');
    const persisted = await (await page.request.get(`/api/lists/${id}`)).json();
    expect(persisted.rating).toBe(4.5);
    expect(persisted.ratingCount).toBe(1);
    await logout(readerCsrf);
    await adminLogin();
    await page.goto(path);
    await expect(page.getByRole('slider')).toHaveCount(0);
    await page.getByRole('button', { name: 'LİSTEYİ SİL', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'EVET, LİSTEYİ SİL', exact: true }).click();
    await expect(page).toHaveURL(/\/listeler\?benim=1$/);
    expect((await page.request.get(`/api/lists/${id}`)).status()).toBe(404);
  }
});
