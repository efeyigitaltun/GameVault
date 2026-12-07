import { fileURLToPath } from 'node:url';
import { test, expect, games } from './fixtures';
import type { AiCharacterState } from '../src/types/catalog';

const state: AiCharacterState = {
  configured: true,
  eligible: true,
  inputTooLarge: false,
  inputHash: 'a'.repeat(64),
  payload: {
    rating_scale: { minimum: 0.5, maximum: 5 },
    games: [...games, { ...games[0], slug: 'third-game', title: 'Üçüncü oyun' }].map((g) => ({
      slug: g.slug,
      title: g.title,
      rating: 4.5,
      library_status: 'playing',
      genres: [g.genre],
      theme: g.theme,
      tags: g.tags,
    })),
  },
  result: {
    model: 'test-only',
    generatedAt: '2026-12-07T10:00:00Z',
    stale: false,
    report: {
      title: 'Hikâyenin izinden gidiyorsun.',
      summary:
        'Duygusu güçlü hikâyelere ve keşfetmeye alan bırakan oyunlara yüksek puan vermişsin.',
      observations: [
        {
          title: 'Keşfetmek hoşuna gidiyor.',
          description: 'Kendi rotanı seçebildiğin dünyalar oyun zevkinde öne çıkıyor.',
          evidence: [{ slug: games[0].slug, title: games[0].title, rating: 4.5 }],
        },
        {
          title: 'Hikâye senin için önemli.',
          description: 'Karakterlerin yolculuklarına eşlik etmeyi seviyor olabilirsin.',
          evidence: [{ slug: games[1].slug, title: games[1].title, rating: 4 }],
        },
      ],
    },
  },
};

test('character page presents only the latest commentary and preserves it on a failed update', async ({
  page,
}, info) => {
  let stale = false;
  let writes = 0;
  let basicRequests = 0;
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/api/me/character') basicRequests++;
  });
  await page.route('**/api/me/character/ai', (route) => {
    if (route.request().method() === 'POST') {
      writes++;
      return route.fulfill({
        status: 503,
        json: { detail: 'Gemini şu an yanıt veremiyor. Mevcut yorumun korunuyor.' },
      });
    }
    return route.fulfill({ json: { ...state, result: { ...state.result, stale } } });
  });
  await page.goto('/karakterim');
  await expect(page.getByRole('heading', { name: state.result!.report.title })).toBeVisible();
  await expect(page.getByText('SON OYUN YORUMUN', { exact: true })).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'YORUMUN GÜNCEL ✓' })).toBeDisabled();
  await expect(page.locator('main')).not.toContainText(
    /GEMINI|YAPAY ZEK|TEMEL TERCİH ÖZETİ|Temel özet nasıl|Gönderilecek oyun verileri/,
  );
  expect(writes).toBe(0);
  expect(basicRequests).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('heading', { level: 1 }).click();
  await page.screenshot({
    path: `test-results/ui/character-simple-${info.project.name}.png`,
    fullPage: true,
  });
  stale = true;
  await page.reload();
  await page.getByRole('button', { name: 'YORUMUMU GÜNCELLE' }).click();
  await expect(page.getByRole('alert')).toContainText('Mevcut yorumun korunuyor.');
  await expect(page.getByRole('alert')).not.toContainText('Gemini');
  await expect(page.getByRole('heading', { name: state.result!.report.title })).toBeVisible();
  expect(writes).toBe(1);
});

test('new players have a short progress state without duplicate summaries', async ({ page }) => {
  await page.route('**/api/me/character/ai', (route) =>
    route.fulfill({
      json: {
        ...state,
        eligible: false,
        payload: { ...state.payload, games: [state.payload.games[0]] },
        result: null,
      },
    }),
  );
  await page.goto('/karakterim');
  await expect(page.getByRole('progressbar')).toHaveAttribute('value', '1');
  await expect(page.getByRole('button', { name: 'YORUMUMU OLUŞTUR' })).toBeDisabled();
  await expect(page.getByText('Temel özet nasıl hesaplanıyor?')).toHaveCount(0);
});

test('game facts retain duration without source or redundant review button and the about card grows with content', async ({
  page,
}) => {
  let about = 'Kendi rotanı seç ve yeni bölgeleri keşfet.';
  await page.route('**/api/games/wide-game', (route) =>
    route.fulfill({
      json: { ...games[0], about, storyTime: { hours: 26, source: 'https://example.com/source' } },
    }),
  );
  await page.goto('/oyun/wide-game');
  await expect(page.getByText('Yaklaşık 26 saat')).toBeVisible();
  await expect(page.getByRole('link', { name: /Süre kaynağı/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Oyuncu incelemelerine bak/ })).toHaveCount(0);
  const card = page.getByRole('heading', { name: 'OYUN HAKKINDA', exact: true }).locator('..');
  const shortHeight = (await card.boundingBox())!.height;
  about =
    'Oyun dünyasında farklı yolları keşfedebilir ve karakterinin hikâyesini şekillendirebilirsin. '.repeat(
      35,
    );
  await page.reload();
  await expect(card).toContainText(about.trim());
  expect((await card.boundingBox())!.height).toBeGreaterThan(shortHeight + 100);
});

test('mobile menu is neutral, has no trailing arrows, and its slim bottom bar keeps navigation usable', async ({
  page,
  ui,
}, info) => {
  test.skip(info.project.name === 'desktop', 'The desktop header uses regular navigation.');
  await page.goto('/kesfet');
  const bottom = page.getByRole('navigation', { name: 'Mobil gezinme' });
  await expect(bottom).toBeVisible();
  expect((await bottom.boundingBox())!.height).toBeLessThanOrEqual(60);
  await page.getByRole('button', { name: 'MENÜ', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).not.toContainText('↗');
  await expect(dialog.getByRole('link', { name: 'Oyun listeleri', exact: true })).toBeVisible();
  await page.screenshot({ path: `test-results/ui/menu-simple-${info.project.name}.png` });
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL('/kesfet');
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL('/');
  ui.member = false;
  await page.goto('/kesfet');
  await page.getByRole('button', { name: 'MENÜ', exact: true }).click();
  await dialog.getByRole('button', { name: 'Profil (giriş gerekli)' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'ÖNCE GİRİŞ YAPMALISIN' })).toBeVisible();
});

test('an explicit backdrop overrides bundled art and hiding it removes the image in both placements', async ({
  page,
}) => {
  let mode = 'upload';
  const game = () => ({
    ...games[0],
    artwork: {
      ...games[0].artwork,
      backdropMode: mode,
      backdrop: mode === 'upload' ? '/ui-covers/custom-background.svg' : null,
    },
  });
  await page.route('**/api/games/wide-game', (route) => route.fulfill({ json: game() }));
  await page.route('**/api/games/featured', (route) => route.fulfill({ json: game() }));
  await page.goto('/oyun/wide-game');
  await expect(page.locator('main img[src="/ui-covers/custom-background.svg"]')).toHaveCount(1);
  await page.goto('/kesfet');
  await expect(page.locator('main img[src="/ui-covers/custom-background.svg"]')).toHaveCount(1);
  mode = 'none';
  await page.reload();
  await expect(page.locator('main img[src="/ui-covers/custom-background.svg"]')).toHaveCount(0);
  await page.goto('/oyun/wide-game');
  await expect(page.locator('main img[src="/ui-covers/custom-background.svg"]')).toHaveCount(0);
});

test('library removes repeated top shortcuts and admin artwork choices have independent drafts', async ({
  page,
}, info) => {
  await page.goto('/kutuphanem');
  await expect(page.getByRole('link', { name: 'OYUN KEŞFET ↗', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'OYUN LİSTELERİM ↗', exact: true })).toHaveCount(0);
  await page.goto('/yonetim');
  await page.getByRole('button', { name: 'YENİ OYUN EKLE' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('checkbox', { name: 'PlayStation 5', exact: true }).check();
  await dialog.getByRole('checkbox', { name: 'Nintendo Switch 2', exact: true }).check();
  await dialog.getByLabel('Diğer platform', { exact: true }).fill('Yeni konsol');
  await dialog.getByRole('button', { name: 'PLATFORM EKLE' }).click();
  await expect(dialog.getByRole('checkbox', { name: 'Yeni konsol', exact: true })).toBeChecked();
  await dialog
    .getByLabel('Arka plan görseli yükle', { exact: true })
    .setInputFiles(
      fileURLToPath(new URL('../public/assets/backdrops/cyberpunk-2077.webp', import.meta.url)),
    );
  await expect(dialog.getByLabel('Arka plan görünümü', { exact: true })).toHaveValue('upload');
  await expect(dialog.getByRole('img', { name: 'Arka plan önizlemesi' })).toHaveAttribute(
    'src',
    /^blob:/,
  );
  await dialog.getByRole('button', { name: 'ARKA PLAN SEÇİMİNDEN VAZGEÇ' }).click();
  await expect(dialog.getByLabel('Arka plan görünümü', { exact: true })).toHaveValue('auto');
  await dialog.getByRole('group', { name: 'Platformlar', exact: true }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: `test-results/ui/admin-simple-${info.project.name}.png` });
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});
