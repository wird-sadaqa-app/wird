# Source for https://wird-sadaqa-app.github.io/wird/

This folder holds the source the live app is built from. The leading underscore keeps
GitHub Pages' Jekyll build from publishing it, so nothing in here is served on the site.

## What is here

- `src/` - the React app: `App.tsx`, `sections/` (Quran, Hadith, Tasbih, Adhkar),
  `data/` (quran, adhkar, extras), `lib/`, `fonts/`, `photos/`, `style.css`.
- `shim/kit.tsx` - a small stand-in for the `@instinct/files` component kit the app was
  first written against. `build-pwa.mjs` aliases that import to this file.
- `pwa-src/` - the four icons copied into the build.
- `build-pwa.mjs` - the whole build: esbuild bundles `src/main.tsx` into `app.js` and
  `app.css`, then writes `index.html`, `manifest.webmanifest` and `sw.js` into `pwa/`.
- `package.json` - React plus esbuild.

## المصحف - removed from the app (December 2026)

- The «المصحف» printed-page section was removed from the app on 8 December 2026 at the
  owner's request («امسح قسم المصحف»). The tab, `src/sections/MushafPages.tsx`,
  `src/data/mushaf.ts` and the page cache in `sw.js` are gone, and the 569 page images
  that used to sit in `mushaf/` at the repository root were deleted, so the site is back
  to the shell only.
- `Holy-Quran-Mushaf.pdf` and `build-mushaf.py` are kept on purpose so the section can be
  rebuilt if she ever wants it back. Neither is published.
- `python3 build-mushaf.py --from 1 --to 569` renders any page that is missing into
  `../mushaf/` (needs PyMuPDF and Pillow built with AVIF); `python3 build-mushaf.py --toc`
  prints the surah -> first-page table that `src/data/mushaf.ts` was written from. Both
  are kept in step with the PDF, so a restore means re-adding that data file, the section
  component, the tab and route in `src/App.tsx`, the `.ms-*` styles, the page cache branch
  in the service worker, and the images.
- The service worker no longer keeps a separate page cache; the shell cache name is
  bumped on every release, and the old `wird-mushaf-pages-v1` cache is deleted the first
  time a phone activates the new worker.

## Build

    npm install
    node build-pwa.mjs

Output lands in `pwa/`: `index.html`, `app.js`, `app.css`, `sw.js`,
`manifest.webmanifest` and the four icons. Those nine files are the whole site root.
Copy `pwa/*` to the repository root to publish.

A rebuild with a different esbuild version can differ by a few bytes from the bundle
that is live today (`app.js` was 4,670,109 bytes at the last release). Compare what the
page does, not the exact byte count, unless you are re-uploading an unchanged build.

## Release checklist

1. Bump the cache name in `sw.js`. It is written by the template at the end of
   `build-pwa.mjs` (`const V='wird-v2'`). Change it to `wird-v3`, `wird-v4`, and so on
   for every release. Without a bump the service worker keeps serving the old bundle to
   phones that already installed the app.
2. Copy `pwa/*` to the repository root, commit, push to `main`.
3. GitHub Pages rebuilds by itself. Check that the build finished in the repository's
   Pages settings or Actions tab.
4. Check the live `https://wird-sadaqa-app.github.io/wird/app.js` is the same size as the
   local file. Uploading through the GitHub web interface has corrupted this large file
   before; pushing with git has not.
5. Open the live site at phone width and check the sections render and the layout does
   not overflow.
6. The reader needs one reload after an update; an installed icon picks the new version
   up the next time it opens.

## Publishing

- Branch `main`, served by GitHub Pages from the repository root.
- Push with git over HTTPS using your own credentials. Do not commit credentials,
  tokens or personal details to this repository.

## Content notes worth keeping

- Quran audio is per-ayah from everyayah.com, with several reciters. The ayah-1 files do
  not include the basmala, so the app plays 001001 first; 9:1 and 1:1 are special-cased.
- Narrator biographies come from Arabic Wikipedia REST summaries. The explanations are
  taken from al-Wafi (turath.io/book/1020700) through OCR, so they are machine-extracted
  and should stay labelled with their source in the app.
- "Read aloud" for hadith uses the phone's own speech synthesis. There is no recorded
  hadith audio, and it cannot be checked on a headless browser, which has no voices.
- Audio needs internet. Reading, tasbih and adhkar are cached by the service worker and
  work offline. The service worker only caches same-origin GETs.
- Progress and the red/yellow ayah marks are kept in localStorage, so they belong to the
  origin that served the app. The browser copy and the installed icon share them only if
  they share the origin.
