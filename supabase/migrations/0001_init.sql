-- 9high TIMEBANK: 初期スキーマ
-- 設計方針: 「設定(config)」と「状態(state)」を分離し、Realtime購読の粒度を絞る。
-- 書き込みはService Roleからのみ許可し、クライアント(anon)はSELECT/Realtime購読のみ可能にする。

create extension if not exists "pgcrypto";

create table events (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status text not null default 'draft' check (status in ('draft', 'running', 'ended')),
  default_grace_seconds int not null default 10,
  default_timebank_seconds int not null default 600,
  created_at timestamptz not null default now()
);

create table tables (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  label text not null,
  seat_count int not null default 9 check (seat_count between 1 and 9),
  dealer_access_token text not null unique default encode(gen_random_bytes(12), 'hex'),
  created_at timestamptz not null default now()
);

create table players (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  display_name text not null,
  grace_seconds_override int,
  timebank_seconds_override int,
  created_at timestamptz not null default now()
);

-- 「テーブル×席」の状態の単一の真実源。1テーブルにつき seat_count 行を事前に用意する。
create table seat_assignments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events(id) on delete cascade,
  table_id uuid not null references tables(id) on delete cascade,
  seat_number int not null check (seat_number between 1 and 9),
  player_id uuid references players(id) on delete set null,

  remaining_seconds numeric not null default 0,
  grace_remaining_seconds numeric not null default 0,

  turn_started_at timestamptz,
  turn_phase text not null default 'idle' check (turn_phase in ('idle', 'grace', 'timebank')),
  is_active_seat boolean not null default false,

  updated_at timestamptz not null default now(),

  unique (table_id, seat_number)
);

create index seat_assignments_event_id_idx on seat_assignments(event_id);
create index seat_assignments_table_id_idx on seat_assignments(table_id);

create table timer_events_log (
  id bigint generated always as identity primary key,
  event_id uuid not null references events(id) on delete cascade,
  table_id uuid not null references tables(id) on delete cascade,
  player_id uuid references players(id) on delete set null,
  action text not null check (action in ('start', 'stop', 'move', 'manual_adjust', 'timeout')),
  payload jsonb,
  created_at timestamptz not null default now()
);

create index timer_events_log_event_id_idx on timer_events_log(event_id);

-- ---------------------------------------------------------------------------
-- RPC: 進行中タイマーの確定停止(内部ヘルパー)
-- turn_started_at からの経過時間を計算し、grace_remaining_seconds / remaining_seconds に反映してから停止する。
-- ---------------------------------------------------------------------------
create or replace function _finalize_seat(p_seat_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_seat seat_assignments%rowtype;
  v_elapsed numeric;
  v_timebank_used numeric;
begin
  select * into v_seat from seat_assignments where id = p_seat_id for update;
  if v_seat.turn_started_at is null then
    return;
  end if;

  v_elapsed := greatest(0, extract(epoch from (now() - v_seat.turn_started_at)));

  if v_elapsed <= v_seat.grace_remaining_seconds then
    -- 猶予時間内に収まった場合は持ち時間を消費しない
    update seat_assignments
      set turn_started_at = null,
          turn_phase = 'idle',
          is_active_seat = false,
          updated_at = now()
      where id = p_seat_id;
  else
    v_timebank_used := v_elapsed - v_seat.grace_remaining_seconds;
    update seat_assignments
      set remaining_seconds = greatest(0, v_seat.remaining_seconds - v_timebank_used),
          turn_started_at = null,
          turn_phase = 'idle',
          is_active_seat = false,
          updated_at = now()
      where id = p_seat_id;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: 席のターンを開始する。同テーブルの他のアクティブ席は先に確定停止する
-- (「1テーブルにつき常に1人だけ稼働」をアトミックに保証する)。
-- 猶予時間はターン開始時にプレイヤーの設定値までリセットされる。
-- ---------------------------------------------------------------------------
create or replace function start_seat_timer(p_table_id uuid, p_seat_number int)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target_id uuid;
  v_other record;
  v_event_id uuid;
  v_player_id uuid;
  v_grace_seconds int;
begin
  select id, event_id, player_id
    into v_target_id, v_event_id, v_player_id
    from seat_assignments
    where table_id = p_table_id and seat_number = p_seat_number
    for update;

  if v_target_id is null then
    raise exception 'seat not found: table=%, seat=%', p_table_id, p_seat_number;
  end if;
  if v_player_id is null then
    raise exception 'cannot start timer on an empty seat';
  end if;

  -- 同テーブルの他のアクティブ席を確定停止
  for v_other in
    select id from seat_assignments
    where table_id = p_table_id and is_active_seat = true and id <> v_target_id
  loop
    perform _finalize_seat(v_other.id);
  end loop;

  select coalesce(p.grace_seconds_override, e.default_grace_seconds)
    into v_grace_seconds
    from players p join events e on e.id = p.event_id
    where p.id = v_player_id;

  update seat_assignments
    set grace_remaining_seconds = v_grace_seconds,
        turn_started_at = now(),
        turn_phase = case when v_grace_seconds > 0 then 'grace' else 'timebank' end,
        is_active_seat = true,
        updated_at = now()
    where id = v_target_id;

  insert into timer_events_log (event_id, table_id, player_id, action)
    values (v_event_id, p_table_id, v_player_id, 'start');
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: 席のターンを停止する(ディーラーの手動停止/「次の人へ」操作から呼ばれる)
-- ---------------------------------------------------------------------------
create or replace function stop_seat_timer(p_table_id uuid, p_seat_number int)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_seat_id uuid;
  v_event_id uuid;
  v_player_id uuid;
begin
  select id, event_id, player_id
    into v_seat_id, v_event_id, v_player_id
    from seat_assignments
    where table_id = p_table_id and seat_number = p_seat_number
    for update;

  if v_seat_id is null then
    raise exception 'seat not found: table=%, seat=%', p_table_id, p_seat_number;
  end if;

  perform _finalize_seat(v_seat_id);

  insert into timer_events_log (event_id, table_id, player_id, action)
    values (v_event_id, p_table_id, v_player_id, 'stop');
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: プレイヤーを別テーブル/別席へ移動する。残り時間(持ち時間)を引き継ぐ。
-- 移動元でタイマーが稼働中だった場合は先に確定停止してから移動する。
-- ---------------------------------------------------------------------------
create or replace function move_player(
  p_player_id uuid,
  p_to_table_id uuid,
  p_to_seat_number int
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_source seat_assignments%rowtype;
  v_dest_id uuid;
  v_dest_player_id uuid;
  v_event_id uuid;
begin
  select event_id into v_event_id from players where id = p_player_id;
  if v_event_id is null then
    raise exception 'player not found: %', p_player_id;
  end if;

  select * into v_source from seat_assignments
    where player_id = p_player_id
    for update;

  if v_source.id is not null and v_source.turn_started_at is not null then
    perform _finalize_seat(v_source.id);
    select * into v_source from seat_assignments where id = v_source.id;
  end if;

  select id, player_id into v_dest_id, v_dest_player_id
    from seat_assignments
    where table_id = p_to_table_id and seat_number = p_to_seat_number
    for update;

  if v_dest_id is null then
    raise exception 'destination seat not found: table=%, seat=%', p_to_table_id, p_to_seat_number;
  end if;
  if v_dest_player_id is not null then
    raise exception 'destination seat is already occupied';
  end if;

  update seat_assignments
    set player_id = p_player_id,
        remaining_seconds = coalesce(v_source.remaining_seconds, (
          select coalesce(p.timebank_seconds_override, e.default_timebank_seconds)
          from players p join events e on e.id = p.event_id
          where p.id = p_player_id
        )),
        grace_remaining_seconds = coalesce((
          select coalesce(p.grace_seconds_override, e.default_grace_seconds)
          from players p join events e on e.id = p.event_id
          where p.id = p_player_id
        ), 0),
        turn_phase = 'idle',
        turn_started_at = null,
        is_active_seat = false,
        updated_at = now()
    where id = v_dest_id;

  if v_source.id is not null then
    update seat_assignments
      set player_id = null,
          turn_phase = 'idle',
          turn_started_at = null,
          is_active_seat = false,
          remaining_seconds = 0,
          grace_remaining_seconds = 0,
          updated_at = now()
      where id = v_source.id;
  end if;

  insert into timer_events_log (event_id, table_id, player_id, action, payload)
    values (v_event_id, p_to_table_id, p_player_id, 'move',
      jsonb_build_object('from_table_id', v_source.table_id, 'from_seat_number', v_source.seat_number, 'to_seat_number', p_to_seat_number));
end;
$$;

-- ---------------------------------------------------------------------------
-- Realtime: 状態変化を配信する対象テーブルを supabase_realtime publication に追加
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table seat_assignments;
alter publication supabase_realtime add table tables;
alter publication supabase_realtime add table players;

-- ---------------------------------------------------------------------------
-- RLS: クライアント(anon)はSELECT/Realtime購読のみ許可。書き込みはService Roleのみ。
-- ---------------------------------------------------------------------------
alter table events enable row level security;
alter table tables enable row level security;
alter table players enable row level security;
alter table seat_assignments enable row level security;
alter table timer_events_log enable row level security;

create policy "anon can read events" on events for select using (true);
create policy "anon can read tables" on tables for select using (true);
create policy "anon can read players" on players for select using (true);
create policy "anon can read seat_assignments" on seat_assignments for select using (true);
-- timer_events_log はディーラー画面/管理画面のどちらからも直接読まない想定なのでSELECTポリシーは付与しない(service role経由のみ)。

-- ---------------------------------------------------------------------------
-- GRANT: 「Automatically expose new tables」を無効にしている場合、
-- anon/authenticated ロールはテーブル単位のGRANTが無いとRLSポリシーがあっても
-- PostgREST経由でアクセスできない(permission denied)。読み取りが必要な4テーブルのみ
-- 明示的にSELECT権限を付与する(timer_events_logは付与しない=完全にservice role限定)。
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select on events, tables, players, seat_assignments to anon, authenticated;

-- ---------------------------------------------------------------------------
-- GRANT: service_role はAPI Route(Server Action)からの書き込み専用クライアントとして
-- 全テーブル・シーケンス・関数へのフルアクセスが必要。
-- 「Automatically expose new tables」を無効にした場合、service_roleにもデフォルトでは
-- 権限が付与されないため、明示的にALLを付与する。
-- ---------------------------------------------------------------------------
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
