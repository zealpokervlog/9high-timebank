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
  /** API通信中であることを示す。ボタンを無効化し、スピナーを表示する。 */
  isPending?: boolean;
  /** 観戦ディスプレイなど、遠くから見る大画面用に文字・カードを大きく表示する。 */
  large?: boolean;
}

export function SeatCard({ seatNumber, xPercent, yPercent, seat, playerName, now, onToggle, isPending, large }: SeatCardProps) {
  const isOccupied = Boolean(seat?.player_id);
  const isInteractive = isOccupied && Boolean(onToggle);
  // 空席はremaining_secondsが既定値の0になっているため、占有チェックをせずに
  // 表示計算すると「持ち時間切れ」と同じ赤色になってしまう。空席は計算自体をスキップし、
  // 常にニュートラルな見た目(空席ラベルのみ)にする。
  const display = isOccupied && seat ? computeSeatTimerDisplay(seat, now) : null;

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

  const activeStyles =
    display?.isRunning && !display.isTimedOut && !isPending
      ? "ring-2 ring-white ring-offset-2 ring-offset-zinc-950 shadow-[0_0_18px_4px_rgba(255,255,255,0.45)] scale-[1.06]"
      : "";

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
      disabled={!isInteractive || isPending}
      className={`absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-xl border-2 text-white ${phaseStyles} ${activeStyles} ${
        isPending
          ? "scale-95 border-white opacity-75 transition-all duration-75"
          : "transition-[transform,box-shadow] duration-150"
      } ${isInteractive && !isPending ? "cursor-pointer" : "cursor-default"} ${isOccupied ? "" : "opacity-50"}`}
      style={{
        left: `${xPercent}%`,
        top: `${yPercent}%`,
        width: large ? "min(29cqmin, 400px)" : "clamp(56px, 15cqmin, 124px)",
        padding: large ? "min(1.6cqmin, 14px)" : "clamp(3px, 1.4cqmin, 8px)",
        gap: large ? "min(0.5cqmin, 4px)" : "clamp(1px, 0.5cqmin, 4px)",
      }}
    >
      {isPending && (
        <span className="absolute right-1 top-1 pointer-events-none">
          <svg className="h-3 w-3 animate-spin text-white" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
          </svg>
        </span>
      )}
      {large ? (
        <>
          <span
            className="max-w-full truncate font-semibold"
            style={{ fontSize: "min(4.4cqmin, 38px)" }}
          >
            {seatNumber}: {playerName ?? (isOccupied ? "..." : "空席")}
          </span>
          {display && (
            <span className="font-bold tabular-nums" style={{ fontSize: "min(6.2cqmin, 72px)" }}>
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
