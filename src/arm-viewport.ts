import type { Point2D } from './kinematics.js';

export interface ArmViewport {
  readonly scale: number;
  /** 数学座標の原点（アーム土台）のCanvas上の位置。CSSピクセル単位。 */
  readonly origin: Point2D;
}

/** 16×12の論理領域に共通倍率を適用し、土台を左下の(2, 2)へ置く。 */
export function createArmViewport(width: number, height: number): ArmViewport {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new RangeError('描画領域の幅と高さは正の有限数で指定してください。');
  }
  const padding = Math.min(24, width / 8, height / 8);
  const scale = Math.min((width - padding * 2) / 16, (height - padding * 2) / 12);
  return {
    scale,
    origin: {
      x: (width - 16 * scale) / 2 + 2 * scale,
      y: (height - 12 * scale) / 2 + 10 * scale,
    },
  };
}

/** 数学座標の+yをCanvasの上方向へ変換する。x・yには同じ倍率を使う。 */
export function toCanvasPoint(point: Point2D, viewport: ArmViewport): Point2D {
  return {
    x: viewport.origin.x + point.x * viewport.scale,
    y: viewport.origin.y - point.y * viewport.scale,
  };
}
