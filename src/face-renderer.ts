import type { FaceAsset, LoadedFace } from './face-assets.js';
import { fitFace } from './part-placement.js';
import type { PartPlacement } from './part-placement.js';

/** 固定部分に6パーツをメタデータの正解座標で重ね、完成見本を描く。 */
export function drawReferenceFace(
  context: CanvasRenderingContext2D,
  face: FaceAsset,
  images: LoadedFace,
  width: number,
  height: number,
  placements?: readonly PartPlacement[],
): void {
  // 透明な余白ではなく実際の顔の範囲を基準に、縦横比を保って最大表示する。
  let bounds = face.bounds;
  if (placements) {
    let left = bounds.x, top = bounds.y, right = left + bounds.width, bottom = top + bounds.height;
    face.parts.forEach((part, index) => {
      const placed = placements[index];
      if (!placed) return;
      const c = Math.cos(placed.angleRadians), s = Math.sin(placed.angleRadians);
      for (const x of [-part.pivot.x, part.width - part.pivot.x]) {
        for (const y of [-part.pivot.y, part.height - part.pivot.y]) {
          const px = placed.x + c * x - s * y, py = placed.y + s * x + c * y;
          left = Math.min(left, px); right = Math.max(right, px);
          top = Math.min(top, py); bottom = Math.max(bottom, py);
        }
      }
    });
    bounds = { x: left, y: top, width: right - left, height: bottom - top };
  }
  const { scale, ...topLeft } = fitFace(bounds, width, height);
  context.save();
  context.translate(topLeft.x, topLeft.y);
  context.scale(scale, scale);
  context.drawImage(images.base, 0, 0, face.width, face.height);
  // 結果は奥から鼻→口→目→眉。配置操作の順番と保存インデックスは変えない。
  const drawOrder = placements
    ? ['nose', 'mouth', 'left-eye', 'right-eye', 'left-brow', 'right-brow']
    : face.parts.map((part) => part.id);
  drawOrder.forEach((id) => {
    const index = face.parts.findIndex((part) => part.id === id);
    const part = face.parts[index];
    if (!part) return;
    const image = images.parts[index];
    if (!image) return;
    context.save();
    const placed = placements ? placements[index] : part.target;
    if (!placed) { context.restore(); return; }
    context.translate(placed.x, placed.y);
    // 素材の正解角度は画像座標系（下向きが+y）で定義する。
    context.rotate(placed.angleRadians);
    context.drawImage(image, -part.pivot.x, -part.pivot.y, part.width, part.height);
    context.restore();
  });
  context.restore();
}

/** 輪郭・配置済みパーツは描かず、運んでいる1個だけを描く。 */
export function drawCarriedPart(context: CanvasRenderingContext2D, face: FaceAsset, images: LoadedFace,
  index: number, placement: PartPlacement, width: number, height: number): void {
  const part = face.parts[index], image = images.parts[index];
  if (!part || !image) return;
  const fit = fitFace(face.bounds, width, height);
  context.save();
  context.translate(fit.x + placement.x * fit.scale, fit.y + placement.y * fit.scale);
  context.rotate(placement.angleRadians);
  context.scale(fit.scale, fit.scale);
  context.drawImage(image, -part.pivot.x, -part.pivot.y, part.width, part.height);
  context.restore();
}
