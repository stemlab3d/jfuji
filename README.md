# JFUJI English website

Static English website for JFUJI, built from the source site's company and product pages, 126 projects and 308 news articles. Other languages are deferred.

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

Set the optional `SITE_URL` build environment variable to the final HTTPS origin to generate canonical URLs and a sitemap. Open the deployment URL shown in Cloudflare Workers & Pages after a successful build.

## Build verification (no local server)

```sh
npm ci
npm run build
npm run check
npm run deploy:check
```

The last command is a Wrangler dry run; it does not publish. GitHub Actions performs these checks on pushes and pull requests. Cloudflare deployment runs independently through the linked repository.

All build inputs must be committed, including `public/_headers` and the content JSON files. A missing input causes `npm run build` to fail even if a developer's local copy builds successfully. Check the Node error above Wrangler's generic custom-build error for the missing filename.

## Content and implementation

- `scripts/build.mjs`: static HTML generator; only Node.js is needed.
- `public/`: styles, browser interactions, security headers and compressed images.
- `content/en.json`: English content imported from the original website.
- `content/editorial.en.json` and `content/product-editorial.en.json`: reviewed company and product copy.
- `content/news-titles.en.json`: reviewed titles for all 308 news articles.
- `content/source.json`: source text and source links for editorial traceability.

Historical article bodies include OCR-assisted machine translation and require further editorial review for publication-quality wording and technical terminology. Original photographs may contain incidental Chinese signage. One original article image was unavailable during migration. The inquiry form prepares an email draft; the visitor must send it using their email application.

Python migration scripts and ignored `reference/` caches are for content maintenance only. They are not executed during build or deployment, and Cloudflare does not need Python, OCR packages or translation models.
