import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:8788';
const OUT = process.env.SCREENSHOT_DIR ?? 'screenshots';

const routes = [
  { path: '/', slug: 'home' },
  { path: '/wat-doen-wij/', slug: 'wat-doen-wij' },
  { path: '/grote-beurt/', slug: 'grote-beurt' },
  { path: '/kleine-beurt/', slug: 'kleine-beurt' },
  { path: '/banden/', slug: 'banden' },
  { path: '/banden/zomer-en-winterbanden/', slug: 'zomer-en-winterbanden' },
  { path: '/apk/', slug: 'apk' },
  { path: '/ruitschade/', slug: 'ruitschade' },
  { path: '/contact/', slug: 'contact' },
  { path: '/404.html', slug: '404' },
];

const viewports = [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
];

const only = process.env.VIEWPORT ? viewports.filter((v) => v.name === process.env.VIEWPORT) : viewports;

await mkdir(OUT, { recursive: true });

const browser = await chromium.launch();
const report = [];

for (const vp of only) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
    locale: 'nl-NL',
  });

  for (const route of routes) {
    const page = await context.newPage();
    const consoleErrors = [];
    const pageErrors = [];
    const failedRequests = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error' || msg.type() === 'warning') {
        consoleErrors.push(`[${msg.type()}] ${msg.text()}`);
      }
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('requestfailed', (req) => failedRequests.push(`${req.method()} ${req.url()} ${req.failure()?.errorText ?? ''}`));

    const response = await page.goto(`${BASE}${route.path}`, { waitUntil: 'networkidle', timeout: 30000 });
    const status = response?.status() ?? 0;
    await page.evaluate(() => document.fonts.ready);

    // Walk the whole page so lazy-loaded images and scroll reveals are triggered before the screenshot.
    await page.evaluate(async () => {
      const step = Math.max(280, Math.floor(window.innerHeight * 0.75));
      for (let y = 0; y <= document.documentElement.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      window.scrollTo(0, 0);
      await new Promise((resolve) => setTimeout(resolve, 200));
      await Promise.all(
        Array.from(document.images).map((img) => (img.decode ? img.decode().catch(() => undefined) : Promise.resolve())),
      );
    });
    await page.waitForTimeout(250);

    const unloadedImages = await page.evaluate(() =>
      Array.from(document.images)
        .filter((img) => !img.complete || img.naturalWidth === 0)
        .map((img) => img.currentSrc || img.src),
    );

    const metrics = await page.evaluate(() => {
      const doc = document.documentElement;
      const overflowing = [];
      if (doc.scrollWidth > window.innerWidth + 1) {
        for (const el of Array.from(document.querySelectorAll('body *'))) {
          const rect = el.getBoundingClientRect();
          if (rect.width > 0 && (rect.right > window.innerWidth + 1 || rect.left < -1)) {
            const style = getComputedStyle(el);
            if (style.position === 'fixed') continue;
            overflowing.push({
              tag: el.tagName.toLowerCase(),
              cls: typeof el.className === 'string' ? el.className.slice(0, 80) : '',
              left: Math.round(rect.left),
              right: Math.round(rect.right),
            });
          }
        }
      }
      return {
        title: document.title,
        lang: doc.lang,
        h1: document.querySelector('h1')?.textContent?.trim().replace(/\s+/g, ' ') ?? null,
        scrollWidth: doc.scrollWidth,
        innerWidth: window.innerWidth,
        scrollHeight: doc.scrollHeight,
        overflowing: overflowing.slice(0, 8),
      };
    });

    const shotPath = path.join(OUT, `${route.slug}-${vp.name}.png`);
    await page.screenshot({ path: shotPath, fullPage: true });

    report.push({
      viewport: vp.name,
      route: route.path,
      status,
      screenshot: shotPath,
      consoleErrors,
      pageErrors,
      failedRequests,
      unloadedImages,
      ...metrics,
    });

    console.log(
      `${vp.name.padEnd(7)} ${String(status)} ${route.path.padEnd(36)} overflow=${metrics.scrollWidth > metrics.innerWidth + 1 ? 'YES' : 'no'} console=${consoleErrors.length + pageErrors.length} height=${metrics.scrollHeight}`,
    );
    await page.close();
  }

  await context.close();
}

await browser.close();
await writeFile(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));

const problems = report.filter(
  (r) =>
    r.status >= 400 ||
    r.consoleErrors.length ||
    r.pageErrors.length ||
    r.failedRequests.length ||
    r.unloadedImages.length ||
    r.scrollWidth > r.innerWidth + 1,
);
console.log(`\nPages checked: ${report.length}. With problems: ${problems.length}`);
for (const p of problems) {
  console.log(`\n[${p.viewport}] ${p.route} status=${p.status} overflow=${p.scrollWidth > p.innerWidth + 1}`);
  for (const e of [...p.consoleErrors, ...p.pageErrors, ...p.failedRequests, ...p.unloadedImages.map((u) => `unloaded image ${u}`)])
    console.log('  ', e);
  if (p.overflowing.length) console.log('  overflowing:', JSON.stringify(p.overflowing));
}
process.exitCode = problems.length ? 1 : 0;
