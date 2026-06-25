import { notFound } from "next/navigation";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import { DisplayScreen } from "./DisplayScreen";

export default async function DisplayPage({
  params,
}: {
  params: Promise<{ displayToken: string }>;
}) {
  const { displayToken } = await params;
  const supabase = getSupabaseServiceClient();

  const { data: event } = await supabase
    .from("events")
    .select("*")
    .eq("display_access_token", displayToken)
    .maybeSingle();

  if (!event) {
    notFound();
  }

  const [{ data: tables }, { data: players }, { data: seats }] = await Promise.all([
    supabase.from("tables").select("*").eq("event_id", event.id).order("label"),
    supabase.from("players").select("*").eq("event_id", event.id),
    supabase.from("seat_assignments").select("*").eq("event_id", event.id).order("seat_number"),
  ]);

  return (
    <DisplayScreen
      eventId={event.id}
      initialTables={tables ?? []}
      initialPlayers={players ?? []}
      initialSeats={seats ?? []}
    />
  );
}
