import { NextResponse } from "next/server";
import { isAdminSessionValid } from "@/lib/adminSession";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!(await isAdminSessionValid())) {
    return NextResponse.json({ error: "認証が必要です" }, { status: 401 });
  }

  const { eventId, displayName, graceSecondsOverride, timebankSecondsOverride } = await request.json();
  if (!eventId || !displayName) {
    return NextResponse.json({ error: "eventId と displayName が必要です" }, { status: 400 });
  }

  const supabase = getSupabaseServiceClient();
  const { data, error } = await supabase
    .from("players")
    .insert({
      event_id: eventId,
      display_name: displayName,
      grace_seconds_override: typeof graceSecondsOverride === "number" ? graceSecondsOverride : null,
      timebank_seconds_override: typeof timebankSecondsOverride === "number" ? timebankSecondsOverride : null,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ player: data });
}
