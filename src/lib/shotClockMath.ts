import { formatSeconds } from "@/lib/timerMath";
import type { EventRow, TableRow } from "@/types/db";

export type ShotClockPhase = "idle" | "running" | "stopped";

export interface ShotClockDisplay {
  phase: ShotClockPhase;
  /** カウントダウン残り秒数（running 時） */
  remaining: number;
  /** 追加した時間の回数（running 中: 追加済み枚数 / stopped: 確定枚数） */
  chipsUsed: number;
}

export function computeShotClockDisplay(
  table: Pick<TableRow, "sc_started_at" | "sc_chips_used">,
  event: Pick<EventRow, "shot_clock_seconds">,
  nowMs: number
): ShotClockDisplay {
  const { sc_started_at, sc_chips_used } = table;
  const { shot_clock_seconds } = event;

  if (sc_started_at !== null) {
    const elapsedSec = Math.max(0, (nowMs - new Date(sc_started_at).getTime()) / 1000);
    const remaining = Math.max(0, shot_clock_seconds - elapsedSec);
    return { phase: "running", remaining, chipsUsed: sc_chips_used ?? 0 };
  }

  if (sc_chips_used !== null) {
    return { phase: "stopped", remaining: 0, chipsUsed: sc_chips_used };
  }

  return { phase: "idle", remaining: shot_clock_seconds, chipsUsed: 0 };
}

export { formatSeconds };
