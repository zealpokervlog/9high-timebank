import Link from "next/link";
import { getSupabaseServiceClient } from "@/lib/supabase/server";
import { CreateEventForm } from "@/components/admin/CreateEventForm";
import { LogoutButton } from "@/components/admin/LogoutButton";
import { CreateShotClockSessionFormClient } from "@/components/admin/CreateShotClockSessionForm";
import { CreateMyHandSessionFormClient } from "@/components/admin/CreateMyHandSessionForm";
import type { MyHandSessionRow } from "@/types/db";

export default async function AdminHomePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab } = await searchParams;
  const isShotClock = tab === "shot-clock";
  const isMyHand = tab === "my-hand";

  const supabase = getSupabaseServiceClient();

  const [eventsResult, myHandSessionsResult] = await Promise.all([
    isMyHand
      ? Promise.resolve({ data: [] })
      : supabase
          .from("events")
          .select("*")
          .eq("shot_clock_enabled", isShotClock)
          .order("created_at", { ascending: false }),
    isMyHand
      ? supabase
          .from("my_hand_sessions")
          .select("*")
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  const events = eventsResult.data ?? [];
  const myHandSessions = (myHandSessionsResult.data ?? []) as MyHandSessionRow[];

  return (
    <div className="min-h-screen bg-zinc-950 px-6 py-8 text-zinc-100">
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-bold">9high 管理画面</h1>
          <LogoutButton />
        </div>

        {/* タブ切り替え */}
        <div className="flex gap-1 rounded-lg border border-zinc-800 bg-zinc-900 p-1">
          <Link
            href="/admin"
            className={`flex-1 rounded-md py-2 text-center text-sm font-semibold transition-colors ${
              !isShotClock && !isMyHand
                ? "bg-emerald-600 text-white"
                : "text-zinc-400 hover:text-zinc-100"
            }`}
          >
            タイムバンク
          </Link>
          <Link
            href="/admin?tab=shot-clock"
            className={`flex-1 rounded-md py-2 text-center text-sm font-semibold transition-colors ${
              isShotClock
                ? "bg-sky-600 text-white"
                : "text-zinc-400 hover:text-zinc-100"
            }`}
          >
            ショットクロック
          </Link>
          <Link
            href="/admin?tab=my-hand"
            className={`flex-1 rounded-md py-2 text-center text-sm font-semibold transition-colors ${
              isMyHand
                ? "bg-violet-600 text-white"
                : "text-zinc-400 hover:text-zinc-100"
            }`}
          >
            マイハンド
          </Link>
        </div>

        {isMyHand ? (
          <>
            <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
              <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">新しいセッション</p>
              <CreateMyHandSessionFormClient />
            </div>
            <div className="flex flex-col gap-2">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">セッション一覧</h2>
              {myHandSessions.length === 0 && <p className="text-zinc-500">まだセッションがありません。</p>}
              {myHandSessions.map((session) => (
                <Link
                  key={session.id}
                  href={`/admin/my-hand/${session.id}`}
                  className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-3 hover:border-violet-600"
                >
                  <span className="font-medium">{session.name}</span>
                  <span className="text-sm text-zinc-500">
                    {session.is_active ? "進行中" : "終了"}
                  </span>
                </Link>
              ))}
            </div>
          </>
        ) : isShotClock ? (
          <>
            <div className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
              <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">新しいセッション</p>
              <CreateShotClockSessionFormClient />
            </div>
            <div className="flex flex-col gap-2">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">セッション一覧</h2>
              {events.length === 0 && <p className="text-zinc-500">まだセッションがありません。</p>}
              {events.map((session) => (
                <Link
                  key={session.id}
                  href={`/admin/shot-clock/${session.id}`}
                  className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-900 px-4 py-3 hover:border-sky-600"
                >
                  <span className="font-medium">{session.name}</span>
                  <span className="text-sm text-zinc-500">{session.shot_clock_seconds}秒 / チップ{session.chip_seconds}秒</span>
                </Link>
              ))}
            </div>
          </>
        ) : (
          <>
            <CreateEventForm />
            <div className="flex flex-col gap-2">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">イベント一覧</h2>
              {events.length === 0 && <p className="text-zinc-500">まだイベントがありません。</p>}
              {events.map((event) => (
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
          </>
        )}
      </div>
    </div>
  );
}
