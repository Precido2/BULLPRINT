-- No-code alert rules. Server-only (RLS on, no policies).
create table if not exists public.alert_rules (
  id bigserial primary key,
  chat_id bigint not null,
  trader_id bigint not null default 0,   -- 0 = any trader
  asset text not null default 'ANY',
  direction text not null default 'a' check (direction in ('l','s','a')),
  min_win_rate int not null default 0 check (min_win_rate between 0 and 100),
  created_at timestamptz not null default now(),
  unique (chat_id, trader_id, asset, direction)
);
alter table public.alert_rules enable row level security;
