"use client";

import { computeSeatPositions } from "@/lib/seatLayout";

interface PokerTableLayoutProps {
  seatCount: number;
  renderSeat: (seatNumber: number, xPercent: number, yPercent: number) => React.ReactNode;
  /** 観戦ディスプレイなど、画面いっぱいに大きく表示したい場合は最大幅の制限を外す。 */
  large?: boolean;
}

/**
 * 画面下中央をディーラー位置と仮定した楕円形のポーカーテーブル。
 * 座席の座標計算は lib/seatLayout.ts の純粋関数に委譲する。
 */
const LARGE_ASPECT_RATIO = 7 / 4;

export function PokerTableLayout({ seatCount, renderSeat, large }: PokerTableLayoutProps) {
  // largeモード(観戦ディスプレイ・ディーラー画面の拡大表示)は見た目の楕円とは別に、
  // 座席の配置だけより円形に近づけて左右の席が縦に詰まって重ならないようにする
  // (視覚的な楕円の形とは独立に調整できる)。
  const positions = computeSeatPositions(
    seatCount,
    large ? { radiusXPercent: 38, radiusYPercent: 36, centerYPercent: 46, gapDegrees: 50 } : undefined
  );

  if (!large) {
    return (
      <div className="relative h-full w-full max-w-5xl" style={{ containerType: "size" }}>
        <div className="absolute inset-[8%] rounded-[50%] border-8 border-emerald-950 bg-emerald-800 shadow-2xl" />
        <div className="absolute bottom-[2%] left-1/2 -translate-x-1/2 rounded-md bg-zinc-900/80 px-4 py-1 text-sm font-semibold tracking-wide text-zinc-200">
          DEALER
        </div>
        {positions.map((pos) => renderSeat(pos.seatNumber, pos.xPercent, pos.yPercent))}
      </div>
    );
  }

  // 横長の親コンテナでも縦長(ポートレート)の親コンテナでも、楕円のアスペクト比を
  // 常に保ったまま最大サイズで中央表示する(画像のobject-fit:containと同じ考え方)。
  // 外側をコンテナクエリの基準にして、内側のサイズをcqw/cqhのmin()で計算する。
  return (
    <div className="flex h-full w-full items-center justify-center" style={{ containerType: "size" }}>
      <div
        className="relative"
        style={{
          containerType: "size",
          width: `min(100%, ${100 * LARGE_ASPECT_RATIO}cqh)`,
          height: `min(100%, ${100 / LARGE_ASPECT_RATIO}cqw)`,
        }}
      >
        <div className="absolute inset-[8%] rounded-[50%] border-8 border-emerald-950 bg-emerald-800 shadow-2xl" />
        <div className="absolute bottom-[2%] left-1/2 -translate-x-1/2 rounded-md bg-zinc-900/80 px-4 py-1 text-sm font-semibold tracking-wide text-zinc-200">
          DEALER
        </div>
        {positions.map((pos) => renderSeat(pos.seatNumber, pos.xPercent, pos.yPercent))}
      </div>
    </div>
  );
}
