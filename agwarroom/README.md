# AG Visuals — War Room

Sales dashboard for AG Visuals. Tracks daily, weekly, and monthly revenue with persistence via Supabase.

---

## Deploy in 4 Steps

### 1. Create a Supabase project
- Go to https://supabase.com → New project (free tier is fine)
- Once created, go to **SQL Editor** and paste the contents of `supabase-schema.sql` → Run it
- Go to **Settings → API** and copy your **Project URL** and **anon public** key

### 2. Set environment variables
Rename `.env.local.example` to `.env.local` and fill in:
```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
```

### 3. Deploy to Vercel
- Push this folder to a GitHub repo
- Go to https://vercel.com → New Project → import your repo
- In Vercel project settings → **Environment Variables**, add the same two variables from step 2
- Deploy — done

### 4. Adjust your daily goal
On the dashboard, the Settings strip at the bottom lets you change:
- **Daily Goal** — defaults to $1,000/day (change anytime as you grow)
- **Monthly Target**
- **Annual Goal**
- **Retainer Goal**

---

## Run locally
```bash
npm install
cp .env.local.example .env.local
# fill in your Supabase keys
npm run dev
```
Open http://localhost:3000

---

## Sale Types
- **Brand Retainer** — monthly retainer clients
- **Real Estate Job** — one-off shoots
- **Drone Add-on** — drone upsell
- **Custom Package** — anything else
