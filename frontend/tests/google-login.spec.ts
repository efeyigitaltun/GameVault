import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function provider(page: Page, choice: 'new' | 'link' | 'wrong_email' | 'cancel') {
  await page.route('https://accounts.google.com/o/oauth2/v2/auth?*', route => {
    const url = new URL(route.request().url());
    expect(url.searchParams.get('scope')).toBe('openid email');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.has('client_secret')).toBe(false);
    const callback = new URL(url.searchParams.get('redirect_uri')!);
    callback.searchParams.set('state', url.searchParams.get('state')!);
    if (choice === 'cancel') callback.searchParams.set('error', 'access_denied');
    else callback.searchParams.set('code', Buffer.from(JSON.stringify({ choice, nonce: url.searchParams.get('nonce') })).toString('base64url'));
    return route.fulfill({ status: 302, headers: { Location: callback.href } });
  });
}

test('Google new login, persisted session, logout, returning login and cancellation', async ({ page, context }) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 390, height: 844 });
  await provider(page, 'cancel');
  await page.goto('/giris?sonraki=%2Fprofil');
  const google = page.getByRole('button', { name: 'Google ile devam et', exact: true });
  await expect(google).toBeEnabled();
  await google.click();
  await expect(page.getByRole('alert')).toContainText('Google işlemini iptal ettin');
  expect((await page.request.get('/api/account')).status()).toBe(401);
  await page.unroute('https://accounts.google.com/o/oauth2/v2/auth?*');
  await provider(page, 'new');
  await google.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('PROFİL', { timeout: 15000 });
  const before = await (await page.request.get('/api/account')).json();
  expect(before.email).toBe(`google-new-${process.env.GAMEVAULT_E2E_SCHEMA!.slice(-12)}@example.com`);
  await expect(page.getByText('Doğrulandı', { exact: true })).toBeVisible();
  await expect(page.getByText('Google hesabın bağlı.', { exact: false })).toBeVisible();
  expect((await context.cookies()).find(item => item.name === 'gamevault_session')?.httpOnly).toBe(true);
  for (const [width, height] of [[320, 780], [768, 1024], [1440, 1080]]) {
    await page.setViewportSize({ width, height });
    await page.reload();
    await expect(page.getByText(before.email, { exact: true })).toBeVisible({ timeout: 10000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.screenshot({ path: 'test-results/visual/google-profile-linked.png', fullPage: true });
  await page.getByRole('button', { name: 'ÇIKIŞ YAP', exact: true }).click();
  await page.getByRole('button', { name: 'EVET, ÇIKIŞ YAP', exact: true }).click();
  await page.goto('/giris?sonraki=%2Fprofil');
  await google.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('PROFİL', { timeout: 15000 });
  expect((await (await page.request.get('/api/account')).json()).id).toBe(before.id);
});

test('local account requires explicit Google link and keeps the same profile', async ({ page }) => {
  test.setTimeout(90000);
  const email = `google-link-${process.env.GAMEVAULT_E2E_SCHEMA!.slice(-12)}@example.com`;
  await provider(page, 'link');
  await page.goto('/giris?sonraki=%2Fprofil');
  await page.getByRole('button', { name: 'Google ile devam et', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Şifrenle giriş yap');
  expect((await page.request.get('/api/account')).status()).toBe(401);
  await page.getByLabel('E-posta', { exact: true }).fill(email);
  await page.getByLabel('Şifre', { exact: true }).fill('Disposable Google link passphrase!');
  await page.getByRole('button', { name: 'GİRİŞ YAP', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('PROFİL', { timeout: 15000 });
  const before = await (await page.request.get('/api/account')).json();
  await page.unroute('https://accounts.google.com/o/oauth2/v2/auth?*');
  await provider(page, 'wrong_email');
  await page.getByRole('button', { name: 'Google hesabını bağla', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('e-postası GameVault hesabınla aynı olmalı');
  expect((await (await page.request.get('/api/account')).json()).id).toBe(before.id);
  await page.unroute('https://accounts.google.com/o/oauth2/v2/auth?*');
  await provider(page, 'link');
  await page.setViewportSize({ width: 320, height: 780 });
  await page.getByRole('button', { name: 'Google hesabını bağla', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Google hesabın bağlandı' })).toBeVisible({ timeout: 15000 });
  expect(await (await page.request.get('/api/account')).json()).toEqual({ ...before, isEmailVerified: true });
  await expect(page.getByRole('button', { name: 'Google hesabını bağla', exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/visual/google-linked-mobile.png', fullPage: true });
});

test('Google button handles unavailable configuration, connection failure, retry and signup on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.route('**/api/auth/google', route => route.fulfill({ json: { enabled: false, linked: false } }));
  await page.goto('/giris');
  const google = page.getByRole('button', { name: 'Google ile devam et', exact: true });
  await expect(google).toBeDisabled();
  await expect(page.getByText('Google bağlantısı henüz etkin değil.', { exact: false })).toBeVisible();
  await page.unroute('**/api/auth/google');
  await page.route('**/api/auth/google/start', route => route.abort());
  await page.goto('/giris');
  await google.click();
  await expect(page.getByRole('alert')).toContainText('Google bağlantısı kurulamadı');
  await expect(google).toBeEnabled();
  await page.unroute('**/api/auth/google/start');
  await provider(page, 'cancel');
  await google.click();
  await expect(page.getByRole('alert')).toContainText('Google işlemini iptal ettin');
  await page.goto('/kayit');
  await expect(google).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/visual/google-signup-mobile.png', fullPage: true });
});
