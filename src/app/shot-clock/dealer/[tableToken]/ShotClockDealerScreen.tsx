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

export function ShotClockDealerScreen({ tableId, tableLabel, event, initialTable }: Props) {
  const table = useRealtimeShotClock(tableId, initialTable);
  const rawNow = useNowTick();
  const clockOffsetMs = useServerClockOffset();
  const now = rawNow + clockOffsetMs;

  const display = computeShotClockDisplay(table, event, now);

  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setIsPending(false);
  }, [table.sc_started_at, table.sc_chips_used]);

  // 右タップ: スタート → ストップ → リセット のサイクル
  const handleRightTap = useCallback(async () => {
    if (isPending) return;
    setError(null);
    setIsPending(true);
    try {
      if (display.phase === "idle") {
        await postJson("/api/shot-clock/start", { tableId });
      } else if (display.phase === "running") {
        await postJson("/api/shot-clock/stop", { tableId });
      } else {
        await postJson("/api/shot-clock/reset", { tableId });
      }
      setTimeout(() => setIsPending(false), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "エラーが発生しました");
      setIsPending(false);
    }
  }, [display.phase, isPending, tableId]);

  // 左タップ: 時間追加（running 時のみ）
  const handleLeftTap = useCallback(async () => {
    if (isPending || display.phase !== "running") return;
    setError(null);
    setIsPending(true);
    try {
      await postJson("/api/shot-clock/extend", { tableId });
      setTimeout(() => setIsPending(false), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "エラーが発生しました");
      setIsPending(false);
    }
  }, [display.phase, isPending, tableId]);

  const bgColor =
    display.phase === "running" ? "bg-sky-700"
    : display.phase === "stopped" ? "bg-emerald-700"
    : "bg-zinc-900";

  return (
    <div className={`relative flex h-screen w-full overflow-hidden transition-colors duration-300 ${bgColor}`}>
      <FullscreenButton />

      {/* ヘッダー */}
      <div className="absolute left-0 right-0 top-0 z-10 flex items-center justify-between px-4 pt-4">
        <h1 className="rounded bg-black/30 px-3 py-1 text-lg font-bold text-white">{tableLabel}</h1>
        <span className="rounded bg-black/30 px-3 py-1 text-sm font-semibold text-white">SHOT CLOCK</span>
      </div>

      {error && (
        <div className="absolute left-0 right-0 top-16 z-10 px-4">
          <p className="rounded bg-red-900/80 px-4 py-2 text-sm text-red-100">{error}</p>
        </div>
      )}

      {/* 左タップゾーン（時間追加） */}
      <div
        className="flex flex-1 touch-manipulation cursor-pointer select-none flex-col items-center justify-center"
        onClick={handleLeftTap}
      >
        {display.phase === "running" && (
          <div className="flex flex-col items-center gap-1 opacity-50">
            <span className="text-6xl font-bold text-white">+</span>
            <span className="text-sm text-white">{event.chip_seconds}秒追加</span>
          </div>
        )}
      </div>

      {/* 中央オーバーレイ（タップを透過） */}
      <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center">
        {display.phase === "idle" && (
          <p className="text-xl font-bold text-zinc-500">右をタップでスタート</p>
        )}

        {display.phase === "running" && (
          <div className="flex flex-col items-center">
            <p
              className="font-bold tabular-nums leading-none text-white"
              style={{ fontSize: "clamp(80px, 22vw, 180px)" }}
            >
              {formatSeconds(display.remaining)}
            </p>
            {display.chipsUsed > 0 && (
              <p className="mt-2 text-2xl font-semibold text-white/70">
                +{display.chipsUsed}枚追加
              </p>
            )}
          </div>
        )}

        {display.phase === "stopped" && (
          <div className="flex flex-col items-center gap-3">
            {display.chipsUsed > 0 ? (
              <p
                className="font-bold text-white"
                style={{ fontSize: "clamp(48px, 14vw, 120px)" }}
              >
                チップ {display.chipsUsed}枚
              </p>
            ) : (
              <p className="text-4xl font-bold text-white">チップ不使用</p>
            )}
            <p className="text-base text-white/50">右をタップでリセット</p>
          </div>
        )}
      </div>

      {/* 右タップゾーン（スタート / ストップ / リセット） */}
      <div
        className="flex flex-1 touch-manipulation cursor-pointer select-none flex-col items-center justify-center"
        onClick={handleRightTap}
      >
        {display.phase === "idle" && (
          <div className="flex flex-col items-center gap-1 opacity-50">
            <span className="text-6xl text-white">▶</span>
            <span className="text-sm text-white">START</span>
          </div>
        )}
        {display.phase === "running" && (
          <div className="flex flex-col items-center gap-1 opacity-50">
            <span className="text-6xl text-white">⏹</span>
            <span className="text-sm text-white">STOP</span>
          </div>
        )}
        {display.phase === "stopped" && (
          <div className="flex flex-col items-center gap-1 opacity-50">
            <span className="text-5xl text-white">↺</span>
            <span className="text-sm text-white">RESET</span>
          </div>
        )}
      </div>
    </div>
  );
}
