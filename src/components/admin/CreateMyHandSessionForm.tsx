"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function CreateMyHandSessionFormClient() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/my-hand/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "セッション作成に失敗しました");
      }
      const { session } = await res.json();
      setName("");
      router.push(`/admin/my-hand/${session.id}`);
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
          placeholder="2024春トナメ"
          className="w-56 rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-zinc-100"
        />
      </label>
      <button
        type="submit"
        disabled={submitting}
        className="rounded-md bg-violet-600 px-4 py-1.5 font-semibold text-white hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        作成
      </button>
      {error && <p className="w-full text-sm text-red-400">{error}</p>}
    </form>
  );
}
