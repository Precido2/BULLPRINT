-- BULLPRINT 2.0: asset directory, shared API cache, engagement (XP, achievements, missions), watchlist.
-- All tables are server-only (RLS on, no policies); the app reads/writes with the service role.

create table if not exists public.assets (
  id bigint primary key,
  name text not null,
  symbol text not null,
  slug text,
  logo_url text,
  updated_at timestamptz not null default now()
);
create index if not exists assets_symbol_idx on public.assets (upper(symbol));

-- Backfill the asset directory from events already stored in feed_groups.
insert into public.assets (id, name, symbol, slug, logo_url)
select distinct on ((e->'asset'->>'id')::bigint)
  (e->'asset'->>'id')::bigint,
  coalesce(e->'asset'->>'name', e->'asset'->>'symbol'),
  e->'asset'->>'symbol',
  e->'asset'->>'slug',
  e->'asset'->>'logoUrl'
from public.feed_groups g, jsonb_array_elements(g.payload->'events') e
where e->'asset'->>'id' is not null and e->'asset'->>'symbol' is not null
order by (e->'asset'->>'id')::bigint, g.written_at desc
on conflict (id) do nothing;

-- Cross-instance cache for upstream API responses (protects Centaur's per-key request allowance).
create table if not exists public.api_cache (
  key text primary key,
  value jsonb not null,
  fetched_at timestamptz not null default now(),
  expires_at timestamptz not null
);

-- Engagement log. One row per (visitor, kind, ref, UTC day).
create table if not exists public.user_events (
  id bigserial primary key,
  follower_key text not null,
  kind text not null,
  ref text not null default '',
  day date not null default ((now() at time zone 'utc')::date),
  created_at timestamptz not null default now(),
  unique (follower_key, kind, ref, day)
);
create index if not exists user_events_key_idx on public.user_events (follower_key, kind);

-- XP ledger. The primary key makes every award idempotent.
create table if not exists public.xp_ledger (
  follower_key text not null,
  reason text not null,
  xp int not null check (xp >= 0),
  created_at timestamptz not null default now(),
  primary key (follower_key, reason)
);

-- Asset watchlist.
create table if not exists public.watchlist (
  follower_key text not null,
  asset_id bigint not null,
  symbol text not null,
  created_at timestamptz not null default now(),
  primary key (follower_key, asset_id)
);

alter table public.assets enable row level security;
alter table public.api_cache enable row level security;
alter table public.user_events enable row level security;
alter table public.xp_ledger enable row level security;
alter table public.watchlist enable row level security;
