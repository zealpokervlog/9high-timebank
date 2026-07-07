import { NextResponse } from "next/server";
import { isAdminSessionValid } from "@/lib/adminSession";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!(await isAdminSessionValid())) {
    return NextResponse.json({ error: "認証が必要です" }, { status: 401 });
  }

  const { playerId } = await request.json();
  if (!playerId) {
    return NextResponse.json({ error: "playerId が必要です" }, { status: 400 });
  }

  const supabase = getSupabaseServiceClient();

  // 着席中のプレイヤーは削除不可（先に退席させる必要がある）
  const { data: seat } = await supabase
    .from("seat_assignments")
    .select("id")
    .eq("player_id", playerId)
    .maybeSingle();

  if (seat) {
    return NextResponse.json({ error: "着席中のプレイヤーは削除できません。先に退席させてください。" }, { status: 400 });
  }

  const { error } = await supabase.from("players").delete().eq("id", playerId);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
