create table if not exists public.traders (
  id bigint primary key,
  name text not null,
  slug text,
  avatar_url text,
  updated_at timestamptz not null default now()
);
alter table public.traders enable row level security;
