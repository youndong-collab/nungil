/* 길의 뼈대 : 가운데, 폭, 경사, 땅의 높이. stages.js의 숫자를 받아 지금 달릴 길 하나를 펼친다.
   그림과 상관없는 숫자만 있다. s는 출발점에서 나아간 거리(m), x는 좌우(m). 화면에서는 z = -s */
const A0 = -140; let N = 2;

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };

/* 지금 펼친 길. setStage가 바꾸면 불러 쓰는 쪽에도 곧바로 바뀌어 보인다 */
export let stage = null, LEN = 0, CUT = null, AVA = null, WALL = false;
export let HOUSES = [], VILLAGE = [], RAMPS = [], SWEETS = [], PROPS = [], BARS = [], STEPS = [], WIND = [], STAIRS = [], MOVERS = [], DIPS = [];
let ICE = [], PADS = [], bins = new Map(), SIDE = null, cum = [], first = null;
let tx, ty, td, tk, tg, tw, tl, tr;

function table(keys, blur) {
  let a = new Float32Array(N), k = 0;
  for (let i = 0; i < N; i++) {
    const s = A0 + i;
    while (k < keys.length - 2 && s > keys[k + 1][0]) k++;
    const [s0, v0] = keys[k], [s1, v1] = keys[k + 1];
    a[i] = lerp(v0, v1, smooth((s - s0) / (s1 - s0)));
  }
  for (let r = 0; r < 2; r++) {
    const b = new Float32Array(N), h = blur >> 1; let sum = 0, n = 0;
    for (let i = 0; i < N; i++) { sum = 0; n = 0; for (let j = Math.max(0, i - h); j <= Math.min(N - 1, i + h); j++) { sum += a[j]; n++; } b[i] = sum / n; }
    a = b;
  }
  return a;
}
const at = (a, s) => { const f = clamp(s - A0, 0, N - 1.001), i = f | 0, t = f - i; return a[i] + (a[i + 1] - a[i]) * t; };

export const center = s => at(tx, s), half = s => at(tw, s), base = s => at(ty, s), dir = s => at(td, s), bend = s => at(tk, s), grade = s => at(tg, s);

/* ── 지름길 ── */
const cutW = s => CUT.w + 5 * (1 - smooth((s - CUT.a) / 40)) + 5 * smooth((s - CUT.b + 40) / 40);
export const cutX = s => lerp(at(tx, CUT.a), at(tx, CUT.b), smooth((s - CUT.a) / (CUT.b - CUT.a))) - CUT.bow * Math.sin(Math.PI * clamp((s - CUT.a) / (CUT.b - CUT.a)));
export const inCut = s => CUT !== null && s > CUT.a && s < CUT.b;
/* 지금 어느 길에 있는가 */
export function lane(x, s) {
  const c = center(s), w = half(s);
  if (inCut(s)) { const b = cutX(s), bw = cutW(s); if (Math.abs(x - b) - bw < Math.abs(x - c) - w) return { c: b, w: bw, d: (cutX(s + 1) - cutX(s - 1)) / 2, cut: true }; }
  return { c, w, d: dir(s), cut: false };
}
export const ice = s => { for (const [a, b] of ICE) if (s > a && s < b) return true; return false; };
export const iceEdge = s => { let k = 0; for (const [a, b] of ICE) k = Math.max(k, smooth((s - a) / 14) * smooth((b - s) / 14)); return k; };
/* 벼랑 쪽인가 */
export const cliff = (x, s) => (x < center(s) ? at(tl, s) : at(tr, s)) < -.6;
export const stair = s => { for (const [a, b] of STAIRS) if (s > a && s < b) return true; return false; };

/* ── 땅의 높이 ── */
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v) * 2 - 1;
}
/* 층층 논둑 : 둑의 선은 산허리를 따라 구불거린다. 둑 끝은 조금 솟아 있어 썰매가 뜬다 */
export const edgeOf = (st, x) => { const u = x - center(st.s); return st.s + 2.6 * Math.sin(u / 9 + st.ph) + 1.7 * Math.sin(u / 23 + st.ph * 2.3); };
function drop(x, s) {
  if (!STEPS.length) return 0;
  let i = first[clamp(Math.round(s - A0), 0, N - 1)], d = i ? cum[i - 1] : 0;
  for (; i < STEPS.length && STEPS[i].s < s + 9; i++) { const st = STEPS[i], t = s - edgeOf(st, x); d += (st.h + st.lip) * smooth(t / 1.3) - st.lip * smooth((t + 3.2) / 3.2); }
  return d;
}
const level = (x, s) => base(s) - drop(x, s);
/* 양옆 산비탈의 층층 논 : 폭이 정해진 층마다 한 번씩 오르거나 내려간다 */
const TIER = [3.6, 12, 22, 34, 49, 68, 92];
export const tierEdge = (i, s) => TIER[i] + (1.1 + i * .35) * Math.sin(s / 31 + i * 2.1) + .8 * Math.sin(s / 13 + i);
const tiers = (e, s) => { let h = 0; for (let i = 0; i < 6; i++) h += (TIER[i + 1] - TIER[i]) * .82 * smooth((e - tierEdge(i, s)) / 1.05); return h + Math.max(0, e - 92) * .8; };
export function land(x, s) {
  const u = x - center(s), a = Math.abs(u), w = half(s), e = a - w;
  let r = SIDE.bowl * Math.min(a, w) ** 2;
  if (e > 0) {
    const k = u < 0 ? at(tl, s) : at(tr, s);
    r += SIDE.berm * (k < -.6 ? 1 - smooth((-.6 - k) / .4) : 1) * smooth(e / 3.2);
    r += SIDE.tier ? k * tiers(e, s) : k > 0 ? k * Math.max(0, e - 2) * (1 + e * .012) : k * Math.max(0, e - (k < -.6 ? 1.5 : 6)) * (1 + e * .01);
    if (SIDE.rough) r += SIDE.rough * (noise(x / 31, s / 31) * 5 * smooth((e - 4) / 26) + noise(x / 9, s / 9) * .7 * smooth((e - 3) / 8));
  }
  r -= clamp(bend(s) * 9, -SIDE.bank, SIDE.bank) * clamp(u, -w - 3, w + 3) * (1 - smooth((e - 4) / 10));
  if (inCut(s)) {
    const ub = x - cutX(s), eb = Math.abs(ub) - cutW(s);
    const rb = .012 * Math.min(Math.abs(ub), 5) ** 2 + (eb > 0 ? 1.1 * smooth(eb / 2.6) + .42 * eb : 0);
    if (rb < r) r = rb;
  }
  for (const d of DIPS) { const t = Math.abs(s - d.s - Math.sin(u / 7) * 1.5) / d.w; if (t < 1) r -= d.d * (1 - smooth((t - .35) / .65)); }
  let y = level(x, s) + r;
  for (const p of PADS) {
    const ds = s - p.s; if (ds > 16 || ds < -16) continue;
    const d = Math.hypot(ds, x - p.x); if (d < 15) y = lerp(y, level(p.x, p.s) + 1.1, 1 - smooth((d - 6.5) / 7));
  }
  return y;
}
export function ramp(x, s) {
  for (const r of RAMPS) {
    const t = (s - r.s) / r.len; if (t <= 0 || t > 1) continue;
    const e = r.w / 2 - Math.abs(x - r.x); if (e > 0) return r.h * t ** 1.55 * smooth(e / .8);
  }
  return 0;
}
export const ground = (x, s) => land(x, s) + ramp(x, s);

/* 부딪침을 빨리 찾으려고 10m씩 나눠 담는다 */
export function near(s, fn) { const k = Math.floor(s / 10); for (let i = k - 1; i <= k + 1; i++) { const b = bins.get(i); if (b) for (const p of b) fn(p); } }

/* ── 옆바람 : 몰아쳤다 잦아들기를 되풀이한다. +면 오른쪽으로 민다 ── */
export function windAt(s, t) {
  for (const z of WIND) if (s > z.a && s < z.b) { const n = Math.floor(t / z.T), p = t / z.T - n, d = z.dir || (hash(n, 7) < .5 ? -1 : 1); return d * z.pow * smooth(p / .16) * (1 - smooth((p - .52) / .2)) * smooth((s - z.a) / 25) * smooth((z.b - s) / 25); }
  return 0;
}

/* ── 길 펼치기 ── */
const RAD = { pine: .5, fir: .55, birch: .34, rock: 1.15, stump: .6, bamboo: .8, stack: 1.05, scare: .4, cart: 1.05, totem: .42, cairn: .95, pole: .2, snowman: .6, truck: 1.02, coal: .72, bag: .5, persimmon: .32, lamp: .16, ghost: 1 };
const SOFT = { stack: 1, scare: 1, snowman: 1, bag: 1 }, SPRING = { bamboo: 1 };
export function setStage(d) {
  stage = d; LEN = d.len; N = LEN + 360 - A0 + 1; WALL = !!d.wall; AVA = d.ava ?? null; ICE = d.ice ?? []; WIND = d.wind ?? []; STAIRS = d.stairs ?? [];
  SIDE = { berm: .95, rough: 1, bank: .15, bowl: .0032, ...d.sides };
  tx = table(d.x, 18); tg = table(d.g, 30); tw = table(d.w, 20); tl = table(d.l, 30); tr = table(d.r, 30);
  ty = new Float32Array(N); td = new Float32Array(N); tk = new Float32Array(N);
  for (let i = 1; i < N; i++) ty[i] = ty[i - 1] - (tg[i] + tg[i - 1]) / 2;
  for (let i = 1; i < N - 1; i++) td[i] = (tx[i + 1] - tx[i - 1]) / 2;
  for (let i = 1; i < N - 1; i++) tk[i] = (td[i + 1] - td[i - 1]) / 2;
  CUT = d.cut ? { bow: 7, ...d.cut } : null; DIPS = d.dips ?? [];
  let c = 0; STEPS = (d.steps ?? []).map(([s, h, lip = .3], i) => ({ s, h, lip, ph: i * 1.9 })); cum = STEPS.map(q => c += q.h); first = new Uint16Array(N); for (let i = 0, k = 0; i < N; i++) { while (k < STEPS.length && STEPS[k].s < A0 + i - 9) k++; first[i] = k; }
  const gate = { off: 3.4, w: 3.1, k: 1, home: 13, ...d.gate };
  HOUSES = d.houses.map((h, i) => { const c = center(h.s), w = half(h.s); return { ...h, i, gx: c + h.side * (w - gate.off), gw: gate.w, gk: gate.k, x: c + h.side * (w + gate.home), hs: h.s + (h.ds ?? 7) }; });
  VILLAGE = (d.village ?? []).map(([s, side, kind, o]) => ({ hs: s, x: center(s) + side * (half(s) + o - 5), side, kind }));
  PADS = WALL ? [] : [...HOUSES, ...VILLAGE].map(h => ({ x: h.x, s: h.hs, y: 0 }));
  RAMPS = (d.ramps ?? []).map(r => ({ ...r, x: r.cut ? cutX(r.s + 6) : center(r.s + r.len * .5 + (r.at ?? 0)) + (r.o ?? 0) }));
  BARS = (d.bars ?? []).map(([s, o = 0, w = 0, type = d.bar ?? 'bamboo']) => { const c = o === 'c', hw = c ? cutW(s) : half(s), W = w || hw * 2 + 2; return { s, x: c ? cutX(s) : center(s) + o, w: W, h: 1, type, full: !w, y: 0 }; }); BARS.forEach(b => b.y = land(b.x, b.s));
  SWEETS = d.sweets.map(([s, o], i) => ({ i, s, x: o === 'c' ? cutX(s) : center(s) + o }));
  MOVERS = (d.movers ?? []).map(m => ({ r: .95, v: 6.5, far: 62, ...m, from: center(m.s) + m.side * (half(m.s) + 3.5), x: 0, t: 0, on: false, done: false }));
  PROPS = [];
  const put = (type, s, x, k = 1, solid = true, extra) => { const r = RAD[type] * k; PROPS.push({ type, s, x, k, r, solid, soft: !!SOFT[type], spring: !!SPRING[type], gone: false, ...extra }); };
  d.props({ put, R: rng(d.seed), PADS, center, half, cutX, cutW, inCut, dir, ice, HOUSES, BARS, land, edgeOf, STEPS, LEN });
  bins = new Map(); for (const p of PROPS) if (p.solid) { const k = Math.floor(p.s / 10); (bins.get(k) || bins.set(k, []).get(k)).push(p); }
  freshRun(); return d;
}
/* 다시 달릴 때 : 부서진 것과 움직이던 것을 되돌린다 */
export function freshRun() { for (const p of PROPS) p.gone = false; for (const m of MOVERS) { m.on = m.done = false; m.x = m.from; m.t = 0; } }
