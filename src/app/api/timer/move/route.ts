import { NextResponse } from "next/server";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const { playerId, toTableId, toSeatNumber } = await request.json();
  if (!playerId || !toTableId || typeof toSeatNumber !== "number") {
    return NextResponse.json(
      { error: "playerId, toTableId, toSeatNumber が必要です" },
      { status: 400 }
    );
  }

  const supabase = getSupabaseServiceClient();
  const { error } = await supabase.rpc("move_player", {
    p_player_id: playerId,
    p_to_table_id: toTableId,
    p_to_seat_number: toSeatNumber,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
