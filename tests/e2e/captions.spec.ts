import { expect, test } from '@playwright/test';

test('Hinweise stehen in der Leiste unter dem Bild, nicht im Bild', async ({ page }) => {
  await page.goto('./#/uebungen/ann-dreieck-zielzone');
  const stage = page.locator('.player-stage');
  const bar = page.locator('.player-caption');
  await expect(stage.locator('canvas')).toBeVisible({ timeout: 20_000 });
  await expect(bar.locator('.caption-text')).toHaveText(/\S/);
  const s = (await stage.boundingBox())!;
  const b = (await bar.boundingBox())!;
  expect(b.y).toBeGreaterThanOrEqual(s.y + s.height);
  // Vergleich „Falsch“: Fehlertext ebenfalls in der Leiste
  await page.getByRole('button', { name: /Falsch/ }).click();
  await expect(bar.locator('.caption-phase')).toContainText('Füße bleiben stehen');
  // gleiche Höhe: das Layout springt nicht
  expect((await bar.boundingBox())!.height).toBeCloseTo(b.height, 0);
});
