import { degreesToRadians } from './kinematics.js';
import type { Triple } from './kinematics.js';

/** 画面サイズに依存しない長さの比率。描画時に共通の倍率を掛ける。 */
export const ARM_LINK_LENGTHS: Triple = [5, 4, 3];

/** 毎パーツの開始姿勢。第1関節45°、第2・第3関節0°。 */
export const INITIAL_JOINT_ANGLES: Triple = [degreesToRadians(45), 0, 0];
