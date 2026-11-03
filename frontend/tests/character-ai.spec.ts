import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';

// Mutating ratings run after catalog checks; reuse one account to preserve production limits.
test.describe.configure({ mode: 'serial' });
const username = `ai_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
let registered = false;
for (const [name, width, height] of [['desktop', 1440, 1080], ['tablet', 768, 1024], ['mobile', 390, 844], ['narrow', 320, 780]] as const) {
test(`${name}: Gemini setup, JSON preview, generation, saved result, stale data and safe retry`, async ({ page }) => {
  await page.setViewportSize({ width, height });
  await page.goto(`/${registered ? 'giris' : 'kayit'}?sonraki=%2Fkarakterim`);
  if (!registered) await page.getByLabel('Kullanıcı adı', { exact: true }).fill(username);
  await page.getByLabel('E-posta', { exact: true }).fill(`${username}@example.com`);
  await page.getByLabel('Şifre', { exact: true }).fill('Gemini browser testing passphrase 2026!');
  await page.getByRole('button', { name: registered ? 'GİRİŞ YAP' : 'HESAP OLUŞTUR', exact: true }).click();
  if (!registered) {
    await expect(page.getByRole('status')).toContainText('HESABIN OLUŞTURULDU');
    await page.getByLabel('E-posta', { exact: true }).fill(`${username}@example.com`);
    await page.getByLabel('Şifre', { exact: true }).fill('Gemini browser testing passphrase 2026!');
    await page.getByRole('button', { name: 'GİRİŞ YAP', exact: true }).click();
  }
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('OYUNCU KARAKTERİM');
  registered = true;
  await expect(page.getByText(/Gemini yorumu henüz kullanıma açılmadı/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'GEMINI İLE YORUMLA', exact: true })).toBeDisabled();
  const { csrfToken } = await (await page.request.get('/api/auth/me')).json();
  const headers = { Origin: 'http://127.0.0.1:5174', 'X-CSRF-Token': csrfToken };
  for (const [slug, rating] of [['echoes-of-eden', 5], ['neon-rush', 1], ['last-signal', 3]] as const) {
    expect((await page.request.put(`/api/me/reviews/${slug}`, { headers, data: { rating } })).ok()).toBe(true);
  }
  const report = { title: 'Hikâye ve keşif izleri', summary: 'Hikâye içeren oyuna yüksek, yarış oyununa düşük puan vermişsin.',
    observations: [{ title: 'Hikâyeye ilk ilgi', description: 'Bu oyun puanın bir ilk ipucu.',
      evidence: [{ slug: 'echoes-of-eden', title: 'Echoes of Eden', rating: 5 }] }] };
  let generatedHash: string | null = null;
  let posted = 0;
  let fail = false;
  let release: (() => void) | null = null;
  await page.route('**/api/me/character/ai', async (route) => {
    if (route.request().method() === 'GET') {
      const response = await route.fetch();
      const state = await response.json();
      await route.fulfill({ json: { ...state, configured: true, result: generatedHash ? {
        model: 'mock-gemini-test', generatedAt: '2026-11-03T10:00:00Z', stale: generatedHash !== state.inputHash, report,
      } : null } });
    } else {
      posted++;
      if (fail) {
        await route.fulfill({ status: 429, json: { detail: 'Gemini kotasına ulaşıldı. Biraz sonra tekrar dene.' } });
        return;
      }
      await new Promise<void>((resolve) => { release = resolve; });
      generatedHash = route.request().postDataJSON().inputHash;
      await route.fulfill({ json: { model: 'mock-gemini-test', generatedAt: '2026-11-03T10:00:00Z', stale: false, report } });
    }
  });
  await page.reload();
  await page.getByText('Gönderilecek oyun verilerini gör · 3 oyun', { exact: true }).click();
  const preview = page.getByLabel('Gemini’ye gönderilecek JSON');
  const payload = JSON.parse(await preview.innerText());
  expect(payload.games.map((game: { rating: number }) => game.rating).sort()).toEqual([1, 3, 5]);
  expect(await preview.innerText()).not.toContain(username);
  await page.getByRole('button', { name: 'GEMINI İLE YORUMLA', exact: true }).click();
  await expect(page.getByRole('button', { name: 'YORUM HAZIRLANIYOR…', exact: true })).toBeDisabled();
  await expect.poll(() => release !== null).toBe(true);
  release!();
  await expect(page.getByRole('heading', { name: report.title, exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'GEMINI YORUMUN GÜNCEL ✓', exact: true })).toBeDisabled();
  await page.reload();
  await expect(page.getByRole('heading', { name: report.title, exact: true })).toBeVisible();
  expect(posted).toBe(1); // Navigating back never starts another provider call.
  expect((await page.request.put('/api/me/reviews/neon-rush', { headers, data: { rating: 2 } })).ok()).toBe(true);
  await page.reload();
  await expect(page.getByText(/Bu yorum önceki oyun verilerine ait/)).toBeVisible();
  fail = true;
  await page.getByRole('button', { name: 'GEMINI YORUMUNU GÜNCELLE', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Gemini kotasına ulaşıldı. Biraz sonra tekrar dene.');
  await expect(page.getByRole('heading', { name: report.title, exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `test-results/visual/${name}-gemini.png`, fullPage: true });
  const feedbackColors = await page.getByRole('alert').evaluate((element) => {
    const css = getComputedStyle(element);
    return { background: css.backgroundColor, border: css.borderBottomColor };
  });
  expect(feedbackColors.background).toBe('rgb(255, 255, 255)');
  expect(feedbackColors.border).toBe('rgb(243, 111, 69)');
});
}
