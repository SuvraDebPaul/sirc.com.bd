This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Backups

The live site copies the whole database every night (`/api/cron/backup`) to a private folder
in Cloudinary, `sirc/backups/live`. Admins see and download the copies on `/admin/backups`.
It needs the `CRON_SECRET` variable in Vercel. Photos and uploaded papers stay in Cloudinary
and aren't copied; passwords aren't in a backup.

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
5. Save Settings once, so the website shows the restored data.
