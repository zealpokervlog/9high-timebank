"use client";

import { computeSeatPositions, type SeatLayoutOptions } from "@/lib/seatLayout";

interface PokerTableLayoutProps {
  seatCount: number;
  renderSeat: (seatNumber: number, xPercent: number, yPercent: number) => React.ReactNode;
  /** 観戦ディスプレイなど、画面いっぱいに大きく表示したい場合は最大幅の制限を外す。 */
  large?: boolean;
  /** largeモード時の楕円の横:縦比。利用箇所(ディーラー画面/観戦ディスプレイ)ごとに異なる画面比率に合わせて上書きできる。 */
  largeAspectRatio?: number;
  /** largeモード時の座席配置の上書き。指定したaspectRatioに合わせて重なりが出ないよう調整する。 */
  largeSeatLayoutOptions?: SeatLayoutOptions;
  /** trueのとき、ディーラー位置を上に表示する（観戦ディスプレイ用）。ディーラー操作画面では使わない。 */
  dealerAtTop?: boolean;
}

const DEFAULT_LARGE_ASPECT_RATIO = 7 / 4;
const DEFAULT_LARGE_SEAT_LAYOUT: SeatLayoutOptions = {
  radiusXPercent: 38,
  radiusYPercent: 36,
  centerYPercent: 46,
  gapDegrees: 50,
};

/**
 * 画面下中央をディーラー位置と仮定した楕円形のポーカーテーブル。
 * 座席の座標計算は lib/seatLayout.ts の純粋関数に委譲する。
 */
export function PokerTableLayout({
  seatCount,
  renderSeat,
  large,
  largeAspectRatio = DEFAULT_LARGE_ASPECT_RATIO,
  largeSeatLayoutOptions = DEFAULT_LARGE_SEAT_LAYOUT,
  dealerAtTop,
}: PokerTableLayoutProps) {
  // largeモード(観戦ディスプレイ・ディーラー画面の拡大表示)は見た目の楕円とは別に、
  // 座席の配置だけより円形に近づけて左右の席が縦に詰まって重ならないようにする
  // (視覚的な楕円の形とは独立に調整できる)。
  const positions = computeSeatPositions(seatCount, {
    ...(large ? largeSeatLayoutOptions : {}),
    dealerAtTop,
  });

  if (!large) {
    return (
      <div className="relative h-full w-full max-w-5xl" style={{ containerType: "size" }}>
        <div className="absolute inset-[8%] rounded-[50%] border-8 border-emerald-950 bg-emerald-800 shadow-2xl" />
        <div className={`absolute left-1/2 -translate-x-1/2 rounded-md bg-zinc-900/80 px-4 py-1 text-sm font-semibold tracking-wide text-zinc-200 ${dealerAtTop ? "top-[2%]" : "bottom-[2%]"}`}>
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
          width: `min(100%, ${100 * largeAspectRatio}cqh)`,
          height: `min(100%, ${100 / largeAspectRatio}cqw)`,
        }}
      >
        <div className="absolute inset-[8%] rounded-[50%] border-8 border-emerald-950 bg-emerald-800 shadow-2xl" />
        <div className={`absolute left-1/2 -translate-x-1/2 rounded-md bg-zinc-900/80 px-4 py-1 text-sm font-semibold tracking-wide text-zinc-200 ${dealerAtTop ? "top-[2%]" : "bottom-[2%]"}`}>
          DEALER
        </div>
        {positions.map((pos) => renderSeat(pos.seatNumber, pos.xPercent, pos.yPercent))}
      </div>
    </div>
  );
}
