"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PokerTableLayout } from "@/components/dealer/PokerTableLayout";
import { SeatCard } from "@/components/dealer/SeatCard";
import { useRealtimeTable } from "@/hooks/useRealtimeTable";
import { useRealtimePlayers } from "@/hooks/useRealtimePlayers";
import { useNowTick } from "@/hooks/useNowTick";
import { useServerClockOffset } from "@/hooks/useServerClockOffset";
import { FullscreenButton } from "@/components/FullscreenButton";
import type { PlayerRow, SeatAssignmentRow } from "@/types/db";

interface DealerScreenProps {
  tableId: string;
  tableLabel: string;
  seatCount: number;
  eventId: string;
  initialSeats: SeatAssignmentRow[];
  initialPlayers: PlayerRow[];
}

const DEALER_LARGE_ASPECT_RATIO = 2;
const DEALER_LARGE_SEAT_LAYOUT = {
  radiusXPercent: 33,
  radiusYPercent: 36,
  centerYPercent: 46,
  gapDegrees: 50,
};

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
  // value = 操作後に期待する is_active_seat の値
  const [pendingSeats, setPendingSeats] = useState<Map<number, boolean>>(new Map());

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

  // リアルタイム更新でシートが意図した状態になったらpendingを即解除する。
  // APIのHTTP応答よりWebSocketが先に届くモバイル環境での「止まらない」バグ対策。
  useEffect(() => {
    setPendingSeats(prev => {
      if (prev.size === 0) return prev;
      let changed = false;
      const next = new Map(prev);
      for (const [seatNum, intendedActive] of prev) {
        const seat = seatsByNumber.get(seatNum);
        if (seat && seat.is_active_seat === intendedActive) {
          next.delete(seatNum);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [seatsByNumber]);

  const handleToggleSeat = useCallback(
    async (seatNumber: number) => {
      if (pendingSeats.has(seatNumber)) return;
      const seat = seatsByNumber.get(seatNumber);
      if (!seat?.player_id) return;

      const intendedActive = !seat.is_active_seat;
      setPendingSeats(prev => new Map(prev).set(seatNumber, intendedActive));
      setErrorMessage(null);

      try {
        if (seat.is_active_seat) {
          await postTimerAction("/api/timer/stop", { tableId, seatNumber });
        } else {
          await postTimerAction("/api/timer/start", { tableId, seatNumber });
        }
        // 成功後はuseEffectがリアルタイム確認でpendingを解除する。
        // リアルタイムが届かない場合のフォールバック（4秒後に強制解除）。
        setTimeout(() => {
          setPendingSeats(prev => {
            if (!prev.has(seatNumber)) return prev;
            const next = new Map(prev);
            next.delete(seatNumber);
            return next;
          });
        }, 4000);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : "操作に失敗しました");
        setPendingSeats(prev => {
          const next = new Map(prev);
          next.delete(seatNumber);
          return next;
        });
      }
    },
    [tableId, seatsByNumber, pendingSeats]
  );

  return (
    <div className="relative flex h-screen w-full flex-col items-center overflow-hidden bg-zinc-950">
      <FullscreenButton />
      <h1 className="absolute left-3 top-2 z-10 rounded bg-zinc-800/80 px-3 py-1 text-xl font-bold text-zinc-100">
        {tableLabel}
      </h1>
      {errorMessage && (
        <p className="absolute left-1/2 top-2 z-10 -translate-x-1/2 rounded bg-red-900/80 px-4 py-2 text-sm text-red-100">
          {errorMessage}
        </p>
      )}
      <div className="flex h-full w-full flex-1 items-center justify-center">
        <PokerTableLayout
          large
          largeAspectRatio={DEALER_LARGE_ASPECT_RATIO}
          largeSeatLayoutOptions={DEALER_LARGE_SEAT_LAYOUT}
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
                isPending={pendingSeats.has(seatNumber)}
                onToggle={() => handleToggleSeat(seatNumber)}
              />
            );
          }}
        />
      </div>
    </div>
  );
}
