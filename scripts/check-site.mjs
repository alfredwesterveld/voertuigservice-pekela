// Crawl internal links, verify assets/downloads/redirects and print response headers for the security audit.
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:8788';

const pages = [
  '/',
  '/wat-doen-wij/',
  '/grote-beurt/',
  '/kleine-beurt/',
  '/banden/',
  '/banden/zomer-en-winterbanden/',
  '/apk/',
  '/ruitschade/',
  '/contact/',
];

const failures = [];
const seen = new Map();

async function check(url, { redirect = 'follow' } = {}) {
  const res = await fetch(url, { redirect });
  return { status: res.status, headers: res.headers, res };
}

for (const pagePath of pages) {
  const url = new URL(pagePath, BASE).toString();
  const res = await fetch(url);
  if (res.status !== 200) {
    failures.push(`${pagePath} → ${res.status}`);
    continue;
  }
  const html = await res.text();
  const refs = new Set();
  for (const m of html.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) refs.add(m[1]);
  for (const ref of refs) {
    if (seen.has(ref)) continue;
    const r = await fetch(new URL(ref, BASE).toString(), { redirect: 'follow' });
    seen.set(ref, r.status);
    if (r.status >= 400) failures.push(`${pagePath} references ${ref} → ${r.status}`);
  }
  console.log(`${pagePath.padEnd(36)} 200  (${refs.size} internal refs)`);
}

console.log('\nChecked internal URLs:', seen.size);
for (const [ref, status] of [...seen.entries()].sort()) {
  console.log(`  ${String(status)} ${ref}`);
}

// Old URLs should 301 to the new routes.
const redirects = [
  ['/index.html', '/'],
  ['/watdoenwij.html', '/wat-doen-wij/'],
  ['/grotebeurt.html', '/grote-beurt/'],
  ['/kleinebeurt.html', '/kleine-beurt/'],
  ['/banden.html', '/banden/'],
  ['/zomerwinterbanden.html', '/banden/zomer-en-winterbanden/'],
  ['/apk.html', '/apk/'],
  ['/ruitschade.html', '/ruitschade/'],
  ['/contact.html', '/contact/'],
];
console.log('\nRedirects:');
for (const [from, to] of redirects) {
  const r = await check(new URL(from, BASE).toString(), { redirect: 'manual' });
  const location = r.headers.get('location') ?? '';
  const ok = [301, 308].includes(r.status) && (location === to || location === new URL(to, BASE).toString());
  console.log(`  ${ok ? 'OK ' : 'FAIL'} ${from} → ${r.status} ${location}`);
  if (!ok) failures.push(`Redirect ${from} expected ${to}, got ${r.status} ${location}`);
}

// Handy header snapshots for the security audit.
console.log('\nHeaders (home):');
const home = await fetch(new URL('/', BASE).toString());
for (const name of [
  'content-security-policy',
  'strict-transport-security',
  'x-content-type-options',
  'x-frame-options',
  'referrer-policy',
  'permissions-policy',
  'cross-origin-opener-policy',
  'cross-origin-resource-policy',
  'cache-control',
]) {
  console.log(`  ${name}: ${home.headers.get(name) ?? '(missing)'}`);
  if (!home.headers.get(name)) failures.push(`Missing header ${name}`);
}

// HTML must not contain inline scripts/styles under the strict CSP.
const homeHtml = await home.text();
const inlineScripts = [...homeHtml.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>/g)];
const inlineStyles = [...homeHtml.matchAll(/<style\b/g)];
const styleAttrs = [...homeHtml.matchAll(/\sstyle="/g)];
console.log(`\nInline checks (home): inline scripts=${inlineScripts.length}, <style> blocks=${inlineStyles.length}, style="" attrs=${styleAttrs.length}`);
if (inlineScripts.length || inlineStyles.length || styleAttrs.length) failures.push('Inline script/style found in built HTML — CSP would block it');

console.log(`\nFailures: ${failures.length}`);
for (const f of failures) console.log('  -', f);
process.exitCode = failures.length ? 1 : 0;
