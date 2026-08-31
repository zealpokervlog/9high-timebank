import { notFound } from "next/navigation";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import { MyHandDisplayScreen } from "./MyHandDisplayScreen";
import type { MyHandPlayerRow, MyHandSessionRow } from "@/types/db";

export default async function MyHandDisplayPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const supabase = getSupabaseServiceClient();

  const { data: session } = await supabase
    .from("my_hand_sessions")
    .select("*")
    .eq("display_access_token", token)
    .maybeSingle();

  if (!session) notFound();

  const { data: players } = await supabase
    .from("my_hand_players")
    .select("*")
    .eq("session_id", session.id)
    .order("created_at", { ascending: true });

  return (
    <MyHandDisplayScreen
      session={session as MyHandSessionRow}
      initialPlayers={(players ?? []) as MyHandPlayerRow[]}
    />
  );
}
