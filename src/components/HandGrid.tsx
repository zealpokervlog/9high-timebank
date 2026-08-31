"use client";

import { RANKS, TIER_CONFIG, cellMatchesHand, getHandLabel, getHandTier } from "@/lib/myHandConfig";
import type { MyHandPlayerRow } from "@/types/db";

interface HandGridProps {
  players: Pick<MyHandPlayerRow, "my_hand" | "player_name">[];
  selectedHands?: string[];
  onCellClick?: (hand: string) => void;
  mode: "admin" | "display";
  hideLabels?: boolean;
}

const CELL_SIZE = 36; // admin セル固定px

export function HandGrid({
  players,
  selectedHands = [],
  onCellClick,
  mode,
  hideLabels = false,
}: HandGridProps) {
  const isAdmin = mode === "admin";

  return (
    <div className={isAdmin ? "overflow-x-auto" : "w-full h-full"}>
      <table
        className={[
          "border-collapse",
          isAdmin ? "table-fixed" : "w-full h-full",
        ].join(" ")}
        style={isAdmin ? { minWidth: `${CELL_SIZE * 14}px` } : undefined}
      >
        {!hideLabels && (
          <thead>
            <tr>
              <th style={isAdmin ? { width: CELL_SIZE * 0.6 } : undefined} />
              {RANKS.map((r) => (
                <th
                  key={r}
                  className="pb-0.5 text-[10px] font-bold text-zinc-400"
                  style={isAdmin ? { width: CELL_SIZE } : undefined}
                >
                  {r}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {RANKS.map((rowRank, rowIdx) => (
            <tr key={rowRank}>
              {!hideLabels && (
                <td
                  className="pr-0.5 text-[10px] font-bold text-zinc-400 whitespace-nowrap"
                  style={isAdmin ? { width: CELL_SIZE * 0.6, height: CELL_SIZE } : undefined}
                >
                  {rowRank}
                </td>
              )}
              {RANKS.map((_, colIdx) => {
                const hand = getHandLabel(rowIdx, colIdx);
                const tier = getHandTier(hand);
                const cfg = TIER_CONFIG[tier];

                // 同一ハンドに登録した全プレイヤー
                const registeredPlayers = players.filter((p) => cellMatchesHand(hand, p.my_hand));
                const count = registeredPlayers.length;
                const isRegistered = count > 0;
                const isSelected = selectedHands.includes(hand);

                // 人数に応じてリング強度を変える
                const ringClass =
                  count >= 3
                    ? "ring-4 ring-inset ring-white brightness-150"
                    : count === 2
                    ? "ring-4 ring-inset ring-white brightness-125"
                    : count === 1
                    ? "ring-2 ring-inset ring-white brightness-125"
                    : "opacity-80";

                const titleText = isRegistered
                  ? `${hand}: ${registeredPlayers.map((p) => p.player_name).join(", ")}`
                  : hand;

                return (
                  <td
                    key={colIdx}
                    onClick={() => isAdmin && onCellClick?.(hand)}
                    title={titleText}
                    className={[
                      "relative select-none transition-all border border-black/50",
                      cfg.bgClass,
                      "text-white",
                      isRegistered ? ringClass : "opacity-80",
                      isSelected ? "ring-4 ring-white scale-110 z-10 brightness-125" : "",
                      isAdmin ? "cursor-pointer hover:brightness-125 active:scale-95" : "",
                    ].join(" ")}
                    style={
                      isAdmin
                        ? { width: CELL_SIZE, height: CELL_SIZE, padding: 0 }
                        : undefined
                    }
                  >
                    {isAdmin ? (
                      /* 管理画面: 固定サイズ box、×N は絶対配置で重ねる */
                      <div
                        className="relative flex items-center justify-center"
                        style={{ width: CELL_SIZE, height: CELL_SIZE, overflow: "hidden" }}
                      >
                        <span className="text-[9px] font-bold leading-none">{hand}</span>
                        {isRegistered && (
                          <span
                            className="absolute bottom-0 left-0 right-0 overflow-hidden text-ellipsis whitespace-nowrap text-center leading-none opacity-90"
                            style={{ fontSize: "7px" }}
                          >
                            {count >= 2
                              ? `×${count} ${registeredPlayers[0].player_name}`
                              : registeredPlayers[0].player_name}
                          </span>
                        )}
                      </div>
                    ) : (
                      /* 観戦画面: ハンド名・×N をどちらも絶対配置 → 行高さに影響しない */
                      <div className="relative h-full w-full overflow-hidden">
                        {/* ハンド名: 単独なら中央、×N あるなら上寄り */}
                        <span
                          className="absolute left-0 right-0 text-center font-bold leading-none"
                          style={{
                            fontSize: "clamp(8px, 1.3vw, 16px)",
                            top: count >= 2 ? "30%" : "50%",
                            transform: "translateY(-50%)",
                          }}
                        >
                          {hand}
                        </span>
                        {/* 倍率: 下寄り中央 */}
                        {count >= 2 && (
                          <span
                            className="absolute left-0 right-0 text-center font-extrabold leading-none text-white"
                            style={{
                              fontSize: "clamp(9px, 1.4vw, 18px)",
                              bottom: "18%",
                            }}
                          >
                            ×{count}
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
