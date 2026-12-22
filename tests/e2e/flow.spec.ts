import { expect, test } from '@playwright/test';

test('Training planen, durchführen und abschließen', async ({ page }) => {
  page.on('dialog', (d) => d.accept());
  const t0 = Date.now();
  await page.goto('./#/planer/neu');
  await page.getByRole('button', { name: 'Plan erstellen' }).click();
  const items = page.locator('.plan-item');
  await expect(items.first()).toBeVisible();
  expect(await items.count()).toBeGreaterThanOrEqual(6);
  await expect(page.getByText('Zeitbudget passt')).toBeVisible();
  // Abschnitt tauschen und Dauer ändern
  await page.getByRole('button', { name: 'Tauschen' }).nth(1).click();
  await page.locator('.pick-row').first().click();
  await page.getByRole('button', { name: 'Länger' }).first().click();
  await expect(page.getByText(/1 min zu viel/)).toBeVisible();
  await page.getByRole('button', { name: 'Zeiten anpassen' }).click();
  await expect(page.getByText('Zeitbudget passt')).toBeVisible();
  // Planung in deutlich unter 3 Minuten
  expect(Date.now() - t0).toBeLessThan(180_000);
  await page.waitForURL(/#\/planer\/plan-/);

  await page.getByRole('link', { name: 'Training starten' }).click();
  await expect(page.locator('.tm-title')).toBeVisible();
  await page.getByRole('button', { name: 'Timer starten' }).click();
  await page.getByRole('button', { name: 'Nächster Abschnitt' }).click();
  await expect(page.locator('.tm-label')).toContainText('2/');
  await page.locator('.tm-tabs button', { hasText: 'Notizen' }).click();
  await page.getByLabel('Notiz', { exact: true }).fill('Annahme stabil');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await page.locator('.tm-tabs button', { hasText: 'Punkte' }).click();
  await page.locator('.tm-tabs button', { hasText: 'Ablauf' }).click();
  await page.getByRole('button', { name: 'Training beenden' }).click();
  await page.getByRole('button', { name: '6', exact: true }).click();
  await page.getByRole('button', { name: /Speichern & beenden/ }).click();
  await expect(page).toHaveURL(/#\/planer$/);
  await expect(page.locator('.table tbody tr')).toHaveCount(1);
});

test('Druckansicht zeigt den Plan', async ({ page }) => {
  await page.goto('./#/planer');
  await page.getByRole('button', { name: 'Verwenden' }).first().click();
  await page.getByRole('link', { name: /Drucken/ }).click();
  await expect(page.locator('.print-table tbody tr').first()).toBeVisible();
});

test('Regel-Quiz beantworten', async ({ page }) => {
  await page.goto('./#/regeln/quiz');
  await page.locator('.quiz-option').first().click();
  await expect(page.locator('.quiz .notice')).toBeVisible();
});

test('Automatik: Kamera folgt der Aktion, Tempo ist umschaltbar', async ({ page }) => {
  await page.goto('/#/uebungen/ann-dreieck-zielzone');
  await expect(page.locator('.player-stage canvas')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole('button', { name: 'Automatik' })).toHaveAttribute('aria-pressed', 'true');
  const speed = page.getByRole('button', { name: /^Tempo/ });
  await expect(speed).toHaveText('Auto');
  await speed.click();
  await expect(speed).toHaveText('1×');
  await page.getByRole('button', { name: 'Übersicht' }).click();
  await expect(page.getByRole('button', { name: 'Übersicht' })).toHaveAttribute('aria-pressed', 'true');
});
