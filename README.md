# TripSplit

A mobile-first shared travel expense app built with Next.js, Supabase Auth/Postgres/Realtime, and Tailwind CSS.

## Current implementation

- Personal access-code onboarding (no email/phone/OTP shown to users)
- Trip-specific invite codes
- Admin-reviewed join requests; approval issues the member's permanent personal code
- Trip creation and member roster foundation
- INR default currency

## Stack

- Next.js 15 / React 19 / TypeScript
- Supabase Postgres, Auth, Edge Functions and Row Level Security
- Tailwind CSS 4

## Environment variables

Set these in Vercel and local `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://ntkdusqgrlgvlcpkidvt.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

Never place a Supabase service-role key in a browser environment or any `NEXT_PUBLIC_*` variable. The access-code Edge Function uses Supabase's server-side environment.

## Development

```bash
npm install
npm run dev
```

## Security notes

Personal codes are generated server-side, stored as PBKDF2 hashes with per-code salts, and used as Supabase Auth passwords behind an internal non-routable identity address. The raw code is displayed only once. Keep it in a password manager. Trip invite codes are separate from personal access codes.

This is an active build, not yet a production-ready release. Expense editing, settlements, receipts, complete balances/activity screens, rate limiting, account recovery, and full end-to-end testing remain on the roadmap.
