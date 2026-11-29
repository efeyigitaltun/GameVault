import { expect, test } from '@playwright/test';

test('a local email link resets only the disposable account and cannot be reused', async ({ page, request }) => {
  test.setTimeout(60000);
  const email = `recovery-${process.env.GAMEVAULT_E2E_SCHEMA!.slice(-12)}@example.com`;
  const oldPassword = 'Disposable recovery old passphrase!';
  const newPassword = 'Disposable recovery new passphrase!';
  const login = await page.request.post('/api/auth/login', { headers: { Origin: 'http://127.0.0.1:5174' }, data: { email, password: oldPassword } });
  expect(login.status()).toBe(200);
  const oldSession = (await page.context().cookies()).find(cookie => cookie.name === 'gamevault_session')!;
  await page.goto('/sifremi-unuttum');
  await page.getByLabel('E-posta', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'YENİLEME BAĞLANTISI GÖNDER', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('İSTEĞİN ALINDI');

  let messageId = '';
  await expect.poll(async () => {
    const response = await request.get('http://127.0.0.1:8025/api/v1/messages');
    expect(response.ok()).toBe(true);
    const data = await response.json();
    const message = data.messages.find((item: { Subject: string; To: { Address: string }[] }) => item.Subject === 'GameVault şifre yenileme' && item.To.some(to => to.Address === email));
    messageId = message?.ID ?? '';
    return Boolean(messageId);
  }, { timeout: 20000 }).toBe(true);
  const message = await (await request.get(`http://127.0.0.1:8025/api/v1/message/${messageId}`)).json();
  const link = message.Text.split('\n').map((line: string) => line.trim()).find((line: string) => line.startsWith('http://127.0.0.1:5174/sifre-yenile#token='));
  expect(Boolean(link)).toBe(true);
  await page.goto(link);
  await expect(page).toHaveURL('http://127.0.0.1:5174/sifre-yenile');
  await page.getByLabel('Yeni şifre', { exact: true }).fill(newPassword);
  await page.getByLabel('Yeni şifre tekrar', { exact: true }).fill(newPassword);
  // Success must clear local session state even when an extra session GET cannot run.
  await page.route('**/api/auth/me', route => route.abort());
  await page.getByRole('button', { name: 'YENİ ŞİFREYİ KAYDET', exact: true }).click();
  await expect(page).toHaveURL('http://127.0.0.1:5174/giris');
  await expect(page.getByRole('status')).toContainText('ŞİFREN YENİLENDİ');
  await page.unroute('**/api/auth/me');
  expect((await page.request.get('/api/account', { headers: { Cookie: `gamevault_session=${oldSession.value}` } })).status()).toBe(401);
  await page.getByLabel('E-posta', { exact: true }).fill(email);
  await page.getByLabel('Şifre', { exact: true }).fill(oldPassword);
  await page.getByRole('button', { name: 'GİRİŞ YAP', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('E-posta veya şifre hatalı.');
  await page.getByLabel('Şifre', { exact: true }).fill(newPassword);
  await page.getByRole('button', { name: 'GİRİŞ YAP', exact: true }).click();
  await expect(page).toHaveURL('http://127.0.0.1:5174/');
  await page.goto(link);
  await page.getByLabel('Yeni şifre', { exact: true }).fill('Another disposable passphrase!');
  await page.getByLabel('Yeni şifre tekrar', { exact: true }).fill('Another disposable passphrase!');
  await page.getByRole('button', { name: 'YENİ ŞİFREYİ KAYDET', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('geçersiz veya süresi dolmuş');
});
