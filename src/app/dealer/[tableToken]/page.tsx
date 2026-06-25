import { notFound } from "next/navigation";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import { DealerScreen } from "./DealerScreen";

export default async function DealerPage({
  params,
}: {
  params: Promise<{ tableToken: string }>;
}) {
  const { tableToken } = await params;
  const supabase = getSupabaseServiceClient();

  const { data: table } = await supabase
    .from("tables")
    .select("*")
    .eq("dealer_access_token", tableToken)
    .maybeSingle();

  if (!table) {
    notFound();
  }

  const [{ data: seats }, { data: players }] = await Promise.all([
    supabase.from("seat_assignments").select("*").eq("table_id", table.id).order("seat_number"),
    supabase.from("players").select("*").eq("event_id", table.event_id),
  ]);

  return (
    <DealerScreen
      tableId={table.id}
      tableLabel={table.label}
      seatCount={table.seat_count}
      eventId={table.event_id}
      initialSeats={seats ?? []}
      initialPlayers={players ?? []}
    />
  );
}
