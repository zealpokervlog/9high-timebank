"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { SeatAssignmentRow, TableRow } from "@/types/db";

/**
 * 管理画面はイベント横断で全テーブルの座席状況を見る必要があるため、
 * table単位ではなくevent_id単位でtables/seat_assignmentsをRealtime購読する。
 */
export function useRealtimeEvent(eventId: string, initialTables: TableRow[], initialSeats: SeatAssignmentRow[]) {
  const [tables, setTables] = useState<TableRow[]>(initialTables);
  const [seats, setSeats] = useState<SeatAssignmentRow[]>(initialSeats);

  const resync = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    const [{ data: tableData }, { data: seatData }] = await Promise.all([
      supabase.from("tables").select("*").eq("event_id", eventId).order("created_at"),
      supabase.from("seat_assignments").select("*").eq("event_id", eventId).order("seat_number"),
    ]);
    if (tableData) setTables(tableData as TableRow[]);
    if (seatData) setSeats(seatData as SeatAssignmentRow[]);
  }, [eventId]);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      .channel(`event-${eventId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tables", filter: `event_id=eq.${eventId}` },
        (payload) => {
          setTables((prev) => {
            if (payload.eventType === "DELETE") {
              const oldRow = payload.old as Partial<TableRow>;
              return prev.filter((t) => t.id !== oldRow.id);
            }
            const newRow = payload.new as TableRow;
            const exists = prev.some((t) => t.id === newRow.id);
            return exists ? prev.map((t) => (t.id === newRow.id ? newRow : t)) : [...prev, newRow];
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "seat_assignments", filter: `event_id=eq.${eventId}` },
        (payload) => {
          setSeats((prev) => {
            if (payload.eventType === "DELETE") {
              const oldRow = payload.old as Partial<SeatAssignmentRow>;
              return prev.filter((s) => s.id !== oldRow.id);
            }
            const newRow = payload.new as SeatAssignmentRow;
            const exists = prev.some((s) => s.id === newRow.id);
            return exists ? prev.map((s) => (s.id === newRow.id ? newRow : s)) : [...prev, newRow];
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

  return { tables, seats };
}
