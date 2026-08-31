"use client";

import { HandGrid } from "@/components/HandGrid";
import { useRealtimeMyHand } from "@/hooks/useRealtimeMyHand";
import { TIER_CONFIG } from "@/lib/myHandConfig";
import type { MyHandPlayerRow, MyHandSessionRow } from "@/types/db";

interface Props {
  session: MyHandSessionRow;
  initialPlayers: MyHandPlayerRow[];
}

export function MyHandDisplayScreen({ session, initialPlayers }: Props) {
  const players = useRealtimeMyHand(session.id, initialPlayers);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-zinc-950 text-zinc-100">
      {/* グリッドエリア */}
      <div className="flex flex-1 flex-col overflow-hidden p-1 min-w-0">
        {/* セッション名 + 人数 */}
        <div className="flex items-baseline gap-2 px-0.5 pb-0.5 shrink-0">
          <span className="text-sm font-bold leading-none truncate">{session.name}</span>
          <span className="text-[11px] text-zinc-400 leading-none shrink-0">
            {players.length}人登録中
          </span>
        </div>

        {/* グリッド */}
        <div className="flex-1 overflow-hidden min-h-0">
          <HandGrid players={players} mode="display" hideLabels />
        </div>
      </div>

      {/* ペイアウト情報サイドバー */}
      <div className="flex w-48 shrink-0 flex-col gap-4 border-l border-zinc-700 p-4">
        <p className="text-sm font-bold uppercase tracking-wide text-zinc-400">
          ペイアウト表
        </p>

        {([4, 3, 2, 1] as const).map((tier) => {
          const cfg = TIER_CONFIG[tier];
          return (
            <div key={tier} className="flex flex-col gap-1.5">
              {/* 色帯 */}
              <div className={`h-3 w-full rounded ${cfg.bgClass}`} />
              {/* チップ */}
              <p className="text-xl font-extrabold leading-tight text-white">
                {cfg.label}
              </p>
              {/* NHP */}
              <p className="text-sm leading-tight text-zinc-300">
                FT:{" "}
                <span className="font-bold text-white text-base">
                  {cfg.nhp.toLocaleString()}
                </span>
                <span className="text-zinc-400"> NHP</span>
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
