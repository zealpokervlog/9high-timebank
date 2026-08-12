"use client";

import { useRealtimeShotClock } from "@/hooks/useRealtimeShotClock";
import { useNowTick } from "@/hooks/useNowTick";
import { useServerClockOffset } from "@/hooks/useServerClockOffset";
import { computeShotClockDisplay, formatSeconds } from "@/lib/shotClockMath";
import type { EventRow, TableRow } from "@/types/db";

interface Props {
  tableId: string;
  tableLabel: string;
  event: EventRow;
  initialTable: TableRow;
}

export function ShotClockDisplayScreen({ tableId, tableLabel, event, initialTable }: Props) {
  const table = useRealtimeShotClock(tableId, initialTable);
  const rawNow = useNowTick();
  const clockOffsetMs = useServerClockOffset();
  const now = rawNow + clockOffsetMs;

  const display = computeShotClockDisplay(table, event, now);

  const bgColor =
    display.phase === "running" ? "bg-sky-700"
    : display.phase === "stopped" ? "bg-emerald-700"
    : "bg-zinc-950";

  return (
    <div
      className={`relative flex h-screen w-full flex-col items-center justify-center overflow-hidden transition-colors duration-500 ${bgColor}`}
    >
      {/* テーブル名 */}
      <p className="absolute left-4 top-4 rounded bg-black/30 px-3 py-1 text-base font-semibold text-white/80">
        {tableLabel}
      </p>

      {/* フェーズラベル */}
      {display.phase === "running" && (
        <p className="absolute right-4 top-4 rounded bg-black/30 px-3 py-1 text-base font-semibold text-white/80">
          SHOT CLOCK
        </p>
      )}

      {/* メイン表示 */}
      {display.phase === "idle" && (
        <p className="text-4xl font-bold text-zinc-600">WAITING</p>
      )}

      {display.phase === "running" && (
        <div className="flex flex-col items-center gap-4">
          <p
            className="font-bold tabular-nums leading-none text-white"
            style={{ fontSize: "clamp(120px, 30vw, 300px)" }}
          >
            {formatSeconds(display.remaining)}
          </p>
          {display.chipsUsed > 0 && (
            <span className="rounded-full bg-white/25 px-6 py-2 text-3xl font-bold text-white">
              +{display.chipsUsed}枚追加
            </span>
          )}
        </div>
      )}

      {display.phase === "stopped" && (
        <div className="flex flex-col items-center gap-4">
          {display.chipsUsed > 0 ? (
            <p
              className="font-bold text-white"
              style={{ fontSize: "clamp(72px, 18vw, 200px)" }}
            >
              チップ {display.chipsUsed}枚
            </p>
          ) : (
            <p className="text-6xl font-bold text-white">チップ不使用</p>
          )}
        </div>
      )}
    </div>
  );
}
