import { expect, test } from '@playwright/test';

test('email proof updates the saved profile across tabs without signing in the guest', async ({ page, request, browser }) => {
  test.setTimeout(90000);
  const email = `verify-${process.env.GAMEVAULT_E2E_SCHEMA!.slice(-12)}@example.com`;
  const login = await page.request.post('/api/auth/login', { headers: { Origin: 'http://127.0.0.1:5174' }, data: { email, password: 'Disposable verification passphrase!' } });
  expect(login.status()).toBe(200);
  for (const [width, height] of [[1440, 1080], [768, 1024], [390, 844], [320, 780]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/profil');
    await expect(page.getByText('E-posta henüz doğrulanmadı', { exact: true })).toBeVisible({ timeout: 10000 });
    await expect(page.getByRole('button', { name: 'DOĞRULAMA BAĞLANTISI GÖNDER', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  // Keep a locally saved profile result to exercise updates after another tab verifies the email.
  await page.getByRole('button', { name: 'PROFİLİ DÜZENLE', exact: true }).click();
  await page.getByLabel('Görünen ad', { exact: true }).fill('Doğrulama Denemesi');
  await page.getByRole('button', { name: 'PROFİLİ KAYDET', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const send = page.getByRole('button', { name: 'DOĞRULAMA BAĞLANTISI GÖNDER', exact: true });
  await page.route('**/api/account/email-verification', route => route.fulfill({ status: 503, json: { detail: 'E-posta hizmeti şu an kullanılamıyor.' } }));
  await send.click();
  await expect(page.getByRole('alert')).toHaveText('E-posta hizmeti şu an kullanılamıyor.');
  await page.unroute('**/api/account/email-verification');
  await send.click();
  await expect(page.getByRole('status').filter({ hasText: 'Bağlantı isteğin alındı' })).toBeVisible();

  let messageId = '';
  await expect.poll(async () => {
    const data = await (await request.get('http://127.0.0.1:8025/api/v1/messages')).json();
    const message = data.messages.find((item: { Subject: string; To: { Address: string }[] }) => item.Subject === 'GameVault e-posta doğrulama' && item.To.some(to => to.Address === email));
    messageId = message?.ID ?? '';
    return Boolean(messageId);
  }, { timeout: 20000 }).toBe(true);
  const message = await (await request.get(`http://127.0.0.1:8025/api/v1/message/${messageId}`)).json();
  const link = message.Text.split('\n').map((line: string) => line.trim()).find((line: string) => line.startsWith('http://127.0.0.1:5174/eposta-dogrula#token='));
  expect(Boolean(link)).toBe(true);
  const guest = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const tab = await guest.newPage();
    await tab.goto(link);
    await expect(tab).toHaveURL('http://127.0.0.1:5174/eposta-dogrula');
    expect((await (await page.request.get('/api/account')).json()).isEmailVerified).toBe(false);
    await tab.getByRole('button', { name: 'E-POSTAMI DOĞRULA', exact: true }).click();
    await expect(tab.getByRole('status')).toContainText('E-POSTA ADRESİ DOĞRULANDI');
    expect((await guest.request.get('http://127.0.0.1:5174/api/account')).status()).toBe(401);
    await tab.screenshot({ path: 'test-results/visual/email-verification-success-mobile.png', fullPage: true });
    await page.bringToFront();
    // Headless contexts have separate focus ownership. Exercise the actual focus refresh handler.
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(page.getByText('Doğrulandı', { exact: true })).toBeVisible({ timeout: 10000 });
    await expect(send).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 2, name: 'Doğrulama Denemesi', exact: true })).toBeVisible();
    for (const [width, height] of [[320, 780], [390, 844], [768, 1024], [1440, 1080]]) {
      await page.setViewportSize({ width, height });
      await page.reload();
      await expect(page.getByText('Doğrulandı', { exact: true })).toBeVisible({ timeout: 10000 });
      await expect(send).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    await tab.goto(link);
    await tab.getByRole('button', { name: 'E-POSTAMI DOĞRULA', exact: true }).click();
    await expect(tab.getByRole('alert')).toContainText('kullanılmış veya süresi dolmuş');
  } finally { await guest.close(); }
});
