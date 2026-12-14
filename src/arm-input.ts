import { confirmActiveJoint, createArmControlState, rotateActiveJoint, startArmControl } from './arm-control.js';
import type { ArmControlState } from './arm-control.js';

/** キーリピートではなくRAFの経過時間で回す。戻り値のdisposeで全入力を解除する。 */
export function mountArmInput(target: HTMLElement, onChange: (state: ArmControlState) => void) {
  let state = createArmControlState();
  const heldKeys = new Set<string>();
  const events = new AbortController();
  let frame = 0;
  let previousTime = 0;

  function clearKeys(): void {
    heldKeys.clear();
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = 0;
  }

  function tick(time: number): void {
    frame = 0;
    if (state.phase !== 'editing' || heldKeys.size === 0) return;
    // 長い処理停止やタブ切り替えによる角度の飛びを防ぐ。
    const elapsed = Math.min(Math.max((time - previousTime) / 1000, 0), 0.05);
    previousTime = time;
    const direction = (Number(heldKeys.has('ArrowLeft')) - Number(heldKeys.has('ArrowRight'))) as -1 | 0 | 1;
    const next = rotateActiveJoint(state, direction, elapsed);
    if (next !== state) {
      state = next;
      onChange(state);
    }
    frame = requestAnimationFrame(tick);
  }

  window.addEventListener('keydown', (event) => {
    if (state.phase !== 'editing' || event.altKey || event.ctrlKey || event.metaKey) return;
    // フォーカスがCanvasにある間だけ操作し、他のボタンやページ操作と競合させない。
    if (document.activeElement !== target) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      // 確定・フォーカス移動で解除したキーは、一度離して押し直すまで再開しない。
      if (event.repeat && !heldKeys.has(event.key)) return;
      heldKeys.add(event.key);
      if (frame === 0) {
        previousTime = performance.now();
        frame = requestAnimationFrame(tick);
      }
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (event.repeat) return;
      clearKeys();
      state = confirmActiveJoint(state);
      onChange(state);
    }
  }, { signal: events.signal });

  window.addEventListener('keyup', (event) => {
    heldKeys.delete(event.key);
    if (heldKeys.size === 0) clearKeys();
  }, { signal: events.signal });
  window.addEventListener('blur', clearKeys, { signal: events.signal });
  target.addEventListener('blur', clearKeys, { signal: events.signal });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearKeys();
  }, { signal: events.signal });
  target.addEventListener('pointerdown', () => target.focus({ preventScroll: true }), { signal: events.signal });

  onChange(state);
  return {
    start(): void {
      clearKeys();
      state = startArmControl();
      onChange(state);
      target.focus({ preventScroll: true });
    },
    dispose(): void {
      clearKeys();
      events.abort();
    },
  };
}
