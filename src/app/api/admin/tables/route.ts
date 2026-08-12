import { NextResponse } from "next/server";
import { isAdminSessionValid } from "@/lib/adminSession";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import { randomBytes } from "node:crypto";

function makeToken() {
  return randomBytes(12).toString("hex");
}

export async function POST(request: Request) {
  if (!(await isAdminSessionValid())) {
    return NextResponse.json({ error: "認証が必要です" }, { status: 401 });
  }

  const { eventId, label, seatCount } = await request.json();
  const resolvedSeatCount = typeof seatCount === "number" ? Math.min(9, Math.max(1, seatCount)) : 9;
  if (!eventId || !label) {
    return NextResponse.json({ error: "eventId と label が必要です" }, { status: 400 });
  }

  const supabase = getSupabaseServiceClient();

  // 同じイベント内に同名のテーブルがあると、プレイヤー一覧のテーブル別グルーピング表示が
  // 区別できなくなってしまうため、作成時に重複を防ぐ(大文字小文字・前後の空白の違いは同一視する)。
  const { data: existingTables, error: existingTablesError } = await supabase
    .from("tables")
    .select("label")
    .eq("event_id", eventId);
  if (existingTablesError) {
    return NextResponse.json({ error: existingTablesError.message }, { status: 400 });
  }
  const normalizedLabel = label.trim().toLowerCase();
  if (existingTables?.some((t) => t.label.trim().toLowerCase() === normalizedLabel)) {
    return NextResponse.json({ error: `テーブル名「${label}」は既に使われています` }, { status: 400 });
  }

  const { data: table, error: tableError } = await supabase
    .from("tables")
    .insert({ event_id: eventId, label, seat_count: resolvedSeatCount, display_access_token: makeToken() })
    .select()
    .single();

  if (tableError || !table) {
    return NextResponse.json({ error: tableError?.message ?? "テーブル作成に失敗しました" }, { status: 400 });
  }

  const seatRows = Array.from({ length: resolvedSeatCount }, (_, i) => ({
    event_id: eventId,
    table_id: table.id,
    seat_number: i + 1,
    player_id: null,
    remaining_seconds: 0,
    grace_remaining_seconds: 0,
  }));

  const { error: seatsError } = await supabase.from("seat_assignments").insert(seatRows);
  if (seatsError) {
    return NextResponse.json({ error: seatsError.message }, { status: 400 });
  }

  return NextResponse.json({ table });
}
