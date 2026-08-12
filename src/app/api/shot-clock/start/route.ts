import { NextResponse } from "next/server";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const { tableId } = await request.json();
  if (!tableId) {
    return NextResponse.json({ error: "tableId が必要です" }, { status: 400 });
  }

  const supabase = getSupabaseServiceClient();
  const { error } = await supabase
    .from("tables")
    .update({ sc_started_at: new Date().toISOString(), sc_chips_used: 0, sc_seat: null })
    .eq("id", tableId);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
