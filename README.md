# Mama Gee and Sons Eatery — Admin & Staff Portal

The admin and staff portal for Mama Gee and Sons Eatery (admin.mamageeandsons.com), built with Next.js 16. It shares one Supabase backend with the public website, which lives in a separate repository (`Mama-Gee-and-Sons-Eatery`).

## Structure

```
apps/
  admin/    Admin & Staff portal (@mama-gee/admin)
packages/
  shared/   Shared Supabase clients, redirect guard, validation (@mama-gee/shared)
supabase/   Migrations + schema (the same database files as the public website's repository)
```

## Scripts (run at repository root)

| Script | Purpose |
|---|---|
| `npm run dev` | Dev server (port 3001) |
| `npm run build` | Production build |
| `npm run typecheck` | TypeScript check across shared + admin |
| `npm run lint` | ESLint |

## Environment variables

The app loads `apps/admin/.env.local` (copy `apps/admin/.env.example` to start):

- `NEXT_PUBLIC_SUPABASE_URL` — the Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — public anon/publishable key

Both values are public by design. Never add the service-role key to this app.

## Access

Only accounts with the `admin` or `staff` role can sign in. Roles are stored in the database and can be changed by an administrator on the Staff page; they can never be set from the sign-in page.

## Deployment (Vercel, not yet configured)

Create a Vercel project from this repository with Root Directory `apps/admin` and set the two `NEXT_PUBLIC_*` variables.
