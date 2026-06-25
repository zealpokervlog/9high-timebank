"use client";

import { minutesSecondsToSeconds, secondsToMinutesSeconds } from "@/lib/timeFormat";

interface MinutesSecondsInputProps {
  label?: string;
  valueSeconds: number;
  onChangeSeconds: (seconds: number) => void;
}

export function MinutesSecondsInput({ label, valueSeconds, onChangeSeconds }: MinutesSecondsInputProps) {
  const { minutes, seconds } = secondsToMinutesSeconds(valueSeconds);

  return (
    <div className="flex flex-col gap-1 text-sm text-zinc-400">
      {label && <span>{label}</span>}
      <div className="flex items-center gap-1">
        <input
          type="number"
          min={0}
          value={minutes}
          onChange={(e) => onChangeSeconds(minutesSecondsToSeconds(Number(e.target.value), seconds))}
          className="w-16 rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-zinc-100"
        />
        <span>分</span>
        <input
          type="number"
          min={0}
          max={59}
          value={seconds}
          onChange={(e) => onChangeSeconds(minutesSecondsToSeconds(minutes, Number(e.target.value)))}
          className="w-16 rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-zinc-100"
        />
        <span>秒</span>
      </div>
    </div>
  );
}
