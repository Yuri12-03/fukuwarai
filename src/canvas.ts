import { ARM_LINK_LENGTHS, INITIAL_JOINT_ANGLES } from './arm-config.js';
import { drawArm } from './arm-renderer.js';
import { createArmViewport } from './arm-viewport.js';
import { forwardKinematics } from './kinematics.js';
import type { Triple } from './kinematics.js';
import { loadFaceImages } from './face-assets.js';
import type { FaceAsset, LoadedFace } from './face-assets.js';
import { drawCarriedPart, drawReferenceFace } from './face-renderer.js';
import { createPuzzleState, tipPlacement } from './part-placement.js';
import type { PuzzleState } from './part-placement.js';

/** 描画の更新と破棄を分け、キー操作から角度を反映できるようにする。 */
export function mountCanvas(canvas: HTMLCanvasElement, face: FaceAsset) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2Dを初期化できませんでした。');

  let pose = forwardKinematics(ARM_LINK_LENGTHS, INITIAL_JOINT_ANGLES);
  let activeJoint: 0 | 1 | 2 | null = null;
  let loadedFace: LoadedFace | undefined;
  let puzzle = createPuzzleState();
  let angles = INITIAL_JOINT_ANGLES;
  let disposed = false;

  function draw(): void {
    if (!context) return;
    const { width, height } = canvas.getBoundingClientRect();
    if (width === 0 || height === 0) return;

    const ratio = window.devicePixelRatio || 1;
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);

    // CSSピクセル単位で描画し、高DPI画面でも線を鮮明に保つ。
    context.fillStyle = '#e2dfd5';
    for (let x = 22; x < width; x += 24) {
      for (let y = 22; y < height; y += 24) {
        context.beginPath();
        context.arc(x, y, 0.9, 0, Math.PI * 2);
        context.fill();
      }
    }
    const viewport = createArmViewport(width, height);
    if (loadedFace && puzzle.phase !== 'playing') {
      drawReferenceFace(context, face, loadedFace, width, height,
        puzzle.phase === 'complete' ? puzzle.placements : undefined);
    }
    if (puzzle.phase === 'playing') {
      drawArm(context, pose, viewport, activeJoint);
      if (loadedFace) drawCarriedPart(context, face, loadedFace, puzzle.placements.length,
        tipPlacement(angles, face.bounds, width, height), width, height);
    }
  }

  const observer = new ResizeObserver(draw);
  observer.observe(canvas);
  window.addEventListener('resize', draw);
  draw();
  const ready = loadFaceImages(face).then((images) => {
    if (disposed) return;
    loadedFace = images;
    draw();
  });

  return {
    ready,
    currentPlacement(anglesRadians: Triple) {
      const { width, height } = canvas.getBoundingClientRect();
      return tipPlacement(anglesRadians, face.bounds, width, height);
    },
    update(anglesRadians: Triple, joint: 0 | 1 | 2 | null, state: PuzzleState): void {
      puzzle = state;
      angles = anglesRadians;
      pose = forwardKinematics(ARM_LINK_LENGTHS, anglesRadians);
      activeJoint = joint;
      draw();
    },
    dispose(): void {
      disposed = true;
      observer.disconnect();
      window.removeEventListener('resize', draw);
    },
  };
}
