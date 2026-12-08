import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Page } from '@playwright/test';

const test = base.extend<{ consoleCheck: void }>({
  consoleCheck: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      await use();
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

const bars = (page: Page) => page.locator('.bar-slot');
async function values(page: Page) {
  const details = page.locator('.values-details');
  const wasOpen = (await details.getAttribute('open')) !== null;
  const toggle = details.getByText('Array values', { exact: true });
  if (!wasOpen) await toggle.click();
  const text = await details.locator('.current-values').innerText();
  if (!wasOpen) await toggle.click();
  return text.split(', ').map(Number);
}
const status = (page: Page) =>
  page.getByRole('region', { name: 'Visualization' }).getByRole('status');

test('selects algorithms and regenerates deterministic preset datasets at a new size', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page
      .getByRole('combobox', { name: 'Algorithm', exact: true })
      .locator('option'),
  ).toHaveCount(15);
  await page
    .getByRole('combobox', { name: 'Algorithm', exact: true })
    .selectOption('tim');
  await expect(
    page.getByRole('heading', { name: 'Tim Sort', exact: true }),
  ).toBeVisible();
  await page.getByLabel('Dataset preset').selectOption('reverse');
  expect(await values(page)).toEqual(
    (await values(page)).sort((a, b) => b - a),
  );
  await page.getByLabel('Array size').press('End');
  await expect(bars(page)).toHaveCount(400);
  await page.getByLabel('Dataset preset').selectOption('random');
  await page.getByText('Dataset seed', { exact: true }).click();
  await page.getByLabel('Seed', { exact: true }).fill('classroom');
  await page.getByRole('button', { name: 'Apply seed' }).click();
  const seeded = await values(page);
  await page.getByRole('button', { name: 'Generate', exact: true }).click();
  expect(await values(page)).not.toEqual(seeded);
  await page.getByRole('button', { name: 'Apply seed' }).click();
  expect(await values(page)).toEqual(seeded);
});

test('validates custom input and algorithm requirements', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Dataset preset').selectOption('custom');
  await expect(
    page.getByRole('button', { name: 'Play', exact: true }),
  ).toBeDisabled();
  await page.getByLabel('Custom values').fill('2.75, 4');
  await page.getByRole('button', { name: 'Apply values' }).click();
  await expect(page.getByRole('alert')).toContainText('whole numbers');
  await page.getByLabel('Custom values').fill('5, -4, 0, -4');
  await page.getByRole('button', { name: 'Apply values' }).click();
  expect(await values(page)).toEqual([5, -4, 0, -4]);
  await expect(page.getByLabel('Array size')).toBeDisabled();
  await page.getByText('Array values', { exact: true }).click();
  await expect(page.locator('.current-values')).toHaveText('5, -4, 0, -4');
  await page
    .getByRole('combobox', { name: 'Algorithm', exact: true })
    .selectOption('radix');
  const visualization = page.getByRole('region', { name: 'Visualization' });
  await expect(
    visualization.getByText('Radix Sort needs non-negative whole numbers.'),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Play', exact: true }),
  ).toBeDisabled();
  await page.getByLabel('Custom values').fill('10, 2, 4, 2');
  await page.getByRole('button', { name: 'Apply values' }).click();
  await expect(
    page.getByRole('button', { name: 'Play', exact: true }),
  ).toBeEnabled();
});

test('steps and highlights pseudocode, pauses, changes speed, and finishes accurately', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByLabel('Dataset preset').selectOption('custom');
  await page.getByLabel('Custom values').fill('3 1 2');
  await page.getByRole('button', { name: 'Apply values' }).click();
  await page.getByRole('button', { name: 'Pseudocode' }).click();
  await page.getByRole('button', { name: 'Step', exact: true }).click();
  await expect(status(page)).toHaveText('Paused');
  await expect(page.locator('[aria-current="step"]')).toContainText('for end');
  await page.getByRole('button', { name: 'Step', exact: true }).click();
  await expect(page.locator('[aria-current="step"]')).toContainText(
    'compare each adjacent pair',
  );
  expect(await values(page)).toEqual([3, 1, 2]);
  await page.getByLabel('Playback speed').press('Home');
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  await expect(status(page)).toHaveText('Running');
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(status(page)).toHaveText('Paused');
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  await page.getByLabel('Playback speed').press('End');
  await expect(status(page)).toHaveText('Completed');
  expect(await values(page)).toEqual([1, 2, 3]);
  await expect(
    page.locator('.metric').filter({ hasText: 'Comparisons' }).locator('dd'),
  ).toHaveText('3');
  await expect(
    page.locator('.metric').filter({ hasText: 'Writes' }).locator('dd'),
  ).toHaveText('4');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(status(page)).toHaveText('Ready');
  expect(await values(page)).toEqual([3, 1, 2]);
});

test('stops and replaces a large run without stale changes or scrolling', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByText('Dataset seed', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Apply seed' })).toBeVisible();
  await page.getByText('Dataset seed', { exact: true }).click();
  await page.getByLabel('Array size').press('End');
  await page.getByLabel('Dataset preset').selectOption('reverse');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(status(page)).toHaveText('Stopped');
  await page.getByRole('button', { name: 'Play again', exact: true }).click();
  await page.getByLabel('Dataset preset').selectOption('unique');
  await expect(status(page)).toHaveText('Ready');
  expect(new Set(await values(page)).size).toBeLessThanOrEqual(5);
  await page.getByLabel('Playback speed').press('End');
  const startingValues = await values(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(status(page)).toHaveText('Completed', { timeout: 10000 });
  expect(await values(page)).toEqual(startingValues.sort((a, b) => a - b));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});

test('stores theme and audio settings and unlocks audio through a gesture', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const nativeContext = window.AudioContext;
    const createOscillator = nativeContext.prototype.createOscillator;
    nativeContext.prototype.createOscillator = function () {
      document.documentElement.dataset.toneCreated = 'yes';
      return createOscillator.call(this);
    };
    window.AudioContext = new Proxy(nativeContext, {
      construct(target, args) {
        document.documentElement.dataset.audioCreated = 'yes';
        return Reflect.construct(target, args);
      },
    });
  });
  await page.goto('/');
  await expect(page.locator('html')).not.toHaveAttribute('data-audio-created');
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByLabel('Sound settings', { exact: true }).click();
  await expect(page.getByRole('switch', { name: 'Sound' })).toHaveAttribute(
    'aria-checked',
    'false',
  );
  await page.getByRole('switch', { name: 'Sound' }).click();
  await expect(page.locator('html')).toHaveAttribute(
    'data-audio-created',
    'yes',
  );
  await page.getByRole('button', { name: 'Step', exact: true }).click();
  await page.getByRole('button', { name: 'Step', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute(
    'data-tone-created',
    'yes',
  );
  await page.getByRole('slider', { name: 'Volume' }).press('End');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('html')).not.toHaveAttribute('data-audio-created');
  await page.getByLabel('Sound settings', { exact: true }).click();
  await expect(page.getByRole('switch', { name: 'Sound' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(page.getByRole('slider', { name: 'Volume' })).toHaveValue('100');
  await page.getByRole('switch', { name: 'Sound' }).click();
  await expect(page.getByRole('switch', { name: 'Sound' })).toHaveAttribute(
    'aria-checked',
    'false',
  );
});

test('supports keyboard focus, reduced motion, and axe checks in both themes', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Skip to playground' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
  await expect(page.getByRole('main')).toBeFocused();
  expect(
    await page
      .locator('.bar-fill')
      .first()
      .evaluate((bar) => getComputedStyle(bar).transitionDuration),
  ).toBe('0s');
  const dark = await new AxeBuilder({ page }).analyze();
  expect(dark.violations).toEqual([]);
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await page.getByLabel('Sound settings', { exact: true }).click();
  const light = await new AxeBuilder({ page }).analyze();
  expect(light.violations).toEqual([]);
});

for (const width of [360, 390, 768, 1024, 1440, 1920]) {
  test(`fits the workspace and controls at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Play', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Algorithm guide' }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    const plot = await page.locator('.plot-viewport').boundingBox();
    expect(plot && plot.width > 200 && plot.height > 200).toBeTruthy();
  });
}
