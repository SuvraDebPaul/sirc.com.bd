# SIRC Engineering

The website (shop, services, guides) and the back office (leads, quotations, orders, deliveries,
invoices, payments, stock, repairs, accounts) of SIRC Engineering, in one Next.js app on
PostgreSQL.

## Working on it

```bash
pnpm install
pnpm dev          # http://localhost:3000, back office on /admin
pnpm typecheck    # types
pnpm lint         # code style (pnpm lint-fix repairs)
pnpm test         # the whole business, see below
pnpm build        # what Vercel runs
```

Settings live in `.env` (never in git): `DATABASE_URL`, `DIRECT_URL`, `NEXT_PUBLIC_SITE_URL`,
`CLOUDINARY_*`, `SMTP_*`, `MAIL_FROM`, `CRON_SECRET`, and optionally
`GOOGLE_SITE_VERIFICATION` and `BING_SITE_VERIFICATION`.

## Where things are

```text
prisma/schema/        the database, one file per area (catalog, crm, billing, stock …)
prisma/migrations/    every change to it, in order
public/               logo, hero photos, category icons
scripts/              commands run by hand: backup, staff accounts, photos, icons, demo data
tests/                pnpm test

src/app/(public)/     the website's pages
src/app/(dashboard)/  /login and /admin (the back office)
src/app/api/          data for the browser: menus, product lists, search, the nightly jobs
src/styles/           theme.css (colours, fonts), website.css, back-office.css

src/components/ui/        buttons, dialogs, fields: no business in them
src/components/layout/    website header, footer, container
src/components/catalog/   product cards, lists, galleries, category pages
src/components/content/   articles, services, solutions, policies
src/components/home/      the home page
src/components/documents/ quotations and invoices on screen
src/components/seo/       what search engines and AI assistants read (JSON-LD)
src/components/admin/     the back office, by area (see below)

src/lib/                  business rules and reads used by the website and the back office
src/lib/admin/            reads and saves of the back office, by area
src/config/               menus, delivery areas, contact defaults
```

`src/components/admin` and `src/lib/admin` have the same areas, so a screen and its data are
always found under the same name: `sales`, `purchases`, `stock`, `after-sales`, `accounts`,
`catalogue`, `website`, `settings`, `todo`, `overview`, and `shared` for what several use.

### Before writing something new

| Need | Use |
| --- | --- |
| A form with sections and a save button | `components/admin/shared/forms` |
| A list with tabs, search, filters and pages | `components/admin/shared` (lists, menus) and `lib/admin/shared/list-query` |
| A pop-up, a menu, an upload, a chart | `components/admin/shared` |
| A date as people read it in Dhaka | `lib/dates` |
| A PDF | `lib/documents/pdf` (shared parts and styles) |
| A product's name on screen or paper | `lib/catalog/naming` (brand and model in capitals) |
| A form on the website | `components/forms`: fields, messages, and `useFirstError` to jump to the first mistake |
| How a product can be bought | `lib/catalog/buying` |
| Tiles, product cards, the search box | `components/catalog` |
| Page title, description, preview picture | `lib/seo` |
| Structured data | `components/seo` |

## Tests

`pnpm test` checks the business from start to finish: lead, quotation, order, deliveries, invoice
and payment; credit notes and refunds; repairs and warranties; serial numbers; products, brands and
the Excel file; website content. `pnpm test sales` runs one part.

Every file works on its own throwaway copy of the database on this PC. Your data isn't touched, and
no email or upload leaves the computer. It refuses to run against any other database.

## Search engines and AI assistants

- `/sitemap.xml` lists every page, `/robots.txt` says what may be read, and `/llms.txt` is a
  guide to the site for AI assistants. All three follow the catalogue and the content by themselves;
  the sitemap takes in new and removed products each night.
- Only the live site is open to them: previews and local copies answer "noindex".

## Staying inside the free plans

Neon (database) and Vercel (hosting) stop when a monthly allowance is used up, so the website is
built to ask for little:

- **Visitors don't touch the database.** Publishing makes every page ahead, all ~2,150 products
  included. Only search engines' and visitors' forms, tracking and quotation links ask for data.
- **A save makes few pages again.** Everything read carries labels (`src/lib/catalog/labels.ts`), and a
  save refreshes only those of what changed (`src/lib/admin/catalogue/storefront.ts`): a draft
  nothing, a description one page, a price that product, its lists and the few pages it's shown on.
- **The footer is on every page,** so it's refreshed only when one of its links would stop working. A
  new category, brand or service joins it the next time the website is published; it's in the
  menus and lists at once.
- **Publishing makes about 177,000 units of saved pages** (Vercel's free month has 200,000 "ISR
  Writes"). Vercel doesn't say whether these count: compare Usage before and after publishing.
- **Changed the database without the back office** (a script, a restore)? Publish again.

Before reading something new on a product page, look at `labels.ts`: a label that changes often
there throws thousands of saved pages away. `pnpm test labels` checks this.

## Publishing

`vercel --prod`, after `pnpm typecheck`, `pnpm test` and `npx prisma migrate deploy` on the live
database when there are new migrations.

## Backups

The live site copies the whole database every night (`/api/cron/backup`) to a private folder
in Cloudinary, `sirc/backups/live`. Admins see and download the copies on `/admin/backups`.
It needs the `CRON_SECRET` variable in Vercel. Photos and uploaded papers stay in Cloudinary
and aren't copied; passwords aren't in a backup. Right after a good backup, the same job
deletes leads older than two years that never became an order (`src/lib/leads/old-leads.ts`),
as the privacy policy says, and the customer too when there's nothing else about them.

```bash
pnpm backup:save              # copy the database in .env to backups/
pnpm backup:list              # the nightly backups of the live site
pnpm backup:fetch             # download the newest one to backups/ (or add a name)
pnpm backup:restore <file>    # fill an empty database from a file
```

### Putting a backup back

1. Get the file: download it on `/admin/backups`, or run `pnpm backup:fetch`, which also works
   when the website is down.
2. Put the database to restore into in `.env` (`DATABASE_URL` and `DIRECT_URL`) and give it
   its tables: `npx prisma migrate deploy`.
3. `pnpm backup:restore backups/<file>`. Add `--live` when the database isn't on this
   computer, and `--replace` when it isn't empty: that replaces everything in it, after saving
   what was there to `backups/`.
4. Set your password with `pnpm staff:create --username YourName --reset` and sign in. Reset
   the other accounts on the Staff page.
5. Publish the website again (`vercel --prod`): its pages are saved copies, and only publishing
   reads everything afresh.
