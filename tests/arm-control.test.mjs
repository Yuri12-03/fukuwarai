import assert from 'node:assert/strict';
import test from 'node:test';
import {
  confirmActiveJoint,
  createArmControlState,
  rotateActiveJoint,
  startArmControl,
} from '../tmp/kinematics-tests/arm-control.js';

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} != ${expected}`);
}

test('開始前は45°・0°・0°で、キー操作しても変化しない', () => {
  const ready = createArmControlState();
  assert.equal(ready.phase, 'ready');
  assert.deepEqual(ready.anglesRadians, [Math.PI / 4, 0, 0]);
  assert.strictEqual(rotateActiveJoint(ready, 1, 1), ready);
  assert.strictEqual(confirmActiveJoint(ready), ready);
});

test('1秒で45°回転し、正負の方向を区別する', () => {
  const state = startArmControl();
  close(rotateActiveJoint(state, 1, 1).anglesRadians[0], Math.PI / 2);
  close(rotateActiveJoint(state, -1, 1).anglesRadians[0], 0);
});

test('同じ経過時間なら30・60・144fpsでも同じ角度になる', () => {
  for (const fps of [30, 60, 144]) {
    let state = startArmControl();
    for (let frame = 0; frame < fps; frame++) state = rotateActiveJoint(state, 1, 1 / fps);
    close(state.anglesRadians[0], Math.PI / 2);
  }
});

test('両方向同時押しの方向0や経過0秒では回転しない', () => {
  const state = startArmControl();
  assert.strictEqual(rotateActiveJoint(state, 0, 1), state);
  assert.strictEqual(rotateActiveJoint(state, 1, 0), state);
});

test('各関節を±180°で止め、境界から逆方向へ動かせる', () => {
  let state = startArmControl();
  for (let joint = 0; joint < 3; joint++) {
    state = rotateActiveJoint(state, 1, 100);
    close(state.anglesRadians[joint], Math.PI);
    state = rotateActiveJoint(state, -1, 100);
    close(state.anglesRadians[joint], -Math.PI);
    state = rotateActiveJoint(state, 1, 1);
    close(state.anglesRadians[joint], -Math.PI * 3 / 4);
    state = confirmActiveJoint(state);
  }
  assert.equal(state.phase, 'complete');
});

test('第1→第2→第3だけを操作し、確定済みの角度を変更しない', () => {
  let state = rotateActiveJoint(startArmControl(), 1, 1);
  state = confirmActiveJoint(state);
  assert.equal(state.activeJoint, 1);
  state = rotateActiveJoint(state, -1, 1);
  close(state.anglesRadians[0], Math.PI / 2);
  close(state.anglesRadians[1], -Math.PI / 4);
  state = confirmActiveJoint(state);
  assert.equal(state.activeJoint, 2);
  state = rotateActiveJoint(state, 1, 2);
  close(state.anglesRadians[0], Math.PI / 2);
  close(state.anglesRadians[1], -Math.PI / 4);
  close(state.anglesRadians[2], Math.PI / 2);
});

test('第3関節の確定で完了し、以降の回転と確定を無視する', () => {
  let state = startArmControl();
  for (let joint = 0; joint < 3; joint++) state = confirmActiveJoint(state);
  assert.equal(state.phase, 'complete');
  assert.strictEqual(rotateActiveJoint(state, 1, 1), state);
  assert.strictEqual(confirmActiveJoint(state), state);
});

test('再開始時は前回の姿勢を引き継がず、独立した初期状態になる', () => {
  const first = rotateActiveJoint(startArmControl(), -1, 2);
  const restarted = startArmControl();
  assert.equal(restarted.activeJoint, 0);
  assert.equal(restarted.phase, 'editing');
  assert.deepEqual(restarted.anglesRadians, [Math.PI / 4, 0, 0]);
  assert.notStrictEqual(restarted.anglesRadians, first.anglesRadians);
});

test('状態の更新で入力オブジェクトを変更せず、不正な経過時間は拒否する', () => {
  const state = Object.freeze({ ...startArmControl(), anglesRadians: Object.freeze([Math.PI / 4, 0, 0]) });
  rotateActiveJoint(state, 1, 1);
  confirmActiveJoint(state);
  assert.deepEqual(state.anglesRadians, [Math.PI / 4, 0, 0]);
  for (const elapsed of [-1, NaN, Infinity]) {
    assert.throws(() => rotateActiveJoint(state, 1, elapsed), RangeError);
  }
});
