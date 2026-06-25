import { NextResponse } from "next/server";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const { tableId, seatNumber } = await request.json();
  if (!tableId || typeof seatNumber !== "number") {
    return NextResponse.json({ error: "tableId と seatNumber が必要です" }, { status: 400 });
  }

  const supabase = getSupabaseServiceClient();
  const { error } = await supabase.rpc("start_seat_timer", {
    p_table_id: tableId,
    p_seat_number: seatNumber,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
