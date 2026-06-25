"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MinutesSecondsInput } from "@/components/admin/MinutesSecondsInput";
import type { EventRow } from "@/types/db";

export function EventSettingsForm({ event }: { event: EventRow }) {
  const router = useRouter();
  const [grace, setGrace] = useState(event.default_grace_seconds);
  const [timebank, setTimebank] = useState(event.default_timebank_seconds);
  const [depleted, setDepleted] = useState(event.depleted_turn_seconds);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/events/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId: event.id,
          defaultGraceSeconds: grace,
          defaultTimebankSeconds: timebank,
          depletedTurnSeconds: depleted,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "更新に失敗しました");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "更新に失敗しました");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3 rounded-lg border border-zinc-800 bg-zinc-900 p-4">
      <label className="flex flex-col gap-1 text-sm text-zinc-400">
        デフォルト猶予時間(秒)
        <input
          type="number"
          value={grace}
          onChange={(e) => setGrace(Number(e.target.value))}
          className="w-32 rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-zinc-100"
        />
      </label>
      <MinutesSecondsInput label="デフォルト持ち時間" valueSeconds={timebank} onChangeSeconds={setTimebank} />
      <label className="flex flex-col gap-1 text-sm text-zinc-400">
        持ち時間切れ後の繰り返し時間(秒)
        <input
          type="number"
          value={depleted}
          onChange={(e) => setDepleted(Number(e.target.value))}
          className="w-32 rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-zinc-100"
        />
      </label>
      <button
        type="submit"
        disabled={submitting}
        className="rounded-md bg-emerald-600 px-4 py-1.5 font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
      >
        設定を保存
      </button>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </form>
  );
}
