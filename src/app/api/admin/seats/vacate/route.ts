import { NextResponse } from "next/server";
import { isAdminSessionValid } from "@/lib/adminSession";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!(await isAdminSessionValid())) {
    return NextResponse.json({ error: "認証が必要です" }, { status: 401 });
  }

  const { tableId, seatNumber } = await request.json();
  if (!tableId || typeof seatNumber !== "number") {
    return NextResponse.json({ error: "tableId と seatNumber が必要です" }, { status: 400 });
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

  // ターン進行中なら先に確定停止させ、最新のremaining_secondsを確定させる
  let finalRemainingSeconds = seat.remaining_seconds;
  if (seat.turn_started_at) {
    const { error: stopError } = await supabase.rpc("stop_seat_timer", {
      p_table_id: tableId,
      p_seat_number: seatNumber,
    });
    if (stopError) {
      return NextResponse.json({ error: stopError.message }, { status: 400 });
    }
    const { data: refreshedSeat } = await supabase
      .from("seat_assignments")
      .select("remaining_seconds")
      .eq("id", seat.id)
      .maybeSingle();
    finalRemainingSeconds = refreshedSeat?.remaining_seconds ?? finalRemainingSeconds;
  }

  // 残り時間を破棄せず、次回着席時に引き継げるようプレイヤーのオーバーライドに保存する
  // (timebank_seconds_overrideはinteger列のため、経過時間計算由来の小数を四捨五入する)
  const { error: playerError } = await supabase
    .from("players")
    .update({ timebank_seconds_override: Math.round(finalRemainingSeconds) })
    .eq("id", seat.player_id);

  if (playerError) {
    return NextResponse.json({ error: playerError.message }, { status: 400 });
  }

  const { error: vacateError } = await supabase
    .from("seat_assignments")
    .update({
      player_id: null,
      remaining_seconds: 0,
      grace_remaining_seconds: 0,
      turn_started_at: null,
      turn_phase: "idle",
      is_active_seat: false,
    })
    .eq("id", seat.id);

  if (vacateError) {
    return NextResponse.json({ error: vacateError.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
