import { NextResponse } from "next/server";
import { isAdminSessionValid } from "@/lib/adminSession";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!(await isAdminSessionValid())) {
    return NextResponse.json({ error: "認証が必要です" }, { status: 401 });
  }

  const { name, defaultGraceSeconds, defaultTimebankSeconds } = await request.json();
  if (!name || typeof name !== "string") {
    return NextResponse.json({ error: "name が必要です" }, { status: 400 });
  }

  const supabase = getSupabaseServiceClient();
  const { data, error } = await supabase
    .from("events")
    .insert({
      name,
      default_grace_seconds: typeof defaultGraceSeconds === "number" ? defaultGraceSeconds : 10,
      default_timebank_seconds: typeof defaultTimebankSeconds === "number" ? defaultTimebankSeconds : 600,
      status: "running",
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ event: data });
}
