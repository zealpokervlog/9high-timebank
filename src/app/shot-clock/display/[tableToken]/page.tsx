import { notFound } from "next/navigation";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import { ShotClockDisplayScreen } from "./ShotClockDisplayScreen";

export default async function ShotClockDisplayPage({
  params,
}: {
  params: Promise<{ tableToken: string }>;
}) {
  const { tableToken } = await params;
  const supabase = getSupabaseServiceClient();

  const { data: table } = await supabase
    .from("tables")
    .select("*")
    .eq("display_access_token", tableToken)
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
    <ShotClockDisplayScreen
      tableId={table.id}
      tableLabel={table.label}
      event={event}
      initialTable={table}
    />
  );
}
