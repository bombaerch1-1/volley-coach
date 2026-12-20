import { expect, test } from '@playwright/test';

test('App funktioniert nach dem ersten Laden offline', async ({ page, context }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Volley Coach' })).toBeVisible();
  // warten, bis der Service Worker installiert ist und die Seite kontrolliert
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Volley Coach' })).toBeVisible();
  await page.goto('./#/uebungen/ann-dreieck-zielzone');
  await expect(page.locator('h1')).toContainText('Annahme-Dreieck');
  // 3D-Bibliothek kommt ebenfalls aus dem Cache
  await expect(page.locator('.player-stage canvas, .player-stage svg').first()).toBeVisible({ timeout: 20_000 });
  await page.goto('./#/regeln/mixed');
  await expect(page.locator('.rule-card').first()).toBeVisible();
  await context.setOffline(false);
});
