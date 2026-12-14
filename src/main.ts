import './style.css';
import { mountCanvas } from './canvas';
import { INITIAL_JOINT_ANGLES } from './arm-config.js';
import { mountArmInput } from './arm-input.js';
import { FACES, faceAssetUrl } from './face-assets.js';
import { createPuzzleState, placePart, startPuzzle } from './part-placement.js';

const root = document.querySelector<HTMLDivElement>('#app');
if (!root) throw new Error('アプリの表示先が見つかりません。');
const app = root;

const people = FACES;
let selectedPerson: number | null = null;
let disposeCanvas: (() => void) | undefined;
let disposeEvents: (() => void) | undefined;

function renderScreen(content: string): AbortSignal {
  disposeCanvas?.();
  disposeCanvas = undefined;
  disposeEvents?.();
  const controller = new AbortController();
  disposeEvents = () => controller.abort();

  app.innerHTML = `
    <div class="page">
      <header class="site-header">ロボットアーム福笑い</header>
      <main>${content}</main>
    </div>
  `;
  app.querySelector<HTMLElement>('h1')?.focus();
  return controller.signal;
}

function showSelection(): void {
  const signal = renderScreen(`
    <section class="selection-screen" aria-labelledby="screen-title">
      <h1 id="screen-title" tabindex="-1">顔を選択</h1>
      <div class="face-grid" role="group" aria-label="福笑いをする人物">
        ${people.map((face, index) => `
          <button class="face-option" type="button" data-person="${index}"
            aria-pressed="${selectedPerson === index}">
            <img class="portrait" src="${faceAssetUrl(face.reference)}" alt="${face.name}の正面イラスト" width="512" height="512" />
            <span class="person-name">${face.name}</span>
            <span class="selected-mark" aria-hidden="true">✓</span>
          </button>
        `).join('')}
      </div>
      <div class="selection-actions">
        <button id="next-button" class="primary-button" type="button" ${selectedPerson === null ? 'disabled' : ''}>次へ</button>
      </div>
    </section>
  `);

  const next = app.querySelector<HTMLButtonElement>('#next-button');
  app.querySelectorAll<HTMLButtonElement>('[data-person]').forEach((button) => {
    button.addEventListener('click', () => {
      const index = Number(button.dataset.person);
      if (!Number.isInteger(index) || !people[index]) return;
      selectedPerson = index;
      app.querySelectorAll<HTMLButtonElement>('[data-person]').forEach((option) => {
        option.setAttribute('aria-pressed', String(option === button));
      });
      if (next) next.disabled = false;
    }, { signal });
  });
  next?.addEventListener('click', showGame, { signal });
}

function showGame(): void {
  if (selectedPerson === null) return;
  const face = people[selectedPerson];
  if (!face) return;
  const person = face.name;

  const signal = renderScreen(`
    <section class="game-screen" aria-labelledby="screen-title">
      <div class="game-heading">
        <button id="back-button" class="back-button" type="button">← 顔選択へ</button>
        <h1 id="screen-title" tabindex="-1">${person}</h1>
      </div>
      <div class="canvas-wrap">
        <canvas id="game-canvas" tabindex="0" aria-label="${person}のアーム操作。左右キーで角度を調整し、Enterで関節を確定します。">
          ゲームの表示にはCanvasに対応したブラウザが必要です。
        </canvas>
        <div id="arm-message" class="canvas-message">
          <p id="arm-status">アーム操作</p>
          <button id="arm-start" class="primary-button" type="button" disabled>操作を開始</button>
        </div>
      </div>
      <div class="joint-control" aria-label="現在の関節">
        <span id="part-label" aria-live="polite">左眉（1 / 6）</span>
        <span id="joint-label" aria-live="polite">第1関節</span>
        <output id="joint-angle" class="angle" aria-label="関節の角度" aria-live="off">${Math.round(INITIAL_JOINT_ANGLES[0] * 180 / Math.PI)}°</output>
        <span class="key-guide"><kbd>←</kbd> <kbd>→</kbd> 調整 <span class="confirm-guide"><kbd>Enter</kbd> 確定</span></span>
      </div>
    </section>
  `);

  const canvas = app.querySelector<HTMLCanvasElement>('#game-canvas');
  if (!canvas) throw new Error('Canvasが見つかりません。');
  const drawing = mountCanvas(canvas, face);
  const message = app.querySelector<HTMLDivElement>('#arm-message');
  const status = app.querySelector<HTMLParagraphElement>('#arm-status');
  const start = app.querySelector<HTMLButtonElement>('#arm-start');
  const jointLabel = app.querySelector<HTMLSpanElement>('#joint-label');
  const controls = app.querySelector<HTMLDivElement>('.joint-control');
  const partLabel = app.querySelector<HTMLSpanElement>('#part-label');
  const angle = app.querySelector<HTMLOutputElement>('#joint-angle');
  let puzzle = createPuzzleState();
  const formatAngle = (radians: number) => `${Number((radians * 180 / Math.PI).toFixed(1))}°`;
  const input = mountArmInput(canvas, (state) => {
    if (state.phase === 'complete' && puzzle.phase === 'playing') {
      puzzle = placePart(puzzle, drawing.currentPlacement(state.anglesRadians));
      if (puzzle.phase === 'playing') {
        // キー押下状態も解除して、次のパーツを共通の初期姿勢から開始する。
        input.start();
        return;
      }
    }
    const editing = state.phase === 'editing';
    const complete = puzzle.phase === 'complete';
    drawing.update(state.anglesRadians, editing ? state.activeJoint : null, puzzle);
    if (message) {
      message.hidden = editing;
      message.classList.toggle('result-message', complete);
    }
    const back = app.querySelector<HTMLButtonElement>('#back-button');
    if (back) back.textContent = complete ? '顔を選び直す' : '← 顔選択へ';
    if (status) status.textContent = complete ? '完成' : 'アーム操作';
    if (start) start.textContent = complete ? 'もう一度' : '操作を開始';
    if (controls) controls.hidden = complete;
    const part = face.parts[puzzle.placements.length];
    if (partLabel && part) partLabel.textContent = `${part.name}（${puzzle.placements.length + 1} / 6）`;
    canvas.setAttribute('aria-label', complete ? `${person}の福笑い完成結果` :
      `${person}の${part?.name ?? ''}を配置。左右キーで角度を調整し、Enterで関節を確定します。`);
    const label = complete ? '確定角度（第1・第2・第3）' : `第${state.activeJoint + 1}関節`;
    if (jointLabel && jointLabel.textContent !== label) jointLabel.textContent = label;
    if (angle) angle.textContent = complete
      ? state.anglesRadians.map(formatAngle).join(' / ')
      : formatAngle(state.anglesRadians[state.activeJoint]);
  });
  drawing.ready.then(() => {
    if (!signal.aborted && start) start.disabled = false;
  }).catch(() => {
    if (!signal.aborted && status) status.textContent = '画像を読み込めませんでした。再読み込みしてください。';
  });
  start?.addEventListener('click', () => {
    if (puzzle.phase === 'complete') { showGame(); return; }
    puzzle = startPuzzle();
    input.start();
  }, { signal });
  disposeCanvas = () => {
    input.dispose();
    drawing.dispose();
  };
  app.querySelector('#back-button')?.addEventListener('click', showSelection, { signal });
}

showSelection();

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    disposeCanvas?.();
    disposeEvents?.();
  });
}
