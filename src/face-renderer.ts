import type { FaceAsset, LoadedFace } from './face-assets.js';

/** 固定部分に6パーツをメタデータの正解座標で重ね、完成見本を描く。 */
export function drawReferenceFace(
  context: CanvasRenderingContext2D,
  face: FaceAsset,
  images: LoadedFace,
  width: number,
  height: number,
): void {
  // 透明な余白ではなく実際の顔の範囲を基準に、縦横比を保って最大表示する。
  const padding = Math.min(12, width / 10, height / 10);
  const scale = Math.min((width - padding * 2) / face.bounds.width, (height - padding * 2) / face.bounds.height);
  const topLeft = {
    x: (width - face.bounds.width * scale) / 2 - face.bounds.x * scale,
    y: (height - face.bounds.height * scale) / 2 - face.bounds.y * scale,
  };
  context.save();
  context.translate(topLeft.x, topLeft.y);
  context.scale(scale, scale);
  context.drawImage(images.base, 0, 0, face.width, face.height);
  face.parts.forEach((part, index) => {
    const image = images.parts[index];
    if (!image) return;
    context.save();
    context.translate(part.target.x, part.target.y);
    // 素材の正解角度は画像座標系（下向きが+y）で定義する。
    context.rotate(part.target.angleRadians);
    context.drawImage(image, -part.pivot.x, -part.pivot.y, part.width, part.height);
    context.restore();
  });
  context.restore();
}
