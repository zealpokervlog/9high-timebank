"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { useRealtimeEvent } from "@/hooks/useRealtimeEvent";
import { useRealtimePlayers } from "@/hooks/useRealtimePlayers";
import { useNowTick } from "@/hooks/useNowTick";
import { useServerClockOffset } from "@/hooks/useServerClockOffset";
import { LogoutButton } from "@/components/admin/LogoutButton";
import { EventSettingsForm } from "@/components/admin/EventSettingsForm";
import { MinutesSecondsInput } from "@/components/admin/MinutesSecondsInput";
import { computeSeatTimerDisplay, formatSeconds } from "@/lib/timerMath";
import type { EventRow, PlayerRow, SeatAssignmentRow, TableRow } from "@/types/db";

interface AdminDashboardProps {
  event: EventRow;
  initialTables: TableRow[];
  initialPlayers: PlayerRow[];
  initialSeats: SeatAssignmentRow[];
}

async function postJson(path: string, body: Record<string, unknown>) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error ?? `${path} に失敗しました`);
  }
  return res.json();
}

/**
 * 着席中は「現在の持ち時間」、未着席は「次回着席時の持ち時間」を編集する欄。
 * 「編集」ボタンを押した瞬間のライブ値を初期値として開く一時的な編集モード。
 */
function PlayerTimeEditor({
  initialSeconds,
  title,
  onSubmit,
  onCancel,
}: {
  initialSeconds: number;
  title: string;
  onSubmit: (seconds: number) => void;
  onCancel: () => void;
}) {
  const [seconds, setSeconds] = useState(initialSeconds);
  return (
    <div className="flex items-center gap-1.5">
      <MinutesSecondsInput valueSeconds={seconds} onChangeSeconds={setSeconds} />
      <button
        type="button"
        onClick={() => onSubmit(seconds)}
        className="rounded-md border border-zinc-700 px-2 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
        title={title}
      >
        設定
      </button>
      <button
        type="button"
        onClick={onCancel}
        className="rounded-md border border-zinc-700 px-2 py-1 text-xs text-zinc-500 hover:bg-zinc-800"
      >
        キャンセル
      </button>
    </div>
  );
}

/**
 * 持ち時間列: 通常時はディーラー画面と同じ計算式でライブ表示し(Realtime更新にも追従)、
 * 「編集」を押したときだけその場の値を初期値にしたPlayerTimeEditorを開く。
 */
function PlayerTimeCell({
  seat,
  fallbackSeconds,
  now,
  title,
  onSubmit,
}: {
  seat: SeatAssignmentRow | undefined;
  fallbackSeconds: number;
  now: number;
  title: string;
  onSubmit: (seconds: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const liveSeconds = seat ? computeSeatTimerDisplay(seat, now).timebankSeconds : fallbackSeconds;

  if (editing) {
    return (
      <PlayerTimeEditor
        initialSeconds={liveSeconds}
        title={title}
        onSubmit={(value) => {
          onSubmit(value);
          setEditing(false);
        }}
        onCancel={() => setEditing(false)}
      />
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span className="tabular-nums">{formatSeconds(liveSeconds)}</span>
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="rounded-md border border-zinc-700 px-2 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
      >
        編集
      </button>
    </div>
  );
}

export function AdminDashboard({ event, initialTables, initialPlayers, initialSeats }: AdminDashboardProps) {
  const { tables, seats } = useRealtimeEvent(event.id, initialTables, initialSeats);
  const players = useRealtimePlayers(event.id, initialPlayers);
  const rawNow = useNowTick();
  const clockOffsetMs = useServerClockOffset();
  const now = rawNow + clockOffsetMs;
  const [error, setError] = useState<string | null>(null);

  const [tableLabel, setTableLabel] = useState("");
  const [seatCount, setSeatCount] = useState(9);
  const [playerName, setPlayerName] = useState("");
  const [playerGraceOverride, setPlayerGraceOverride] = useState("");
  const [playerTimebankOverride, setPlayerTimebankOverride] = useState(event.default_timebank_seconds);
  const [playerSeatId, setPlayerSeatId] = useState("");
  const [dragOverSeatId, setDragOverSeatId] = useState<string | null>(null);
  const [vacateDragOver, setVacateDragOver] = useState(false);
  const [isCreatingTable, setIsCreatingTable] = useState(false);
  const [isCreatingPlayer, setIsCreatingPlayer] = useState(false);
  // 連打・ドラッグの二重発火で同じプレイヤーに対する移動/退席を多重送信しないためのガード。
  const [pendingPlayerIds, setPendingPlayerIds] = useState<Set<string>>(new Set());

  function setPlayerPending(playerId: string, pending: boolean) {
    setPendingPlayerIds((prev) => {
      const next = new Set(prev);
      if (pending) next.add(playerId);
      else next.delete(playerId);
      return next;
    });
  }

  const tableLabelById = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of tables) map.set(t.id, t.label);
    return map;
  }, [tables]);

  const seatByPlayerId = useMemo(() => {
    const map = new Map<string, SeatAssignmentRow>();
    for (const s of seats) if (s.player_id) map.set(s.player_id, s);
    return map;
  }, [seats]);

  const emptySeats = useMemo(
    () =>
      seats
        .filter((s) => !s.player_id)
        .sort((a, b) => (tableLabelById.get(a.table_id) ?? "").localeCompare(tableLabelById.get(b.table_id) ?? "") || a.seat_number - b.seat_number),
    [seats, tableLabelById]
  );

  const vacatedCount = useMemo(
    () => players.filter((p) => !seatByPlayerId.has(p.id)).length,
    [players, seatByPlayerId]
  );

  // プレイヤー名(A3, B1など)は最初に座った場所の名残なので、試合中に席移動が起きると
  // 実際の現在地とズレてしまう。一覧は名前ではなく現在の卓・席番号で並べる。
  const sortedPlayers = useMemo(
    () =>
      [...players].sort((a, b) => {
        const seatA = seatByPlayerId.get(a.id);
        const seatB = seatByPlayerId.get(b.id);
        if (seatA && seatB) {
          const labelA = tableLabelById.get(seatA.table_id) ?? "";
          const labelB = tableLabelById.get(seatB.table_id) ?? "";
          return labelA.localeCompare(labelB) || seatA.seat_number - seatB.seat_number;
        }
        if (seatA && !seatB) return -1;
        if (!seatA && seatB) return 1;
        return 0;
      }),
    [players, seatByPlayerId, tableLabelById]
  );

  async function handleCreateTable(e: React.FormEvent) {
    e.preventDefault();
    if (isCreatingTable) return;
    setError(null);
    setIsCreatingTable(true);
    try {
      await postJson("/api/admin/tables", { eventId: event.id, label: tableLabel, seatCount });
      setTableLabel("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "テーブル作成に失敗しました");
    } finally {
      setIsCreatingTable(false);
    }
  }

  async function handleCreatePlayer(e: React.FormEvent) {
    e.preventDefault();
    if (isCreatingPlayer) return;
    setError(null);
    setIsCreatingPlayer(true);
    try {
      const { player } = await postJson("/api/admin/players", {
        eventId: event.id,
        displayName: playerName,
        graceSecondsOverride: playerGraceOverride === "" ? null : Number(playerGraceOverride),
        timebankSecondsOverride: playerTimebankOverride,
      });
      setPlayerName("");
      setPlayerGraceOverride("");
      setPlayerTimebankOverride(event.default_timebank_seconds);
      setPlayerSeatId("");
      if (playerSeatId) {
        const target = seats.find((s) => s.id === playerSeatId);
        if (target) {
          try {
            await postJson("/api/timer/move", {
              playerId: player.id,
              toTableId: target.table_id,
              toSeatNumber: target.seat_number,
            });
          } catch (moveErr) {
            setError(
              `プレイヤー「${player.display_name}」は作成されましたが、席への着席に失敗しました(未着席のまま登録されています): ${
                moveErr instanceof Error ? moveErr.message : "不明なエラー"
              }`
            );
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "プレイヤー作成に失敗しました");
    } finally {
      setIsCreatingPlayer(false);
    }
  }

  async function handleSetPlayerTime(player: PlayerRow, seat: SeatAssignmentRow | undefined, value: number) {
    setError(null);
    try {
      if (seat) {
        await postJson("/api/admin/seats/set-remaining", {
          tableId: seat.table_id,
          seatNumber: seat.seat_number,
          remainingSeconds: value,
        });
      } else {
        await postJson("/api/admin/players/update", {
          playerId: player.id,
          graceSecondsOverride: player.grace_seconds_override,
          timebankSecondsOverride: value,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "持ち時間の更新に失敗しました");
    }
  }

  async function handleMove(playerId: string, seatId: string) {
    if (!seatId) return;
    if (pendingPlayerIds.has(playerId)) return;
    const target = seats.find((s) => s.id === seatId);
    if (!target) return;
    setError(null);
    setPlayerPending(playerId, true);
    try {
      await postJson("/api/timer/move", { playerId, toTableId: target.table_id, toSeatNumber: target.seat_number });
    } catch (err) {
      setError(err instanceof Error ? err.message : "移動に失敗しました");
    } finally {
      setPlayerPending(playerId, false);
    }
  }

  function handleDragStart(e: React.DragEvent, playerId: string) {
    e.dataTransfer.setData("text/player-id", playerId);
    e.dataTransfer.effectAllowed = "move";
  }

  function handleDragOver(e: React.DragEvent, seat: SeatAssignmentRow) {
    if (seat.player_id) return;
    e.preventDefault();
    setDragOverSeatId(seat.id);
  }

  async function handleDrop(e: React.DragEvent, seat: SeatAssignmentRow) {
    e.preventDefault();
    setDragOverSeatId(null);
    if (seat.player_id) return;
    const playerId = e.dataTransfer.getData("text/player-id");
    if (!playerId) return;
    await handleMove(playerId, seat.id);
  }

  async function handleVacate(seat: SeatAssignmentRow) {
    if (!seat.player_id || pendingPlayerIds.has(seat.player_id)) return;
    setError(null);
    setPlayerPending(seat.player_id, true);
    try {
      await postJson("/api/admin/seats/vacate", { tableId: seat.table_id, seatNumber: seat.seat_number });
    } catch (err) {
      setError(err instanceof Error ? err.message : "退席処理に失敗しました");
    } finally {
      setPlayerPending(seat.player_id, false);
    }
  }

  async function handleDelete(playerId: string, playerName: string) {
    if (!window.confirm(`「${playerName}」を削除しますか？この操作は元に戻せません。`)) return;
    if (pendingPlayerIds.has(playerId)) return;
    setError(null);
    setPlayerPending(playerId, true);
    try {
      await postJson("/api/admin/players/delete", { playerId });
    } catch (err) {
      setError(err instanceof Error ? err.message : "削除に失敗しました");
    } finally {
      setPlayerPending(playerId, false);
    }
  }

  async function handleDeleteVacated() {
    if (!window.confirm(`退席中の${vacatedCount}人を全員削除しますか？この操作は元に戻せません。`)) return;
    setError(null);
    try {
      await postJson("/api/admin/players/delete-vacated", { eventId: event.id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "一括削除に失敗しました");
    }
  }

  function handleVacateZoneDragOver(e: React.DragEvent) {
    e.preventDefault();
    setVacateDragOver(true);
  }

  async function handleVacateZoneDrop(e: React.DragEvent) {
    e.preventDefault();
    setVacateDragOver(false);
    const playerId = e.dataTransfer.getData("text/player-id");
    if (!playerId) return;
    const seat = seatByPlayerId.get(playerId);
    if (!seat) return;
    await handleVacate(seat);
  }

  return (
    <div className="min-h-screen bg-zinc-950 px-6 py-8 text-zinc-100">
      <div className="mx-auto flex max-w-5xl flex-col gap-6">
        <div className="flex items-center justify-between">
          <div>
            <Link href="/admin" className="text-sm text-zinc-500 hover:underline">
              ← イベント一覧
            </Link>
            <h1 className="text-xl font-bold">{event.name}</h1>
            <a
              href={`/display/${event.display_access_token}`}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-emerald-400 hover:underline"
            >
              観戦ディスプレイを開く →
            </a>
          </div>
          <LogoutButton />
        </div>

        {error && <p className="rounded bg-red-900/60 px-4 py-2 text-sm text-red-100">{error}</p>}

        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">イベント設定</h2>
          <EventSettingsForm event={event} />
        </section>

        <section className="flex flex-col gap-3 rounded-lg border border-zinc-800 bg-zinc-900 p-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">テーブル</h2>
          <form onSubmit={handleCreateTable} className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm text-zinc-400">
              テーブル名
              <input
                value={tableLabel}
                onChange={(e) => setTableLabel(e.target.value)}
                required
                placeholder="Table 2"
                className="w-40 rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-zinc-100"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm text-zinc-400">
              席数
              <input
                type="number"
                min={1}
                max={9}
                value={seatCount}
                onChange={(e) => setSeatCount(Number(e.target.value))}
                className="w-20 rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-zinc-100"
              />
            </label>
            <button
              type="submit"
              disabled={isCreatingTable}
              className="rounded-md bg-emerald-600 px-4 py-1.5 font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              テーブルを追加
            </button>
          </form>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {tables.map((table) => {
              const tableSeats = seats.filter((s) => s.table_id === table.id).sort((a, b) => a.seat_number - b.seat_number);
              return (
                <div key={table.id} className="rounded-lg border border-zinc-800 bg-zinc-950 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-medium">{table.label}</span>
                    <a
                      href={`/dealer/${table.dealer_access_token}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-emerald-400 hover:underline"
                    >
                      ディーラー画面を開く →
                    </a>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {tableSeats.map((seat) => {
                      const player = players.find((p) => p.id === seat.player_id);
                      const isDragOver = dragOverSeatId === seat.id;
                      const isPending = Boolean(player) && pendingPlayerIds.has(player!.id);
                      return (
                        <div
                          key={seat.id}
                          draggable={Boolean(player) && !isPending}
                          onDragStart={(e) => player && !isPending && handleDragStart(e, player.id)}
                          onDragOver={(e) => handleDragOver(e, seat)}
                          onDragLeave={() => setDragOverSeatId((prev) => (prev === seat.id ? null : prev))}
                          onDrop={(e) => handleDrop(e, seat)}
                          className={`rounded px-2 py-1 ${
                            player ? "cursor-grab bg-amber-900/60 text-amber-100 active:cursor-grabbing" : "text-zinc-500"
                          } ${isDragOver ? "bg-emerald-700 text-white ring-2 ring-emerald-400" : !player ? "bg-zinc-800" : ""} ${
                            isPending ? "opacity-50" : ""
                          }`}
                        >
                          {seat.seat_number}: {player?.display_name ?? "空席"}
                        </div>
                      );
                    })}
                  </div>
                  <p className="mt-1.5 text-[11px] text-zinc-600">プレイヤーをドラッグして空席にドロップすると移動できます</p>
                </div>
              );
            })}
          </div>
        </section>

        <section
          onDragOver={handleVacateZoneDragOver}
          onDragLeave={() => setVacateDragOver(false)}
          onDrop={handleVacateZoneDrop}
          className={`rounded-lg border-2 border-dashed p-4 text-center text-sm transition-colors ${
            vacateDragOver ? "border-red-400 bg-red-900/40 text-red-100" : "border-red-900 bg-red-950/30 text-red-300"
          }`}
        >
          退席ゾーン — プレイヤーをここにドラッグすると席から外します(持ち時間は保存され、次に着席したときに引き継がれます)
        </section>

        <section className="flex flex-col gap-3 rounded-lg border border-zinc-800 bg-zinc-900 p-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500">プレイヤー</h2>
          <form onSubmit={handleCreatePlayer} className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm text-zinc-400">
              プレイヤー名
              <input
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                required
                className="w-48 rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-zinc-100"
              />
            </label>
            <MinutesSecondsInput
              label="初期持ち時間"
              valueSeconds={playerTimebankOverride}
              onChangeSeconds={setPlayerTimebankOverride}
            />
            <label className="flex flex-col gap-1 text-sm text-zinc-400">
              初期猶予時間(秒)
              <input
                type="number"
                value={playerGraceOverride}
                onChange={(e) => setPlayerGraceOverride(e.target.value)}
                placeholder={String(event.default_grace_seconds)}
                className="w-32 rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-zinc-100"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm text-zinc-400">
              着席させる席(任意)
              <select
                value={playerSeatId}
                onChange={(e) => setPlayerSeatId(e.target.value)}
                className="rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-zinc-100"
              >
                <option value="">未着席のまま</option>
                {emptySeats.map((s) => (
                  <option key={s.id} value={s.id}>
                    {tableLabelById.get(s.table_id) ?? "?"} - {s.seat_number}番
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              disabled={isCreatingPlayer}
              className="rounded-md bg-emerald-600 px-4 py-1.5 font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              プレイヤーを追加
            </button>
          </form>

          {vacatedCount > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleDeleteVacated}
                className="rounded-md border border-red-800 px-3 py-1.5 text-sm text-red-400 hover:bg-red-900/40"
              >
                退席者を全員削除（{vacatedCount}人）
              </button>
            </div>
          )}

          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-zinc-500">
                <th className="py-1">名前</th>
                <th className="py-1">現在の席</th>
                <th className="py-1">持ち時間</th>
                <th className="py-1">移動先</th>
                <th className="py-1" />
              </tr>
            </thead>
            <tbody>
              {sortedPlayers.map((player, index) => {
                const seat = seatByPlayerId.get(player.id);
                const isDepleted = Boolean(seat) && seat!.remaining_seconds <= 0;
                const isPending = pendingPlayerIds.has(player.id);
                const groupLabel = seat ? tableLabelById.get(seat.table_id) ?? "?" : "未着席";
                const prevSeat = index > 0 ? seatByPlayerId.get(sortedPlayers[index - 1].id) : undefined;
                const prevGroupLabel =
                  index === 0 ? null : prevSeat ? tableLabelById.get(prevSeat.table_id) ?? "?" : "未着席";
                const showGroupHeader = groupLabel !== prevGroupLabel;
                return (
                  <Fragment key={player.id}>
                    {showGroupHeader && (
                      <tr>
                        <td
                          colSpan={5}
                          className={`text-center text-xs font-semibold uppercase tracking-wide text-zinc-500 ${
                            index === 0 ? "pb-1" : "border-t-2 border-zinc-700 pb-1 pt-4"
                          }`}
                        >
                          {groupLabel}
                        </td>
                      </tr>
                    )}
                    <tr className="border-t border-zinc-800">
                      <td className="py-2">
                        {player.display_name}
                        {isDepleted && (
                          <span className="ml-2 rounded bg-rose-900 px-1.5 py-0.5 text-[10px] text-rose-200">
                            持ち時間切れ
                          </span>
                        )}
                      </td>
                      <td className="py-2 text-zinc-400">
                        {seat ? `${tableLabelById.get(seat.table_id) ?? "?"} - ${seat.seat_number}番` : "未着席"}
                      </td>
                      <td className="py-2">
                        <PlayerTimeCell
                          seat={seat}
                          fallbackSeconds={player.timebank_seconds_override ?? event.default_timebank_seconds}
                          now={now}
                          title={seat ? "現在の持ち時間をこの値に設定" : "次回着席時の持ち時間をこの値に設定"}
                          onSubmit={(value) => handleSetPlayerTime(player, seat, value)}
                        />
                      </td>
                      <td className="py-2">
                        <select
                          defaultValue=""
                          disabled={isPending}
                          onChange={(e) => {
                            handleMove(player.id, e.target.value);
                            e.target.value = "";
                          }}
                          className="rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1 text-zinc-100 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <option value="" disabled>
                            席を選択
                          </option>
                          {emptySeats.map((s) => (
                            <option key={s.id} value={s.id}>
                              {tableLabelById.get(s.table_id) ?? "?"} - {s.seat_number}番
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2">
                        <div className="flex gap-2">
                          {seat && (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleVacate(seat)}
                              className="rounded-md border border-zinc-700 px-2 py-1 text-xs text-zinc-300 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              退席させる
                            </button>
                          )}
                          {!seat && (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleDelete(player.id, player.display_name)}
                              className="rounded-md border border-red-800 px-2 py-1 text-xs text-red-400 hover:bg-red-900/40 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              削除
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
