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

function fmt(s: number): string {
  return formatSeconds(Math.round(s));
}

export function ShotClockDealerScreen({ tableId, tableLabel, event, initialTable }: Props) {
  const table = useRealtimeShotClock(tableId, initialTable);
  const rawNow = useNowTick();
  const clockOffsetMs = useServerClockOffset();
  const now = rawNow + clockOffsetMs;

  // --- 楽観的更新 ---
  // タップ瞬間に sc_started_at / sc_chips_used をローカル上書きし、Realtime確定でクリア
  const [localSc, setLocalSc] = useState<
    Partial<Pick<TableRow, "sc_started_at" | "sc_chips_used">>
  >({});
  const [stoppedAt, setStoppedAt] = useState<number | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoExtendRef = useRef<string | null>(null);
  // clockOffsetMs を常に最新値として callbacks から参照するための ref
  const clockOffsetRef = useRef(clockOffsetMs);
  clockOffsetRef.current = clockOffsetMs;

  // Realtime 確定でローカルオーバーライドをリセット
  useEffect(() => {
    setLocalSc({});
    setIsPending(false);
  }, [table.sc_started_at, table.sc_chips_used]);

  // displayTable: DB 値にローカル上書きを重ねる
  const displayTable = { ...table, ...localSc } as Pick<
    TableRow,
    "sc_started_at" | "sc_chips_used"
  >;
  const display = computeShotClockDisplay(displayTable, event, now);

  // stopped 以外になったら stoppedAt をクリア
  useEffect(() => {
    if (display.phase !== "stopped") setStoppedAt(null);
  }, [display.phase]);

  // 残り 0 で自動延長（楽観的更新つき）
  useEffect(() => {
    const currentStartedAt = displayTable.sc_started_at;
    if (display.phase !== "running" || display.remaining > 0 || !currentStartedAt) return;
    if (autoExtendRef.current === currentStartedAt) return;

    const newStartedAt = new Date(
      new Date(currentStartedAt).getTime() + event.chip_seconds * 1000
    ).toISOString();
    const newChips = (displayTable.sc_chips_used ?? 0) + 1;

    // autoExtendRef を先に更新して二重発火を防ぐ
    autoExtendRef.current = newStartedAt;
    setLocalSc({ sc_started_at: newStartedAt, sc_chips_used: newChips });

    postJson("/api/shot-clock/extend", { tableId }).catch((err) => {
      setError(err instanceof Error ? err.message : "自動延長に失敗しました");
      setLocalSc({});
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [display.phase, display.remaining, displayTable.sc_started_at]);

  // 右ゾーン: START（idle）/ RESET+即スタート（それ以外）
  const handleRight = useCallback(async () => {
    if (isPending) return;
    setError(null);
    setIsPending(true);
    setStoppedAt(null);
    // 楽観的: 即座にカウントダウン開始（clockOffset を足してサーバー時刻相当にする）
    setLocalSc({ sc_started_at: new Date(Date.now() + clockOffsetRef.current).toISOString(), sc_chips_used: 0 });
    try {
      await postJson("/api/shot-clock/start", { tableId });
    } catch (err) {
      setError(err instanceof Error ? err.message : "エラーが発生しました");
      setLocalSc({});
    } finally {
      setIsPending(false);
    }
  }, [isPending, tableId]);

  // 左上: STOP（running 時）
  const handleStop = useCallback(async () => {
    if (isPending || display.phase !== "running") return;
    setError(null);
    const frozen = display.remaining;
    // 楽観的: 即座に凍結表示
    setStoppedAt(frozen);
    setLocalSc({ sc_started_at: null, sc_chips_used: displayTable.sc_chips_used ?? 0 });
    setIsPending(true);
    try {
      await postJson("/api/shot-clock/stop", { tableId });
    } catch (err) {
      setError(err instanceof Error ? err.message : "エラーが発生しました");
      setLocalSc({});
      setStoppedAt(null);
    } finally {
      setIsPending(false);
    }
  }, [display.phase, display.remaining, displayTable.sc_chips_used, isPending, tableId]);

  // 左上: RESUME（stopped 時）
  const handleResume = useCallback(async () => {
    if (isPending || display.phase !== "stopped" || stoppedAt === null) return;
    setError(null);
    const elapsed = Math.max(0, event.shot_clock_seconds - stoppedAt);
    const newStartedAt = new Date(Date.now() + clockOffsetRef.current - elapsed * 1000).toISOString();
    // 楽観的: 即座に再開
    setLocalSc({ sc_started_at: newStartedAt, sc_chips_used: displayTable.sc_chips_used });
    setIsPending(true);
    try {
      await postJson("/api/shot-clock/resume", { tableId, remainingSeconds: stoppedAt });
    } catch (err) {
      setError(err instanceof Error ? err.message : "エラーが発生しました");
      setLocalSc({});
    } finally {
      setIsPending(false);
    }
  }, [display.phase, displayTable.sc_chips_used, event.shot_clock_seconds, isPending, stoppedAt, tableId]);

  // 左下: 時間追加（running 時）
  const handleExtend = useCallback(async () => {
    if (isPending || display.phase !== "running" || !displayTable.sc_started_at) return;
    setError(null);
    const newStartedAt = new Date(
      new Date(displayTable.sc_started_at).getTime() + event.chip_seconds * 1000
    ).toISOString();
    const newChips = (displayTable.sc_chips_used ?? 0) + 1;
    // 楽観的: 即座に秒数追加
    setLocalSc({ sc_started_at: newStartedAt, sc_chips_used: newChips });
    setIsPending(true);
    try {
      await postJson("/api/shot-clock/extend", { tableId });
    } catch (err) {
      setError(err instanceof Error ? err.message : "エラーが発生しました");
      setLocalSc({});
    } finally {
      setIsPending(false);
    }
  }, [display.phase, displayTable.sc_started_at, displayTable.sc_chips_used, event.chip_seconds, isPending, tableId]);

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

      {/* 左列（上: STOP/RESUME / 下: 時間追加） */}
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
            {display.chipsUsed > 0 && (
              <p className="mt-3 text-3xl font-bold text-white/80">
                +{display.chipsUsed}枚
              </p>
            )}
          </div>
        )}

        {display.phase === "stopped" && (
          <div className="flex flex-col items-center gap-3">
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
