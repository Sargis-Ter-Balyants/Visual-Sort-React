import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { mkdir } from 'node:fs/promises';

const url = process.argv[2] ?? 'http://127.0.0.1:4173/';
const screenshots = new URL('../docs/screenshots/', import.meta.url);
const asset = fileURLToPath(
  new URL('../public/social-preview.png', import.meta.url),
);
const relative = (name) => fileURLToPath(new URL(name, screenshots));
const browser = await chromium.launch();
await mkdir(screenshots, { recursive: true });

try {
  const desktop = await browser.newPage({
    viewport: { width: 1440, height: 970 },
    reducedMotion: 'reduce',
  });
  await desktop.goto(url);
  await desktop.getByRole('heading', { level: 1 }).waitFor();
  await desktop.screenshot({
    path: relative('desktop-dark.png'),
    fullPage: true,
  });

  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  await mobile.goto(url);
  await mobile.getByRole('heading', { level: 1 }).waitFor();
  await mobile.screenshot({
    path: relative('mobile-dark.png'),
    fullPage: true,
  });
  await mobile.close();

  await desktop.getByRole('button', { name: 'Switch to light theme' }).click();
  await desktop
    .getByRole('combobox', { name: 'Algorithm', exact: true })
    .selectOption('quick');
  await desktop.getByRole('button', { name: 'Pseudocode' }).click();
  for (let i = 0; i < 5; i++)
    await desktop.getByRole('button', { name: 'Step', exact: true }).click();
  await desktop.screenshot({
    path: relative('desktop-light-step.png'),
    fullPage: true,
  });

  await desktop.setViewportSize({ width: 1200, height: 630 });
  const heights = [27, 71, 40, 91, 54, 114, 78, 137, 96, 155, 119, 184];
  await desktop.setContent(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Visual Sort social preview</title>
    <style>
      * { box-sizing: border-box; }
      body { margin: 0; padding: 65px 76px; font: 22px system-ui, sans-serif; color: #f2f3fa; background: #0d1018; }
      header { display: flex; align-items: center; gap: 14px; font-weight: 720; }
      h1 { margin: 32px 0 12px; font-size: 63px; letter-spacing: -3.5px; line-height: 1.05; }
      h1 span { color: #a99eff; }
      p { margin: 0; color: #b6bdd0; }
      .plot { margin-top: 39px; height: 225px; border: 1px solid #292f40; border-radius: 14px; background: #141923;
        padding: 19px 22px; display: flex; align-items: end; gap: 9px; }
      .bar { flex: 1; background: #8073ee; border-radius: 5px 5px 0 0; }
      .bar:nth-last-child(3) { background: #f1bc73; }
      .bar:last-child { background: #51c8a9; }
    </style></head><body>
    <header><img src="${new URL('logo.svg', url).href}" width="39" height="39" alt="">Visual Sort</header>
    <h1>Sorting Algorithm <span>Playground</span></h1>
    <p>Explore 15 sorting algorithms, one step at a time.</p>
    <div class="plot" aria-hidden="true">${heights.map((height) => `<div class="bar" style="height:${height}px"></div>`).join('')}</div>
    </body></html>`);
  await desktop.locator('img').evaluate((image) => image.decode());
  await desktop.screenshot({ path: asset });
} finally {
  await browser.close();
}
