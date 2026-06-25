"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { PlayerRow } from "@/types/db";

/**
 * イベント全体のプレイヤー名簿をRealtime購読する。
 * 別テーブルから移動してきたプレイヤーの名前も表示できるよう、テーブル単位ではなくevent単位で持つ。
 */
export function useRealtimePlayers(eventId: string, initialPlayers: PlayerRow[]) {
  const [players, setPlayers] = useState<PlayerRow[]>(initialPlayers);

  const resync = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.from("players").select("*").eq("event_id", eventId);
    if (!error && data) {
      setPlayers(data as PlayerRow[]);
    }
  }, [eventId]);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      .channel(`players-${eventId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "players", filter: `event_id=eq.${eventId}` },
        (payload) => {
          setPlayers((prev) => {
            if (payload.eventType === "DELETE") {
              const oldRow = payload.old as Partial<PlayerRow>;
              return prev.filter((p) => p.id !== oldRow.id);
            }
            const newRow = payload.new as PlayerRow;
            const exists = prev.some((p) => p.id === newRow.id);
            if (exists) {
              return prev.map((p) => (p.id === newRow.id ? newRow : p));
            }
            return [...prev, newRow];
          });
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          resync();
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [eventId, resync]);

  return players;
}
