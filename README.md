# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/35d72d2e-6e25-40e5-9b0c-c0d1a7c1b727

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/35d72d2e-6e25-40e5-9b0c-c0d1a7c1b727) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with .

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## Deploys

`.github/workflows/ci.yml` deploys with the Vercel CLI: every pull request gets a preview
(linked in a comment), and every push to `main` goes to www.blendn.app. The production job
passes only once `https://www.blendn.app/version.txt` answers the merged commit. Vercel's own Git integration is off (`git.deploymentEnabled` in
`vercel.json`): on Hobby it blocks commits not authored by the project owner, so each job
re-authors HEAD inside the runner first. Keep that step in any new deploy job.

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

`@vercel/og` stays on 0.11: 1.0.x fails to load in a Node ES module. The functions need TypeScript 5.7+ (`api/tsconfig.json` rewrites the `.ts` imports Node's tests
use into `.js` for Vercel's output).
