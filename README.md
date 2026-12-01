# JFUJI multilingual website

Static website for JFUJI, built from the source site's company and product pages, 126 projects and 308 news articles. Every language contains 497 pages plus a localized 404 document (2,982 content pages in total).

| Language | URL prefix |
| --- | --- |
| English (default) | `/` |
| Русский | `/ru/` |
| Español | `/es/` |
| Français | `/fr/` |
| العربية (right to left) | `/ar/` |
| Bahasa Indonesia | `/id/` |

The language selector opens the corresponding page in the chosen language. Search, project/news filters, pagination, hero controls and inquiry drafts use the active language. Arabic uses RTL layout with LTR telephone numbers and email addresses. All pages are static and readable without a runtime translation service.

Live website: https://jfuji.martindpliu.workers.dev/

## Cloudflare deployment

This repository is connected to the Cloudflare Worker **jfuji** through Workers Builds. Push to `main` to trigger deployment in Cloudflare:

```text
git push origin main
```

Cloudflare settings:

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Root directory | Repository root |
| Node version | `22` |
| Build command | `npm run build` (optional; Wrangler also builds automatically) |
| Deploy command | `npx wrangler deploy` |
| Worker name | `jfuji` |

Wrangler's custom build runs `npm run build` before uploading `./dist`. Do not commit `dist` or point `assets.directory` at the source directory. This uses Workers Static Assets; it is not a `wrangler pages deploy` workflow.

`content/site.json` defines the production HTTPS origin. Override it with the optional `SITE_URL` build environment variable when using a custom domain. Builds generate localized canonical URLs, six hreflang alternatives plus x-default, and a sitemap. Open the deployment URL shown in Cloudflare Workers & Pages after a successful build.

## Build verification (no local server)

```sh
npm ci
npm run build
npm run check
npm test
npm run deploy:check
```

The last command is a Wrangler dry run; it does not publish. Tests exercise all six languages' menus, hero links, search, filters, pagination, inquiry validation, drafts and clipboard fallback using a DOM emulator without starting a local server. Static checks validate every generated page, link, image, language selector, RTL declaration, canonical URL, hreflang target, runtime placeholder and asset size/count. GitHub Actions performs these checks on pushes and pull requests. Cloudflare deployment runs independently through the linked repository.

All build inputs must be committed, including `public/_headers` and the content JSON files. A missing input causes `npm run build` to fail even if a developer's local copy builds successfully. Check the Node error above Wrangler's generic custom-build error for the missing filename.

## Content and implementation

- `scripts/build.mjs`: static HTML generator; only Node.js is needed.
- `scripts/localize.mjs`: builds five translated copies and locale-specific search/runtime data.
- `scripts/locales.mjs`: locale configuration and interactive message keys.
- `public/`: styles, browser interactions, security headers and compressed images.
- `content/en.json`: English content imported from the original website.
- `content/editorial.en.json` and `content/product-editorial.en.json`: reviewed company and product copy.
- `content/news-titles.en.json`: reviewed titles for all 308 news articles.
- `content/source.json`: source text and source links for editorial traceability.
- `content/locales/{ru,es,fr,ar,id}.json`: complete committed translation dictionaries.
- `content/locales/reviewed.json`: reviewed navigation, product names, hero copy and interactive messages; columns are English, Russian, Spanish, French, Arabic and Indonesian.
- `content/locales/reviewed.ar.json`: additional reviewed Arabic news titles; language-specific reviewed dictionaries override general translations.

After editing English content, run `node scripts/build.mjs --extract-translations` to refresh `content/locales/source.en.json`. Supply translations for new keys in all five dictionaries, then run the normal build and checks. Missing translations fail the build instead of silently falling back to English. The optional `scripts/translate-locales.py` can generate draft translations using offline Argos models; its Python dependencies and models are for editorial maintenance only. Reviewed entries always take precedence.

Historical article bodies include OCR-assisted machine translation. The five additional languages use offline machine translation with reviewed navigation, product names and core UI; archive prose and proper names still benefit from native-speaker editorial review. Original photographs may contain incidental Chinese signage. One original article image was unavailable during migration. The inquiry form prepares an email draft; the visitor must send it using their email application.

Only images referenced by generated pages are uploaded. All six languages share the same media, CSS and app script, avoiding six duplicate image bundles.

Python migration scripts and ignored `reference/` caches are for content maintenance only. They are not executed during build or deployment, and Cloudflare does not need Python, OCR packages or translation models.
