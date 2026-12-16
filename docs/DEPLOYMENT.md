# Deployen naar Cloudflare Workers

Deze site is een volledig statische build (`dist/`) die draait op **Cloudflare Workers Static Assets**. Er is geen Worker-script, geen database en geen serverruntime: Static Assets serveert de bestanden rechtstreeks vanaf het edge-netwerk. `public/_headers` en `public/_redirects` worden door Cloudflare uitgelezen en meegenomen in de upload.

## Snel deployen (cf CLI)

De site is gedeployed met de **Cloudflare CLI (`cf`)**:

```bash
cf auth login          # eenmalig; of gebruik CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID
bun run build
cf deploy ./dist       # of: bun run deploy (build + deploy)
```

`bun run deploy:dry-run` bouwt en controleert de upload zonder iets live te zetten.

- **`cloudflare.config.ts`** (in de root) is de cf-configuratie: Worker-naam `voertuigservice-pekela`, `compatibilityDate`, `htmlHandling: "auto-trailing-slash"` en `notFoundHandling: "404-page"`. Die laatste zorgt dat onbekende paden HTTP 404 met de eigen `404.html` teruggeven. Zonder dit bestand maakt `cf deploy ./dist` wel een assets-only Worker aan, maar valt het terug op een lege 404-response.
- **`cf deploy ./dist`** uploadt de bestaande Astro-build rechtstreeks (prebuilt static assets). De build zelf blijft gewone `astro build`; er is geen Cloudflare-adapter of Worker-runtime nodig.
- **`wrangler.jsonc`** blijft in de repo voor lokale pariteitstests met `wrangler dev` (dezelfde `_headers`/`_redirects`/404-afhandeling als productie).
- De Worker draait na de eerste deploy op `https://voertuigservice-pekela.alfredwesterveld.workers.dev` (zolang er geen eigen domein is gekoppeld).

## 1. Eenmalige koppeling met GitHub Actions

De workflow staat klaar als `docs/deploy-workflow.yml`. Activeer hem eenmalig (de GitHub-token waarmee de repo is aangemaakt mist de `workflow`-scope, dus GitHub weigert een push naar `.github/workflows/`):

```bash
gh auth refresh -h github.com -s workflow
mkdir -p .github/workflows
git mv docs/deploy-workflow.yml .github/workflows/deploy.yml
git commit -m "Enable CI & Cloudflare deploy workflow" && git push
```

Of maak `.github/workflows/deploy.yml` handmatig aan in de GitHub-webinterface en plak de inhoud van `docs/deploy-workflow.yml`.

Daarna draait de workflow bij elke push en pull request:

1. `bun install --frozen-lockfile`
2. `bun audit`
3. `bun run check`
4. `bun run build`
5. Alleen bij een push naar `main` én als beide secrets bestaan: `bunx cf deploy ./dist`.

Voeg in de GitHub-repository twee **Actions secrets** toe (Settings → Secrets and variables → Actions):

| Secret | Waarde |
|---|---|
| `CLOUDFLARE_API_TOKEN` | API-token met minimaal de rechten hieronder |
| `CLOUDFLARE_ACCOUNT_ID` | Je Cloudflare account ID (Workers & Pages-overzicht) |

**Minimale tokenrechten** (Cloudflare dashboard → My Profile → API Tokens → Create Token → Custom token):

- Account → Workers Scripts → Edit
- Account → Account Settings → Read (voor het uitlezen van het account)
- Gebruik bij voorkeur een token dat beperkt is tot dit ene account.
- Draai het token periodiek en verwijder het als het niet meer nodig is. Zet nooit een token in de repository of in `.env`-bestanden die gecommit worden.

Zonder secrets slaagt de workflow wel (check + build), maar wordt de deploy-stap overgeslagen. Lokaal deployen met een API-token kan ook:

```bash
export CLOUDFLARE_API_TOKEN=...
export CLOUDFLARE_ACCOUNT_ID=...
bun run deploy
```

## 2. Eigen domein koppelen (www.voertuigservice.nl)

1. Cloudflare dashboard → **Workers & Pages** → `voertuigservice-pekela` → **Settings → Domains & Routes → Add → Custom domain**.
2. Voeg `www.voertuigservice.nl` toe. Cloudflare maakt automatisch het DNS-record aan en regelt het TLS-certificaat.
3. Voeg eventueel ook het apex-domein `voertuigservice.nl` toe en laat dit doorverwijzen naar `www` (Redirect Rule of Bulk Redirect), zodat er één canonieke URL is. De site gebruikt `https://www.voertuigservice.nl` als `site` in `astro.config.mjs`, voor canonical URLs, sitemap en OG-tags.
4. **E-mail niet breken:** laat bestaande MX-, SPF-, DKIM- en DMARC-records staan. Verwijder alleen de oude website-records (A/AAAA/CNAME van de webhost) wanneer je gaat cut-overen. Verlaag vóór de migratie de TTL van die records.
5. Controleer na het koppelen:

```bash
curl -sI https://www.voertuigservice.nl/ | grep -iE 'HTTP/|content-security|strict-transport|x-frame|x-content-type|referrer-policy|permissions-policy|cache-control'
curl -sI http://www.voertuigservice.nl/apk.html   # verwacht: 301 → https://www.voertuigservice.nl/apk/
curl -sI https://www.voertuigservice.nl/downloads/grote-beurt-checklist.pdf
curl -s -o /dev/null -w '%{http_code}\n' https://www.voertuigservice.nl/bestaat-niet   # verwacht: 404
```

## 3. TLS, HSTS en domeinbeveiliging

De Worker stuurt zelf al HSTS, een strikte CSP en overige security headers (zie `public/_headers`). Zet daarnaast op zoneniveau aan (Cloudflare dashboard → het domein):

- **SSL/TLS → Overview:** encryption mode **Full (strict)** (alleen relevant als er ooit een origin komt; bij een Worker-custom-domain regelt Cloudflare het certificaat).
- **SSL/TLS → Edge Certificates:** **Always Use HTTPS** aan. **Automatic HTTPS Rewrites** aan.
- **HSTS:** de header `Strict-Transport-Security: max-age=31536000; includeSubDomains` zit al in `_headers`. Zet pas HSTS-preload aan als je zeker weet dat alle subdomeinen HTTPS ondersteunen; preload is lastig terug te draaien.
- **Security → WAF → Managed rules:** Cloudflare Managed Ruleset aan (bij voorkeur in eerste instantie in log/modus observeren en daarna blokkeren).
- **Security → Bots:** Bot Fight Mode aan (gratis). Voor een statische site zonder formulieren is dit meestal voldoende.
- **DDoS:** staat automatisch aan op Cloudflare.
- **Rate limiting / Turnstile:** niet nodig zolang er geen formulieren, login of API zijn. Voeg die niet toe zonder ook server-side validatie en botbescherming te regelen.

> Deze zone-instellingen kunnen niet vanuit de repository worden beheerd zonder een zone-scoped API-token; doe ze via het dashboard of via een aparte IaC-configuratie.

## 4. Security headers en CSP

`public/_headers` wordt bij de build naar `dist/_headers` gekopieerd en door Workers Static Assets op elke response toegepast:

- **Content-Security-Policy:** alles alleen van de eigen origin (`default-src 'self'`), geen inline scripts/styles, geen frames, geen objecten. Fonts, afbeeldingen en styles komen uitsluitend vanaf de eigen site.
- **Strict-Transport-Security:** 1 jaar, inclusief subdomeinen (geen preload).
- **X-Content-Type-Options: nosniff**, **X-Frame-Options: DENY**, **Referrer-Policy: strict-origin-when-cross-origin**, **Permissions-Policy** (camera, microfoon, locatie, betalingen enz. uit), **Cross-Origin-Opener-Policy: same-origin**, **Cross-Origin-Resource-Policy: same-origin**.
- **Caching:** `/_astro/*` (content-hashed) één jaar immutable; HTML houdt de Cloudflare-standaard `must-revalidate`; `/downloads/*` 24 uur.

**Belangrijk bij toekomstige wijzigingen:** de CSP staat geen inline `<script>`, `<style>` of `style="..."` toe. Daarom staan in `astro.config.mjs`:

- `build.inlineStylesheets: 'never'` (CSS blijft een extern bestand);
- `vite.build.assetsInlineLimit: 0` (kleine scripts worden niet inline in de HTML gezet).

Gebruik in Astro-componenten gewone `<script>`-blokken (Astro bundelt die naar `/_astro/*.js`) en geen `is:inline`. Voeg geen externe fonts, analytics, trackers of iframes toe zonder de CSP en de privacy-afweging bij te werken. `bun run test:site` controleert op inline scripts/styles en op de aanwezigheid van alle headers.

## 5. Redirects en oude URL's

`public/_redirects` zet de oude WebPlus-URL's permanent (301) om naar de nieuwe routes:

| Oud | Nieuw |
|---|---|
| `/index.html` | `/` |
| `/watdoenwij.html` | `/wat-doen-wij/` |
| `/grotebeurt.html` | `/grote-beurt/` |
| `/kleinebeurt.html` | `/kleine-beurt/` |
| `/banden.html` | `/banden/` |
| `/zomerwinterbanden.html` | `/banden/zomer-en-winterbanden/` |
| `/apk.html` | `/apk/` |
| `/ruitschade.html` | `/ruitschade/` |
| `/contact.html` | `/contact/` |

Onbekende paden krijgen `404.html` met HTTP-status 404 dankzij `notFoundHandling: "404-page"` in `cloudflare.config.ts` (en `wrangler.jsonc` voor lokale dev).

## 6. Rollback en controle

Een eerdere versie terugzetten gaat via het Cloudflare dashboard (Workers & Pages → `voertuigservice-pekela` → Deployments → gewenste versie → Rollback). Op de command line kun je de huidige versies en deployments bekijken met `cf workers versions list` en `cf workers deployments list` en een specifieke versie opnieuw deployen met `cf workers versions deploy <version-id>` (zie `cf workers versions --help`).

Na elke deploy lokaal of in CI controleren:

```bash
bun run verify            # astro check + build
bun run deploy:dry-run    # bouwt en toont wat cf zou uploaden
```

En lokaal met dezelfde headers/redirects als productie:

```bash
bun run build
bunx wrangler dev --port 8788 --ip 127.0.0.1 --local
# in een tweede terminal:
bun run test:site
bun run test:interactions
bun run screenshots
```

Of rechtstreeks tegen de live workers.dev-omgeving:

```bash
BASE_URL=https://voertuigservice-pekela.alfredwesterveld.workers.dev bun run test:site
BASE_URL=https://voertuigservice-pekela.alfredwesterveld.workers.dev bun run test:interactions
```
