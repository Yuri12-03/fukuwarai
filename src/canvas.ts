/** Canvasの表示基盤。関節の位置計算・アーム描画は後続Issueで実装する。 */
export function mountCanvas(canvas: HTMLCanvasElement): () => void {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2Dを初期化できませんでした。');

  function draw(): void {
    if (!context) return;
    const { width, height } = canvas.getBoundingClientRect();
    if (width === 0 || height === 0) return;

    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);

    // CSSピクセル単位で描画し、高DPI画面でも線を鮮明に保つ。
    context.fillStyle = '#e2dfd5';
    for (let x = 22; x < width; x += 24) {
      for (let y = 22; y < height; y += 24) {
        context.beginPath();
        context.arc(x, y, 0.9, 0, Math.PI * 2);
        context.fill();
      }
    }

    context.strokeStyle = '#ddd9ce';
    context.lineWidth = 1;
    context.setLineDash([5, 7]);
    context.beginPath();
    context.ellipse(width / 2, height * 0.47, Math.min(width * 0.28, 170), height * 0.32, 0, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);
  }

  const observer = new ResizeObserver(draw);
  observer.observe(canvas);
  window.addEventListener('resize', draw);
  draw();

  return () => {
    observer.disconnect();
    window.removeEventListener('resize', draw);
  };
}
