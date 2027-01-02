-- Fingroon accounts, v1. Postgres (Supabase free tier).
-- Everything a player makes hangs off one users row, so deleting the account is one DELETE.

-- gen_random_uuid() is built into Postgres 13 and later, so no extension is needed

create table if not exists users (
  id            uuid primary key default gen_random_uuid(),
  email         text unique not null,
  pass_hash     text not null,                 -- scrypt, salt and params inside the string
  display_name  text not null default '',
  avatar        text not null default '',      -- character key, e.g. w1
  photo         text,                          -- data url or storage path
  dob           date,                          -- age comes from this, never stored as a number
  gender        text not null default '' check (gender in ('', 'm', 'f')),
  recovery_hash text,                          -- sha256 of a one-time recovery code, shown once
  bio           text not null default '',      -- the one line a player writes about themselves
  profile_public boolean not null default true,-- other players can open the profile from a room
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz not null default now()
);

create table if not exists sessions (
  token_hash  text primary key,                -- sha256 of the token; the token itself only lives in the cookie
  user_id     uuid not null references users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  device      text
);
create index if not exists sessions_user on sessions(user_id);

create table if not exists custom_cards (
  id          bigserial primary key,
  user_id     uuid not null references users(id) on delete cascade,
  game        text not null,                   -- nhie | tod
  kind        text not null default '',        -- truth | dare | '' for nhie
  text        text not null,
  created_at  timestamptz not null default now()
);
create index if not exists custom_cards_user on custom_cards(user_id, game);

create table if not exists wins (
  id          bigserial primary key,
  user_id     uuid not null references users(id) on delete cascade,
  game        text not null,
  room_code   text,
  won_at      timestamptz not null default now()
);
create index if not exists wins_user_time on wins(user_id, won_at desc);
create index if not exists wins_game_time on wins(game, won_at desc);

-- the weekly board reads this view; all-time is the same table without the week filter
create or replace view wins_weekly as
  select date_trunc('week', won_at) as week_start, game, user_id, count(*)::int as wins
  from wins group by 1, 2, 3;

-- delete an account and everything it made
create or replace function delete_account(p_user uuid) returns void language sql as $$
  delete from users where id = p_user;   -- sessions, custom_cards and wins go with it
$$;

-- moving an account to another phone: a short-lived single-use code
create table if not exists transfer_codes (
  code_hash   text primary key,
  user_id     uuid not null references users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  used_at     timestamptz
);

-- tokens: earned by playing, spent on gifts. The balance is a column, every movement a row.
alter table users add column if not exists tokens int not null default 0;
create table if not exists token_ledger (
  id          bigserial primary key,
  user_id     uuid not null references users(id) on delete cascade,
  delta       int not null,                    -- + earned, - spent
  reason      text not null,                   -- finish | win | gift:<key>
  game        text,
  ref         text,                            -- the room code, or who the gift went to
  created_at  timestamptz not null default now()
);
create index if not exists token_ledger_user on token_ledger(user_id, created_at desc);

-- xp: a record of play, never bought, never converted to tokens
alter table users add column if not exists xp int not null default 0;
create table if not exists xp_ledger (
  id         bigserial primary key,
  user_id    uuid not null references users(id) on delete cascade,
  delta      int not null,
  reason     text not null,                    -- finish | win | new-opponent
  game       text,
  ref        text,                             -- the room code; with reason, the idempotency key
  created_at timestamptz not null default now()
);
create unique index if not exists xp_ledger_once on xp_ledger(user_id, ref, reason);
create index if not exists xp_ledger_user on xp_ledger(user_id, created_at desc);
-- who has already met whom, so a new opponent is paid once per pair
create table if not exists played_pairs (
  user_id     uuid not null references users(id) on delete cascade,
  opponent_id uuid not null references users(id) on delete cascade,
  first_ref   text,
  first_at    timestamptz not null default now(),
  primary key (user_id, opponent_id)
);

-- silver tokens: a second, cheaper currency spent on entry fees and small items.
-- Bought with coins that were earned by playing; never bought with money.
alter table users add column if not exists silver int not null default 0;
-- a free-token slot pays once per user per day per slot, so a refresh cannot farm it
create unique index if not exists token_ledger_free_once on token_ledger(user_id, ref) where reason = 'free-token';

-- what a player has bought in the store, and what they are wearing. Coins only: nothing here
-- is bought with money.
create table if not exists user_items (
  user_id uuid not null references users(id) on delete cascade,
  item_id text not null,
  bought_at timestamptz not null default now(),
  equipped boolean not null default false,
  primary key (user_id, item_id)
);
create index if not exists user_items_user on user_items(user_id);

-- added: the country a player says they are in, and the recovery code a player keeps
alter table users add column if not exists country text not null default '';

create table if not exists game_favorites (
  user_id     uuid not null references users(id) on delete cascade,
  game        text not null,
  created_at  timestamptz not null default now(),
  primary key (user_id, game)
);
