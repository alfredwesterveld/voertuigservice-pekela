import { chromium } from 'playwright';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:8788';
const failures = [];
const log = (msg) => console.log(msg);

const browser = await chromium.launch();

// ---------- Desktop ----------
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'nl-NL' });
  const page = await context.newPage();
  const consoleIssues = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') consoleIssues.push(`[${msg.type()}] ${msg.text()}`);
  });
  page.on('pageerror', (err) => consoleIssues.push(`pageerror: ${err.message}`));

  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });

  if (!(await page.locator('nav[aria-label="Hoofdnavigatie"]').isVisible())) failures.push('desktop: main nav is not visible');
  if (await page.locator('#menu-toggle').isVisible()) failures.push('desktop: mobile menu toggle is visible');

  const desktopNavLinks = await page.locator('nav[aria-label="Hoofdnavigatie"] a').count();
  if (desktopNavLinks !== 8) failures.push(`desktop: expected 8 nav links, got ${desktopNavLinks}`);

  const telLinks = await page.locator('a[href^="tel:"]').count();
  const mailLinks = await page.locator('a[href^="mailto:"]').count();
  if (telLinks < 3) failures.push(`desktop: expected several tel: links, got ${telLinks}`);
  if (mailLinks < 2) failures.push(`desktop: expected mailto: links, got ${mailLinks}`);

  // External links must be safe (noopener noreferrer).
  const unsafeExternal = await page.evaluate(() =>
    Array.from(document.querySelectorAll('a[target="_blank"]'))
      .filter((a) => !(a.getAttribute('rel') ?? '').includes('noopener'))
      .map((a) => a.getAttribute('href')),
  );
  if (unsafeExternal.length) failures.push(`desktop: target=_blank link without noopener: ${unsafeExternal.join(', ')}`);

  // First Tab focuses the skip link; Enter moves focus to main.
  await page.keyboard.press('Tab');
  const firstFocus = await page.evaluate(() => document.activeElement?.textContent?.trim());
  if (!firstFocus?.includes('Ga naar de inhoud')) failures.push(`desktop: first Tab focused "${firstFocus}" instead of skip link`);
  await page.keyboard.press('Enter');
  const hash = await page.evaluate(() => location.hash);
  if (hash !== '#main') failures.push(`desktop: skip link did not target #main (hash=${hash})`);

  // Scroll through the page: every lazy image must load and reveals must become visible.
  await page.evaluate(async () => {
    const step = Math.floor(window.innerHeight * 0.7);
    for (let y = 0; y <= document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    await new Promise((r) => setTimeout(r, 900));
  });
  const lazy = await page.evaluate(() => ({
    unloaded: Array.from(document.images).filter((i) => !i.complete || i.naturalWidth === 0).length,
    images: document.images.length,
    hiddenInView: Array.from(document.querySelectorAll('.reveal')).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.top < window.innerHeight && r.bottom > 0 && getComputedStyle(el).opacity === '0';
    }).length,
  }));
  if (lazy.unloaded) failures.push(`desktop: ${lazy.unloaded}/${lazy.images} images did not load after scrolling`);
  if (lazy.hiddenInView) failures.push(`desktop: ${lazy.hiddenInView} reveal elements stayed hidden`);
  if (consoleIssues.length) failures.push(`desktop console issues: ${consoleIssues.join(' | ')}`);
  log(`desktop: nav=${desktopNavLinks} tel=${telLinks} mailto=${mailLinks} images=${lazy.images} console=${consoleIssues.length}`);

  await context.close();
}

// ---------- Mobile ----------
{
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    locale: 'nl-NL',
  });
  const page = await context.newPage();
  const consoleIssues = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') consoleIssues.push(`[${msg.type()}] ${msg.text()}`);
  });
  page.on('pageerror', (err) => consoleIssues.push(`pageerror: ${err.message}`));

  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });

  if (await page.locator('#mobile-nav').isVisible()) failures.push('mobile: menu is open before tapping the toggle');
  await page.locator('#menu-toggle').click();
  if (!(await page.locator('#mobile-nav').isVisible())) failures.push('mobile: menu did not open');
  if ((await page.locator('#menu-toggle').getAttribute('aria-expanded')) !== 'true') failures.push('mobile: aria-expanded not true after opening');
  const mobileLinks = await page.locator('#mobile-nav a').count();
  if (mobileLinks !== 10) failures.push(`mobile: expected 10 links in mobile nav (8 routes + 2 CTAs), got ${mobileLinks}`);

  await page.keyboard.press('Escape');
  if (await page.locator('#mobile-nav').isVisible()) failures.push('mobile: Escape did not close the menu');
  if ((await page.locator('#menu-toggle').getAttribute('aria-expanded')) !== 'false') failures.push('mobile: aria-expanded not false after closing');

  await page.locator('#menu-toggle').click();
  await page.locator('#mobile-nav a[href="/contact/"]').click();
  await page.waitForURL('**/contact/');
  if ((await page.locator('h1').textContent())?.trim() !== 'Contact') failures.push('mobile: navigating from menu to /contact/ failed');

  // Sticky header after scrolling.
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.evaluate(() => window.scrollTo(0, 900));
  await page.waitForTimeout(250);
  const headerBox = await page.locator('header.sticky').boundingBox();
  if (!headerBox || Math.abs(headerBox.y) > 2) failures.push(`mobile: header is not sticky (y=${headerBox?.y})`);

  // Layout script (CSP-safe external bundle) must run and reveals must appear.
  const jsRan = await page.evaluate(() => document.documentElement.classList.contains('js'));
  if (!jsRan) failures.push('mobile: layout module script did not run');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(1000);
  const hiddenCount = await page.evaluate(
    () => Array.from(document.querySelectorAll('.reveal')).filter((el) => getComputedStyle(el).opacity === '0').length,
  );
  if (hiddenCount) failures.push(`mobile: ${hiddenCount} reveal elements stayed hidden after scrolling to the bottom`);

  // Anchor CTA from hero should scroll to #diensten.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator('a[href="#diensten"]').click();
  await page.waitForTimeout(900);
  const dienstenTop = await page.locator('#diensten').evaluate((el) => el.getBoundingClientRect().top);
  if (Math.abs(dienstenTop) > 160) failures.push(`mobile: "Bekijk onze diensten" did not scroll to #diensten (top=${dienstenTop})`);

  if (consoleIssues.length) failures.push(`mobile console issues: ${consoleIssues.join(' | ')}`);
  log(`mobile: menuLinks=${mobileLinks} headerY=${headerBox?.y} console=${consoleIssues.length}`);
  await context.close();
}

// ---------- Reduced motion ----------
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  const hidden = await page.evaluate(() => Array.from(document.querySelectorAll('.reveal')).filter((el) => getComputedStyle(el).opacity === '0').length);
  if (hidden) failures.push(`reduced-motion: ${hidden} reveal elements hidden`);
  log(`reduced-motion: hiddenReveals=${hidden}`);
  await context.close();
}

// ---------- JavaScript disabled ----------
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(`${BASE}/`, { waitUntil: 'load' });
  const hidden = await page.evaluate(() => Array.from(document.querySelectorAll('.reveal')).filter((el) => getComputedStyle(el).opacity === '0').length);
  const h1 = await page.locator('h1').textContent();
  if (hidden) failures.push(`no-js: ${hidden} reveal elements hidden without JavaScript`);
  if (!h1?.toLowerCase().includes('reparatie')) failures.push('no-js: h1 missing');
  log(`no-js: hiddenReveals=${hidden}`);
  await context.close();
}

await browser.close();

console.log(`\nInteraction failures: ${failures.length}`);
for (const failure of failures) console.log('  -', failure);
process.exitCode = failures.length ? 1 : 0;
