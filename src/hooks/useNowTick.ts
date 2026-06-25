"use client";

import { useEffect, useState } from "react";

/**
 * intervalMsごとに再レンダリングをトリガーするための現在時刻(ms)。
 * カウントダウン表示はこのtickをきっかけに timerMath.computeSeatTimerDisplay を呼び直すだけで、
 * サーバーからの継続的なpushには依存しない。
 */
export function useNowTick(intervalMs = 200): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);

  return now;
}
