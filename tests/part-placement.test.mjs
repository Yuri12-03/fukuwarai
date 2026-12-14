import assert from 'node:assert/strict';
import test from 'node:test';
import { createPuzzleState, startPuzzle, placePart, tipPlacement, fitFace } from '../tmp/kinematics-tests/part-placement.js';
import { createArmViewport, toCanvasPoint } from '../tmp/kinematics-tests/arm-viewport.js';
import { forwardKinematics } from '../tmp/kinematics-tests/kinematics.js';
import { ARM_LINK_LENGTHS } from '../tmp/kinematics-tests/arm-config.js';

const bounds = { x: 25, y: 5, width: 464, height: 500 };
test('6個を順番に保存し、開始前・終了後の配置を受け付けず再開始で全消去する', () => {
  const p = { x: -100, y: 900, angleRadians: -Math.PI / 2 };
  const ready = createPuzzleState();
  assert.equal(placePart(ready, p), ready);
  let state = startPuzzle();
  for (let i = 0; i < 6; i++) {
    const before = state;
    state = placePart(state, { ...p, x: i * 100 });
    assert.equal(before.placements.length, i);
    assert.equal(state.placements.length, i + 1);
    assert.equal(state.phase, i === 5 ? 'complete' : 'playing');
    assert.deepEqual(state.placements.map(item => item.x), Array.from({ length: i + 1 }, (_, j) => j * 100));
  }
  assert.equal(placePart(state, p), state);
  assert.deepEqual(startPuzzle().placements, []);
  assert.equal(state.placements.length, 6);
});
test('保存した位置は呼び出し側の変更から独立し、顔の外でも切り詰めない', () => {
  const p = { x: -800, y: 1200, angleRadians: 7 };
  const state = placePart(startPuzzle(), p);
  p.x = 0;
  assert.deepEqual(state.placements[0], { x: -800, y: 1200, angleRadians: 7 });
});
test('手先とパーツ中心が一致し、3関節の合計角度をCanvas方向へ反転する', () => {
  for (const [width, height] of [[976, 465], [320, 280], [660, 600]]) {
    const angles = [0.6, -0.9, 1.2];
    const placement = tipPlacement(angles, bounds, width, height);
    const fit = fitFace(bounds, width, height);
    const tip = toCanvasPoint(forwardKinematics(ARM_LINK_LENGTHS, angles).tipFrame.origin, createArmViewport(width, height));
    assert.ok(Math.abs(fit.x + placement.x * fit.scale - tip.x) < 1e-9);
    assert.ok(Math.abs(fit.y + placement.y * fit.scale - tip.y) < 1e-9);
    assert.ok(Math.abs(placement.angleRadians + 0.9) < 1e-9);
  }
});
test('顔画像座標で保存するとリサイズしても正解パーツとの相対距離が変わらない', () => {
  const placement = tipPlacement([1, -1, 0.2], bounds, 976, 465);
  for (const [width, height] of [[976, 465], [320, 600]]) {
    const fit = fitFace(bounds, width, height);
    const canvasX = fit.x + placement.x * fit.scale;
    const canvasY = fit.y + placement.y * fit.scale;
    assert.ok(Math.abs((canvasX - fit.x) / fit.scale - placement.x) < 1e-9);
    assert.ok(Math.abs((canvasY - fit.y) / fit.scale - placement.y) < 1e-9);
  }
});
