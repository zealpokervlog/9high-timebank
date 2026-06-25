import type { SeatAssignmentRow, TurnPhase } from "@/types/db";

/** 表示専用のフェーズ。"depleted" は持ち時間(remaining_seconds)が既に0の状態を示し、
 * DB上の turn_phase 列(idle/grace/timebank)とは別の表示用ラベルとして扱う。 */
export type DisplayPhase = TurnPhase | "depleted";

export interface SeatTimerDisplay {
  phase: DisplayPhase;
  graceSeconds: number;
  timebankSeconds: number;
  isRunning: boolean;
  isTimedOut: boolean;
}

/**
 * サーバーが保持する基準値(remaining_seconds, grace_remaining_seconds, turn_started_at)から、
 * 任意の時刻における表示用の残り秒数を計算する純粋関数。
 * Realtimeのpushに依存せず、クライアント側で毎フレームこの関数を呼ぶことで
 * 通信が不安定でもローカルでカウントダウンを継続できる。
 */
export function computeSeatTimerDisplay(
  seat: Pick<SeatAssignmentRow, "remaining_seconds" | "grace_remaining_seconds" | "turn_started_at">,
  nowMs: number
): SeatTimerDisplay {
  const remaining = Number(seat.remaining_seconds);
  const grace = Number(seat.grace_remaining_seconds);
  const isDepleted = remaining <= 0;

  if (!seat.turn_started_at) {
    return {
      phase: isDepleted ? "depleted" : "idle",
      graceSeconds: Math.max(0, grace),
      timebankSeconds: Math.max(0, remaining),
      isRunning: false,
      isTimedOut: remaining <= 0,
    };
  }

  const startedAtMs = new Date(seat.turn_started_at).getTime();
  const elapsedSeconds = Math.max(0, (nowMs - startedAtMs) / 1000);

  if (elapsedSeconds <= grace) {
    return {
      phase: isDepleted ? "depleted" : "grace",
      graceSeconds: grace - elapsedSeconds,
      timebankSeconds: remaining,
      isRunning: true,
      isTimedOut: false,
    };
  }

  const timebankUsed = elapsedSeconds - grace;
  const timebankSeconds = Math.max(0, remaining - timebankUsed);
  return {
    phase: isDepleted ? "depleted" : "timebank",
    graceSeconds: 0,
    timebankSeconds,
    isRunning: true,
    isTimedOut: timebankSeconds <= 0,
  };
}

export function formatSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}
