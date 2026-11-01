import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

test('register, restore session, reject duplicate and wrong password, logout and login again', async ({ page, context }, testInfo) => {
  const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
  const username = `p_${suffix}`;
  const email = `${username}@example.com`;
  const password = 'GameVault browser test passphrase 2026!';
  await page.goto('/profil');
  await expect(page).toHaveURL(/\/giris\?sonraki=/);
  await page.getByRole('link', { name: 'Hesabın yok mu? Kayıt ol', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('KAYIT OL');
  await page.getByLabel('Kullanıcı adı', { exact: true }).fill(username);
  await page.getByLabel('E-posta', { exact: true }).fill(email);
  await page.getByLabel('Şifre', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'HESAP OLUŞTUR', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('PROFİL');
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  const cookie = (await context.cookies()).find((item) => item.name === 'gamevault_session');
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie?.sameSite).toBe('Lax');
  await page.reload();
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  const nav = page.getByRole('navigation', { name: testInfo.project.name === 'desktop' ? 'Ana gezinme' : 'Mobil gezinme', exact: true });
  await nav.getByRole('link', { name: testInfo.project.name === 'desktop' ? 'Kütüphanem' : 'Kütüphane', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('KÜTÜPHANEM');
  await expect(page.getByText('Henüz kayıtlı oyunun yok.', { exact: true })).toBeVisible();
  await nav.getByRole('link', { name: 'Profil', exact: true }).click();
  await page.getByRole('button', { name: 'ÇIKIŞ YAP', exact: true }).click();
  await page.getByRole('button', { name: 'Vazgeç', exact: true }).click();
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'ÇIKIŞ YAP', exact: true }).click();
  await page.route('**/api/auth/logout', (route) => route.abort());
  await page.getByRole('button', { name: 'EVET, ÇIKIŞ YAP', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText(/Çıkış yapılamadı/);
  await page.unroute('**/api/auth/logout');
  await page.getByRole('button', { name: 'EVET, ÇIKIŞ YAP', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('GİRİŞ YAP');
  expect((await page.request.get('/api/account')).status()).toBe(401);
  await page.getByRole('link', { name: 'Hesabın yok mu? Kayıt ol', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('KAYIT OL');
  await page.getByLabel('Kullanıcı adı', { exact: true }).fill(username);
  await page.getByLabel('E-posta', { exact: true }).fill(email);
  await page.getByLabel('Şifre', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'HESAP OLUŞTUR', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText(/zaten kullanılıyor/);
  await page.getByRole('link', { name: 'Zaten hesabın var mı? Giriş yap', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('GİRİŞ YAP');
  await page.getByLabel('E-posta', { exact: true }).fill(email);
  await page.getByLabel('Şifre', { exact: true }).fill('incorrect password');
  await page.getByRole('button', { name: 'GİRİŞ YAP', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('E-posta veya şifre hatalı.');
  await page.getByLabel('Şifre', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'GİRİŞ YAP', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('PROFİL');
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Profil', exact: true })).toBeVisible();
});

test('auth forms have validation, guest access and responsive layout', async ({ page }, testInfo) => {
  for (const route of ['/giris', '/kayit']) {
    await page.goto(route);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(route === '/giris' ? 'GİRİŞ YAP' : 'KAYIT OL');
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/visual/${testInfo.project.name}-${route.slice(1)}.png`, fullPage: true });
    await page.getByRole('button', { name: route === '/giris' ? 'GİRİŞ YAP' : 'HESAP OLUŞTUR', exact: true }).click();
    await expect(page.getByRole('alert')).toHaveText('İşaretli alanları kontrol et.');
    await expect(page.getByLabel('E-posta', { exact: true })).toHaveAttribute('aria-invalid', 'true');
    if (route === '/kayit') {
      await page.getByLabel('Kullanıcı adı', { exact: true }).fill('valid_player');
      await page.getByLabel('E-posta', { exact: true }).fill('test@example.com');
      await page.getByLabel('Şifre', { exact: true }).fill('short');
      await page.getByRole('button', { name: 'HESAP OLUŞTUR', exact: true }).click();
      await expect(page.getByText('Şifren 15–128 karakter olmalı.', { exact: true })).toBeVisible();
    }
  }
  await page.goto('/giris?sonraki=https://example.com');
  await page.getByRole('link', { name: 'Konuk olarak devam et', exact: true }).click();
  await expect(page).toHaveURL(/\/kesfet$/);
});
