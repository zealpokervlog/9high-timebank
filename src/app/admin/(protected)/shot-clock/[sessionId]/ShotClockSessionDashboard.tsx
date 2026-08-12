"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { EventRow, TableRow } from "@/types/db";

interface Props {
  session: EventRow;
  initialTables: TableRow[];
}

async function postJson(path: string, body: Record<string, unknown>) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error ?? `${path} に失敗しました`);
  }
  return res.json();
}

export function ShotClockSessionDashboard({ session, initialTables }: Props) {
  const router = useRouter();
  const [tables, setTables] = useState<TableRow[]>(initialTables);
  const [tableLabel, setTableLabel] = useState("");
  const [seatCount, setSeatCount] = useState(9);
  const [shotClockSeconds, setShotClockSeconds] = useState(session.shot_clock_seconds);
  const [chipSeconds, setChipSeconds] = useState(session.chip_seconds);
  const [isCreatingTable, setIsCreatingTable] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreateTable(e: React.FormEvent) {
    e.preventDefault();
    if (isCreatingTable) return;
    setError(null);
    setIsCreatingTable(true);
    try {
      const { table } = await postJson("/api/admin/tables", {
        eventId: session.id,
        label: tableLabel,
        seatCount,
      });
      setTables((prev) => [...prev, table as TableRow].sort((a, b) => a.label.localeCompare(b.label)));
      setTableLabel("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "テーブル作成に失敗しました");
    } finally {
      setIsCreatingTable(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (isSavingSettings) return;
    setError(null);
    setIsSavingSettings(true);
    try {
      await postJson("/api/admin/shot-clock/sessions/update", {
        sessionId: session.id,
        shotClockSeconds,
        chipSeconds,
      });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "設定の保存に失敗しました");
    } finally {
      setIsSavingSettings(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {error && <p className="rounded bg-red-900/60 px-4 py-2 text-sm text-red-100">{error}</p>}

      {/* 設定フォーム */}
      <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">設定</h2>
        <form onSubmit={handleSaveSettings} className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm text-zinc-400">
            ショットクロック秒数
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
            disabled={isSavingSettings}
            className="rounded-md bg-sky-600 px-4 py-1.5 font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
          >
            保存
          </button>
        </form>
      </section>

      {/* テーブル一覧 */}
      <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-4">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-zinc-500">テーブル</h2>
        <form onSubmit={handleCreateTable} className="mb-4 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm text-zinc-400">
            テーブル名
            <input
              value={tableLabel}
              onChange={(e) => setTableLabel(e.target.value)}
              required
              placeholder="Table A"
              className="w-40 rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-zinc-100"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm text-zinc-400">
            席数
            <input
              type="number"
              min={1}
              max={9}
              value={seatCount}
              onChange={(e) => setSeatCount(Number(e.target.value))}
              className="w-20 rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-zinc-100"
            />
          </label>
          <button
            type="submit"
            disabled={isCreatingTable}
            className="rounded-md bg-sky-600 px-4 py-1.5 font-semibold text-white hover:bg-sky-500 disabled:opacity-50"
          >
            テーブルを追加
          </button>
        </form>

        <div className="flex flex-col gap-2">
          {tables.length === 0 && <p className="text-sm text-zinc-500">まだテーブルがありません。</p>}
          {tables.map((table) => (
            <div
              key={table.id}
              className="flex flex-col gap-1.5 rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-3"
            >
              <span className="font-medium">{table.label}</span>
              <div className="flex flex-wrap gap-3 text-sm">
                <a
                  href={`/shot-clock/dealer/${table.dealer_access_token}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sky-400 hover:underline"
                >
                  ディーラー画面を開く →
                </a>
                {table.display_access_token ? (
                  <a
                    href={`/shot-clock/display/${table.display_access_token}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-400 hover:underline"
                  >
                    観戦画面を開く →
                  </a>
                ) : (
                  <span className="text-zinc-600">観戦URL未発行</span>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
