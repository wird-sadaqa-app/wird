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
3. GitHub Pages rebuilds by itself (legacy build, branch `main`, path `/`, HTTPS
   enforced). Check it finished:
   https://api.github.com/repos/wird-sadaqa-app/wird/pages should show `"status": "built"`.
4. Check the live `https://wird-sadaqa-app.github.io/wird/app.js` is the same size as the
   local file. Uploading through the GitHub web interface has corrupted this large file
   before; pushing with git has not.
5. Open the live site at phone width and check the sections render and the layout does
   not overflow.
6. The reader needs one reload after an update; an installed icon picks the new version
   up the next time it opens.

## Push access

- Repository: `github.com/wird-sadaqa-app/wird`, branch `main`, public.
- Push over HTTPS with a classic personal access token that has `repo` scope:

      git push https://x-access-token:$TOKEN@github.com/wird-sadaqa-app/wird.git main

- The token is kept in the owner's credential vault as the login item
  "GitHub token wird-pages-push (agent, push only)" (username field `wird-sadaqa-app`,
  password field the token). Copy it into a private file for the command, and delete
  the file when done. Never put it in a message, a commit, or this repository.
- The token expires on 2027-01-03. Before then, generate a new classic token with `repo`
  scope at `github.com/settings/tokens` and update that vault item, or pushes start
  failing.
- The account is `wird-sadaqa-app`. Its sign-in email and password are in the vault item
  "GitHub (agent, wird app)". Commits so far are authored
  `wird-sadaqa-app <is66x3@mail.instinct.com>`.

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
