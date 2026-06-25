"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { SeatAssignmentRow } from "@/types/db";

/**
 * 1テーブル分の seat_assignments を Realtime購読し、ローカルstateに差分マージする。
 * 通信が不安定な会場でも動かせるよう、接続が(再)確立されたタイミング(初回含む)で
 * 必ず一度フルリシンク(全件再取得)を行い、取りこぼした差分を補正する。
 */
export function useRealtimeTable(tableId: string, initialSeats: SeatAssignmentRow[]) {
  const [seats, setSeats] = useState<SeatAssignmentRow[]>(initialSeats);

  const resync = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from("seat_assignments")
      .select("*")
      .eq("table_id", tableId)
      .order("seat_number", { ascending: true });
    if (!error && data) {
      setSeats(data as SeatAssignmentRow[]);
    }
  }, [tableId]);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      .channel(`table-${tableId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "seat_assignments", filter: `table_id=eq.${tableId}` },
        (payload) => {
          setSeats((prev) => {
            if (payload.eventType === "DELETE") {
              const oldRow = payload.old as Partial<SeatAssignmentRow>;
              return prev.filter((s) => s.id !== oldRow.id);
            }
            const newRow = payload.new as SeatAssignmentRow;
            const exists = prev.some((s) => s.id === newRow.id);
            if (exists) {
              return prev.map((s) => (s.id === newRow.id ? newRow : s));
            }
            return [...prev, newRow].sort((a, b) => a.seat_number - b.seat_number);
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
  }, [tableId, resync]);

  return seats;
}
