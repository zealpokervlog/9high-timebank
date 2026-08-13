import { NextResponse } from "next/server";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const { tableId, remainingSeconds } = await request.json();
  if (!tableId || typeof remainingSeconds !== "number") {
    return NextResponse.json({ error: "tableId と remainingSeconds が必要です" }, { status: 400 });
  }

  const supabase = getSupabaseServiceClient();

  const { data: table } = await supabase
    .from("tables")
    .select("event_id")
    .eq("id", tableId)
    .maybeSingle();

  if (!table) return NextResponse.json({ error: "テーブルが見つかりません" }, { status: 400 });

  const { data: event } = await supabase
    .from("events")
    .select("shot_clock_seconds")
    .eq("id", table.event_id)
    .maybeSingle();

  const shotSec = event?.shot_clock_seconds ?? 30;
  // elapsed = shotSec - remainingSeconds → sc_started_at = now - elapsed seconds
  const elapsed = Math.max(0, shotSec - remainingSeconds);
  const newStartedAt = new Date(Date.now() - elapsed * 1000).toISOString();

  const { error } = await supabase
    .from("tables")
    .update({ sc_started_at: newStartedAt })
    .eq("id", tableId);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
