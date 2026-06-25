import { notFound } from "next/navigation";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import { AdminDashboard } from "./AdminDashboard";

export default async function AdminEventPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const supabase = getSupabaseServiceClient();

  const { data: event } = await supabase.from("events").select("*").eq("id", eventId).maybeSingle();
  if (!event) {
    notFound();
  }

  const [{ data: tables }, { data: players }, { data: seats }] = await Promise.all([
    supabase.from("tables").select("*").eq("event_id", eventId).order("created_at"),
    supabase.from("players").select("*").eq("event_id", eventId).order("created_at"),
    supabase.from("seat_assignments").select("*").eq("event_id", eventId).order("seat_number"),
  ]);

  return (
    <AdminDashboard
      event={event}
      initialTables={tables ?? []}
      initialPlayers={players ?? []}
      initialSeats={seats ?? []}
    />
  );
}
