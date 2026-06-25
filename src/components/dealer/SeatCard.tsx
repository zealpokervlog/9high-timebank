"use client";

import { computeSeatTimerDisplay, formatSeconds } from "@/lib/timerMath";
import type { SeatAssignmentRow } from "@/types/db";

interface SeatCardProps {
  seatNumber: number;
  xPercent: number;
  yPercent: number;
  seat: SeatAssignmentRow | undefined;
  playerName: string | undefined;
  now: number;
  /** 省略した場合は読み取り専用(観戦ディスプレイなど)として表示し、クリック操作を無効にする。 */
  onToggle?: () => void;
  /** 観戦ディスプレイなど、遠くから見る大画面用に文字・カードを大きく表示する。 */
  large?: boolean;
}

export function SeatCard({ seatNumber, xPercent, yPercent, seat, playerName, now, onToggle, large }: SeatCardProps) {
  const isOccupied = Boolean(seat?.player_id);
  const isInteractive = isOccupied && Boolean(onToggle);
  const display = seat ? computeSeatTimerDisplay(seat, now) : null;

  const phaseStyles = !display
    ? "bg-zinc-800 border-zinc-700"
    : display.isTimedOut
      ? "bg-red-600 border-red-400 animate-pulse"
      : display.phase === "depleted"
        ? "bg-rose-900 border-rose-600"
        : display.phase === "grace"
          ? "bg-sky-600 border-sky-400"
          : display.phase === "timebank"
            ? "bg-amber-600 border-amber-400"
            : "bg-zinc-800 border-zinc-700";

  const bigValue = display
    ? display.phase === "grace" || display.phase === "depleted"
      ? display.graceSeconds
      : display.timebankSeconds
    : 0;
  const bigLabel =
    display?.phase === "depleted" ? "持ち時間切れ" : display?.phase === "grace" ? "猶予" : "持ち時間";

  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={!isInteractive}
      className={`absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-xl border-2 text-white shadow-lg transition-colors ${phaseStyles} ${
        isInteractive ? "cursor-pointer" : "cursor-default"
      } ${isOccupied ? "" : "opacity-50"}`}
      style={{
        left: `${xPercent}%`,
        top: `${yPercent}%`,
        width: large ? "clamp(120px, 29cqmin, 400px)" : "clamp(56px, 15cqmin, 124px)",
        padding: large ? "clamp(4px, 1.6cqmin, 14px)" : "clamp(3px, 1.4cqmin, 8px)",
        gap: large ? "clamp(1px, 0.5cqmin, 4px)" : "clamp(1px, 0.5cqmin, 4px)",
      }}
    >
      {large ? (
        <>
          <span
            className="max-w-full truncate font-semibold"
            style={{ fontSize: "clamp(16px, 4.4cqmin, 38px)" }}
          >
            {seatNumber}: {playerName ?? (isOccupied ? "..." : "空席")}
          </span>
          {display && (
            <span className="font-bold tabular-nums" style={{ fontSize: "clamp(18px, 6.2cqmin, 72px)" }}>
              {formatSeconds(bigValue)}
            </span>
          )}
        </>
      ) : (
        <>
          <span className="font-semibold tracking-wide opacity-80" style={{ fontSize: "clamp(7px, 1.6cqmin, 11px)" }}>
            SEAT {seatNumber}
          </span>
          <span className="max-w-full truncate font-medium" style={{ fontSize: "clamp(8px, 1.9cqmin, 13px)" }}>
            {playerName ?? (isOccupied ? "..." : "空席")}
          </span>
          {display && (
            <>
              <span className="font-bold tabular-nums" style={{ fontSize: "clamp(12px, 3.4cqmin, 22px)" }}>
                {formatSeconds(bigValue)}
              </span>
              <span className="opacity-80" style={{ fontSize: "clamp(6px, 1.3cqmin, 9px)" }}>
                {bigLabel}
              </span>
            </>
          )}
        </>
      )}
    </button>
  );
}
