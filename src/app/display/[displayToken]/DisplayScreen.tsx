"use client";

import { useEffect, useMemo, useState } from "react";
import { useRealtimeEvent } from "@/hooks/useRealtimeEvent";
import { useRealtimePlayers } from "@/hooks/useRealtimePlayers";
import { useNowTick } from "@/hooks/useNowTick";
import { useServerClockOffset } from "@/hooks/useServerClockOffset";
import { PokerTableLayout } from "@/components/dealer/PokerTableLayout";
import { SeatCard } from "@/components/dealer/SeatCard";
import type { PlayerRow, SeatAssignmentRow, TableRow } from "@/types/db";

interface DisplayScreenProps {
  eventId: string;
  initialTables: TableRow[];
  initialPlayers: PlayerRow[];
  initialSeats: SeatAssignmentRow[];
}

/**
 * Fire TVのブラウザ等でアドレスバーを隠すための全画面表示ボタン。
 * ブラウザの仕様上、ページ読み込み時に自動で全画面化することはできないため、
 * リモコンで選択して押す必要がある1回限りの操作として用意する。
 */
function FullscreenButton() {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handleChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", handleChange);
    return () => document.removeEventListener("fullscreenchange", handleChange);
  }, []);

  if (isFullscreen) return null;

  return (
    <button
      type="button"
      onClick={() => document.documentElement.requestFullscreen?.()}
      className="absolute right-4 top-4 z-10 rounded-md bg-zinc-800/90 px-4 py-2 text-sm font-semibold text-zinc-100 shadow-lg hover:bg-zinc-700"
    >
      全画面表示にする
    </button>
  );
}

export function DisplayScreen({ eventId, initialTables, initialPlayers, initialSeats }: DisplayScreenProps) {
  const { tables, seats } = useRealtimeEvent(eventId, initialTables, initialSeats);
  const players = useRealtimePlayers(eventId, initialPlayers);
  const rawNow = useNowTick();
  const clockOffsetMs = useServerClockOffset();
  const now = rawNow + clockOffsetMs;

  const playerNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of players) map.set(p.id, p.display_name);
    return map;
  }, [players]);

  const seatsByTable = useMemo(() => {
    const map = new Map<string, SeatAssignmentRow[]>();
    for (const s of seats) {
      if (!map.has(s.table_id)) map.set(s.table_id, []);
      map.get(s.table_id)!.push(s);
    }
    return map;
  }, [seats]);

  // 稼働中(1人以上着席)のテーブルだけを表示対象にする
  const activeTables = useMemo(
    () =>
      tables
        .filter((t) => (seatsByTable.get(t.id) ?? []).some((s) => s.player_id))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [tables, seatsByTable]
  );

  if (activeTables.length === 0) {
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-zinc-950 text-2xl text-zinc-500">
        <FullscreenButton />
        現在稼働中のテーブルはありません
      </div>
    );
  }

  const columnCount = activeTables.length === 1 ? 1 : 2;

  return (
    <div className="relative min-h-screen bg-zinc-950">
      <FullscreenButton />
      <div
        className="grid min-h-screen gap-4 p-4"
        style={{
          gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
          gridAutoRows: "auto",
          alignContent: "center",
        }}
      >
        {activeTables.map((table, index) => {
          const tableSeats = seatsByTable.get(table.id) ?? [];
          const seatsByNumber = new Map(tableSeats.map((s) => [s.seat_number, s]));
          const isTrailingOdd = columnCount === 2 && activeTables.length % 2 === 1 && index === activeTables.length - 1;
          return (
            <div
              key={table.id}
              className="relative flex aspect-[16/9] items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 p-3"
              style={isTrailingOdd ? { gridColumn: "1 / -1" } : undefined}
            >
              <h2 className="absolute left-3 top-2 z-10 rounded bg-zinc-800/80 px-3 py-1 text-4xl font-bold text-zinc-100">
                {table.label}
              </h2>
              <div className="flex h-full w-full items-center justify-center">
                <PokerTableLayout
                  large
                  seatCount={table.seat_count}
                  renderSeat={(seatNumber, x, y) => {
                    const seat = seatsByNumber.get(seatNumber);
                    return (
                      <SeatCard
                        key={seatNumber}
                        large
                        seatNumber={seatNumber}
                        xPercent={x}
                        yPercent={y}
                        seat={seat}
                        playerName={seat?.player_id ? playerNameById.get(seat.player_id) : undefined}
                        now={now}
                      />
                    );
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
