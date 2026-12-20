import { expect, test } from '@playwright/test';

const ROUTES: [string, RegExp][] = [
  ['/', /Volley Coach/],
  ['/uebungen', /Übungsbibliothek/],
  ['/uebungen/ann-dreieck-zielzone', /Annahme-Dreieck/],
  ['/planer', /Trainingsplaner/],
  ['/training', /Training leiten/],
  ['/werkzeuge/timer', /Werkzeuge/],
  ['/werkzeuge/tafel', /Werkzeuge/],
  ['/taktik', /Theorie/],
  ['/taktik/tak-42-grundaufstellung', /4-2/],
  ['/regeln', /Regelkunde/],
  ['/regeln/mixed', /Regelkunde/],
  ['/mehr', /Einstellungen/],
  ['/uebungen/neu', /Neue Übung/],
];

for (const [route, heading] of ROUTES) {
  test(`Seite ${route} lädt ohne Fehler`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`./#${route}`);
    await expect(page.locator('h1').first()).toHaveText(heading);
    expect(errors).toEqual([]);
  });
}

test('Startseite lädt schnell', async ({ page }) => {
  const t0 = Date.now();
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Volley Coach' })).toBeVisible();
  expect(Date.now() - t0).toBeLessThan(2000);
});
