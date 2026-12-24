# blendn.app

The Blend'n consumer site (www.blendn.app): Vite, React, TypeScript, Tailwind and shadcn/ui,
prerendered at build (`scripts/prerender.mjs`) so a crawler reads each page without script.

```sh
npm ci
npm run dev    # http://localhost:8080
npm test       # node --test src/lib/*.test.ts
npm run lint
npm run build
```

CI also runs `npm run check:dead-code`. It fails on a code or CSS file in `src/` that the site does not use, and on a package under
`dependencies` that the site does not use. A file in `api/` has its own address, so it counts as used unless its name starts with `_`.
It does not look at unused exports, `scripts/`, `devDependencies`, or the parts of `src/components/ui` that `knip.jsonc` does not name.
Delete what it names; a package that only a build config, a script or a test uses belongs in `devDependencies`. If it is wrong, say so
in `knip.jsonc`, with the reason. The leftovers from before this check are in `.knip-suppressions.production.json`: after deleting or
using one, run `npx --no-install knip --production --prune-suppressions` and lower the number in `src/lib/leftovers.test.ts`.

## Deploys

`.github/workflows/ci.yml` deploys with the Vercel CLI: every pull request gets a preview
(linked in a comment), and every push to `main` goes to www.blendn.app. The production job
passes only once `https://www.blendn.app/version.txt` answers the merged commit. Vercel's own Git integration is off (`git.deploymentEnabled` in
`vercel.json`): on Hobby it blocks commits not authored by the project owner, so each job
re-authors HEAD inside the runner first. Keep that step in any new deploy job.

Before you push a branch, agents included: cut it from `main`, so that it carries this `vercel.json`. Never push an empty or
orphan branch, or one without `git.deploymentEnabled: false`: Vercel would try to build every push to it. After a new branch's
first push, `gh api "repos/{owner}/{repo}/deployments?sha=<commit>"` must list nothing by `vercel[bot]`; if it does, stop pushing.

## Event and venue share pages (Flow 16)

`/event/<id>`, `/e/<id>` and `/v/<id>` are rendered per event and per venue by a Vercel
Function (`api/share.ts`), so a link preview (WhatsApp, iMessage, X, Slack) shows the event's
own title, date and card without running any script. `/api/og/event/<id>` and
`/api/og/venue/<id>` (`api/og.ts`) draw the 1200x630 card from the Flow 16 templates. Both read
the admin's public share API and fall back to the generic page and the static card
(`public/og/og-event-link.png`) whenever it says no or cannot answer. The logic and its rules are
in `src/lib/share.ts`, `src/lib/sharePage.ts` and `src/lib/shareCard.ts`; tests in
`src/lib/share.test.ts`.

Environment variables (Vercel → Settings → Environment Variables; never commit values):

| Variable | Production | Preview | What it does |
|---|---|---|---|
| `SHARE_API_ORIGIN` | `https://api.blendn.app` | `https://staging-api.blendn.app` | Where `GET /api/public/share/{events,venues}/<id>` lives. Unset: every link gets the generic page. |
| `SHARE_PROXY_SECRET` | the admin's production `SHARE_PROXY_SECRET` | the admin's staging one | Sent as `x-share-proxy`, with the visitor's address as `x-share-client`, so the API's 120/min limit counts each visitor instead of Vercel. Must equal the admin's value (32+ characters). Unset: the API limits Vercel's own address. |
| `COVER_HOSTS` | the production public bucket's two hosts, `<TIGRIS_BUCKET>.fly.storage.tigris.dev,<TIGRIS_BUCKET>.t3.storage.dev` (admin default bucket: `blendn-media`) | `blendn-media-staging.fly.storage.tigris.dev,blendn-media-staging.t3.storage.dev` | The only hosts a card may fetch a cover from (https, under `/events/`). Unset: no covers; cards use the typographic template. |

The functions need TypeScript 5.7+ (`api/tsconfig.json` rewrites the `.ts` imports Node's tests
use into `.js` for Vercel's output).
