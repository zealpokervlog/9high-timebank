import { NextResponse } from "next/server";
import { isAdminSessionValid } from "@/lib/adminSession";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!(await isAdminSessionValid())) {
    return NextResponse.json({ error: "認証が必要です" }, { status: 401 });
  }

  const { eventId } = await request.json();
  if (!eventId) {
    return NextResponse.json({ error: "eventId が必要です" }, { status: 400 });
  }

  const supabase = getSupabaseServiceClient();

  // このイベントで着席中の player_id 一覧を取得
  const { data: seatedSeats, error: seatsError } = await supabase
    .from("seat_assignments")
    .select("player_id")
    .not("player_id", "is", null);

  if (seatsError) {
    return NextResponse.json({ error: seatsError.message }, { status: 400 });
  }

  const seatedIds = (seatedSeats ?? []).map((s) => s.player_id as string);

  // 着席中でないプレイヤーを全員削除
  let query = supabase.from("players").delete().eq("event_id", eventId);
  if (seatedIds.length > 0) {
    query = query.not("id", "in", `(${seatedIds.join(",")})`);
  }

  const { error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
