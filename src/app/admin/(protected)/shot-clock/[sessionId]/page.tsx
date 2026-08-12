import { notFound } from "next/navigation";
import Link from "next/link";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import { LogoutButton } from "@/components/admin/LogoutButton";
import { ShotClockSessionDashboard } from "./ShotClockSessionDashboard";

export default async function ShotClockSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const supabase = getSupabaseServiceClient();

  const { data: session } = await supabase
    .from("events")
    .select("*")
    .eq("id", sessionId)
    .eq("shot_clock_enabled", true)
    .maybeSingle();

  if (!session) notFound();

  const { data: tables } = await supabase
    .from("tables")
    .select("*")
    .eq("event_id", sessionId)
    .order("label");

  return (
    <div className="min-h-screen bg-zinc-950 px-6 py-8 text-zinc-100">
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <div className="flex items-center justify-between">
          <div>
            <Link href="/admin?tab=shot-clock" className="text-sm text-zinc-500 hover:underline">
              ← セッション一覧
            </Link>
            <h1 className="text-xl font-bold">{session.name}</h1>
            <p className="text-sm text-zinc-500">
              ショット {session.shot_clock_seconds}秒 / チップ {session.chip_seconds}秒
            </p>
          </div>
          <LogoutButton />
        </div>

        <ShotClockSessionDashboard session={session} initialTables={tables ?? []} />
      </div>
    </div>
  );
}
