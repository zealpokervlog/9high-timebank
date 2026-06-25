-- 9high TIMEBANK: 持ち時間の手動調整・残量切れ後の繰り返しルール対応

alter table events add column depleted_turn_seconds int not null default 10;

-- ---------------------------------------------------------------------------
-- RPC: _finalize_seat を再定義。
-- 減算ロジックは変更しないが、減算後にremaining_secondsが0になった場合、
-- 待機中プレビュー用のgrace_remaining_secondsをdepleted_turn_secondsに更新する
-- (実際のターン開始時の値はstart_seat_timerが都度正しく計算するため必須ではないが、
--  ディーラー画面のアイドル時プレビュー表示を正しくするための見た目の補正)。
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
  v_new_remaining numeric;
  v_depleted_seconds int;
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
    v_new_remaining := greatest(0, v_seat.remaining_seconds - v_timebank_used);

    if v_new_remaining <= 0 then
      select depleted_turn_seconds into v_depleted_seconds
        from events where id = v_seat.event_id;

      update seat_assignments
        set remaining_seconds = 0,
            grace_remaining_seconds = v_depleted_seconds,
            turn_started_at = null,
            turn_phase = 'idle',
            is_active_seat = false,
            updated_at = now()
        where id = p_seat_id;
    else
      update seat_assignments
        set remaining_seconds = v_new_remaining,
            turn_started_at = null,
            turn_phase = 'idle',
            is_active_seat = false,
            updated_at = now()
        where id = p_seat_id;
    end if;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: start_seat_timer を再定義。
-- remaining_secondsが既に0(切れている)場合は、通常の猶予時間ではなく
-- events.depleted_turn_seconds を毎ターン繰り返し付与する。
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
  v_remaining_seconds numeric;
  v_grace_seconds int;
begin
  select id, event_id, player_id, remaining_seconds
    into v_target_id, v_event_id, v_player_id, v_remaining_seconds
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

  if v_remaining_seconds > 0 then
    select coalesce(p.grace_seconds_override, e.default_grace_seconds)
      into v_grace_seconds
      from players p join events e on e.id = p.event_id
      where p.id = v_player_id;
  else
    select e.depleted_turn_seconds
      into v_grace_seconds
      from players p join events e on e.id = p.event_id
      where p.id = v_player_id;
  end if;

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
