import { NextResponse } from "next/server";
import { isAdminSessionValid } from "@/lib/adminSession";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!(await isAdminSessionValid())) {
    return NextResponse.json({ error: "認証が必要です" }, { status: 401 });
  }

  const { eventId, defaultGraceSeconds, defaultTimebankSeconds, depletedTurnSeconds } = await request.json();
  if (!eventId) {
    return NextResponse.json({ error: "eventId が必要です" }, { status: 400 });
  }

  const supabase = getSupabaseServiceClient();
  const { error } = await supabase
    .from("events")
    .update({
      default_grace_seconds: defaultGraceSeconds,
      default_timebank_seconds: defaultTimebankSeconds,
      depleted_turn_seconds: depletedTurnSeconds,
    })
    .eq("id", eventId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
