"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { MyHandPlayerRow } from "@/types/db";

export function useRealtimeMyHand(sessionId: string, initialPlayers: MyHandPlayerRow[]) {
  const [players, setPlayers] = useState<MyHandPlayerRow[]>(initialPlayers);

  const resync = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from("my_hand_players")
      .select("*")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: true });
    if (!error && data) setPlayers(data as MyHandPlayerRow[]);
  }, [sessionId]);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      .channel(`my-hand-${sessionId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "my_hand_players",
          filter: `session_id=eq.${sessionId}`,
        },
        (payload) => {
          setPlayers((prev) => {
            if (payload.eventType === "DELETE") {
              const old = payload.old as Partial<MyHandPlayerRow>;
              return prev.filter((p) => p.id !== old.id);
            }
            const newRow = payload.new as MyHandPlayerRow;
            const exists = prev.some((p) => p.id === newRow.id);
            if (exists) return prev.map((p) => (p.id === newRow.id ? newRow : p));
            return [...prev, newRow].sort(
              (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
            );
          });
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") resync();
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [sessionId, resync]);

  return players;
}
