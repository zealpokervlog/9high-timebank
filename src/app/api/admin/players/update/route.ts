import { NextResponse } from "next/server";
import { isAdminSessionValid } from "@/lib/adminSession";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!(await isAdminSessionValid())) {
    return NextResponse.json({ error: "認証が必要です" }, { status: 401 });
  }

  const { playerId, graceSecondsOverride, timebankSecondsOverride } = await request.json();
  if (!playerId) {
    return NextResponse.json({ error: "playerId が必要です" }, { status: 400 });
  }

  const supabase = getSupabaseServiceClient();
  const { error } = await supabase
    .from("players")
    .update({
      grace_seconds_override: typeof graceSecondsOverride === "number" ? graceSecondsOverride : null,
      timebank_seconds_override: typeof timebankSecondsOverride === "number" ? timebankSecondsOverride : null,
    })
    .eq("id", playerId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
