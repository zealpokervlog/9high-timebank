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

  const { name, shotClockSeconds, chipSeconds } = await request.json();
  if (!name || typeof name !== "string") {
    return NextResponse.json({ error: "name が必要です" }, { status: 400 });
  }

  const supabase = getSupabaseServiceClient();

  // shot_clock_enabled=true のイベントとして作成
  const { data: event, error: eventErr } = await supabase
    .from("events")
    .insert({
      name,
      status: "running",
      default_grace_seconds: 10,
      default_timebank_seconds: 600,
      depleted_turn_seconds: 10,
      display_access_token: makeToken(),
      shot_clock_enabled: true,
      shot_clock_seconds: typeof shotClockSeconds === "number" ? shotClockSeconds : 30,
      chip_seconds: typeof chipSeconds === "number" ? chipSeconds : 30,
    })
    .select()
    .single();

  if (eventErr || !event) {
    return NextResponse.json({ error: eventErr?.message ?? "セッション作成に失敗しました" }, { status: 400 });
  }

  return NextResponse.json({ session: event });
}
