import { toCanvasPoint } from './arm-viewport.js';
import type { ArmViewport } from './arm-viewport.js';
import type { ArmPose } from './kinematics.js';

/** 座標を再計算せず、順運動学で求めた3関節と手先を描画する。 */
export function drawArm(
  context: CanvasRenderingContext2D,
  pose: ArmPose,
  viewport: ArmViewport,
  activeJoint: 0 | 1 | 2 | null = 0,
): void {
  const joints = pose.jointFrames.map((frame) => toCanvasPoint(frame.origin, viewport));
  const base = joints[0];
  if (!base) return;
  const tip = toCanvasPoint(pose.tipFrame.origin, viewport);
  const points = [...joints, tip];
  const thickness = Math.max(10, Math.min(18, viewport.scale * 0.5));
  const radius = thickness * 0.7;

  context.save();
  context.lineCap = 'round';
  context.lineJoin = 'round';

  // 土台。第1関節の中心を数学座標の原点とする。
  context.fillStyle = '#324b3b';
  context.beginPath();
  context.roundRect(base.x - radius * 2, base.y + radius * 0.5, radius * 4, radius * 1.4, 4);
  context.fill();

  // 各リンクを独立に描き、関節位置が変わったときも必ず同じ計算結果で接続する。
  for (let index = 0; index < 3; index++) {
    const start = points[index];
    const end = points[index + 1];
    if (!start || !end) continue;
    context.beginPath();
    context.moveTo(start.x, start.y);
    context.lineTo(end.x, end.y);
    context.strokeStyle = '#324b3b';
    context.lineWidth = thickness;
    context.stroke();
    context.strokeStyle = '#b8c4b0';
    context.lineWidth = thickness * 0.5;
    context.stroke();
  }

  joints.forEach((point, index) => {
    const active = index === activeJoint;
    context.beginPath();
    context.arc(point.x, point.y, radius, 0, Math.PI * 2);
    context.fillStyle = '#fcfbf7';
    context.fill();
    context.strokeStyle = active ? '#b65b3b' : '#324b3b';
    context.lineWidth = active ? 3 : 2;
    context.stroke();
    context.beginPath();
    context.arc(point.x, point.y, radius * 0.3, 0, Math.PI * 2);
    context.fillStyle = active ? '#b65b3b' : '#324b3b';
    context.fill();
  });

  // 手先の向きにも数学座標→Canvasの反転を適用する。
  // グリッパーの中心(0, 0)が計算上の手先位置fとなる。
  context.translate(tip.x, tip.y);
  context.rotate(-pose.tipAngleRadians);
  const grip = Math.max(8, Math.min(12, viewport.scale * 0.35));
  context.fillStyle = '#fcfbf7';
  context.fillRect(-grip, -grip, grip * 1.5, grip * 2);
  context.strokeStyle = '#324b3b';
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(grip * 0.5, -grip * 0.5);
  context.lineTo(grip * 0.5, -grip);
  context.lineTo(-grip, -grip);
  context.lineTo(-grip, grip);
  context.lineTo(grip * 0.5, grip);
  context.lineTo(grip * 0.5, grip * 0.5);
  context.stroke();
  context.restore();
}
