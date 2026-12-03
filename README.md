# Baithak

A peer-learning platform: a shared study vault, study rooms and (later) social threads.
Built with React 19, TypeScript, Vite, Tailwind CSS and Supabase.

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in your Supabase URL and anon key
npm run dev
```

Database: run the files in `supabase/migrations/` in order in the Supabase SQL editor.

## Scripts

- `npm run dev` start the dev server
- `npm run build` type-check and build for production
- `npm run lint` run ESLint

## Status

v1 in progress: build fixed, auth, vault (PDF/notes), one study room, Vercel deploy.
Whiteboard, social threads and chat/AI are planned for v2.

## Deploy (Vercel, free tier)

1. vercel.com > Add New > Project > import this repo. Framework: Vite (auto-detected from `vercel.json`).
2. Environment variables (Production + Preview):
   - `VITE_SUPABASE_URL` = `https://gwgalgnqygpgvjhqjbiv.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = the Supabase publishable key (Project Settings > API). It is public by design; row level security protects the data.
3. Deploy. Then add the Vercel URL in Supabase > Authentication > URL Configuration (Site URL and redirect `https://YOUR-APP.vercel.app/**`).
