import { NextResponse } from "next/server";
import { isAdminSessionValid } from "@/lib/adminSession";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import type { SeatAssignmentRow } from "@/types/db";

export async function POST(request: Request) {
  if (!(await isAdminSessionValid())) {
    return NextResponse.json({ error: "認証が必要です" }, { status: 401 });
  }

  const { tableId, seatNumber, remainingSeconds } = await request.json();
  if (!tableId || typeof seatNumber !== "number" || typeof remainingSeconds !== "number") {
    return NextResponse.json(
      { error: "tableId, seatNumber, remainingSeconds が必要です" },
      { status: 400 }
    );
  }

  const supabase = getSupabaseServiceClient();
  const { data: seat, error: seatError } = await supabase
    .from("seat_assignments")
    .select("*")
    .eq("table_id", tableId)
    .eq("seat_number", seatNumber)
    .maybeSingle();

  if (seatError || !seat) {
    return NextResponse.json({ error: seatError?.message ?? "席が見つかりません" }, { status: 400 });
  }
  if (!seat.player_id) {
    return NextResponse.json({ error: "この席にはプレイヤーがいません" }, { status: 400 });
  }

  const newRemaining = Math.max(0, remainingSeconds);
  const updatePayload: Partial<SeatAssignmentRow> = { remaining_seconds: newRemaining };

  // ターン進行中は猶予時間の基準値(その場の計算の元ネタ)を壊さないよう触らない。
  // アイドル中のみ、次回開始時のプレビュー値を再計算しておく。
  if (!seat.turn_started_at) {
    if (newRemaining > 0) {
      const { data: player } = await supabase
        .from("players")
        .select("grace_seconds_override, event_id")
        .eq("id", seat.player_id)
        .maybeSingle();
      const { data: event } = await supabase
        .from("events")
        .select("default_grace_seconds")
        .eq("id", seat.event_id)
        .maybeSingle();
      updatePayload.grace_remaining_seconds = player?.grace_seconds_override ?? event?.default_grace_seconds ?? 0;
    } else {
      const { data: event } = await supabase
        .from("events")
        .select("depleted_turn_seconds")
        .eq("id", seat.event_id)
        .maybeSingle();
      updatePayload.grace_remaining_seconds = event?.depleted_turn_seconds ?? 0;
    }
  }

  const { error: updateError } = await supabase
    .from("seat_assignments")
    .update(updatePayload)
    .eq("id", seat.id);

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 400 });
  }

  await supabase.from("timer_events_log").insert({
    event_id: seat.event_id,
    table_id: tableId,
    player_id: seat.player_id,
    action: "manual_adjust",
    payload: { previous_remaining_seconds: seat.remaining_seconds, new_remaining_seconds: newRemaining },
  });

  return NextResponse.json({ ok: true });
}
