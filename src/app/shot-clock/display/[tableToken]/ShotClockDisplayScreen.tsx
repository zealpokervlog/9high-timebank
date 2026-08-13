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

  return (
    <div className="relative flex h-screen w-full flex-col items-center justify-center overflow-hidden bg-sky-700">
      {/* テーブル名 */}
      <p className="absolute left-4 top-4 rounded bg-black/30 px-3 py-1 text-base font-semibold text-white/80">
        {tableLabel}
      </p>

      {display.phase === "idle" && (
        <p
          className="font-bold tabular-nums leading-none text-white opacity-30"
          style={{ fontSize: "clamp(120px, 30vw, 300px)" }}
        >
          {formatSeconds(display.remaining)}
        </p>
      )}

      {display.phase === "running" && (
        <div className="flex flex-col items-center gap-6">
          <p
            className="font-bold tabular-nums leading-none text-white"
            style={{ fontSize: "clamp(120px, 30vw, 300px)" }}
          >
            {formatSeconds(display.remaining)}
          </p>
          {display.chipsUsed > 0 && (
            <span className="rounded-full bg-white/25 px-8 py-3 text-4xl font-bold text-white">
              +{display.chipsUsed}枚
            </span>
          )}
        </div>
      )}
    </div>
  );
}
