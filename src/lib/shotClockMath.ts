import { formatSeconds } from "@/lib/timerMath";
import type { EventRow, TableRow } from "@/types/db";

export type ShotClockPhase = "idle" | "shot" | "timebank" | "stopped";

export interface ShotClockDisplay {
  phase: ShotClockPhase;
  /** shot フェーズの残り秒数 */
  shotRemaining: number;
  /** 現在のチップ内残り秒数 */
  chipRemaining: number;
  /** 現在使用中または確定済みのチップ枚数 */
  chipsUsed: number;
  /** 操作対象の席番号（idle 時は null） */
  activeSeat: number | null;
}

export function computeShotClockDisplay(
  table: Pick<TableRow, "sc_seat" | "sc_started_at" | "sc_chips_used">,
  event: Pick<EventRow, "shot_clock_seconds" | "chip_seconds">,
  nowMs: number
): ShotClockDisplay {
  const { sc_seat, sc_started_at, sc_chips_used } = table;
  const { shot_clock_seconds, chip_seconds } = event;

  // idle: 何も選ばれていない
  if (sc_seat === null) {
    return { phase: "idle", shotRemaining: shot_clock_seconds, chipRemaining: chip_seconds, chipsUsed: 0, activeSeat: null };
  }

  // stopped: STOP 済み（チップ枚数確定）
  if (sc_started_at === null) {
    return { phase: "stopped", shotRemaining: 0, chipRemaining: 0, chipsUsed: sc_chips_used ?? 0, activeSeat: sc_seat };
  }

  // running: カウント中
  const elapsedMs = nowMs - new Date(sc_started_at).getTime();
  const elapsedSec = Math.max(0, elapsedMs / 1000);

  if (elapsedSec < shot_clock_seconds) {
    // shot フェーズ
    const shotRemaining = shot_clock_seconds - elapsedSec;
    return { phase: "shot", shotRemaining, chipRemaining: chip_seconds, chipsUsed: 0, activeSeat: sc_seat };
  }

  // timebank フェーズ
  const timebankElapsed = elapsedSec - shot_clock_seconds;
  const chipsUsed = Math.ceil(timebankElapsed / chip_seconds) || 1;
  const chipRemaining = chipsUsed * chip_seconds - timebankElapsed;
  return { phase: "timebank", shotRemaining: 0, chipRemaining, chipsUsed, activeSeat: sc_seat };
}

export { formatSeconds };
