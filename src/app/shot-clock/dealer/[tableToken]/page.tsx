import { notFound } from "next/navigation";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import { ShotClockDealerScreen } from "./ShotClockDealerScreen";

export default async function ShotClockDealerPage({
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

  if (!table) notFound();

  const { data: event } = await supabase
    .from("events")
    .select("*")
    .eq("id", table.event_id)
    .eq("shot_clock_enabled", true)
    .maybeSingle();

  if (!event) notFound();

  return (
    <ShotClockDealerScreen
      tableId={table.id}
      tableLabel={table.label}
      seatCount={table.seat_count}
      event={event}
      initialTable={table}
    />
  );
}
