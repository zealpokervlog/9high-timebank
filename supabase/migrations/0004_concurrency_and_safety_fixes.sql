-- 9high TIMEBANK: 同時実行時の安全性向上
--
-- (1) start_seat_timer を二重に呼んでも、既に動いているターンの経過時間が
--     無料でリセットされてしまわないように修正する(ダブルタップ・通信の再送・
--     同じディーラー画面を2つのタブで開いている場合などに発生し得た)。
-- (2) move_player が、プレイヤーが本来所属していないイベントのテーブルへ
--     移動できてしまう問題を修正する(現状の管理画面UIからは起きないが、
--     APIを直接呼んだ場合に防げていなかった)。
-- (3) move_player と start_seat_timer が、複数の seat_assignments 行を
--     ロックする際の順序(id昇順)を揃え、同時実行時にお互いを待ち合って
--     デッドロックする可能性を減らす。

create or replace function start_seat_timer(p_table_id uuid, p_seat_number int)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target_id uuid;
  v_other_ids uuid[];
  v_lock_ids uuid[];
  v_other_id uuid;
  v_event_id uuid;
  v_player_id uuid;
  v_remaining_seconds numeric;
  v_was_active boolean;
  v_grace_seconds int;
begin
  select id into v_target_id
    from seat_assignments
    where table_id = p_table_id and seat_number = p_seat_number;

  if v_target_id is null then
    raise exception 'seat not found: table=%, seat=%', p_table_id, p_seat_number;
  end if;

  select array_agg(id) into v_other_ids
    from seat_assignments
    where table_id = p_table_id and is_active_seat = true and id <> v_target_id;

  v_lock_ids := array_append(coalesce(v_other_ids, array[]::uuid[]), v_target_id);

  -- 対象席+同テーブルの他のアクティブ席をid昇順でロックする
  -- (move_playerと取得順序を揃えてデッドロックを防ぐ)
  perform 1 from seat_assignments where id = any(v_lock_ids) order by id for update;

  select event_id, player_id, remaining_seconds, is_active_seat
    into v_event_id, v_player_id, v_remaining_seconds, v_was_active
    from seat_assignments
    where id = v_target_id;

  if v_player_id is null then
    raise exception 'cannot start timer on an empty seat';
  end if;

  -- 既にこの席のタイマーが動いていた場合は、まず現在のターンを確定させてから
  -- 改めて開始する(二重起動で経過時間が無料リセットされるのを防ぐ)。
  if v_was_active then
    perform _finalize_seat(v_target_id);
    select remaining_seconds into v_remaining_seconds from seat_assignments where id = v_target_id;
  end if;

  -- 同テーブルの他のアクティブ席を確定停止
  foreach v_other_id in array coalesce(v_other_ids, array[]::uuid[])
  loop
    perform _finalize_seat(v_other_id);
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
  v_source_id uuid;
  v_dest_id uuid;
  v_lock_ids uuid[];
  v_source seat_assignments%rowtype;
  v_dest_player_id uuid;
  v_event_id uuid;
begin
  select event_id into v_event_id from players where id = p_player_id;
  if v_event_id is null then
    raise exception 'player not found: %', p_player_id;
  end if;

  -- 移動先テーブルがプレイヤーと同じイベントに属しているか確認する
  -- (直接APIを呼んだ場合に、別イベントのテーブルへ移動できてしまうのを防ぐ)。
  if not exists (
    select 1 from tables where id = p_to_table_id and event_id = v_event_id
  ) then
    raise exception 'destination table does not belong to the same event';
  end if;

  select id into v_source_id from seat_assignments where player_id = p_player_id;
  select id into v_dest_id
    from seat_assignments
    where table_id = p_to_table_id and seat_number = p_to_seat_number;

  if v_dest_id is null then
    raise exception 'destination seat not found: table=%, seat=%', p_to_table_id, p_to_seat_number;
  end if;

  v_lock_ids := array_remove(array[v_source_id, v_dest_id], null);

  -- 移動元/移動先の席をid昇順でロックする(start_seat_timerと取得順序を揃えてデッドロックを防ぐ)
  perform 1 from seat_assignments where id = any(v_lock_ids) order by id for update;

  if v_source_id is not null then
    select * into v_source from seat_assignments where id = v_source_id;
    if v_source.turn_started_at is not null then
      perform _finalize_seat(v_source.id);
      select * into v_source from seat_assignments where id = v_source.id;
    end if;
  end if;

  select player_id into v_dest_player_id from seat_assignments where id = v_dest_id;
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
