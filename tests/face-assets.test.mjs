import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import test from 'node:test';
import sharp from 'sharp';

const root = fileURLToPath(new URL('../', import.meta.url));
const assets = path.join(root, 'public/assets/faces');
const manifest = JSON.parse(await readFile(path.join(assets, 'manifest.json'), 'utf8'));

test('公開用とアプリ用の素材一覧が一致し、指定した4人が含まれる', async () => {
  const app = JSON.parse(await readFile(path.join(root, 'src/face-manifest.json'), 'utf8'));
  assert.deepEqual(app, manifest);
  assert.deepEqual(manifest.faces.map((face) => face.name), ['トランプ', '高市早苗', '与謝野晶子', '聖徳太子']);
  assert.equal(manifest.faces.find((face) => face.id === 'yosano').style, 'realistic-monochrome');
});

for (const face of manifest.faces) {
  test(`${face.name}の6パーツ・回転中心から完成見本を再現できる`, async () => {
    assert.deepEqual(face.parts.map((part) => part.id), ['left-brow', 'right-brow', 'left-eye', 'right-eye', 'nose', 'mouth']);
    assert.equal(face.width, 512);
    assert.equal(face.height, 512);
    assert.ok(face.bounds.x >= 0 && face.bounds.y >= 0);
    assert.ok(face.bounds.width > 0 && face.bounds.height > 0);
    assert.ok(face.bounds.x + face.bounds.width <= face.width);
    assert.ok(face.bounds.y + face.bounds.height <= face.height);
    const overlays = [];
    for (const part of face.parts) {
      const file = path.join(assets, part.src);
      const info = await sharp(file).metadata();
      assert.equal(info.width, part.width);
      assert.equal(info.height, part.height);
      assert.equal(info.hasAlpha, true);
      assert.equal(part.pivot.x, part.width / 2);
      assert.equal(part.pivot.y, part.height / 2);
      assert.equal(part.target.angleRadians, 0);
      const left = part.target.x - part.pivot.x;
      const top = part.target.y - part.pivot.y;
      assert.ok(Number.isInteger(left) && Number.isInteger(top));
      assert.ok(left >= 0 && top >= 0 && left + part.width <= face.width && top + part.height <= face.height);
      overlays.push({ input: file, left, top });
    }
    const rebuilt = await sharp(path.join(assets, face.base)).composite(overlays).ensureAlpha().raw().toBuffer();
    const reference = await sharp(path.join(assets, face.reference)).ensureAlpha().raw().toBuffer();
    assert.deepEqual(rebuilt, reference, '固定部分＋6パーツは見本とピクセル単位で一致する');
  });
}

test('与謝野晶子は承認済み肖像の寸法・配置・画素を保持する', async () => {
  const face = manifest.faces.find((item) => item.id === 'yosano');
  for (const part of face.parts) {
    const rect = part.sourceRect;
    assert.equal(part.width, rect.width);
    assert.equal(part.height, rect.height);
    assert.equal(part.target.x - part.pivot.x, rect.left);
    assert.equal(part.target.y - part.pivot.y, rect.top);
    const inset = 6;
    const interior = { left: inset, top: inset, width: rect.width - inset * 2, height: rect.height - inset * 2 };
    const actual = await sharp(path.join(assets, part.src)).extract(interior).ensureAlpha().raw().toBuffer();
    const expected = await sharp(path.join(assets, face.portrait)).extract({ ...interior, left: rect.left + inset, top: rect.top + inset }).ensureAlpha().raw().toBuffer();
    assert.deepEqual(actual, expected, `${part.id}を描き換えたり拡縮したりしない`);
  }
  // 顔の不透明部分は完全一致。輪郭の透明画素は合成時にRGBが変わるため透明度を比較する。
  const actual = await sharp(path.join(assets, face.reference)).ensureAlpha().raw().toBuffer();
  const expected = await sharp(path.join(assets, face.portrait)).ensureAlpha().raw().toBuffer();
  for (let i = 0; i < actual.length; i += 4) {
    assert.ok(Math.abs(actual[i + 3] - expected[i + 3]) <= 1, '輪郭の透明度を保つ');
    if (expected[i + 3] === 255) {
      assert.deepEqual(actual.subarray(i, i + 3), expected.subarray(i, i + 3), '肌・髪・各パーツが元の肖像と一致する');
    }
  }
});
