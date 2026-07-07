"use client";

import { useEffect, useState } from "react";

/**
 * スマホ/Fire TVのブラウザ等でアドレスバーを隠すための全画面表示ボタン。
 * ブラウザの仕様上、ページ読み込み時に自動で全画面化することはできないため、
 * タップ/選択して押す必要がある1回限りの操作として用意する。
 *
 * iOSのSafari/Chrome(iOSではどのブラウザもWebKitベースのため挙動は同じ)は
 * ページ全体のFullscreen APIに対応していない場合があり、その場合は押しても
 * 何も起きない。実際に全画面化できたかを確認し、できなければ
 * 「ホーム画面に追加」を案内するメッセージに切り替える。
 */
export function FullscreenButton({ positionClassName = "right-4 top-4" }: { positionClassName?: string }) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showFallback, setShowFallback] = useState(false);

  useEffect(() => {
    const handleChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", handleChange);
    return () => document.removeEventListener("fullscreenchange", handleChange);
  }, []);

  if (isFullscreen) return null;

  async function handleClick() {
    try {
      await document.documentElement.requestFullscreen?.();
    } catch {
      // 失敗してもここでは何もせず、下のタイムアウトで判定する
    }
    setTimeout(() => {
      if (!document.fullscreenElement) setShowFallback(true);
    }, 300);
  }

  if (showFallback) {
    return (
      <div
        className={`absolute z-10 max-w-[240px] rounded-md bg-zinc-800/95 px-3 py-2 text-xs leading-snug text-zinc-100 shadow-lg ${positionClassName}`}
      >
        このブラウザは全画面表示に対応していないようです。共有ボタン→「ホーム画面に追加」で追加すると、アドレスバーなしで開けます。
        <button type="button" onClick={() => setShowFallback(false)} className="mt-1 block text-zinc-400 underline">
          閉じる
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`absolute z-10 rounded-md bg-zinc-800/90 px-4 py-2 text-sm font-semibold text-zinc-100 shadow-lg hover:bg-zinc-700 ${positionClassName}`}
    >
      全画面表示にする
    </button>
  );
}
