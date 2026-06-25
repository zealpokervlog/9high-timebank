import Link from "next/link";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import { CreateEventForm } from "@/components/admin/CreateEventForm";
import { LogoutButton } from "@/components/admin/LogoutButton";

export default async function AdminHomePage() {
  const supabase = getSupabaseServiceClient();
  const { data: events } = await supabase
    .from("events")
    .select("*")
    .order("created_at", { ascending: false });

  return (
    <div className="min-h-screen bg-zinc-950 px-6 py-8 text-zinc-100">
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold">9high TIMEBANK 管理画面</h1>
          <LogoutButton />
        </div>

        <CreateEventForm />

        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">イベント一覧</h2>
          {(events ?? []).length === 0 && <p className="text-zinc-500">まだイベントがありません。</p>}
          {(events ?? []).map((event) => (
            <Link
              key={event.id}
              href={`/admin/events/${event.id}`}
              className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-3 hover:border-emerald-600"
            >
              <span className="font-medium">{event.name}</span>
              <span className="text-sm text-zinc-500">{event.status}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
