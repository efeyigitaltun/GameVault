import { test, expect } from './fixtures';

test('footer links are reachable without horizontal overflow or the mobile bar covering them', async ({ page }) => {
  for (const path of ['/kesfet', '/listeler']) {
    await page.goto(path);
    const footer = page.getByRole('contentinfo', { name: 'Site alt bilgisi' });
    await footer.scrollIntoViewIfNeeded();
    await expect(footer.getByRole('link', { name: 'Keşfet', exact: true })).toHaveAttribute('href', '/kesfet');
    await expect(footer.getByRole('link', { name: 'Oyun listeleri' })).toHaveAttribute('href', '/listeler');
    for (const [name, href] of [['Hakkında', '/hakkinda.html'], ['Gizlilik', '/gizlilik.html'], ['Kullanım koşulları', '/kullanim-kosullari.html']]) {
      await expect(footer.getByRole('link', { name, exact: true })).toHaveAttribute('href', href);
    }
    await expect(footer).toContainText('©');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const mobileBar = page.getByRole('navigation', { name: 'Mobil gezinme' });
    if (await mobileBar.isVisible()) {
      await footer.getByRole('link', { name: 'Kullanım koşulları' }).scrollIntoViewIfNeeded();
      const link = (await footer.getByRole('link', { name: 'Kullanım koşulları' }).boundingBox())!;
      const bar = (await mobileBar.boundingBox())!;
      expect(link.y + link.height).toBeLessThanOrEqual(bar.y);
    }
  }
});

test('mobile home never creates an audio context, while desktop keeps the sound control', async ({ page }) => {
  await page.addInitScript(() => {
    const state = window as Window & { menuAudioContexts: number };
    state.menuAudioContexts = 0;
    const Original = window.AudioContext;
    window.AudioContext = class extends Original {
      constructor() {
        super();
        state.menuAudioContexts++;
      }
    };
  });
  await page.goto('/');
  const menu = page.getByRole('navigation', { name: 'Oyun menüsü', exact: true });
  await expect(menu.getByRole('link', { name: 'Keşfet', exact: true })).toBeFocused();
  const mobile = await page.evaluate(() => matchMedia('(max-width: 899px), (hover: none) and (pointer: coarse)').matches);
  const toggle = page.getByRole('button', { name: 'Menü sesi', exact: true });
  if (mobile) await expect(toggle).toHaveCount(0);
  else await expect(toggle).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp');
  const contexts = await page.evaluate(() => (window as Window & { menuAudioContexts: number }).menuAudioContexts);
  if (mobile) expect(contexts).toBe(0);
  else expect(contexts).toBeGreaterThan(0);
  await expect(page.getByRole('status').getByRole('heading')).toHaveText('Keşfet');
});
