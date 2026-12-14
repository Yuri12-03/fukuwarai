import { INITIAL_JOINT_ANGLES } from './arm-config.js';
import { degreesToRadians } from './kinematics.js';
import type { Triple } from './kinematics.js';

export interface ArmControlState {
  readonly phase: 'ready' | 'editing' | 'complete';
  readonly activeJoint: 0 | 1 | 2;
  readonly anglesRadians: Triple;
}

export const JOINT_SPEED = degreesToRadians(45);
export const JOINT_LIMIT = Math.PI;

export function createArmControlState(): ArmControlState {
  return { phase: 'ready', activeJoint: 0, anglesRadians: [...INITIAL_JOINT_ANGLES] };
}

export function startArmControl(): ArmControlState {
  return { ...createArmControlState(), phase: 'editing' };
}

/** 正方向は反時計回り。確定済み・操作開始前・完了後の角度は変更しない。 */
export function rotateActiveJoint(
  state: ArmControlState,
  direction: -1 | 0 | 1,
  elapsedSeconds: number,
): ArmControlState {
  if (state.phase !== 'editing' || direction === 0) return state;
  if (!Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) {
    throw new RangeError('経過時間は0以上の有限数で指定してください。');
  }
  const angles: [number, number, number] = [...state.anglesRadians];
  const previous = angles[state.activeJoint];
  const next = Math.max(-JOINT_LIMIT, Math.min(JOINT_LIMIT, previous + direction * JOINT_SPEED * elapsedSeconds));
  if (next === previous) return state;
  angles[state.activeJoint] = next;
  return { ...state, anglesRadians: angles };
}

/** 第1→第2→第3の一方向のみ。第3の確定後は入力を停止する。 */
export function confirmActiveJoint(state: ArmControlState): ArmControlState {
  if (state.phase !== 'editing') return state;
  if (state.activeJoint === 2) return { ...state, phase: 'complete' };
  return { ...state, activeJoint: state.activeJoint === 0 ? 1 : 2 };
}
