import { chromium } from '@playwright/test';
import { performance } from 'node:perf_hooks';

const [modernUrl = 'http://127.0.0.1:4173/', legacyUrl] = process.argv.slice(2);
const browser = await chromium.launch();

async function profile(url, legacy, fixture) {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: 'reduce',
  });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (entry) => {
    if (entry.type() === 'error') errors.push(entry.text());
  });

  try {
    await page.addInitScript(() => {
      let seed = 2891312;
      Math.random = () =>
        (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
      window.audioFetches = 0;
      const fetchImpl = window.fetch;
      window.fetch = (...args) => {
        if (String(args[0]).includes('.mp3')) window.audioFetches++;
        return fetchImpl(...args);
      };
    });
    await page.goto(url, { waitUntil: 'networkidle' });
    if (legacy) {
      await page.locator('.visual_array_item').first().waitFor();
      await page.locator('#array_range').press('End');
      await page.locator('#sorting_speed').press('End');
      await page.waitForFunction(
        () => document.querySelectorAll('.visual_array_item').length === 400,
      );
      fixture = await page
        .locator('.visual_array_item')
        .evaluateAll((bars) =>
          bars.map((bar) =>
            Math.round((Number.parseFloat(bar.style.height) * 201) / 90),
          ),
        );
    } else {
      await page.getByLabel('Dataset preset').selectOption('custom');
      await page.getByLabel('Custom values').fill(fixture.join(', '));
      await page.getByRole('button', { name: 'Apply values' }).click();
      await page.getByLabel('Playback speed').press('End');
    }

    await page.evaluate((legacy) => {
      const plot = document.querySelector(
        legacy ? '#sorting_array_container' : '.plot-bars',
      );
      const stats = { mutations: 0, batches: 0, gaps: [], longTasks: [] };
      const observer = new MutationObserver((records) => {
        stats.mutations += records.length;
        stats.batches++;
      });
      observer.observe(plot, { attributes: true, subtree: true });
      const longTasks = new PerformanceObserver((list) =>
        stats.longTasks.push(
          ...list.getEntries().map((entry) => entry.duration),
        ),
      );
      longTasks.observe({ entryTypes: ['longtask'] });
      let previous = performance.now();
      let id;
      const tick = (now) => {
        if (now >= previous) stats.gaps.push(now - previous);
        previous = now;
        id = requestAnimationFrame(tick);
      };
      id = requestAnimationFrame(tick);
      window.finishProfile = () => {
        observer.disconnect();
        longTasks.disconnect();
        cancelAnimationFrame(id);
        return { ...stats, audioFetches: window.audioFetches };
      };
    }, legacy);

    const started = performance.now();
    if (legacy) {
      await page.locator('#start_sort').click();
      // The original uses a timer for every visual phase and does not report operation counts.
      await page.waitForTimeout(5000);
    } else {
      await page.getByRole('button', { name: 'Play', exact: true }).click();
      await page
        .getByRole('region', { name: 'Visualization' })
        .getByText('Completed', { exact: true })
        .waitFor({ timeout: 10000 });
    }
    const wallMs = Math.round(performance.now() - started);
    const completed =
      !legacy || (await page.locator('#start_sort').innerText()) === 'Sort!';
    const { gaps, ...data } = await page.evaluate(() => window.finishProfile());
    gaps.sort((a, b) => a - b);
    return {
      fixture,
      measurement: {
        wallMs,
        completed,
        samples: gaps.length,
        frameP95Ms: Math.round(gaps[Math.floor(gaps.length * 0.95)] * 10) / 10,
        largestFrameMs: Math.round(gaps.at(-1) * 10) / 10,
        ...data,
        errors: [...new Set(errors)],
        statistics: legacy
          ? undefined
          : await page
              .getByRole('region', { name: 'Live statistics' })
              .innerText(),
      },
    };
  } finally {
    await page.close();
  }
}

try {
  const legacy = legacyUrl ? await profile(legacyUrl, true) : undefined;
  const fixture =
    legacy?.fixture ?? Array.from({ length: 400 }, (_, i) => 400 - i);
  const modern = await profile(modernUrl, false, fixture);
  console.log(
    JSON.stringify(
      {
        chromium: browser.version(),
        legacy: legacy?.measurement,
        modern: modern.measurement,
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
