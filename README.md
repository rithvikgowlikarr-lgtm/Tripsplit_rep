# TripSplit

A mobile-first shared travel expense app built with Next.js, Supabase Auth/Postgres/Realtime, and Tailwind CSS.

## Implemented foundation

- Personal access-code onboarding (no email, phone or OTP shown to users)
- Separate trip invite codes and admin-reviewed join requests
- Trip creation and member roster
- Trip workspace with Expenses, Balances, Activity and Members tabs
- Expense creation with equal, exact, percentage, ratio and shares split modes
- Suggested simplified repayments from net member balances
- Settlement recording by UPI, cash or bank transfer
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

Never place a Supabase service-role key in a browser environment or any `NEXT_PUBLIC_*` variable. The access-code Edge Function uses its server-side environment.

## Development

```bash
npm install
npm run dev
```

## Security and release status

Personal codes are generated server-side, stored as PBKDF2 hashes with per-code salts, and used as Supabase Auth passwords behind an internal non-routable identity address. The raw code is displayed only once. Keep it in a password manager. Trip invite codes are separate from personal access codes.

**This is still a preview build, not production-ready.** Remaining work includes a robust join-request claim/delivery flow, rate limiting and account recovery for access codes, expense editing/deletion, receipt uploads, settlement editing/deletion, full end-to-end tests, and review of Supabase security advisor warnings. Do not use real financial records until these are complete and tested.
