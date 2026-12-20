import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const ROUTES = ['/', '/uebungen', '/uebungen/ann-dreieck-zielzone', '/planer', '/planer/neu', '/werkzeuge/timer', '/werkzeuge/zaehler', '/werkzeuge/teams', '/taktik', '/taktik/tak-42-grundaufstellung', '/regeln', '/regeln/quiz', '/mehr', '/uebungen/neu'];

for (const [route, scheme] of ROUTES.flatMap((r) => [[r, 'light'], [r, 'dark']] as const)) {
  test(`Barrierefreiheit (WCAG 2.2 AA) ${route} – ${scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(`./#${route}`);
    await page.locator('h1').first().waitFor();
    await page.waitForTimeout(500);
    const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    const serious = res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  });
}

test('Barrierefreiheit Trainingsmodus', async ({ page }) => {
  await page.goto('./#/planer');
  await page.getByRole('button', { name: 'Verwenden' }).first().click();
  await page.getByRole('link', { name: 'Training starten' }).click();
  await page.locator('.tm-title').waitFor();
  const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  const serious = res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
});
