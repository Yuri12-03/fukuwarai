import './style.css';
import { mountCanvas } from './canvas';

const root = document.querySelector<HTMLDivElement>('#app');
if (!root) throw new Error('アプリの表示先が見つかりません。');

const people = ['トランプ', '高市早苗', '与謝野晶子', '聖徳太子'];

root.innerHTML = `
  <div class="page">
    <header class="site-header">
      <a class="brand" href="./" aria-label="ロボットアーム福笑い ホーム">
        <span class="brand-mark" aria-hidden="true">福</span>
        <span>ロボットアーム福笑い</span>
      </a>
      <span class="status"><span aria-hidden="true"></span>制作中プレビュー</span>
    </header>

    <main>
      <section class="intro" aria-labelledby="page-title">
        <div>
          <h1 id="page-title">ロボットアーム福笑い</h1>
        </div>
      </section>

      <div class="workspace">
        <section class="board-panel" aria-labelledby="board-title">
          <div class="panel-heading">
            <h2 id="board-title"><span class="section-number">01</span>ゲーム画面</h2>
          </div>
          <div class="canvas-wrap">
            <canvas id="game-canvas" aria-label="福笑いの描画領域。現在は画面の土台のみ表示しています。">
              ゲームの表示にはCanvasに対応したブラウザが必要です。
            </canvas>
            <div class="canvas-message">
              <p>ゲーム画面は準備中です。</p>
            </div>
            <div class="board-corner top-left" aria-hidden="true"></div>
            <div class="board-corner bottom-right" aria-hidden="true"></div>
          </div>
          <div class="board-footer">
            <span>パーツ数：6</span>
            <span>制限時間なし</span>
          </div>
        </section>

        <aside class="controls" aria-label="ゲームの設定と操作">
          <section class="control-card" aria-labelledby="face-title">
            <h2 id="face-title"><span class="section-number">02</span>顔を選ぶ</h2>
            <div class="face-grid">
              ${people.map((name, i) => `
                <button class="face-option" type="button" disabled>
                  <span class="portrait-placeholder" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
                  <span>${name}</span>
                </button>
              `).join('')}
            </div>
            <p class="helper">正面向きのイラストを準備中です。</p>
          </section>

          <section class="control-card" aria-labelledby="joint-title">
            <h2 id="joint-title"><span class="section-number">03</span>関節を操作する</h2>
            <div class="joint-list">
              ${[1, 2, 3].map((number) => `
                <div class="joint-row">
                  <div class="joint-label">
                    <label for="joint-${number}">第${number}関節</label>
                    <span class="angle">—<span>°</span></span>
                  </div>
                  <input id="joint-${number}" type="range" min="-180" max="180" value="0" disabled />
                </div>
              `).join('')}
            </div>
            <div class="key-guide">
              <span><kbd>←</kbd> <kbd>→</kbd> 角度を調整</span>
              <span><kbd>Enter</kbd> 確定</span>
            </div>
            <button class="start-button" type="button" disabled>ゲームをはじめる<span aria-hidden="true">↗</span></button>
            <p class="helper">操作とゲーム進行は、これから追加します。</p>
          </section>
        </aside>
      </div>

      <section class="how-to" aria-labelledby="how-to-title">
        <h2 id="how-to-title">遊び方</h2>
        <ol>
          <li><span>01</span><div><h3>顔を選択・記憶</h3><p>選んだ顔を5秒間表示します。</p></div></li>
          <li><span>02</span><div><h3>関節角度を設定</h3><p>第1〜第3関節を順番に確定します。確定後は戻れません。</p></div></li>
          <li><span>03</span><div><h3>結果を表示</h3><p>6パーツの配置後、完成した顔と得点を表示します。</p></div></li>
        </ol>
      </section>
    </main>
    <footer class="site-footer"><span>ロボットアーム福笑い</span><span>実世界指向システム / 授業制作</span></footer>
  </div>
`;

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas');
if (!canvas) throw new Error('Canvasが見つかりません。');
const disposeCanvas = mountCanvas(canvas);

if (import.meta.hot) {
  import.meta.hot.dispose(disposeCanvas);
}
