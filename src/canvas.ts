import { ARM_LINK_LENGTHS, INITIAL_JOINT_ANGLES } from './arm-config.js';
import { drawArm } from './arm-renderer.js';
import { createArmViewport } from './arm-viewport.js';
import { forwardKinematics } from './kinematics.js';

/** Canvasの表示基盤。初期姿勢のアームを順運動学の計算結果から描画する。 */
export function mountCanvas(canvas: HTMLCanvasElement): () => void {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2Dを初期化できませんでした。');

  const pose = forwardKinematics(ARM_LINK_LENGTHS, INITIAL_JOINT_ANGLES);

  function draw(): void {
    if (!context) return;
    const { width, height } = canvas.getBoundingClientRect();
    if (width === 0 || height === 0) return;

    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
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
    drawArm(context, pose, createArmViewport(width, height));
  }

  const observer = new ResizeObserver(draw);
  observer.observe(canvas);
  window.addEventListener('resize', draw);
  draw();

  return () => {
    observer.disconnect();
    window.removeEventListener('resize', draw);
  };
}
