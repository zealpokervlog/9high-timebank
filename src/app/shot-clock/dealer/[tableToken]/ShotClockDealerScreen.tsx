"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

// ショットクロック用の秒数フォーマット（round で 29秒/31秒バグを防ぐ）
function fmt(s: number): string {
  return formatSeconds(Math.round(s));
}

export function ShotClockDealerScreen({ tableId, tableLabel, event, initialTable }: Props) {
  const table = useRealtimeShotClock(tableId, initialTable);
  const rawNow = useNowTick();
  const clockOffsetMs = useServerClockOffset();
  const now = rawNow + clockOffsetMs;

  const display = computeShotClockDisplay(table, event, now);

  const [isPending, setIsPending] = useState(false);
  const [localChips, setLocalChips] = useState<number | null>(null);
  const [stoppedAt, setStoppedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const autoExtendRef = useRef<string | null>(null);

  // Realtime 確定でローカル状態をリセット
  useEffect(() => {
    setIsPending(false);
    setLocalChips(null);
  }, [table.sc_started_at, table.sc_chips_used]);

  // running 以外になったら stoppedAt をクリア（リセット後）
  useEffect(() => {
    if (display.phase !== "stopped") setStoppedAt(null);
  }, [display.phase]);

  // 残り 0 で自動延長
  useEffect(() => {
    if (display.phase !== "running" || display.remaining > 0) return;
    if (autoExtendRef.current === table.sc_started_at) return;
    autoExtendRef.current = table.sc_started_at;
    setLocalChips((table.sc_chips_used ?? 0) + 1);
    postJson("/api/shot-clock/extend", { tableId }).catch((err) => {
      setError(err instanceof Error ? err.message : "自動延長に失敗しました");
      setLocalChips(null);
    });
  }, [display.phase, display.remaining, table.sc_started_at, table.sc_chips_used, tableId]);

  const displayChips = localChips ?? display.chipsUsed;

  // 右ゾーン: START（idle）/ RESET+即スタート（それ以外）
  const handleRight = useCallback(async () => {
    if (isPending) return;
    setError(null);
    setIsPending(true);
    try {
      // start API はリセット+スタートを兼ねる（sc_chips_used=0, sc_started_at=now）
      await postJson("/api/shot-clock/start", { tableId });
      setTimeout(() => setIsPending(false), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "エラーが発生しました");
      setIsPending(false);
    }
  }, [isPending, tableId]);

  // 左上ゾーン: STOP（running 時のみ）—— タップ時点の残り秒数を保存
  const handleStop = useCallback(async () => {
    if (isPending || display.phase !== "running") return;
    setError(null);
    setStoppedAt(display.remaining); // タップ瞬間の残り秒数を凍結
    setIsPending(true);
    try {
      await postJson("/api/shot-clock/stop", { tableId });
      setTimeout(() => setIsPending(false), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "エラーが発生しました");
      setStoppedAt(null);
      setIsPending(false);
    }
  }, [display.phase, display.remaining, isPending, tableId]);

  // 左上ゾーン: RESUME（stopped かつ stoppedAt がある時）
  const handleResume = useCallback(async () => {
    if (isPending || display.phase !== "stopped" || stoppedAt === null) return;
    setError(null);
    setIsPending(true);
    try {
      await postJson("/api/shot-clock/resume", { tableId, remainingSeconds: stoppedAt });
      setTimeout(() => setIsPending(false), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "エラーが発生しました");
      setIsPending(false);
    }
  }, [display.phase, isPending, tableId, stoppedAt]);

  // 左下ゾーン: 時間追加（running 時のみ）
  const handleExtend = useCallback(async () => {
    if (isPending || display.phase !== "running") return;
    setError(null);
    setLocalChips((table.sc_chips_used ?? 0) + 1);
    setIsPending(true);
    try {
      await postJson("/api/shot-clock/extend", { tableId });
      setTimeout(() => setIsPending(false), 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "エラーが発生しました");
      setLocalChips(null);
      setIsPending(false);
    }
  }, [display.phase, isPending, tableId, table.sc_chips_used]);

  return (
    <div className="relative flex h-screen w-full overflow-hidden bg-sky-700">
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

      {/* 左列（上: STOP / 下: 時間追加） */}
      <div className="flex flex-1 flex-col">
        {/* 左上: STOP（running）/ RESUME（stopped） */}
        <div
          className="flex flex-1 touch-manipulation cursor-pointer select-none items-center justify-start pl-8"
          onClick={display.phase === "running" ? handleStop : handleResume}
        >
          {display.phase === "running" && (
            <div className="flex flex-col items-center gap-1 opacity-40">
              <span className="text-5xl text-white">⏹</span>
              <span className="text-xs text-white">STOP</span>
            </div>
          )}
          {display.phase === "stopped" && stoppedAt !== null && (
            <div className="flex flex-col items-center gap-1 opacity-40">
              <span className="text-5xl text-white">▶</span>
              <span className="text-xs text-white">RESUME</span>
            </div>
          )}
        </div>

        {/* 左上下の境界点線 */}
        <div className="mx-6 border-t border-dashed border-white/20" />

        {/* 左下: 時間追加 */}
        <div
          className="flex flex-1 touch-manipulation cursor-pointer select-none items-center justify-start pl-8"
          onClick={handleExtend}
        >
          {display.phase === "running" && (
            <div className="flex flex-col items-center gap-1 opacity-40">
              <span className="text-5xl font-bold text-white">+</span>
              <span className="text-xs text-white">{event.chip_seconds}秒</span>
            </div>
          )}
        </div>
      </div>

      {/* 左右の境界点線 */}
      <div className="my-6 border-l border-dashed border-white/20" />

      {/* 右列: START / RESET */}
      <div
        className="flex flex-1 touch-manipulation cursor-pointer select-none items-center justify-end pr-8"
        onClick={handleRight}
      >
        {display.phase === "idle" && (
          <div className="flex flex-col items-center gap-1 opacity-40">
            <span className="text-5xl text-white">▶</span>
            <span className="text-xs text-white">START</span>
          </div>
        )}
        {(display.phase === "running" || display.phase === "stopped") && (
          <div className="flex flex-col items-center gap-1 opacity-40">
            <span className="text-5xl text-white">↺</span>
            <span className="text-xs text-white">RESET</span>
          </div>
        )}
      </div>

      {/* 中央カウントダウン（pointer-events-none） */}
      <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center">
        {display.phase === "idle" && (
          <p
            className="font-bold tabular-nums leading-none text-white opacity-30"
            style={{ fontSize: "clamp(80px, 22vw, 180px)" }}
          >
            {fmt(display.remaining)}
          </p>
        )}

        {display.phase === "running" && (
          <div className="flex flex-col items-center">
            <p
              className="font-bold tabular-nums leading-none text-white"
              style={{ fontSize: "clamp(80px, 22vw, 180px)" }}
            >
              {fmt(display.remaining)}
            </p>
            {displayChips > 0 && (
              <p className="mt-3 text-3xl font-bold text-white/80">
                +{displayChips}枚
              </p>
            )}
          </div>
        )}

        {display.phase === "stopped" && (
          <div className="flex flex-col items-center gap-3">
            {/* stoppedAt: タップ時点の秒数を凍結表示 */}
            <p
              className="font-bold tabular-nums leading-none text-white/60"
              style={{ fontSize: "clamp(80px, 22vw, 180px)" }}
            >
              {fmt(stoppedAt ?? 0)}
            </p>
            {display.chipsUsed > 0 && (
              <p className="text-3xl font-bold text-white/50">
                +{display.chipsUsed}枚
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
