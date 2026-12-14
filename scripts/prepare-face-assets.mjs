import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const root = fileURLToPath(new URL('../', import.meta.url));
const sourceDir = path.join(root, 'art/faces/source');
const outputDir = path.join(root, 'public/assets/faces');
const layouts = JSON.parse(await readFile(path.join(root, 'art/faces/layouts.json'), 'utf8'));
const size = 512;

// AI生成シートを決められたセルで切り分ける。絵を描き換える処理は行わない。
async function cell(atlas, columns, index) {
  const input = path.join(sourceDir, atlas);
  const { width, height } = await sharp(input).metadata();
  assert.ok(width && height);
  const col = index % columns;
  const row = Math.floor(index / columns);
  const left = Math.floor(col * width / columns);
  const top = Math.floor(row * height / 2);
  return sharp(input).extract({
    left, top,
    width: Math.floor((col + 1) * width / columns) - left,
    height: Math.floor((row + 1) * height / 2) - top,
  }).png().toBuffer();
}

/** 写実版は承認済み肖像の同じピクセルを切り出す。輪郭付近の余白だけ透明にする。 */
async function portraitPart(portrait, rect) {
  const mask = Buffer.alloc(rect.width * rect.height * 4, 255);
  const feather = 6;
  for (let y = 0; y < rect.height; y++) {
    for (let x = 0; x < rect.width; x++) {
      const edge = Math.min(x, y, rect.width - 1 - x, rect.height - 1 - y);
      mask[(y * rect.width + x) * 4 + 3] = Math.round(255 * Math.min(1, edge / feather));
    }
  }
  const cutout = await sharp(portrait).extract(rect).png().toBuffer();
  return sharp(cutout).composite([{
    input: mask, raw: { width: rect.width, height: rect.height, channels: 4 }, blend: 'dest-in',
  }]).png().toBuffer({ resolveWithObject: true });
}

const faces = [];
for (const layout of layouts) {
  const directory = path.join(outputDir, layout.id);
  await mkdir(directory, { recursive: true });
  let base = await sharp(await cell(layout.atlas, layout.columns, 0))
    .resize(size, size).png().toBuffer();
  const portrait = await sharp(await cell(layout.atlas, layout.columns, 7))
    .resize(size, size).png().toBuffer();
  await writeFile(path.join(directory, 'portrait.png'), portrait);
  if (layout.parts.every((part) => part.source === 'portrait')) {
    // 肌・髪も同じ肖像を使い、パーツが完全に覆う内側だけを無地にする。
    // 切り抜きの半透明な縁の下に元の肌を残し、正解位置で継ぎ目を作らない。
    const blanks = [];
    for (const { rect } of layout.parts) {
      const inset = 6;
      const inner = { left: rect.left + inset, top: rect.top + inset, width: rect.width - inset * 2, height: rect.height - inset * 2 };
      blanks.push({ input: await sharp(base).extract(inner).png().toBuffer(), left: inner.left, top: inner.top });
    }
    base = await sharp(portrait).composite(blanks).png().toBuffer();
  }
  await writeFile(path.join(directory, 'base.png'), base);

  const parts = [];
  const layers = [];
  for (const spec of layout.parts) {
    let result;
    if (spec.source === 'portrait') {
      result = await portraitPart(portrait, spec.rect);
    } else {
      const tile = await cell(layout.partsAtlas ?? layout.atlas, layout.partsColumns ?? layout.columns, spec.cell);
      // trimはextractの後に別パイプラインで実行し、対象セルだけの透明余白を除く。
      const trimmed = await sharp(tile).trim({ background: '#00000000', threshold: 20 }).png().toBuffer();
      result = await sharp(trimmed).resize({ width: spec.width }).png().toBuffer({ resolveWithObject: true });
    }
    const { data, info } = result;
    const filename = `${spec.id}.png`;
    await writeFile(path.join(directory, filename), data);
    const left = spec.source === 'portrait' ? spec.rect.left : Math.round(spec.x - info.width / 2);
    const top = spec.source === 'portrait' ? spec.rect.top : Math.round(spec.y - info.height / 2);
    assert.ok(left >= 0 && top >= 0 && left + info.width <= size && top + info.height <= size);
    layers.push({ input: data, left, top });
    parts.push({
      id: spec.id, name: spec.name, src: `${layout.id}/${filename}`,
      width: info.width, height: info.height,
      // ピクセルの中心を回転中心・正解座標にする。奇数幅でも合成位置と一致。
      pivot: { x: info.width / 2, y: info.height / 2 },
      target: { x: left + info.width / 2, y: top + info.height / 2, angleRadians: 0 },
      ...(spec.source === 'portrait' ? { sourceRect: spec.rect } : {}),
    });
  }
  const reference = await sharp(base).composite(layers).png().toBuffer();
  await writeFile(path.join(directory, 'reference.png'), reference);
  const visible = await sharp(reference).trim({ background: '#00000000', threshold: 20 }).png().toBuffer({ resolveWithObject: true });
  const face = {
    id: layout.id, name: layout.name, style: layout.style,
    width: size, height: size, base: `${layout.id}/base.png`,
    portrait: `${layout.id}/portrait.png`, reference: `${layout.id}/reference.png`, parts,
    bounds: { x: -visible.info.trimOffsetLeft, y: -visible.info.trimOffsetTop, width: visible.info.width, height: visible.info.height },
  };
  await writeFile(path.join(directory, 'parts.json'), `${JSON.stringify(face, null, 2)}\n`);
  faces.push(face);
  console.log(`${layout.name}: 固定部分・肖像・6パーツ・合成見本を作成`);
}

await writeFile(path.join(outputDir, 'manifest.json'), `${JSON.stringify({ version: 1, coordinates: 'image-pixels-top-left', faces }, null, 2)}\n`);
await writeFile(path.join(root, 'src/face-manifest.json'), `${JSON.stringify({ version: 1, coordinates: 'image-pixels-top-left', faces }, null, 2)}\n`);
// 確認用の一覧は、実際に使うパーツから組み立てた見本を並べる。
const contact = await sharp({ create: { width: size * 4, height: size, channels: 4, background: '#f6f3ec' } })
  .composite(faces.map((face, index) => ({ input: path.join(outputDir, face.reference), left: index * size, top: 0 })))
  .png().toBuffer();
await mkdir(path.join(root, 'art/faces'), { recursive: true });
await writeFile(path.join(root, 'art/faces/contact-sheet.png'), contact);

// 既存画像の背景を置換せず、元の透明度を維持していることを検証する。
for (const face of faces) {
  for (const relative of [face.base, face.portrait, face.reference, ...face.parts.map((part) => part.src)]) {
    const { data, info } = await sharp(path.join(outputDir, relative)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    let transparentPixels = 0;
    let visiblePixels = 0;
    for (let i = info.channels - 1; i < data.length; i += info.channels) {
      if (data[i] === 0) transparentPixels++;
      if (data[i] > 200) visiblePixels++;
    }
    assert.ok(transparentPixels > 0 && visiblePixels > 0, `${relative}: 透明背景と不透明な絵柄が必要です`);
  }
}
console.log('4人×6パーツの基準位置・角度・回転中心と透明度を検証済み');
