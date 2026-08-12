"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { TableRow } from "@/types/db";

/**
 * 1テーブルのショットクロック状態（tables.sc_* カラム）を Realtime購読する。
 * useRealtimeTable と同パターン: 接続確立時に必ずフルリシンクを行う。
 */
export function useRealtimeShotClock(tableId: string, initialTable: TableRow): TableRow {
  const [table, setTable] = useState<TableRow>(initialTable);

  const resync = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase
      .from("tables")
      .select("*")
      .eq("id", tableId)
      .maybeSingle();
    if (!error && data) {
      setTable(data as TableRow);
    }
  }, [tableId]);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      .channel(`shot-clock-${tableId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "tables", filter: `id=eq.${tableId}` },
        (payload) => {
          setTable(payload.new as TableRow);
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

  return table;
}
