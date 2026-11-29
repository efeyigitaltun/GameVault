import { expect, test } from '@playwright/test';

test('verification links require explicit confirmation and handle missing, failed and used links', async ({ page }, testInfo) => {
  await page.goto('/eposta-dogrula');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('E-POSTA DOĞRULAMA');
  await expect(page.getByRole('alert')).toContainText('bağlantı geçersiz');
  await expect(page.getByRole('button', { name: 'E-POSTAMI DOĞRULA', exact: true })).toHaveCount(0);
  await page.goto('/eposta-dogrula#token=' + 'A'.repeat(43));
  await expect(page).toHaveURL(/\/eposta-dogrula$/);
  const confirm = page.getByRole('button', { name: 'E-POSTAMI DOĞRULA', exact: true });
  await expect(confirm).toBeVisible();
  await page.route('**/api/auth/verify-email', route => route.abort());
  await confirm.click();
  await expect(page.getByRole('alert')).toContainText('Bağlantı kurulamadı');
  await expect(confirm).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `test-results/visual/${testInfo.project.name}-verify-email.png`, fullPage: true });
  await page.unroute('**/api/auth/verify-email');
  await confirm.click();
  await expect(page.getByRole('alert')).toContainText('geçersiz, kullanılmış veya süresi dolmuş');
  await expect(confirm).toHaveCount(0);
  await page.getByRole('link', { name: 'GİRİŞ YAP', exact: true }).last().click();
  await expect(page).toHaveURL(/\/giris\?sonraki=%2Fprofil$/);
});
