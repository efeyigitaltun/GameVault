import { test, expect, games } from './fixtures';

const portraits = [
  [
    'grand-theft-auto-vi',
    'Grand Theft Auto VI',
    'ad1a62eb1c51783821a14b8e25ca46bd6a1749485c9d86f9cbd88e6268cd7a6a',
  ],
  ['balatro', 'Balatro', 'bcb0cb935c578b5e37d03755a8209b97ca6e59748acf4eebc3773b38ace48c18'],
  ['celeste', 'Celeste', '050c51cc21a67341351fa1a720e4f1689b40dd1bc29803db08e2fd52553f1e61'],
  [
    'baldurs-gate-3',
    "Baldur's Gate 3",
    '8862b00ca9718d93c84d8a1cd8ff0d04017f75caf6e1385a19741870a6514dfb',
  ],
  ['elden-ring', 'ELDEN RING', 'a9479b459a56e4dd1e80909313a10e74bd5301468bf2008aa88ea73ecc110808'],
  [
    'apex-legends',
    'Apex Legends',
    'd47fa1c78dcfd1556c65f95b4a03946299e3eb0b2244ee655d381785eee30af8',
  ],
].map(([slug, title, version]) => ({
  ...games[0],
  slug,
  title,
  platforms: ['PC', 'PlayStation 5', 'Xbox Series X|S'],
  artwork: { ...games[0].artwork, card: `/api/games/${slug}/cover/${version}.webp` },
  supportsCompletion: slug !== 'apex-legends',
}));

test('weekly spotlight has wide art, portrait, console chips and independent companion links', async ({
  page,
}, info) => {
  await page.route('**/api/games/featured', (route) => route.fulfill({ json: portraits[0] }));
  await page.route('**/api/games?**', (route) =>
    route.fulfill({ json: { items: portraits, total: 6, limit: 24, offset: 0 } }),
  );
  await page.goto('/kesfet');
  const weekly = page.getByRole('region', { name: 'Haftanın keşfi', exact: true });
  await expect(
    weekly.getByRole('link', { name: 'Grand Theft Auto VI · OYUNU İNCELE', exact: true }),
  ).toBeVisible();
  await expect(weekly.getByRole('link')).toHaveCount(7);
  await expect(weekly.getByLabel('Öne çıkan oyunun platformları')).toContainText('PlayStation 5');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator('main img').evaluateAll((imgs) =>
    Promise.all(
      imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise((resolve) => {
              img.onload = resolve;
              img.onerror = resolve;
            }),
      ),
    ),
  );
  await page.screenshot({
    path: `test-results/ui/weekly-glass-${info.project.name}.png`,
    fullPage: true,
  });
  await weekly
    .getByRole('link', { name: 'Balatro · Haftanın diğer oyunları', exact: true })
    .click();
  await expect(page).toHaveURL(/\/oyun\/balatro$/);
});

test('campaign completion is absent in online-only selectors and available in story games', async ({
  page,
}) => {
  const online = { ...games[0], supportsCompletion: false };
  await page.route('**/api/games/wide-game', (route) => route.fulfill({ json: online }));
  await page.goto('/oyun/wide-game');
  const selector = page.getByRole('combobox', { name: 'Oyun durumu', exact: true });
  await expect(selector.locator('option[value="completed"]')).toHaveCount(0);
  await expect(selector.locator('option')).toHaveCount(4);
  await page.goto('/oyun/tall-game');
  await expect(selector.locator('option[value="completed"]')).toHaveCount(1);
  await expect(selector.locator('option[value="completed"]')).toBeEnabled();
});

test('public profile and library use readable glass cards without exposing private data', async ({
  page,
}, info) => {
  await page.route('**/api/players/GlassPlayer', (route) =>
    route.fulfill({
      json: {
        username: 'GlassPlayer',
        displayName: 'Kaminari',
        bio: 'Hikâyeleri, keşfi ve birlikte oynamayı seviyorum.',
        avatar: { key: 'robot', url: '/assets/avatars/robot.svg' },
        libraryIsPublic: true,
      },
    }),
  );
  await page.route('**/api/players/GlassPlayer/library?**', (route) =>
    route.fulfill({
      json: {
        items: portraits.map((game, i) => ({
          game,
          status: i % 2 ? 'playing' : 'want_to_play',
          myRating: 4.5,
        })),
        total: 6,
        limit: 24,
        offset: 0,
        counts: { playing: 3, want_to_play: 3, completed: 0, paused: 0, dropped: 0 },
      },
    }),
  );
  await page.goto('/oyuncu/GlassPlayer');
  await expect(page.getByRole('heading', { name: 'Kaminari', exact: true })).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(6);
  await expect(page.getByText('ui@example.com', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator('main img').evaluateAll((imgs) =>
    Promise.all(
      imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise((resolve) => {
              img.onload = resolve;
              img.onerror = resolve;
            }),
      ),
    ),
  );
  await page.screenshot({
    path: `test-results/ui/public-profile-glass-${info.project.name}.png`,
    fullPage: true,
  });
});

test('own profile and library keep editing and state controls usable in the new layout', async ({
  page,
}, info) => {
  await page.goto('/profil');
  await expect(page.getByRole('region', { name: 'Hesap bilgileri', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Profil görünürlüğü', exact: true })).toBeVisible();
  await page.locator('main img').evaluateAll((imgs) =>
    Promise.all(
      imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise((resolve) => {
              img.onload = resolve;
              img.onerror = resolve;
            }),
      ),
    ),
  );
  await page.screenshot({
    path: `test-results/ui/own-profile-glass-${info.project.name}.png`,
    fullPage: true,
  });
  await page.getByRole('button', { name: 'PROFİLİ DÜZENLE', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.route('**/api/me/library?**', (route) =>
    route.fulfill({
      json: {
        items: portraits.slice(0, 3).map((game) => ({ game, status: 'playing', myRating: 4 })),
        total: 3,
        limit: 24,
        offset: 0,
        counts: { playing: 3, want_to_play: 0, completed: 0, paused: 0, dropped: 0 },
      },
    }),
  );
  await page.goto('/kutuphanem');
  await expect(page.getByRole('article')).toHaveCount(3);
  await expect(
    page.getByRole('combobox', { name: 'Grand Theft Auto VI oyun durumu', exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator('main img').evaluateAll((imgs) =>
    Promise.all(
      imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise((resolve) => {
              img.onload = resolve;
              img.onerror = resolve;
            }),
      ),
    ),
  );
  await page.screenshot({
    path: `test-results/ui/library-glass-${info.project.name}.png`,
    fullPage: true,
  });
});
