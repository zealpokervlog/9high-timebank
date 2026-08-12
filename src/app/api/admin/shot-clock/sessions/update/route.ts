import { NextResponse } from "next/server";
import { isAdminSessionValid } from "@/lib/adminSession";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!(await isAdminSessionValid())) {
    return NextResponse.json({ error: "認証が必要です" }, { status: 401 });
  }

  const { sessionId, shotClockSeconds, chipSeconds } = await request.json();
  if (!sessionId) return NextResponse.json({ error: "sessionId が必要です" }, { status: 400 });

  const supabase = getSupabaseServiceClient();
  const { error } = await supabase
    .from("events")
    .update({
      shot_clock_seconds: typeof shotClockSeconds === "number" ? shotClockSeconds : undefined,
      chip_seconds: typeof chipSeconds === "number" ? chipSeconds : undefined,
    })
    .eq("id", sessionId);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
