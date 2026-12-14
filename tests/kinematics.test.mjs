import assert from 'node:assert/strict';
import test from 'node:test';
import {
  composeFrames,
  degreesToRadians,
  forwardKinematics,
  rotationMatrix,
  transformPoint,
} from '../tmp/kinematics-tests/kinematics.js';
import { ARM_LINK_LENGTHS, INITIAL_JOINT_ANGLES } from '../tmp/kinematics-tests/arm-config.js';
import { createArmViewport, toCanvasPoint } from '../tmp/kinematics-tests/arm-viewport.js';

function close(actual, expected, message = '') {
  assert.ok(Math.abs(actual - expected) < 1e-10, `${message}: ${actual} != ${expected}`);
}

function pointClose(actual, x, y) {
  close(actual.x, x, 'x');
  close(actual.y, y, 'y');
}

function radians(degrees) {
  return degrees.map(degreesToRadians);
}

test('全関節0°なら各リンクは右に並ぶ', () => {
  const pose = forwardKinematics([5, 4, 3], radians([0, 0, 0]));
  pointClose(pose.jointFrames[0].origin, 0, 0);
  pointClose(pose.jointFrames[1].origin, 5, 0);
  pointClose(pose.jointFrames[2].origin, 9, 0);
  pointClose(pose.tipFrame.origin, 12, 0);
  close(pose.tipAngleRadians, 0);
});

test('第1関節だけ90°なら全リンクが上を向く', () => {
  const pose = forwardKinematics([5, 4, 3], radians([90, 0, 0]));
  pointClose(pose.jointFrames[1].origin, 0, 5);
  pointClose(pose.jointFrames[2].origin, 0, 9);
  pointClose(pose.tipFrame.origin, 0, 12);
});

test('第2関節は相対角度：90°, -90°, 0°で上→右→右', () => {
  const pose = forwardKinematics([5, 4, 3], radians([90, -90, 0]));
  pointClose(pose.jointFrames[1].origin, 0, 5);
  pointClose(pose.jointFrames[2].origin, 4, 5);
  pointClose(pose.tipFrame.origin, 7, 5);
  close(pose.tipAngleRadians, 0);
});

test('第3関節だけ回しても第1・第2リンクの位置は変わらない', () => {
  const pose = forwardKinematics([5, 4, 3], radians([0, 0, 90]));
  pointClose(pose.jointFrames[1].origin, 5, 0);
  pointClose(pose.jointFrames[2].origin, 9, 0);
  pointClose(pose.tipFrame.origin, 9, 3);
});

test('負の角度は時計回り、180°ではリンクが折り返す', () => {
  pointClose(forwardKinematics([5, 4, 3], radians([-90, 0, 0])).tipFrame.origin, 0, -12);
  pointClose(forwardKinematics([5, 4, 3], radians([0, 180, 0])).tipFrame.origin, -2, 0);
});

test('初期姿勢は5:4:3で右上45°に伸びる', () => {
  const pose = forwardKinematics(ARM_LINK_LENGTHS, INITIAL_JOINT_ANGLES);
  pointClose(pose.tipFrame.origin, 6 * Math.sqrt(2), 6 * Math.sqrt(2));
  close(pose.tipAngleRadians, Math.PI / 4);
});

test('土台の平行移動で全関節・手先が同じ量だけ移動する', () => {
  const angles = radians([30, -70, 110]);
  const base = { x: 8, y: -3 };
  const original = forwardKinematics([5, 4, 3], angles);
  const shifted = forwardKinematics([5, 4, 3], angles, base);
  original.jointFrames.forEach((frame, index) => {
    pointClose(shifted.jointFrames[index].origin, frame.origin.x + 8, frame.origin.y - 3);
  });
  pointClose(shifted.tipFrame.origin, original.tipFrame.origin.x + 8, original.tipFrame.origin.y - 3);
  assert.deepEqual(shifted.tipFrame.rotation, original.tipFrame.rotation);
});

test('座標変換の合成は内側を先に適用した結果と一致する', () => {
  const outer = { rotation: rotationMatrix(Math.PI / 2), origin: { x: 3, y: 4 } };
  const inner = { rotation: rotationMatrix(-Math.PI / 2), origin: { x: 2, y: 0 } };
  const localPoint = { x: 1, y: 2 };
  const composed = transformPoint(composeFrames(outer, inner), localPoint);
  const sequential = transformPoint(outer, transformPoint(inner, localPoint));
  pointClose(composed, 4, 8);
  pointClose(composed, sequential.x, sequential.y);
  // 平行移動と回転は交換できない。合成順を逆にするとこの点は別の位置になる。
  const reversed = transformPoint(composeFrames(inner, outer), localPoint);
  assert.ok(Math.hypot(composed.x - reversed.x, composed.y - reversed.y) > 1);
});

test('一般的な姿勢でもリンク長と手先回転が保たれる', () => {
  const lengths = [5, 4, 3];
  for (const degrees of [[13, -47, 128], [-170, 130, -85], [180, 180, 180]]) {
    const pose = forwardKinematics(lengths, radians(degrees));
    const points = [...pose.jointFrames.map((frame) => frame.origin), pose.tipFrame.origin];
    for (let index = 0; index < 3; index++) {
      close(Math.hypot(points[index + 1].x - points[index].x, points[index + 1].y - points[index].y), lengths[index]);
    }
    const phi = degrees.reduce((sum, angle) => sum + angle, 0) * Math.PI / 180;
    close(pose.tipAngleRadians, phi);
    const direction = transformPoint({ rotation: pose.tipFrame.rotation, origin: { x: 0, y: 0 } }, { x: 1, y: 0 });
    pointClose(direction, Math.cos(phi), Math.sin(phi));
    const [[a, b], [c, d]] = pose.tipFrame.rotation;
    close(a * d - b * c, 1, '回転行列の行列式');
  }
});

test('長さを一律に拡大すると座標のみ同じ倍率で拡大する', () => {
  const angles = radians([20, 65, -30]);
  const small = forwardKinematics([5, 4, 3], angles);
  const large = forwardKinematics([50, 40, 30], angles);
  pointClose(large.tipFrame.origin, small.tipFrame.origin.x * 10, small.tipFrame.origin.y * 10);
  close(large.tipAngleRadians, small.tipAngleRadians);
});

test('計算で入力の長さ・角度・土台を変更しない', () => {
  const lengths = Object.freeze([5, 4, 3]);
  const angles = Object.freeze(radians([45, 20, -30]));
  const base = Object.freeze({ x: 2, y: 3 });
  const snapshot = JSON.stringify({ lengths, angles, base });
  forwardKinematics(lengths, angles, base);
  assert.equal(JSON.stringify({ lengths, angles, base }), snapshot);
});

test('無効なリンク長・角度・土台は明示的に拒否する', () => {
  for (const bad of [0, -1, NaN, Infinity]) {
    assert.throws(() => forwardKinematics([5, bad, 3], [0, 0, 0]), RangeError);
  }
  assert.throws(() => forwardKinematics([5, 4, 3], [0, NaN, 0]), RangeError);
  assert.throws(() => forwardKinematics([5, 4, 3], [0, Infinity, 0]), RangeError);
  assert.throws(() => forwardKinematics([5, 4, 3], [0, 0, 0], { x: Infinity, y: 0 }), RangeError);
});

test('Canvas変換は数学座標の上向きと下向きを正しく反転する', () => {
  const viewport = { scale: 10, origin: { x: 100, y: 200 } };
  pointClose(toCanvasPoint({ x: 3, y: 4 }, viewport), 130, 160);
  pointClose(toCanvasPoint({ x: -2, y: -3 }, viewport), 80, 230);
  pointClose(toCanvasPoint({ x: 0, y: 0 }, viewport), 100, 200);
});

test('PC・縦長・横長の領域で初期アームが収まり、5:4:3が保たれる', () => {
  const pose = forwardKinematics(ARM_LINK_LENGTHS, INITIAL_JOINT_ANGLES);
  for (const [width, height] of [[974, 490], [308, 589], [700, 280]]) {
    const viewport = createArmViewport(width, height);
    const points = [...pose.jointFrames.map((frame) => frame.origin), pose.tipFrame.origin]
      .map((point) => toCanvasPoint(point, viewport));
    for (const point of points) {
      assert.ok(point.x >= 24 && point.x <= width - 24);
      assert.ok(point.y >= 24 && point.y <= height - 24);
    }
    const base = points[0];
    assert.ok(base.x < width / 2 && base.y > height / 2, '土台は左下');
    const lengths = points.slice(1).map((point, index) => Math.hypot(point.x - points[index].x, point.y - points[index].y));
    close(lengths[0] / lengths[1], 5 / 4);
    close(lengths[1] / lengths[2], 4 / 3);
  }
});

test('Canvas変換で90°のリンクは画面上方向を向く', () => {
  const pose = forwardKinematics([5, 4, 3], radians([90, 0, 0]));
  const viewport = createArmViewport(800, 600);
  const root = toCanvasPoint(pose.jointFrames[0].origin, viewport);
  const tip = toCanvasPoint(pose.tipFrame.origin, viewport);
  close(root.x, tip.x);
  assert.ok(tip.y < root.y);
});

test('サイズ未確定・不正な描画領域では倍率を計算しない', () => {
  for (const [width, height] of [[0, 100], [100, 0], [-1, 100], [Infinity, 100], [100, NaN]]) {
    assert.throws(() => createArmViewport(width, height), RangeError);
  }
});
