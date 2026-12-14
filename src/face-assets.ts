import manifest from './face-manifest.json';

export const FACES = manifest.faces;
export type FaceAsset = (typeof FACES)[number];

/** Viteのbaseに従い、GitHub Pagesのリポジトリ配下でも参照できるURLにする。 */
export function faceAssetUrl(relative: string): string {
  return `${import.meta.env.BASE_URL}assets/faces/${relative}`;
}

export interface LoadedFace {
  readonly base: HTMLImageElement;
  readonly parts: readonly HTMLImageElement[];
}

async function loadImage(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = faceAssetUrl(src);
  await image.decode();
  return image;
}

export async function loadFaceImages(face: FaceAsset): Promise<LoadedFace> {
  const [base, parts] = await Promise.all([
    loadImage(face.base), Promise.all(face.parts.map((part) => loadImage(part.src))),
  ]);
  return { base, parts };
}
