"use client";

import { useCallback, useEffect, useState } from "react";
import { useRealtimeShotClock } from "@/hooks/useRealtimeShotClock";
import { useNowTick } from "@/hooks/useNowTick";
import { useServerClockOffset } from "@/hooks/useServerClockOffset";
import { computeShotClockDisplay, formatSeconds } from "@/lib/shotClockMath";
import { FullscreenButton } from "@/components/FullscreenButton";
import type { EventRow, TableRow } from "@/types/db";

interface Props {
  tableId: string;
  tableLabel: string;
  seatCount: number;
  event: EventRow;
  initialTable: TableRow;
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

export function ShotClockDealerScreen({ tableId, tableLabel, seatCount, event, initialTable }: Props) {
  const table = useRealtimeShotClock(tableId, initialTable);
  const rawNow = useNowTick();
  const clockOffsetMs = useServerClockOffset();
  const now = rawNow + clockOffsetMs;

  const display = computeShotClockDisplay(table, event, now);

  const [selectedSeat, setSelectedSeat] = useState<number | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // リアルタイム更新でフェーズが変わったら pending を解除
  useEffect(() => {
    setIsPending(false);
  }, [table.sc_seat, table.sc_started_at, table.sc_chips_used]);

  const handleStart = useCallback(async () => {
    const seat = selectedSeat ?? display.activeSeat;
    if (!seat || isPending) return;
    setError(null);
    setIsPending(true);
    try {
      await postJson("/api/shot-clock/start", { tableId, seatNumber: seat });
      setTimeout(() => setIsPending(false), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "スタートに失敗しました");
      setIsPending(false);
    }
  }, [tableId, selectedSeat, display.activeSeat, isPending]);

  const handleStop = useCallback(async () => {
    if (isPending) return;
    setError(null);
    setIsPending(true);
    try {
      await postJson("/api/shot-clock/stop", { tableId });
      setTimeout(() => setIsPending(false), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ストップに失敗しました");
      setIsPending(false);
    }
  }, [tableId, isPending]);

  const handleReset = useCallback(async () => {
    if (isPending) return;
    setError(null);
    setIsPending(true);
    try {
      await postJson("/api/shot-clock/reset", { tableId });
      setSelectedSeat(null);
      setTimeout(() => setIsPending(false), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "リセットに失敗しました");
      setIsPending(false);
    }
  }, [tableId, isPending]);

  const phaseColors: Record<string, string> = {
    idle: "bg-zinc-900",
    shot: "bg-sky-700",
    timebank: "bg-amber-600",
    stopped: "bg-emerald-700",
  };

  const isRunning = display.phase === "shot" || display.phase === "timebank";

  return (
    <div className={`relative flex h-screen w-full flex-col items-center justify-between overflow-hidden transition-colors duration-300 ${phaseColors[display.phase]}`}>
      <FullscreenButton />

      {/* ヘッダー */}
      <div className="flex w-full items-center justify-between px-4 pt-4">
        <h1 className="rounded bg-black/30 px-3 py-1 text-lg font-bold text-white">{tableLabel}</h1>
        <span className="rounded bg-black/30 px-3 py-1 text-sm font-semibold text-white">
          SHOT CLOCK
        </span>
      </div>

      {error && (
        <p className="mx-4 rounded bg-red-900/80 px-4 py-2 text-sm text-red-100">{error}</p>
      )}

      {/* メイン表示エリア */}
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4">
        {display.phase === "idle" && (
          <p className="text-2xl font-bold text-zinc-400">席を選んでスタート</p>
        )}

        {display.phase === "shot" && (
          <>
            <p className="text-xl font-semibold text-white/80">
              シート {display.activeSeat}
            </p>
            <p
              className="font-bold tabular-nums text-white"
              style={{ fontSize: "clamp(80px, 22vw, 180px)" }}
            >
              {formatSeconds(display.shotRemaining)}
            </p>
          </>
        )}

        {display.phase === "timebank" && (
          <>
            <p className="text-xl font-semibold text-white/80">
              シート {display.activeSeat} — タイムバンク
            </p>
            <div className="flex items-center gap-3">
              <span className="rounded-full bg-white/20 px-4 py-1 text-2xl font-bold text-white">
                チップ {display.chipsUsed}枚
              </span>
            </div>
            <p
              className="font-bold tabular-nums text-white"
              style={{ fontSize: "clamp(80px, 22vw, 180px)" }}
            >
              {formatSeconds(display.chipRemaining)}
            </p>
          </>
        )}

        {display.phase === "stopped" && (
          <>
            <p className="text-xl font-semibold text-white/80">
              シート {display.activeSeat} — 終了
            </p>
            {display.chipsUsed > 0 ? (
              <p
                className="font-bold text-white"
                style={{ fontSize: "clamp(48px, 14vw, 100px)" }}
              >
                チップ {display.chipsUsed}枚使用
              </p>
            ) : (
              <p className="text-3xl font-bold text-white">チップ不使用</p>
            )}
          </>
        )}
      </div>

      {/* 席選択 */}
      {(display.phase === "idle" || display.phase === "stopped") && (
        <div className="w-full px-4 pb-2">
          <p className="mb-1.5 text-center text-sm text-white/60">シートを選択</p>
          <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${seatCount}, 1fr)` }}>
            {Array.from({ length: seatCount }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setSelectedSeat(n)}
                className={`min-h-[44px] rounded-lg font-bold text-lg transition-colors ${
                  selectedSeat === n
                    ? "bg-white text-zinc-900"
                    : "bg-white/20 text-white hover:bg-white/35"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 操作ボタン */}
      <div className="flex w-full gap-3 px-4 pb-6">
        {(display.phase === "idle" || display.phase === "stopped") && (
          <button
            type="button"
            disabled={isPending || (!selectedSeat && display.phase === "idle")}
            onClick={handleStart}
            className="flex-1 min-h-[56px] rounded-xl bg-white font-bold text-zinc-900 text-lg hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isPending ? "..." : "START"}
          </button>
        )}
        {isRunning && (
          <button
            type="button"
            disabled={isPending}
            onClick={handleStop}
            className="flex-1 min-h-[56px] rounded-xl bg-white font-bold text-zinc-900 text-lg hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isPending ? "..." : "STOP"}
          </button>
        )}
        {(isRunning || display.phase === "stopped") && (
          <button
            type="button"
            disabled={isPending}
            onClick={handleReset}
            className="min-h-[56px] rounded-xl border-2 border-white/40 px-6 font-bold text-white text-lg hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
          >
            RESET
          </button>
        )}
      </div>
    </div>
  );
}
