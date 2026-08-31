"use client";

import { useState } from "react";
import Link from "next/link";
import { HandGrid } from "@/components/HandGrid";
import { useRealtimeMyHand } from "@/hooks/useRealtimeMyHand";
import { getSuitedOffsuitCounterpart } from "@/lib/myHandConfig";
import type { MyHandPlayerRow, MyHandSessionRow } from "@/types/db";

interface Props {
  session: MyHandSessionRow;
  initialPlayers: MyHandPlayerRow[];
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

async function deleteJson(path: string, body: Record<string, unknown>) {
  const res = await fetch(path, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error ?? `${path} に失敗しました`);
  }
  return res.json();
}

export function MyHandDashboard({ session, initialPlayers }: Props) {
  const players = useRealtimeMyHand(session.id, initialPlayers);
  const [playerName, setPlayerName] = useState("");
  // 最大2手まで選択可能（スーテッド+オフスーテッドのペアのみ）
  const [selectedHands, setSelectedHands] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const displayUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/my-hand/display/${session.display_access_token}`;

  function handleCellClick(hand: string) {
    setSelectedHands((prev) => {
      if (prev.includes(hand)) {
        // すでに選択済み → 解除
        return prev.filter((h) => h !== hand);
      }
      if (prev.length === 1) {
        const counterpart = getSuitedOffsuitCounterpart(prev[0]);
        if (counterpart === hand) {
          // スーテッド/オフスーテッドのペア → 両方選択
          return [prev[0], hand];
        }
      }
      // それ以外は置き換え
      return [hand];
    });
  }

  async function handleRegister() {
    if (!playerName.trim() || selectedHands.length === 0 || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      for (const hand of selectedHands) {
        await postJson("/api/admin/my-hand/players", {
          sessionId: session.id,
          playerName: playerName.trim(),
          myHand: hand,
        });
      }
      setPlayerName("");
      setSelectedHands([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "登録に失敗しました");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(playerId: string) {
    try {
      await deleteJson("/api/admin/my-hand/players", { playerId });
    } catch (err) {
      setError(err instanceof Error ? err.message : "削除に失敗しました");
    }
  }

  async function handleDeleteAll() {
    if (!window.confirm(`全${players.length}人のマイハンドを削除しますか？`)) return;
    try {
      await deleteJson("/api/admin/my-hand/players", { sessionId: session.id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "一括削除に失敗しました");
    }
  }

  const selectedLabel =
    selectedHands.length === 0
      ? "（グリッドをクリック）"
      : selectedHands.join(" + ");

  return (
    <div className="min-h-screen bg-zinc-950 px-4 py-6 text-zinc-100">
      <div className="mx-auto flex max-w-5xl flex-col gap-6">
        {/* ヘッダー */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/admin?tab=my-hand" className="text-sm text-zinc-400 hover:text-zinc-100">
              ← 戻る
            </Link>
            <h1 className="text-xl font-bold">{session.name}</h1>
          </div>
          <a
            href={displayUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-md border border-violet-600 px-3 py-1.5 text-sm font-semibold text-violet-400 hover:bg-violet-900"
          >
            観戦画面を開く ↗
          </a>
        </div>

        {error && (
          <div className="rounded-md bg-red-900/40 px-4 py-2 text-sm text-red-300">
            {error}
          </div>
        )}

        <div className="flex flex-col gap-6 lg:flex-row">
          {/* ハンドグリッド */}
          <div className="flex-1">
            <p className="mb-2 text-sm font-semibold text-zinc-400">
              ハンドをクリックして選択（同じ組み合わせならスーテッド+オフスーテッドを2つ同時選択可）
            </p>
            <HandGrid
              players={players}
              selectedHands={selectedHands}
              onCellClick={handleCellClick}
              mode="admin"
            />
          </div>

          {/* 登録フォーム + 一覧 */}
          <div className="flex w-full flex-col gap-4 lg:w-72">
            {/* 登録フォーム */}
            <div className="rounded-lg border border-zinc-700 bg-zinc-900 p-4">
              <p className="mb-3 text-sm font-semibold text-zinc-400">プレイヤー登録</p>
              <div className="flex flex-col gap-3">
                <label className="flex flex-col gap-1 text-sm text-zinc-400">
                  名前
                  <input
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    placeholder="田中"
                    className="rounded-md border border-zinc-700 bg-zinc-800 px-2 py-1.5 text-zinc-100"
                    onKeyDown={(e) => e.key === "Enter" && handleRegister()}
                  />
                </label>
                <div className="text-sm text-zinc-400">
                  選択中のハンド:
                  <span className="ml-2 font-bold text-white">{selectedLabel}</span>
                </div>
                <button
                  onClick={handleRegister}
                  disabled={!playerName.trim() || selectedHands.length === 0 || submitting}
                  className="rounded-md bg-violet-600 py-2 font-semibold text-white hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  登録
                </button>
              </div>
            </div>

            {/* 登録済みプレイヤー一覧 */}
            <div className="rounded-lg border border-zinc-700 bg-zinc-900 p-4">
              <div className="mb-3 flex items-center justify-between">
                <p className="text-sm font-semibold text-zinc-400">
                  登録済み ({players.length}人)
                </p>
                {players.length > 0 && (
                  <button
                    onClick={handleDeleteAll}
                    className="text-xs text-zinc-500 hover:text-red-400"
                  >
                    全員削除
                  </button>
                )}
              </div>
              {players.length === 0 && (
                <p className="text-sm text-zinc-500">まだ登録がありません</p>
              )}
              <ul className="flex flex-col gap-1.5">
                {players.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center justify-between rounded-md bg-zinc-800 px-3 py-2"
                  >
                    <div className="flex flex-col">
                      <span className="text-sm font-medium">{p.player_name}</span>
                      <span className="text-xs text-zinc-400">{p.my_hand}</span>
                    </div>
                    <button
                      onClick={() => handleDelete(p.id)}
                      className="ml-2 text-xs text-zinc-500 hover:text-red-400"
                    >
                      削除
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
