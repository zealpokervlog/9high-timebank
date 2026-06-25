"use client";

import { useEffect, useState } from "react";

/**
 * 端末のローカル時計とSupabaseサーバーの時計のズレ(オフセット, ms)を計測する。
 * turn_started_at はSupabase(Postgres)側のnow()で記録されるため、端末の時計がずれていると
 * 「カウントダウンが数秒間動かない/急に飛ぶ」といった表示不整合が起きる。
 *
 * ブラウザから直接Supabaseのレスポンスヘッダーを読むとCORSでDateヘッダーが
 * 公開されておらず取得できないため、同一オリジンの /api/server-time を経由して中継する。
 */
export function useServerClockOffset(): number {
  const [offsetMs, setOffsetMs] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function calibrate() {
      try {
        const beforeMs = Date.now();
        const res = await fetch("/api/server-time", { cache: "no-store" });
        const afterMs = Date.now();
        const data = await res.json();
        if (typeof data.serverTimeMs !== "number") return;

        const roundTripMs = afterMs - beforeMs;
        const estimatedArrivalMs = beforeMs + roundTripMs / 2;
        if (!cancelled) setOffsetMs(data.serverTimeMs - estimatedArrivalMs);
      } catch {
        // 計測に失敗してもオフセット0(補正なし)で動作を継続する
      }
    }

    calibrate();
    const intervalId = setInterval(calibrate, 5 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(intervalId);
    };
  }, []);

  return offsetMs;
}
