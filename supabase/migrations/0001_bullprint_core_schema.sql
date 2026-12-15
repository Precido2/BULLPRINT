-- BULLPRINT core schema. Applied to Supabase project mgnggpxodassmldthyfm.
create table if not exists public.telegram_links (
  chat_id bigint primary key,
  username text,
  link_code text unique,
  link_code_expires_at timestamptz,
  linked_web_user text,
  muted boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.follows (
  id bigserial primary key,
  follower_key text not null,            -- 'tg:<chat_id>' or 'web:<hex>'
  trader_id bigint not null,
  trader_name text not null,
  trader_handle text,
  created_at timestamptz not null default now(),
  unique (follower_key, trader_id)
);
create index if not exists follows_trader_idx on public.follows (trader_id);

create table if not exists public.feed_groups (
  id text primary key,                   -- Centaur group id, e.g. 'tg:1001:42'
  trader_id bigint,
  payload jsonb not null,
  written_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists feed_groups_written_idx on public.feed_groups (written_at desc);

-- Dedupe: one alert per chat per trade event, enforced by the database.
create table if not exists public.sent_alerts (
  chat_id bigint not null,
  event_id bigint not null,
  group_id text,
  sent_at timestamptz not null default now(),
  primary key (chat_id, event_id)
);

create table if not exists public.poll_state (
  id int primary key check (id = 1),
  since_token text,
  prev_token text,
  last_run_at timestamptz,
  last_success_at timestamptz,
  last_error text
);
insert into public.poll_state (id) values (1) on conflict do nothing;

alter table public.telegram_links enable row level security;
alter table public.follows enable row level security;
alter table public.feed_groups enable row level security;
alter table public.sent_alerts enable row level security;
alter table public.poll_state enable row level security;
