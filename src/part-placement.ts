import { ARM_LINK_LENGTHS } from './arm-config.js';
import { createArmViewport, toCanvasPoint } from './arm-viewport.js';
import { forwardKinematics } from './kinematics.js';
import type { Triple } from './kinematics.js';

export interface PartPlacement {
  readonly x: number;
  readonly y: number;
  /** 画像座標系（下向き+y）の角度。 */
  readonly angleRadians: number;
}
export interface PuzzleState {
  readonly phase: 'ready' | 'playing' | 'complete';
  readonly placements: readonly PartPlacement[];
}
export interface FaceBounds { readonly x: number; readonly y: number; readonly width: number; readonly height: number }

export function createPuzzleState(): PuzzleState { return { phase: 'ready', placements: [] }; }
export function startPuzzle(): PuzzleState { return { phase: 'playing', placements: [] }; }
export function placePart(state: PuzzleState, placement: PartPlacement): PuzzleState {
  if (state.phase !== 'playing') return state;
  const placements = [...state.placements, { ...placement }];
  return { phase: placements.length === 6 ? 'complete' : 'playing', placements };
}

/** お手本とプレイで共有する画像座標→Canvas変換。 */
export function fitFace(bounds: FaceBounds, width: number, height: number) {
  const padding = Math.min(12, width / 10, height / 10);
  const scale = Math.min((width - padding * 2) / bounds.width, (height - padding * 2) / bounds.height);
  return { scale, x: (width - bounds.width * scale) / 2 - bounds.x * scale,
    y: (height - bounds.height * scale) / 2 - bounds.y * scale };
}

/** 授業資料の順運動学→Canvas→顔画像座標。保存後はリサイズしても顔との相対位置を保持する。 */
export function tipPlacement(angles: Triple, bounds: FaceBounds, width: number, height: number): PartPlacement {
  const pose = forwardKinematics(ARM_LINK_LENGTHS, angles);
  const tip = toCanvasPoint(pose.tipFrame.origin, createArmViewport(width, height));
  const fit = fitFace(bounds, width, height);
  return { x: (tip.x - fit.x) / fit.scale, y: (tip.y - fit.y) / fit.scale,
    angleRadians: -pose.tipAngleRadians };
}
