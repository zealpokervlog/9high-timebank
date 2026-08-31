import { notFound } from "next/navigation";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import { MyHandDashboard } from "./MyHandDashboard";
import type { MyHandPlayerRow, MyHandSessionRow } from "@/types/db";

export default async function MyHandSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const supabase = getSupabaseServiceClient();

  const [{ data: session }, { data: players }] = await Promise.all([
    supabase.from("my_hand_sessions").select("*").eq("id", sessionId).maybeSingle(),
    supabase
      .from("my_hand_players")
      .select("*")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: true }),
  ]);

  if (!session) notFound();

  return (
    <MyHandDashboard
      session={session as MyHandSessionRow}
      initialPlayers={(players ?? []) as MyHandPlayerRow[]}
    />
  );
}
