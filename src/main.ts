import './style.css';
import { mountCanvas } from './canvas';
import { INITIAL_JOINT_ANGLES } from './arm-config.js';

const root = document.querySelector<HTMLDivElement>('#app');
if (!root) throw new Error('アプリの表示先が見つかりません。');
const app = root;

const people = ['トランプ', '高市早苗', '与謝野晶子', '聖徳太子'] as const;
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
        ${people.map((name, index) => `
          <button class="face-option" type="button" data-person="${index}"
            aria-pressed="${selectedPerson === index}">
            <span class="portrait-placeholder" aria-hidden="true">画像準備中</span>
            <span class="person-name">${name}</span>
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
  const person = people[selectedPerson];
  if (!person) return;

  const signal = renderScreen(`
    <section class="game-screen" aria-labelledby="screen-title">
      <div class="game-heading">
        <button id="back-button" class="back-button" type="button">← 顔選択へ</button>
        <h1 id="screen-title" tabindex="-1">${person}</h1>
      </div>
      <div class="canvas-wrap">
        <canvas id="game-canvas" aria-label="${person}の福笑いの描画領域。左下の土台から3本のリンクと関節、手先を表示。初期角度は45度・0度・0度。">
          ゲームの表示にはCanvasに対応したブラウザが必要です。
        </canvas>
        <div class="canvas-message">
          <p>イラスト準備中</p>
          <button class="primary-button" type="button" disabled>スタート</button>
        </div>
      </div>
      <div class="joint-control" aria-label="現在の関節">
        <span>第1関節</span>
        <output class="angle" aria-label="関節の角度">${Math.round(INITIAL_JOINT_ANGLES[0] * 180 / Math.PI)}°</output>
        <span class="key-guide"><kbd>←</kbd> <kbd>→</kbd> 調整 <span class="confirm-guide"><kbd>Enter</kbd> 確定</span></span>
      </div>
    </section>
  `);

  const canvas = app.querySelector<HTMLCanvasElement>('#game-canvas');
  if (!canvas) throw new Error('Canvasが見つかりません。');
  disposeCanvas = mountCanvas(canvas);
  app.querySelector('#back-button')?.addEventListener('click', showSelection, { signal });
}

showSelection();

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    disposeCanvas?.();
    disposeEvents?.();
  });
}
