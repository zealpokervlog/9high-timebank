import { NextResponse } from "next/server";
import { getSupabaseServiceClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const { sessionId, playerName, myHand } = await request.json();
  if (!sessionId || !playerName || !myHand) {
    return NextResponse.json({ error: "sessionId・playerName・myHand が必要です" }, { status: 400 });
  }

  const supabase = getSupabaseServiceClient();
  const { data, error } = await supabase
    .from("my_hand_players")
    .insert({ session_id: sessionId, player_name: playerName.trim(), my_hand: myHand })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ player: data });
}

export async function DELETE(request: Request) {
  const body = await request.json();
  const supabase = getSupabaseServiceClient();

  // 一括削除: sessionId のみ指定
  if (body.sessionId && !body.playerId) {
    const { error } = await supabase
      .from("my_hand_players")
      .delete()
      .eq("session_id", body.sessionId);
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ ok: true });
  }

  // 個別削除: playerId 指定
  const { playerId } = body;
  if (!playerId) {
    return NextResponse.json({ error: "playerId または sessionId が必要です" }, { status: 400 });
  }
  const { error } = await supabase
    .from("my_hand_players")
    .delete()
    .eq("id", playerId);

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
