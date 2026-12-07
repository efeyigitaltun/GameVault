import { expect, test } from '@playwright/test';

test('guest starts on the game menu, sees locked sections and can discover without registering', async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page).toHaveURL('http://127.0.0.1:5174/');
  await expect(page.getByText('KONUK OYUNCU', { exact: true })).toBeVisible();
  const menu = page.getByRole('navigation', { name: 'Oyun menüsü', exact: true });
  const discover = menu.getByRole('link', { name: 'Keşfet', exact: true });
  await expect(discover).toBeFocused();
  await discover.press('ArrowDown');
  const library = menu.getByRole('button', { name: 'Kütüphanem (giriş gerekli)', exact: true });
  await expect(library).toBeFocused();
  await library.press('Enter');
  await expect(page.getByRole('status')).toContainText('önce giriş yapmalısın');
  await expect(page).toHaveURL('http://127.0.0.1:5174/');
  await expect(menu.getByRole('button')).toHaveCount(3);
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({
    path: `test-results/visual/${testInfo.project.name}-home-guest.png`,
    fullPage: true,
  });
  await page.getByRole('status').getByRole('link', { name: 'GİRİŞ YAP →' }).click();
  await expect(page).toHaveURL(/\/giris\?sonraki=%2Fkutuphanem$/);
  await page.goto('/');
  await discover.click();
  await expect(page).toHaveURL(/\/giris\?sonraki=%2Fkesfet$/);
  await page.getByRole('link', { name: 'Konuk olarak devam et', exact: true }).click();
  await expect(page).toHaveURL(/\/kesfet$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('OYUNLARI KEŞFET');
  await page.getByRole('link', { name: 'GameVault ana sayfa', exact: true }).click();
  await expect(page).toHaveURL('http://127.0.0.1:5174/');
  await page.getByRole('link', { name: 'GİRİŞ YAP ↗', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('GİRİŞ YAP');
  expect(errors).toEqual([]);
});

test('home session check has a retry state instead of showing authenticated links', async ({
  page,
}) => {
  await page.route('**/api/auth/me', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Oyun menüsü', exact: true })).toHaveCount(0);
  await page.unroute('**/api/auth/me');
  await page.getByRole('button', { name: 'YENİDEN DENE', exact: true }).click();
  await expect(page.getByRole('navigation', { name: 'Oyun menüsü', exact: true })).toBeVisible();
});

test('menu sound starts only after interaction, changes with selection and remembers mute', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = AudioContext.prototype.createOscillator;
    (window as unknown as { menuTones: number }).menuTones = 0;
    AudioContext.prototype.createOscillator = function () {
      (window as unknown as { menuTones: number }).menuTones++;
      return original.call(this);
    };
  });
  const tones = () => page.evaluate(() => (window as unknown as { menuTones: number }).menuTones);
  await page.goto('/');
  const discover = page
    .getByRole('navigation', { name: 'Oyun menüsü' })
    .getByRole('link', { name: 'Keşfet', exact: true });
  await expect(discover).toBeFocused();
  expect(await tones()).toBe(0);
  await discover.press('ArrowDown');
  await expect.poll(tones).toBe(1);
  const sound = page.getByRole('button', { name: 'Menü sesi', exact: true });
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await discover.press('ArrowDown');
  expect(await tones()).toBe(1);
  await page.reload();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await discover.press('ArrowDown');
  expect(await tones()).toBe(0);
});

test('avatar waves move automatically without a button for either motion preference', async ({
  page,
}) => {
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    await page.emulateMedia({ reducedMotion });
    await page.goto('/');
    await expect(page.getByRole('navigation', { name: 'Oyun menüsü', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /Dalgaları/ })).toHaveCount(0);
    const states = () =>
      page.evaluate(() =>
        document
          .getAnimations()
          .map((animation) => ({
            state: animation.playState,
            time: Number(animation.currentTime),
          })),
      );
    expect(await states()).toHaveLength(3);
    expect((await states()).every((animation) => animation.state === 'running')).toBe(true);
    const before = (await states())[0].time;
    await expect.poll(async () => (await states())[0].time).toBeGreaterThan(before + 100);
  }
});

test('home links navigate on the first click after changing the selected section', async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== 'tablet',
    'Checks pointer navigation across several viewport sizes.',
  );
  const login = await page.request.post('/api/auth/login', {
    headers: { Origin: 'http://127.0.0.1:5174' },
    data: { email: 'catalog-admin@example.com', password: 'Disposable admin test passphrase!' },
  });
  expect(login.status()).toBe(200);
  for (const [width, height] of [
    [768, 1024],
    [390, 844],
    [320, 640],
    [1280, 560],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const menu = page.getByRole('navigation', { name: 'Oyun menüsü', exact: true });
    await expect(menu.getByRole('link', { name: 'Yönetim', exact: true })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await menu.getByRole('link', { name: 'Oyuncu Karakterim', exact: true }).hover();
    await expect(page.getByRole('status').getByRole('heading')).toHaveText('Oyuncu Karakterim');
    await menu.getByRole('link', { name: 'Profil', exact: true }).click();
    await expect(page).toHaveURL(/\/profil$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('PROFİL');
  }
});

test('home fits common viewport heights for guests and administrators without hiding controls', async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== 'desktop',
    'This test covers desktop and mobile sizes in one matrix.',
  );
  test.setTimeout(60000);
  const sizes = [
    [1440, 900],
    [1366, 620],
    [1280, 560],
    [1024, 600],
    [768, 1024],
    [768, 660],
    [390, 844],
    [390, 664],
    [320, 780],
    [320, 640],
  ];
  async function assertFits(label: string) {
    const viewport = page.viewportSize()!;
    const dimensions = await page.evaluate(() => ({
      height: document.documentElement.scrollHeight,
      width: document.documentElement.scrollWidth,
    }));
    expect(dimensions.height, label + ': page height').toBeLessThanOrEqual(viewport.height + 1);
    expect(dimensions.width, label + ': page width').toBeLessThanOrEqual(viewport.width + 1);
    const wordmark = page.locator('main > div[aria-hidden="true"]');
    if (await wordmark.isVisible()) {
      const textBox = await wordmark.evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const rect = range.getBoundingClientRect();
        return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right };
      });
      expect(textBox.top, label + ': wordmark top edge').toBeGreaterThanOrEqual(0);
      expect(textBox.top, label + ': wordmark fills to top edge').toBeLessThanOrEqual(8);
      expect(textBox.bottom, label + ': entire GAMEVAULT within height').toBeLessThanOrEqual(
        viewport.height,
      );
      expect(textBox.bottom, label + ': wordmark fills to bottom edge').toBeGreaterThanOrEqual(
        viewport.height - 8,
      );
      expect(textBox.left, label + ': wordmark left edge').toBeGreaterThanOrEqual(0);
      expect(textBox.right, label + ': wordmark right edge').toBeLessThanOrEqual(viewport.width);
    }
    const menu = page.getByRole('navigation', { name: 'Oyun menüsü', exact: true });
    const headerBox = (await page.locator('main > header').boundingBox())!;
    const footerBox = (await page.getByRole('status').boundingBox())!;
    for (const control of await menu.locator('a, button').all()) {
      const box = (await control.boundingBox())!;
      expect(box.y, label + ': menu below header').toBeGreaterThanOrEqual(
        headerBox.y + headerBox.height,
      );
      expect(box.y + box.height, label + ': menu above footer').toBeLessThanOrEqual(footerBox.y);
      expect(box.x, label + ': control left').toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, label + ': control right').toBeLessThanOrEqual(viewport.width);
    }
    expect(footerBox.y + footerBox.height, label + ': footer visible').toBeLessThanOrEqual(
      viewport.height,
    );
  }
  for (const viewer of ['guest', 'admin']) {
    if (viewer === 'admin') {
      const login = await page.request.post('/api/auth/login', {
        headers: { Origin: 'http://127.0.0.1:5174' },
        data: { email: 'catalog-admin@example.com', password: 'Disposable admin test passphrase!' },
      });
      expect(login.status()).toBe(200);
    }
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      const menu = page.getByRole('navigation', { name: 'Oyun menüsü', exact: true });
      await expect(menu).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      if (viewer === 'admin')
        await expect(menu.getByRole('link', { name: 'Yönetim', exact: true })).toBeVisible();
      await assertFits(`${viewer} ${width}x${height}`);
      if (viewer === 'guest') {
        await menu.getByRole('button', { name: 'Kütüphanem (giriş gerekli)', exact: true }).click();
        await expect(page.getByRole('status')).toContainText('önce giriş yapmalısın');
        await assertFits(`${viewer} locked ${width}x${height}`);
      }
      if ((width === 1366 && height === 620) || (width === 390 && height === 844))
        await page.screenshot({
          path: `test-results/visual/home-fit-${viewer}-${width}-${height}.png`,
        });
    }
  }
});
