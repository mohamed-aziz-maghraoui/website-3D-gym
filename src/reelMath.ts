export const KEYS: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [4.3, 3.62],
  [6.0, 3.95],
  [7.0, 4.3],
  [7.6, 4.45],
  [8.6, 5.96],
  [9.8, 6.12],
];

export const REEL_DURATION = 9.8;

export function clamp(v: number, a = 0, b = 1): number {
  return Math.min(b, Math.max(a, v));
}

export function lin(t: number, a: number, b: number): number {
  return clamp((t - a) / (b - a));
}

export function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeOut(x: number): number {
  return 1 - Math.pow(1 - x, 3);
}

export function easeIn(x: number): number {
  return x * x * x;
}

export function easeIO(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function reelToFilm(T: number, keys = KEYS): number {
  const t = clamp(T, keys[0][0], keys[keys.length - 1][0]);
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, f0] = keys[i];
    const [t1, f1] = keys[i + 1];
    if (t <= t1) {
      return mix(f0, f1, (t - t0) / (t1 - t0));
    }
  }
  return keys[keys.length - 1][1];
}

export function visibleFrame(innerWidth: number, innerHeight: number) {
  const S = Math.max(innerWidth / 1600, innerHeight / 900);
  const VW = innerWidth / S;
  const VX0 = 800 - VW / 2;
  const narrow = VW < 760;
  const tight = VW < 560;
  const fx = (x: number, w: number, pad = 24) =>
    Math.min(Math.max(x, VX0 + pad), VX0 + VW - w - pad);
  return { S, VW, VX0, narrow, tight, fx };
}

export function planFit(innerWidth: number, innerHeight: number) {
  const { VW, tight, fx } = visibleFrame(innerWidth, innerHeight);
  const pw = tight ? 440 : 692;
  const pfit = Math.min(1, (VW - 100) / pw);
  const left = fx(250, pw * pfit, 20);
  return { pw, pfit, left, right: left + pw * pfit, VW, tight };
}
