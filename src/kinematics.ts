/** 数学座標系の点。右向きが+x、上向きが+y。長さの単位は呼び出し側で統一する。 */
export interface Point2D {
  readonly x: number;
  readonly y: number;
}

/** 行優先の2×2行列。列ベクトルに左から掛ける。 */
export type Rotation2D = readonly [
  readonly [number, number],
  readonly [number, number],
];

/** ローカル座標系から親座標系への変換：p_parent = R p_local + t。 */
export interface Frame2D {
  readonly rotation: Rotation2D;
  readonly origin: Point2D;
}

export type Triple = readonly [number, number, number];

export interface ArmPose {
  /** 基準座標系から見たΣ1、Σ2、Σ3。原点が各関節、x軸がそのリンクの向き。 */
  readonly jointFrames: readonly [Frame2D, Frame2D, Frame2D];
  /** 基準座標系から見た手先の位置と回転。 */
  readonly tipFrame: Frame2D;
  /** θ1+θ2+θ3。ラジアン、正規化せず回転の累積を保持する。 */
  readonly tipAngleRadians: number;
}

export function degreesToRadians(degrees: number): number {
  return degrees * Math.PI / 180;
}

/** 資料「回転の合成」の R(θ)。θはラジアン、反時計回りを正とする。 */
export function rotationMatrix(angleRadians: number): Rotation2D {
  const c = Math.cos(angleRadians);
  const s = Math.sin(angleRadians);
  return [[c, -s], [s, c]];
}

/** 資料の「1つの点と2つの座標系間の関係」に従って点を変換する。 */
export function transformPoint(frame: Frame2D, point: Point2D): Point2D {
  const [[r00, r01], [r10, r11]] = frame.rotation;
  return {
    x: r00 * point.x + r01 * point.y + frame.origin.x,
    y: r10 * point.x + r11 * point.y + frame.origin.y,
  };
}

/** 外側→内側の順に合成する。R = R_outer R_inner、t = R_outer t_inner + t_outer。 */
export function composeFrames(outer: Frame2D, inner: Frame2D): Frame2D {
  const [[a, b], [c, d]] = outer.rotation;
  const [[e, f], [g, h]] = inner.rotation;
  return {
    rotation: [[a * e + b * g, a * f + b * h], [c * e + d * g, c * f + d * h]],
    origin: transformPoint(outer, inner.origin),
  };
}

/**
 * 資料の2次元3自由度マニピュレータの順運動学。
 * anglesRadiansは直前のリンクに対する相対角度（θ1のみ基準x軸に対する角度）。
 * 角度制限・Canvas座標への変換・画面に収める拡大縮小はここでは行わない。
 */
export function forwardKinematics(
  lengths: Triple,
  anglesRadians: Triple,
  base: Point2D = { x: 0, y: 0 },
): ArmPose {
  if (lengths.some((length) => !Number.isFinite(length) || length <= 0)) {
    throw new RangeError('リンク長は正の有限数で指定してください。');
  }
  if (anglesRadians.some((angle) => !Number.isFinite(angle))) {
    throw new RangeError('関節角度は有限数のラジアンで指定してください。');
  }
  if (!Number.isFinite(base.x) || !Number.isFinite(base.y)) {
    throw new RangeError('土台の座標は有限数で指定してください。');
  }

  const [d1, d2, d3] = lengths;
  const [theta1, theta2, theta3] = anglesRadians;

  // Σ1は土台でθ1回転。Σ2以降の原点は親のx軸に沿ってリンク長だけ進む。
  const frame1: Frame2D = { rotation: rotationMatrix(theta1), origin: { ...base } };
  const frame2 = composeFrames(frame1, {
    rotation: rotationMatrix(theta2), origin: { x: d1, y: 0 },
  });
  const frame3 = composeFrames(frame2, {
    rotation: rotationMatrix(theta3), origin: { x: d2, y: 0 },
  });

  // 手先はΣ3で(d3, 0)。R01 R12 R23と平行移動を順に合成した結果になる。
  const tipFrame: Frame2D = {
    rotation: frame3.rotation,
    origin: transformPoint(frame3, { x: d3, y: 0 }),
  };

  return {
    jointFrames: [frame1, frame2, frame3],
    tipFrame,
    tipAngleRadians: theta1 + theta2 + theta3,
  };
}
