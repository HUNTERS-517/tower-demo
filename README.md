# TowerGame standalone (Xây Nhà Mơ Ước)

The TowerGame minigame running on its own, fully offline: the game's Cocos 2.4 engine,
the TowerGame code, the original prefabs and assets, Vietnamese text. No login, no
server. Progress (games, total and best floors) stays in the browser's localStorage.

## Run

Any static file server, from this folder:

```
python -m http.server 8125
```

then open http://127.0.0.1:8125/ (`?fps=30` for 30 fps). Opening index.html from disk
(file://) does not work: the page loads JSON with fetch.

## Deploy

Upload the folder as is to any static host (nginx, an internal web server, a private
Pages site). Everything is relative; no server code, no external requests.

### Cloudflare Pages with a shared password

`deploy/_worker.js` puts the whole site behind one password (browser login prompt, any
username). Pages runs it only from the root of the uploaded folder, so `deploy/pack.ps1`
builds `deploy/dist/` (git-ignored): the game files as they are on disk plus `_worker.js`.
The password comes from Workers KV when a namespace is bound as `SITE_KV` (key `password`;
edit it in the dashboard and it applies within about a minute, no redeploy), else from the
`PASSWORD` secret (needs a redeploy after each change). With neither the site answers 503.

KV setup, once: Storage & Databases > KV > Create a namespace (any name), add key `password`
with the password as value; then the Pages project > Settings > Bindings > Add > KV namespace,
variable name `SITE_KV`, pick the namespace; deploy once more so the binding applies.

The project name is the domain
(`tower-demo-517` -> `tower-demo-517.pages.dev`); `REALM` in the worker is only the
login prompt's label.

```
powershell -ExecutionPolicy Bypass -File deploy/pack.ps1
npx wrangler pages project create tower-demo-517 --production-branch main
npx wrangler pages secret put PASSWORD --project-name tower-demo-517
npx wrangler pages deploy deploy/dist --project-name tower-demo-517 --branch main
```

Dashboard instead: Workers & Pages > Create application > Pages > Drag and drop your files,
drop the `deploy/dist` folder (`_worker.js` is supported there, a `functions/` folder is not),
then Settings > Variables and Secrets > add secret `PASSWORD` and deploy again (variables apply
to the next deployment). Check once in a private window that the site asks for the password.

Git integration (Linux build): build command
`mkdir -p deploy/dist && git archive HEAD | tar -x -C deploy/dist && cp deploy/_worker.js deploy/dist/ && rm -rf deploy/dist/deploy deploy/dist/README.md`,
output directory `deploy/dist`.

GitHub Actions: `.github/workflows/deploy.yml` builds the same `deploy/dist` and deploys it
on every push to `main` (or Actions > Deploy to Cloudflare Pages > Run workflow). Repo secrets
needed: `CLOUDFLARE_API_TOKEN` (custom token, Account > Cloudflare Pages > Edit) and
`CLOUDFLARE_ACCOUNT_ID`. The Pages project must exist already (create it once as above).

Local test: put `PASSWORD=...` in `deploy/dist/.dev.vars`, then `npx wrangler pages dev deploy/dist`
(the next pack wipes it).

## Version

Exported from game client 66936 (config sea_66978), built 2026-12-03T09:04:06.629Z.
The export is frozen at that version.

## Size trim (after the export)

- `game.js`, `boot.js`, `stubs.js`, `view.js` are minified (esbuild 0.24, `--minify`; the
  hand-written three also `--keep-names --format=iife`). The readable versions are kept
  under the local tag `readable-source`: `git show readable-source:view.js`. Edit those,
  then minify again. The tag is local: `git push origin readable-source` to share it.
- `KANIT-BOLD.ttf` / `KANIT-LIGHT.ttf` (login bundle) are subset to Latin + Vietnamese
  (no Thai, no superscript/fraction alternates): 341 KB -> 153 KB. Text in another script
  would fall back to a system font.
- Removed 8 files the page never loads (sprites on the hidden activity nodes: points track,
  gift box, panels; two orphan import entries). The prefab still references them, so showing
  those nodes again would 404.
