# Voertuigservice Pekela — moderne website

Moderne, snelle en toegankelijke heraanmaak van [voertuigservice.nl](http://www.voertuigservice.nl/): de onafhankelijke garage in Oude Pekela voor reparatie en onderhoud van alle merken voertuigen.

Gebouwd als volledig statische site met **Astro 7**, **Tailwind CSS 4** en **TypeScript**, gedeployed op **Cloudflare Workers Static Assets** met de **Cloudflare CLI (`cf`)**.

**Live (workers.dev):** https://voertuigservice-pekela.alfredwesterveld.workers.dev

## Wat zit erin

- **9 pagina's** in het Nederlands, met dezelfde scope en tone-of-voice als de oude site:
  - `/` — home
  - `/wat-doen-wij/` — alle werkzaamheden en voertuigtypes
  - `/grote-beurt/` — grote beurt + checklist-pdf
  - `/kleine-beurt/` — kleine beurt + checklist-pdf
  - `/banden/` — banden, merken en voorraad
  - `/banden/zomer-en-winterbanden/` — zomer-, winter- en all-weather banden
  - `/apk/` — uitleg APK met bronvermelding RDW
  - `/ruitschade/` — glasschade, ster-reparatie en bemiddeling
  - `/contact/` — telefoon, mobiel, e-mail, adres, route en Facebook
  - plus een eigen `404`-pagina
- **Modern design:** editorial-automotive uitstraling met carbon black, warm off-white en signaalrood; Barlow Condensed (display) + Inter (body), beide self-hosted via Fontsource; het checkered-flag woordmerk is opnieuw opgebouwd als inline SVG; subtiele scroll-reveals die `prefers-reduced-motion` respecteren.
- **Lokale fotografie:** hoogwaardige, rechtenvrije Unsplash-foto's (lokaal opgeslagen en door Astro naar responsive WebP geoptimaliseerd). Geen externe image-hosts of hotlinks.
- **Toegankelijk:** semantische landmarks, skip-link, zichtbare focus-states, toetsenbordbedienbaar mobiel menu (Escape sluit), WCAG AA-contrast, `lang="nl"`.
- **SEO:** unieke title/description per pagina, canonical URLs, Open Graph/Twitter-tags, sitemap, `robots.txt`, `site.webmanifest` en JSON-LD (`AutoRepair`) met alleen geverifieerde gegevens.
- **Oude URL's:** 301-redirects van alle oude `.html`-paden via `public/_redirects`.
- **Checklists:** de originele pdf's (`grote beurt.pdf`, `kleine beurt.pdf`) staan onder `public/downloads/` en zijn gecontroleerd op embedded scripts/acties (geen gevonden).
- **Geen verzonnen feiten:** geen openingstijden, prijzen, reviews, garanties of KvK-gegevens toegevoegd; alle inhoud is gebaseerd op de oude site.
- **Privacy & security by design:** geen cookies, analytics, trackers, formulieren, iframes of third-party requests. Strikte CSP en overige security headers via `public/_headers`; volledige uitleg in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Stack

| Onderdeel | Keuze |
|---|---|
| Framework | Astro 7 (static output) |
| Styling | Tailwind CSS 4 via `@tailwindcss/vite` |
| Iconen | `astro-icon` + Lucide (build-time inline SVG, geen client-JS) |
| Fonts | Fontsource: Barlow Condensed 600/700/800 + 800 italic, Inter Variable |
| Beeld | `astro:assets` → responsive WebP |
| Package manager | Bun 1.4.x |
| Hosting | Cloudflare Workers Static Assets via `cf` CLI 1.1 (Wrangler voor lokale dev) |
| Tests | Playwright (screenshots + interacties), Lighthouse CLI, Node-scripts |

## Vereisten

- **Node.js ≥ 22.23.4** (Astro 7 vereist dit; de build is getest met Node 26.15.0)
- **Bun 1.4.x**
- Optioneel voor screenshots/tests: Playwright Chromium (`bunx playwright install chromium`)

## Lokaal draaien

```bash
bun install
bun run dev          # Astro dev-server op http://localhost:4321
bun run check        # astro check (types/templates)
bun run build        # productiebuild naar dist/
bun run preview      # voorbeeld van de build (zonder Cloudflare-headers)
```

Voor een lokale omgeving die **exact** de Cloudflare-headers, redirects en 404-afhandeling gebruikt:

```bash
bun run build
bunx wrangler dev --port 8788 --ip 127.0.0.1 --local
```

### Verificatie

Start eerst de wrangler-devserver hierboven (of zet `BASE_URL` naar een draaiende omgeving) en run in een tweede terminal:

```bash
bun run test:site           # crawl: interne links, assets, pdf's, redirects, headers, inline-check
bun run test:interactions   # desktop/mobile menu, skip-link, sticky header, lazy images, reduced-motion, no-JS
bun run screenshots         # 30 full-page screenshots (390 / 768 / 1440) + rapport in screenshots/
```

`scripts/screenshots.mjs` scrollt elke pagina af zodat lazy images en reveals geladen zijn, controleert op horizontale overflow, console-errors en niet-geladen afbeeldingen, en schrijft `screenshots/report.json`.

Lighthouse (met lokale Chromium):

```bash
CHROME_PATH=/pad/naar/chrome bunx lighthouse http://127.0.0.1:8788/ \
  --only-categories=performance,accessibility,best-practices,seo \
  --chrome-flags="--headless=new --no-sandbox"
```

## Projectstructuur

```text
.
├── public/
│   ├── _headers                 # CSP, HSTS, overige security headers + caching
│   ├── _redirects               # 301's vanaf oude .html-URL's
│   ├── downloads/               # checklist-pdf's
│   ├── favicon.svg, apple-touch-icon.png, og-image.jpg, site.webmanifest
│   └── robots.txt
├── scripts/
│   ├── check-site.mjs           # crawl + redirect/header-audit
│   ├── check-interactions.mjs   # Playwright interactietests
│   └── screenshots.mjs          # responsive screenshots + overflow/console-audit
├── src/
│   ├── assets/images/           # lokale foto's (bronmateriaal)
│   ├── components/              # Header, Footer, Logo, PageHero, CtaBand, PdfChecklist
│   ├── data/site.ts             # NAP-gegevens, navigatie, diensten
│   ├── layouts/BaseLayout.astro # <head>, meta, JSON-LD, fonts, scripts
│   ├── pages/                   # alle routes
│   └── styles/global.css        # Tailwind-thema, component-classes, reveal-CSS
├── docs/DEPLOYMENT.md           # Cloudflare-deploy, custom domain, security-checklist
├── docs/deploy-workflow.yml     # GitHub Actions workflow (CI + deploy); nog te activeren
├── astro.config.mjs
├── cloudflare.config.ts         # cf-config: Worker-naam, 404-afhandeling, trailing slashes
├── wrangler.jsonc               # lokale dev-pariteit (wrangler dev)
└── .github/dependabot.yml       # wekelijkse dependency- en Actions-updates
```

## Deployen

De site draait op **Cloudflare Workers Static Assets** en wordt gedeployed met de **Cloudflare CLI (`cf`)**. `cloudflare.config.ts` bevat de Worker-configuratie (naam `voertuigservice-pekela`, `notFoundHandling: "404-page"`); `cf deploy ./dist` uploadt de Astro-build rechtstreeks.

```bash
cf auth login            # eenmalig, of gebruik CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID
bun run deploy           # astro build + cf deploy ./dist
bun run deploy:dry-run   # bouwen en tonen wat geüpload zou worden
```

> **Workflow nog activeren:** de workflow staat klaar als [`docs/deploy-workflow.yml`](docs/deploy-workflow.yml). De GitHub-token waarmee deze repo is aangemaakt mist de `workflow`-scope, waardoor GitHub een push van `.github/workflows/*` weigert. Activeer hem eenmalig met:
>
> ```bash
> gh auth refresh -h github.com -s workflow
> mkdir -p .github/workflows
> git mv docs/deploy-workflow.yml .github/workflows/deploy.yml
> git commit -m "Enable CI & Cloudflare deploy workflow" && git push
> ```
>
> Of maak in de GitHub-webinterface `.github/workflows/deploy.yml` aan en plak de inhoud van `docs/deploy-workflow.yml`.

1. Maak in de GitHub-repo twee Actions secrets aan:
   - `CLOUDFLARE_API_TOKEN` — API-token met *Account → Workers Scripts → Edit* (en *Account Settings → Read*)
   - `CLOUDFLARE_ACCOUNT_ID`
2. Push naar `main`. De workflow draait `bun install --frozen-lockfile`, `bun audit`, `bun run check`, `bun run build` en deployt daarna met `bunx cf deploy ./dist`.
3. Zonder secrets slaagt de workflow wel, maar wordt alleen gebouwd en niet gedeployd.
4. Handmatig deployen kan altijd: `bun run deploy` (vraagt om `cf auth login` of gebruikt `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID`).

Koppel daarna het eigen domein, TLS, HSTS en WAF in Cloudflare volgens [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). De site gebruikt `https://www.voertuigservice.nl` als canonieke URL voor sitemap/canonical/OG.

## Inhoud, bronnen en credits

### Bedrijfsgegevens (overgenomen van de oude site)

- **Adres:** Aa-stroom 20a, 9665 SK Oude Pekela
- **Telefoon:** 0597-676264 · **B.g.g.:** 06-24937653
- **E-mail:** info@voertuigservice.nl
- **Facebook:** https://nl-nl.facebook.com/Voertuigservice/

### Fotografie

Alle foto's zijn illustratieve stockfoto's van [Unsplash](https://unsplash.com) onder de [Unsplash License](https://unsplash.com/license) (gratis commercieel gebruik, geen attributie vereist; credits hieronder zijn voor de volledigheid). Het zijn **geen foto's van het eigen bedrijfspand of eigen werkplaats**; vervang ze gerust door eigen fotografie.

| Bestand | Unsplash-bron |
|---|---|
| `src/assets/images/hero-garage.jpg` | https://images.unsplash.com/photo-1492144534655-ae79c964c9d7 |
| `src/assets/images/workshop-mechanic.jpg` | https://images.unsplash.com/photo-1625047509248-ec889cbff17f |
| `src/assets/images/hands-wrench.jpg` | https://images.unsplash.com/photo-1619642751034-765dfdf7c58e |
| `src/assets/images/oil-change.jpg` | https://images.unsplash.com/photo-1487754180451-c456f719a1fc |
| `src/assets/images/tires-stack.jpg` | https://images.unsplash.com/photo-1578844251758-2f71da64c96f |
| `src/assets/images/garage-mechanic.jpg` | https://images.unsplash.com/photo-1615906655593-ad0386982a0f |

### Overige bronnen

- **Logo:** opnieuw opgebouwd als SVG/CSS op basis van het originele checkered-flag woordmerk.
- **Checklists:** `public/downloads/grote-beurt-checklist.pdf` en `kleine-beurt-checklist.pdf` zijn de originele pdf's van voertuigservice.nl.
- **Inhoud:** overgenomen en redactioneel bijgeschaafd vanaf de oorspronkelijke website (© Voertuigservice Pekela). Bronvermeldingen op de APK- en bandenpagina's (RDW, vredesstein.nl) zijn behouden.
- **Iconen:** [Lucide](https://lucide.dev) via `@iconify-json/lucide` (ISC-licentie).
- **Fonts:** Barlow Condensed en Inter via Fontsource (SIL Open Font License).

## Beveiliging in het kort

- Strikte `Content-Security-Policy` zonder `unsafe-inline`: `script-src 'self'`, `style-src 'self'`, `font-src 'self'`, `img-src 'self' data:`, `frame-ancestors 'none'`.
- HSTS (1 jaar, inclusief subdomeinen), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, COOP en CORP.
- Geen formulieren, geen backend, geen third-party requests, geen cookies.
- Externe links openen met `rel="noopener noreferrer"`; kaart en Facebook zijn gewone links (geen iframe).
- Dependencies: lockfile gecommit, `bun audit` in CI (0 kwetsbaarheden), Dependabot voor Bun en GitHub Actions, GitHub Actions gepind op commit-SHA's, minimale `permissions: contents: read`, secrets alleen op pushes naar `main`.
- `.env`, `.dev.vars`, `.wrangler/` en testoutput zijn gitignored.
