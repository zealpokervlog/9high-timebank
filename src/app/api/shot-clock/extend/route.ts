import { NextResponse } from "next/server";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const { tableId } = await request.json();
  if (!tableId) return NextResponse.json({ error: "tableId が必要です" }, { status: 400 });

  const supabase = getSupabaseServiceClient();

  const { data: table, error: tableErr } = await supabase
    .from("tables")
    .select("sc_started_at, sc_chips_used, event_id")
    .eq("id", tableId)
    .maybeSingle();

  if (tableErr || !table) {
    return NextResponse.json({ error: tableErr?.message ?? "テーブルが見つかりません" }, { status: 400 });
  }

  if (!table.sc_started_at) return NextResponse.json({ ok: true });

  const { data: event } = await supabase
    .from("events")
    .select("chip_seconds")
    .eq("id", table.event_id)
    .maybeSingle();

  const chipSec = event?.chip_seconds ?? 30;
  const newStartedAt = new Date(new Date(table.sc_started_at).getTime() + chipSec * 1000).toISOString();
  const newChipsUsed = (table.sc_chips_used ?? 0) + 1;

  const { error } = await supabase
    .from("tables")
    .update({ sc_started_at: newStartedAt, sc_chips_used: newChipsUsed })
    .eq("id", tableId);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
