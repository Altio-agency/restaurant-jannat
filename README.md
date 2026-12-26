# Espace Jannat

The restaurant's website and menu.

## Running locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for the site.

## How the menu data works

- `data/menu.seed.json` is the starting menu — it's committed to git.
- `data/menu.json` is the **live** menu the public `/menu` pages read, fresh
  on every request. It's gitignored: the server creates it automatically
  (copied from the seed) the first time it starts. A `git pull` never
  overwrites it.
- To change the menu, edit `data/menu.json` directly on the server (or edit
  `data/menu.seed.json` and delete `data/menu.json` to regenerate it from
  the seed).

### Photos

Every image the site shows is built from an original by one command:

```bash
npm run images          # add --force to rebuild everything
```

- `assets-src/manifest.json` lists each image: its name, set (`photos`, `dishes`,
  `brand`) and where the original comes from (an Unsplash id, or a local `file`).
- The script writes WebP files in several widths to
  `public/images/<set>/<name>-<width>.webp`; the site picks the right width for
  each screen (`lib/image-loader.ts`). Unsplash originals are downloaded once
  into `assets-src/originals/`, which is not committed.
- In `data/menu.json`, a dish's `image` is the base path, e.g.
  `"/images/dishes/tiramisu.webp"`. A dish with `"image": null` shows its
  category's photo.

To use your own photo for a dish: put the original (2400 px or more) in
`assets-src/`, add `{ "name": "my-dish", "file": "assets-src/my-dish.jpg" }` to
the `dishes` list in the manifest, run `npm run images`, then set the dish's
`image` to `"/images/dishes/my-dish.webp"`. Record the photo in `CREDITS.md`.

## Deploy on Vercel (current setup: menu from JSON, admin switched off)

The site runs on Vercel as it is: the menu comes from `data/menu.seed.json`
(committed) and the business details from `lib/settings-schema.ts`
(`DEFAULT_SETTINGS`). The admin and its database (`server/`) stay in the project
but are switched off: `/admin` and `/api` answer 404.

1. Put the project on GitHub (Vercel deploys from a repository).
2. In Vercel: **Add New → Project**, import the repository. Framework: Next.js
   (detected). Build and install commands: leave the defaults.
3. Environment variable: `NEXT_PUBLIC_SITE_URL` = your address
   (e.g. `https://espace-jannat.vercel.app`, then your own domain).
   Do **not** set `DATA_SOURCE` (it must stay `file`).
4. Deploy. Every push to the main branch redeploys.

To change the menu in this setup, edit `data/menu.seed.json`, run
`npm run check`, then push. (`data/menu.json` is local only and is not deployed.)

To switch the admin back on later, the API and its database need a server
with a permanent disk (Vercel has none): see "Admin" below, then set
`DATA_SOURCE=api`.

## Admin (`/admin`)

The menu and the business details are edited in the admin at `/admin`
(owner + staff accounts, two-step login). It is a separate API process in
`server/` (Express + Prisma + SQLite) that the website forwards `/api` and
`/uploads` to.

### First run (development)

```bash
npm install                      # also generates the Prisma client
cp server/.env.example server/.env     # then fill SESSION_SECRET, INTERNAL_API_TOKEN, IP_HASH_SALT
cp .env.example .env.local       # DATA_SOURCE=api and the same INTERNAL_API_TOKEN
npm run api:migrate              # creates server/dev.db
npm run api:seed -- --owner=you@example.com "Your name"
npm run api:dev                  # terminal 1: the API on 127.0.0.1:4000
npm run dev                      # terminal 2: the website on localhost:3000
```

The seed imports `data/menu.seed.json` and creates the first owner. Its
temporary password is written to `server/first-login.txt` (not committed):
sign in at `/admin/connexion`, choose a new password, turn on two-step with an
authenticator app, then **delete that file**.

- **Owner:** menu, settings (phone, WhatsApp, address, social links), team
  accounts, activity log.
- **Staff:** menu only.
- Without the API (`DATA_SOURCE=file`, the default), the website still works
  from `data/menu.json` with the default details: handy for demos and tests.

## Deploying — read this before you pick a host

This app **cannot** be deployed as a static site (there's no more
`output: 'export'`): the public menu reads `data/menu.json` from disk on
every request, which needs a real, always-on Node.js server.

**That file read only works if the host gives the app a persistent
filesystem.** A VPS, or a PaaS with an attached volume, works. Pure
serverless hosting (Vercel/Netlify *functions*, in their default
configuration) does **not** — each request can run in a fresh, throwaway
filesystem, so `data/menu.json` would reset to the seed every time.

Good options: a small VPS (run `npm run build && npm run start`, ideally
behind a process manager like `pm2` and a reverse proxy like nginx/Caddy for
HTTPS), or a container/PaaS host that explicitly offers a persistent volume
(e.g. Render or Railway's disk add-ons, Fly.io volumes).

## Stack

Next.js 16 (App Router), React 19, plain CSS (no Tailwind component usage
despite the dependency being present from `create-next-app`).

### Admin API in production

- Run `npm run api:migrate` then `npm run api:start` (e.g. with pm2) next to
  `npm run start`. The API listens on 127.0.0.1 only; never expose its port.
- Set the variables from `server/.env.example` as real environment variables;
  the API refuses to start with missing or placeholder secrets.
- **nginx must set `X-Forwarded-For`** (`proxy_set_header X-Forwarded-For
  $proxy_add_x_forwarded_for;`). The website does not add the visitor's address
  when it forwards `/api`, so without it all visitors share one rate limit.
- Back up the database file and `server/uploads/`.
