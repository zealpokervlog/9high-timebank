import { NextResponse } from "next/server";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const { tableId } = await request.json();
  if (!tableId) return NextResponse.json({ error: "tableId が必要です" }, { status: 400 });

  const supabase = getSupabaseServiceClient();

  const { data: table, error: tableErr } = await supabase
    .from("tables")
    .select("sc_seat, sc_started_at, event_id")
    .eq("id", tableId)
    .maybeSingle();

  if (tableErr || !table) return NextResponse.json({ error: tableErr?.message ?? "テーブルが見つかりません" }, { status: 400 });

  // idle 状態なら no-op
  if (!table.sc_seat) return NextResponse.json({ ok: true, chipsUsed: 0 });

  // STOP 済み（already stopped）
  if (!table.sc_started_at) {
    return NextResponse.json({ ok: true, chipsUsed: 0 });
  }

  const { data: event } = await supabase
    .from("events")
    .select("shot_clock_seconds, chip_seconds")
    .eq("id", table.event_id)
    .maybeSingle();

  const shotSec = event?.shot_clock_seconds ?? 30;
  const chipSec = event?.chip_seconds ?? 30;

  const elapsedSec = (Date.now() - new Date(table.sc_started_at).getTime()) / 1000;
  const timebankElapsed = Math.max(0, elapsedSec - shotSec);
  const chipsUsed = timebankElapsed > 0 ? Math.ceil(timebankElapsed / chipSec) : 0;

  const { error } = await supabase
    .from("tables")
    .update({ sc_started_at: null, sc_chips_used: chipsUsed })
    .eq("id", tableId);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, chipsUsed });
}
