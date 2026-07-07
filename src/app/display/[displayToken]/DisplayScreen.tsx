"use client";

import { useMemo } from "react";
import { useRealtimeEvent } from "@/hooks/useRealtimeEvent";
import { useRealtimePlayers } from "@/hooks/useRealtimePlayers";
import { useNowTick } from "@/hooks/useNowTick";
import { useServerClockOffset } from "@/hooks/useServerClockOffset";
import { PokerTableLayout } from "@/components/dealer/PokerTableLayout";
import { SeatCard } from "@/components/dealer/SeatCard";
import { FullscreenButton } from "@/components/FullscreenButton";
import type { PlayerRow, SeatAssignmentRow, TableRow } from "@/types/db";

interface DisplayScreenProps {
  eventId: string;
  initialTables: TableRow[];
  initialPlayers: PlayerRow[];
  initialSeats: SeatAssignmentRow[];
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
      <div className="relative flex h-dvh items-center justify-center overflow-hidden bg-zinc-950 text-2xl text-zinc-500">
        <FullscreenButton />
        現在稼働中のテーブルはありません
      </div>
    );
  }

  const columnCount = activeTables.length === 1 ? 1 : 2;
  const rowCount = Math.ceil(activeTables.length / columnCount);

  return (
    <div className="relative h-dvh overflow-hidden bg-zinc-950">
      <FullscreenButton />
      <div
        className="grid h-full gap-4 p-4"
        style={{
          gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rowCount}, 1fr)`,
        }}
      >
        {activeTables.map((table, index) => {
          const tableSeats = seatsByTable.get(table.id) ?? [];
          const seatsByNumber = new Map(tableSeats.map((s) => [s.seat_number, s]));
          const isTrailingOdd = columnCount === 2 && activeTables.length % 2 === 1 && index === activeTables.length - 1;
          return (
            <div
              key={table.id}
              className="relative flex min-h-0 min-w-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 p-3"
              style={isTrailingOdd ? { gridColumn: "1 / -1" } : undefined}
            >
              <h2 className="absolute left-3 top-2 z-10 rounded bg-zinc-800/80 px-3 py-1 text-4xl font-bold text-zinc-100">
                {table.label}
              </h2>
              <div className="flex h-full w-full items-center justify-center">
                <PokerTableLayout
                  large
                  dealerAtTop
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
