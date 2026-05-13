# pickup

Drop a pin where you are, see who's around, join.

A small Next.js + Leaflet + OpenStreetMap app. Sign in with an email, click anywhere on the map to drop a pin tagged with an activity ("football", "basketball", "run", ...), and pins from everyone in the same data store show up live (polled every 5s). Click any pin to see who's joined and join yourself.

## Status: local dev v0

This v0 is intentionally backendless — it uses a local JSON file (`data/pins.json`) and a dev-only auth cookie. Anything you do works fully on your machine, but:

- **No real email verification.** Whatever email you type into the sign-in box becomes your identity for 30 days. Fine for poking around alone or with friends on the same machine. **Not safe to deploy as-is.**
- **No realtime.** The client polls `/api/pins` every 5 seconds. Good enough for now.
- **No multi-machine sharing.** Pins live in a file on this computer.

See "Swapping in Supabase" below to lift this into a real app.

## Run it

```powershell
cd "C:\Users\Predator\Desktop\CLAUDE SCRIPTS\pickup"
npm install
npm run dev
```

Open http://localhost:3000.

1. Click **sign in** in the top right, enter any email.
2. Click **use my location** (browser will ask permission) or pan the map manually.
3. Click anywhere on the map — a form opens. Pick an activity, give it a title, choose a TTL, drop the pin.
4. Open a second browser (or incognito window), sign in with a different email, and join the pin.

## Project layout

```
pickup/
├── app/
│   ├── api/
│   │   ├── auth/{login,logout,me}/route.ts   # dev cookie auth
│   │   └── pins/
│   │       ├── route.ts                      # GET list, POST create
│   │       └── [id]/
│   │           ├── route.ts                  # GET one
│   │           └── join/route.ts             # POST join, DELETE leave
│   ├── components/
│   │   ├── MapView.tsx                       # react-leaflet, client-only
│   │   ├── AuthBar.tsx
│   │   ├── PinForm.tsx                       # modal for new pin
│   │   └── PinPopup.tsx                      # side panel for selected pin
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx                              # orchestrates state + polling
├── lib/
│   ├── db.ts                                 # JSON-file pin store
│   └── session.ts                            # cookie helpers
├── data/                                     # generated; gitignored
└── package.json
```

## Swapping in Supabase

When you're ready to make this real and put it on the internet:

1. **Create a Supabase project** at https://supabase.com (free tier is fine).
2. **Schema** — run this in the Supabase SQL editor:
   ```sql
   create table pins (
     id uuid primary key default gen_random_uuid(),
     user_id uuid references auth.users(id) not null,
     lat double precision not null,
     lng double precision not null,
     activity text not null,
     title text not null,
     created_at timestamptz default now(),
     expires_at timestamptz not null
   );
   create table pin_joins (
     pin_id uuid references pins(id) on delete cascade,
     user_id uuid references auth.users(id),
     joined_at timestamptz default now(),
     primary key (pin_id, user_id)
   );
   alter table pins enable row level security;
   alter table pin_joins enable row level security;
   create policy "read active pins" on pins for select using (expires_at > now());
   create policy "insert own pins" on pins for insert with check (auth.uid() = user_id);
   create policy "read joins" on pin_joins for select using (true);
   create policy "join as self" on pin_joins for insert with check (auth.uid() = user_id);
   create policy "leave own join" on pin_joins for delete using (auth.uid() = user_id);
   ```
3. **Replace `lib/db.ts`** with a Supabase client (`@supabase/supabase-js`). Functions map 1:1.
4. **Replace `lib/session.ts` + the three `app/api/auth/*` routes** with Supabase Auth (magic link). Use `@supabase/ssr` for the Next.js cookie wiring.
5. **Replace the 5s poll in `app/page.tsx`** with a Supabase Realtime subscription on the `pins` and `pin_joins` tables.
6. Deploy to Vercel; set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in env.

All UI components stay the same — they only talk to the API/data layer through typed function calls.
