"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function CreateShotClockSessionFormClient() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [shotClockSeconds, setShotClockSeconds] = useState(30);
  const [chipSeconds, setChipSeconds] = useState(30);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/shot-clock/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, shotClockSeconds, chipSeconds }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "セッション作成に失敗しました");
      }
      const { session } = await res.json();
      setName("");
      router.push(`/admin/shot-clock/${session.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "セッション作成に失敗しました");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-sm text-zinc-400">
        セッション名
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          placeholder="〇〇杯 テーブル1"
          className="w-48 rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-zinc-100"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm text-zinc-400">
        ショット秒数
        <input
          type="number"
          min={10}
          max={120}
          value={shotClockSeconds}
          onChange={(e) => setShotClockSeconds(Number(e.target.value))}
          className="w-24 rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-zinc-100"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm text-zinc-400">
        チップ1枚の秒数
        <input
          type="number"
          min={10}
          max={120}
          value={chipSeconds}
          onChange={(e) => setChipSeconds(Number(e.target.value))}
          className="w-24 rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-zinc-100"
        />
      </label>
      <button
        type="submit"
        disabled={submitting}
        className="rounded-md bg-sky-600 px-4 py-1.5 font-semibold text-white hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        作成
      </button>
      {error && <p className="w-full text-sm text-red-400">{error}</p>}
    </form>
  );
}
