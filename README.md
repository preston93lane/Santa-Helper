# Santa Helper

Gift lists and ideas for everyone you shop for, for Christmas, birthdays, anniversaries and gift games.

- **People**: everyone you shop for, with progress, budget and a button that texts them a private wish-list link.
- **Gifts**: every gift by status: Idea → Ordered/Bought → Arrived → Wrapped → Under the tree → Given.
- **Occasions**: what's coming up, sorted by date, with a checklist for each.
- **Wish-list links**: the person you text opens a page (no sign-in) to add links or notes. They never see what's been bought.
- **Plan together**: share one person (say, the kids) with someone else. Everything else stays private.
- **Gift games**: Secret Santa and White Elephant, each with a price limit.
- **Budget** (optional, in Settings): a total for each occasion and a max for each person.

Built with Next.js 16 (App Router) and Supabase (Postgres, auth, row-level security). The look follows the Wise design language from getdesign.md.

## Run it

```bash
cp .env.example .env.local   # Supabase URL + publishable key
npm install
npm run dev                  # http://localhost:3000
```

Sign-in is by emailed link. In Supabase, set **Authentication → URL Configuration → Site URL** to where the app runs, and add `<your-site>/auth/callback` under **Redirect URLs**.

## Database

SQL lives in `supabase/migrations/`, run in order. `supabase/tests/privacy_check.sql` checks who can see what. It undoes everything it creates and ends with a `RESULTS:` message.

## Deploy

Import the repo in Vercel, add the two `NEXT_PUBLIC_SUPABASE_*` variables (and optionally `NEXT_PUBLIC_SITE_URL`), then add the Vercel URL to the Supabase redirect URLs.
