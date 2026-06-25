"use client";

import { useCallback, useMemo, useState } from "react";
import { PokerTableLayout } from "@/components/dealer/PokerTableLayout";
import { SeatCard } from "@/components/dealer/SeatCard";
import { DealerControls } from "@/components/dealer/DealerControls";
import { useRealtimeTable } from "@/hooks/useRealtimeTable";
import { useRealtimePlayers } from "@/hooks/useRealtimePlayers";
import { useNowTick } from "@/hooks/useNowTick";
import { useServerClockOffset } from "@/hooks/useServerClockOffset";
import type { PlayerRow, SeatAssignmentRow } from "@/types/db";

interface DealerScreenProps {
  tableId: string;
  tableLabel: string;
  seatCount: number;
  eventId: string;
  initialSeats: SeatAssignmentRow[];
  initialPlayers: PlayerRow[];
}

async function postTimerAction(path: string, body: Record<string, unknown>) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error ?? `${path} に失敗しました`);
  }
}

export function DealerScreen({
  tableId,
  tableLabel,
  seatCount,
  eventId,
  initialSeats,
  initialPlayers,
}: DealerScreenProps) {
  const seats = useRealtimeTable(tableId, initialSeats);
  const players = useRealtimePlayers(eventId, initialPlayers);
  const rawNow = useNowTick();
  const clockOffsetMs = useServerClockOffset();
  const now = rawNow + clockOffsetMs;
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const playerNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of players) map.set(p.id, p.display_name);
    return map;
  }, [players]);

  const seatsByNumber = useMemo(() => {
    const map = new Map<number, SeatAssignmentRow>();
    for (const s of seats) map.set(s.seat_number, s);
    return map;
  }, [seats]);

  const occupiedSeatNumbers = useMemo(
    () =>
      Array.from(seatsByNumber.values())
        .filter((s) => s.player_id)
        .map((s) => s.seat_number)
        .sort((a, b) => a - b),
    [seatsByNumber]
  );

  const activeSeat = useMemo(() => seats.find((s) => s.is_active_seat), [seats]);

  const nextSeatNumber = useMemo(() => {
    if (occupiedSeatNumbers.length === 0) return null;
    if (!activeSeat) return occupiedSeatNumbers[0];
    const idx = occupiedSeatNumbers.indexOf(activeSeat.seat_number);
    return occupiedSeatNumbers[(idx + 1) % occupiedSeatNumbers.length];
  }, [occupiedSeatNumbers, activeSeat]);

  const handleNext = useCallback(async () => {
    if (nextSeatNumber == null) return;
    try {
      setErrorMessage(null);
      await postTimerAction("/api/timer/start", { tableId, seatNumber: nextSeatNumber });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "操作に失敗しました");
    }
  }, [tableId, nextSeatNumber]);

  const handleToggleSeat = useCallback(
    async (seatNumber: number) => {
      const seat = seatsByNumber.get(seatNumber);
      if (!seat?.player_id) return;
      try {
        setErrorMessage(null);
        if (seat.is_active_seat) {
          await postTimerAction("/api/timer/stop", { tableId, seatNumber });
        } else {
          await postTimerAction("/api/timer/start", { tableId, seatNumber });
        }
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : "操作に失敗しました");
      }
    },
    [tableId, seatsByNumber]
  );

  return (
    <div className="flex h-screen w-full flex-col items-center gap-2 overflow-hidden bg-zinc-950 px-2 py-2">
      <DealerControls onNext={handleNext} nextDisabled={nextSeatNumber == null} tableLabel={tableLabel} />
      {errorMessage && (
        <p className="w-full max-w-5xl rounded bg-red-900/60 px-4 py-2 text-sm text-red-100">{errorMessage}</p>
      )}
      <div className="flex min-h-0 w-full flex-1 items-center justify-center">
        <PokerTableLayout
          large
          seatCount={seatCount}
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
                onToggle={() => handleToggleSeat(seatNumber)}
              />
            );
          }}
        />
      </div>
    </div>
  );
}
