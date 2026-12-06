import { test, expect, games } from './fixtures';

test('first arrow after refresh plays sound without a prior click, and mute survives reload', async ({ page }) => {
  await page.addInitScript(() => {
    const original = AudioContext.prototype.createOscillator;
    Object.assign(window, { menuTones: 0 });
    AudioContext.prototype.createOscillator = function () {
      const state = window as unknown as { menuTones: number };
      state.menuTones++;
      return original.call(this);
    };
  });
  const tones = () => page.evaluate(() => (window as unknown as { menuTones: number }).menuTones);
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.goto('/');
    await expect(page.getByRole('navigation', { name: 'Oyun menüsü', exact: true })).toBeVisible();
    expect(await tones()).toBe(0);
    await page.keyboard.press('ArrowDown');
    await expect.poll(tones).toBe(1);
  }
  const mute = page.getByRole('button', { name: 'Menü sesi', exact: true });
  await mute.click();
  await page.reload();
  await expect(mute).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.press('ArrowDown');
  expect(await tones()).toBe(0);
});

test('portrait covers fit, show hover title and corner score; filter controls are neutral', async ({ page, ui }, testInfo) => {
  const sources = [
    ['balatro', 'Balatro', 'bcb0cb935c578b5e37d03755a8209b97ca6e59748acf4eebc3773b38ace48c18'],
    ['celeste', 'Celeste', '050c51cc21a67341351fa1a720e4f1689b40dd1bc29803db08e2fd52553f1e61'],
    ['baldurs-gate-3', "Baldur's Gate 3", '8862b00ca9718d93c84d8a1cd8ff0d04017f75caf6e1385a19741870a6514dfb'],
    ['elden-ring', 'ELDEN RING', 'a9479b459a56e4dd1e80909313a10e74bd5301468bf2008aa88ea73ecc110808'],
    ['apex-legends', 'Apex Legends', 'd47fa1c78dcfd1556c65f95b4a03946299e3eb0b2244ee655d381785eee30af8'],
    ['age-of-empires-2-definitive-edition', 'Age of Empires II', '392fd6768834cd2ff83835728d4bae65d8b690afb43eadbda372e8f35cfdf872'],
  ];
  const posters = sources.map(([slug,title,version]) => ({ ...games[0], slug, title, rating: 4.5, ratingCount: 2, artwork: { ...games[0].artwork, card: `/api/games/${slug}/cover/${version}.webp` } }));
  ui.lists.push({ id: 9, title: 'Hafta sonu keşifleri', author: 'DemoPlayer', description: 'Test görünümü', isOwner: false, isPublic: true, games: posters.slice(0,5), gameCount: 6, rating: 4.5, ratingCount: 2, myRating: null, updatedAt: new Date().toISOString() });
  await page.route('**/api/games?**', route => route.fulfill({ json: { items: posters, total: 6, limit: 24, offset: 0 } }));
  await page.goto('/kesfet');
  const card = page.getByRole('link', { name: 'Balatro oyununu incele', exact: true });
  const image = card.locator('img');
  await expect(image).toHaveAttribute('src', '/assets/covers/balatro.webp');
  await expect.poll(() => image.evaluate((node: HTMLImageElement) => node.naturalHeight)).toBe(900);
  const rect = (await image.boundingBox())!;
  expect(Math.abs(rect.height/rect.width - 1.5)).toBeLessThan(.01);
  await card.hover();
  await expect(card.getByRole('heading', { name: 'Balatro', exact: true })).toBeVisible();
  await expect(card.getByLabel('4,5 / 5, 2 oyuncu puanı')).toBeVisible();
  await expect(page.getByRole('searchbox', { name: 'Oyun ara', exact: true })).toHaveCSS('background-color', 'rgba(240, 246, 255, 0.89)');
  if (testInfo.project.name === 'desktop') {
    const select = page.getByRole('combobox', { name: 'Tür', exact: true });
    await expect(select).toHaveCSS('background-color', 'rgba(240, 246, 255, 0.89)');
    await select.click();
    await page.screenshot({ path: 'test-results/ui/neutral-filter-open.png' });
    await page.keyboard.press('Escape');
  } else {
    await page.getByRole('button', { name: 'TÜR · PLATFORM · SIRALAMA', exact: true }).click();
    await expect(page.getByRole('dialog').getByLabel('Macera', { exact: true })).not.toBeChecked();
    await page.getByRole('dialog').getByRole('button', { name: 'Kapat', exact: true }).click();
  }
  for (const img of await page.locator('[aria-label="Oyun kataloğu"] img').all()) await expect.poll(() => img.evaluate((node: HTMLImageElement) => node.naturalHeight)).toBe(900);
  await page.locator('[aria-label="Oyun kataloğu"]').screenshot({ path: `test-results/ui/gallery-${testInfo.project.name}.png` });
  await page.screenshot({ path: `test-results/ui/portrait-${testInfo.project.name}.png`, fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test('personal and public libraries keep portrait cards and controls inside the viewport', async ({ page }, testInfo) => {
  const library = { items: games.map(game => ({ game, status: 'playing', myRating: 4.5 })), total: 2, counts: { playing: 2, completed: 0, paused: 0, dropped: 0, want_to_play: 0 }, limit: 24, offset: 0 };
  await page.route('**/api/me/library?**', route => route.fulfill({ json: library }));
  await page.route('**/api/players/VisiblePlayer', route => route.fulfill({ json: { username: 'VisiblePlayer', displayName: 'Oyuncu', bio: '', avatar: null, libraryIsPublic: true } }));
  await page.route('**/api/players/VisiblePlayer/library?**', route => route.fulfill({ json: library }));
  for (const path of ['/kutuphanem', '/oyuncu/VisiblePlayer']) {
    await page.goto(path);
    await expect(page.getByRole('link', { name: 'Geniş Kapak oyununu incele', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    if (path === '/kutuphanem') {
      await expect(page.getByRole('combobox', { name: 'Geniş Kapak oyun durumu', exact: true })).toBeVisible();
      await page.screenshot({ path: `test-results/ui/library-${testInfo.project.name}.png`, fullPage: true });
    }
  }
});
