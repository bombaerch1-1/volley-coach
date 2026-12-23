import { expect, test } from '@playwright/test';

test('HIT-Übung: Weichboden-Animation und Beat zum Anhören', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('./#/uebungen/hit-power-jumping-dreier');
  await expect(page.locator('.player-stage canvas')).toBeVisible({ timeout: 20000 });
  await page.getByRole('button', { name: /EDM-Beat 112 bpm anhören/ }).click();
  await expect(page.getByRole('button', { name: /EDM-Beat 112 bpm stoppen/ })).toBeVisible();
  // Variantenwechsel stoppt den Beat und bietet das neue Tempo an
  await page.getByRole('tab', { name: /^Mittel/ }).click();
  await expect(page.getByRole('button', { name: /EDM-Beat 122 bpm anhören/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('Musikwerkzeug: Beat starten und stoppen', async ({ page }) => {
  await page.goto('./#/werkzeuge/musik');
  await page.getByRole('button', { name: 'Beat starten' }).click();
  await page.getByRole('button', { name: 'Beat stoppen' }).click();
  await expect(page.getByRole('button', { name: 'Beat starten' })).toBeVisible();
});

test('HIT-Vorlage im Trainingsmodus: Intervall mit Beat-Tempo', async ({ page }) => {
  await page.goto('./#/planer');
  await page.locator('.card', { hasText: 'HIT & Power Jumping' }).getByRole('button', { name: 'Verwenden' }).click();
  await page.waitForURL(/#\/planer\/plan-/);
  await page.getByRole('link', { name: 'Training starten' }).click();
  const title = page.locator('.tm-title');
  await expect(title).toBeVisible();
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Nächster Abschnitt' }).click();
  await expect(title).toContainText('Power Jumping');
  await expect(page.locator('.tm-interval')).toContainText('122 bpm');
  const start = page.getByRole('button', { name: 'Timer starten' });
  if (await start.isVisible()) await start.click();
  await expect(page.locator('.tm-interval')).toContainText('Belastung · Runde 1/9');
  await expect(page.locator('.tm-interval')).toContainText('Beat läuft');
  await page.locator('.tm-timer').getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(page.locator('.tm-interval')).not.toContainText('Beat läuft');
});
