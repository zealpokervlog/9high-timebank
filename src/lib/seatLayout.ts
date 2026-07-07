export interface SeatPosition {
  seatNumber: number;
  /** コンテナ幅に対する左端からの位置(%) */
  xPercent: number;
  /** コンテナ高さに対する上端からの位置(%) */
  yPercent: number;
}

export interface SeatLayoutOptions {
  /** 画面下中央のディーラー位置に確保する円弧上の隙間(度)。この隙間にはシートを置かない */
  gapDegrees?: number;
  radiusXPercent?: number;
  radiusYPercent?: number;
  centerXPercent?: number;
  centerYPercent?: number;
  /** trueのとき、ディーラー位置を上（12時方向）に配置する（観戦ディスプレイ用）。falseのとき下（デフォルト）。 */
  dealerAtTop?: boolean;
}

const DEFAULT_OPTIONS: Required<SeatLayoutOptions> = {
  gapDegrees: 50,
  radiusXPercent: 42,
  radiusYPercent: 36,
  centerXPercent: 50,
  centerYPercent: 44,
  dealerAtTop: false,
};

/**
 * ポーカーテーブルを模した楕円上に、1〜maxSeats番のシートを固定座標で配置する純粋関数。
 * 画面下中央(6時の方向)をディーラー位置と仮定し、そこに gapDegrees 分の隙間を空け、
 * 残りの円弧に沿って seat 1 を下端の左側(隙間の直後)、seat maxSeats を下端の右側
 * (隙間の直前)として時計回りに均等配置する。
 *
 * seat_count がmaxSeatsより少ないテーブルでも、座席の物理的な位置は変えず
 * (常に9席分の固定ジオメトリ)、呼び出し側でseat_count以下のみ描画すればよい。
 */
export function computeSeatPositions(
  maxSeats: number,
  options: SeatLayoutOptions = {}
): SeatPosition[] {
  const { gapDegrees, radiusXPercent, radiusYPercent, centerXPercent, centerYPercent, dealerAtTop } = {
    ...DEFAULT_OPTIONS,
    ...options,
  };

  if (maxSeats <= 0) return [];
  if (maxSeats === 1) {
    return [{ seatNumber: 1, xPercent: centerXPercent, yPercent: centerYPercent - radiusYPercent }];
  }

  const usableArcDegrees = 360 - gapDegrees;
  const stepDegrees = usableArcDegrees / (maxSeats - 1);
  // dealerAtTop=false: 6時（下端）の右側から時計回りにseat1配置
  // dealerAtTop=true:  12時（上端）の右側から反時計回りにseat1配置（ディーラーの左がseat1になる）
  const startDegrees = dealerAtTop ? 180 - gapDegrees / 2 : 180 + gapDegrees / 2;
  const stepSign = dealerAtTop ? -1 : 1;

  const positions: SeatPosition[] = [];
  for (let i = 0; i < maxSeats; i++) {
    const thetaDeg = startDegrees + stepSign * stepDegrees * i;
    const thetaRad = (thetaDeg * Math.PI) / 180;
    const xPercent = centerXPercent + radiusXPercent * Math.sin(thetaRad);
    const yPercent = dealerAtTop
      ? centerYPercent + radiusYPercent * Math.cos(thetaRad)
      : centerYPercent - radiusYPercent * Math.cos(thetaRad);
    positions.push({ seatNumber: i + 1, xPercent, yPercent });
  }
  return positions;
}
