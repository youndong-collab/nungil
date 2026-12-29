/* 길마다 다른 볼거리. build(K)는 풍경을 놓고, 달리는 동안 불릴 함수를 돌려준다. paint는 눈밭의 색을 바꾼다 */
import * as THREE from 'three';
import { Kit, sheet, canvasTex } from './kit.js';
import { LEN, center, half, land, ground, dir, inCut, cutX, BARS, HOUSES, STEPS, MOVERS, PROPS, STAIRS, edgeOf, tierEdge, stair, cliff, clamp, lerp, smooth, noise, rng } from './course.js';
import { prop, brush, glow, shape, define, addHome, cane, canes, stalk, caneGeo, leaves, spray, sprays, sprayGeo } from './models.js';

const V = THREE.Vector3, turn = s => -Math.atan(dir(s));
export const PLACES = {};

/* 가로로 걸린 것들이 출렁이는 움직임. bars[i]가 BARS[i]의 그림 */
function swing(bars, soft = 1) {
  const st = bars.map(() => [0, 0]);
  return { hit(b, ok) { const i = BARS.indexOf(b); if (i >= 0) st[i][1] = ok ? 1.6 : 7; }, step(dt) { st.forEach((q, i) => { if (!q[0] && !q[1]) return; q[1] += (-q[0] * 90 * soft - q[1] * 3.2) * dt; q[0] += q[1] * dt; if (Math.abs(q[0]) + Math.abs(q[1]) < .004) q[0] = q[1] = 0; bars[i].position.y = q[0] * .5; bars[i].rotation.x = q[0] * .05; }); } };
}

/* 등불 아래 눈밭에 고인 빛 : 자리마다 땅을 따라 덮는 작은 천들을 한 장으로 */
function pools(K, list, r, c0, c1, opacity) {
  const map = canvasTex(128, 128, g => { const q = g.createRadialGradient(64, 64, 4, 64, 64, 62); q.addColorStop(0, c0); q.addColorStop(.45, c1); q.addColorStop(1, 'rgba(255,120,30,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }), mat = new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
  const p = [], uv = [], id = []; for (const [x, s, k = 1] of list) { const b = p.length / 3; for (let j = 0; j <= 4; j++) for (let i = 0; i <= 4; i++) { const X = x + (i / 2 - 1) * r * k, Q = s + (j / 2 - 1) * r * k; p.push(X, ground(X, Q) + .07, -Q); uv.push(i / 4, j / 4); } for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const q = b + j * 5 + i; id.push(q, q + 1, q + 5, q + 1, q + 6, q + 5); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 1; K.root.add(m); return m;
}

/* ═════════ 대숲 길 ═════════ */
PLACES.grove = {
  /* 대숲 바닥에는 댓잎이 떨어져 있다 */
  paint(T, x, s, o, e) { if (s > 120 && s < 2200 && e > -1) { const k = smooth((noise(x / 2.1, s / 2.7) - .05) * 1.8) * smooth((e + .5) / 3) * .42; T.lerp(PLACES.grove.litter, k); } },
  litter: new THREE.Color('#a8b287'),
  build(K) {
    const R = K.R;
    /* 눈을 이고 길 위로 드러누운 대나무 */
    const bars = BARS.map((b, n) => {
      const A = canes(), L = sprays(), k = new Kit(), r = rng(300 + n), W = b.w / 2 + 1.4, face = b.full ? (n % 2 ? 1 : -1) : Math.sign(b.x - center(b.s)) || 1, g = new THREE.Group(), y0 = b.y;
      const gy = x => land(b.x + x, b.s) - y0;
      for (let j = 0; j < 6; j++) {
        const z = (j - 2.5) * .4 + (r() - .5) * .2, low = 1.24 + (j % 3) * .24 + r() * .08, hi = 2.1 + r() * 1.1, end = 1.35 + r() * .9, far = b.full ? 1 : .96;
        const f = t => { const u = -1 + t * 2 * far, x = -face * u * -W, q = [[-1.02, gy(face * -W * 1.02) - .2], [-.8, hi], [-.42, low + .16], [0, low], [.42, low + .06], [1, end]]; let i = 0; while (i < q.length - 2 && u > q[i + 1][0]) i++; return [face * u * W * 1, lerp(q[i][1], q[i + 1][1], smooth((u - q[i][0]) / (q[i + 1][0] - q[i][0]))), z + Math.sin(u * 2 + j) * .16]; };
        const P = Array.from({ length: 15 }, (_, i) => f(i / 14)); stalk(A, P, .075, .03, ['#7da04a', '#6a9446', '#8fae55', '#5f8c45'][j % 4], 7, '#a9c26c');
        for (let i = 3; i < 14; i++) for (const up of [0, 1]) if (r() < .85) { const p = P[i], w = 1.2 + r() * .8, hh = up ? .8 + r() * .5 : .46 + r() * .1; spray(L, p[0], p[1] + (up ? .34 + hh * .2 : .08), p[2], (r() < .5 ? 0 : Math.PI) + (r() - .5) * 1.8, w, hh, up ? .3 : .1, (r() - .5) * .8); }
        for (let i = 2; i < 14; i++) if (r() < .8) { const p = P[i], q = P[i + 1] ?? P[i]; k.ball(1, i % 3 ? '#ffffff' : '#e6eefb', { p: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 + .09, (p[2] + q[2]) / 2], s: [.45 + r() * .4, .1 + r() * .09, .16 + r() * .1], r: [0, 0, Math.atan2(q[1] - p[1], q[0] - p[0])], soft: true }, 1); }
      }
      for (let i = 0; i < 5; i++) { const u = (i / 4 * 2 - 1) * .72; k.add(sheet(1, 4, (a, v) => [u * W + a * .15 + Math.sin(v * 2 + i) * .04, 1.5 - (v + 1) * .26, 1.16 + Math.sin(v * 3 + i) * .06]), i % 2 ? '#ff5a3c' : '#e2342c'); }  // 멀리서도 보이게 묶어 둔 붉은 천
      g.position.set(b.x, y0, -b.s); g.rotation.y = turn(b.s);
      const inner = new THREE.Group(); for (const [geo, m] of [[caneGeo(A), cane], [sprayGeo(L), leaves()], [k.build(), prop]]) { const o = new THREE.Mesh(geo, m); o.castShadow = true; inner.add(o); } g.add(inner); K.root.add(g); return inner;
    });
    /* 숲 뒤쪽 : 안개에 잠긴 대나무 줄기들 */
    const wall = canvasTex(1024, 512, (g, w, h) => {
      for (let i = 0; i < 150; i++) { const x = R() * w, d = i / 150, r = 3 + d * 7 * R(), c = new THREE.Color('#b9cfae').lerp(new THREE.Color(['#5d8a4b', '#4b7a45', '#7a9c55'][i % 3]), .25 + d * .6), s = '#' + c.getHexString(); g.fillStyle = s; const b = (R() - .5) * 60;
        g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x, h * .4, x + b, 0); g.lineTo(x + b + r * .5, 0); g.quadraticCurveTo(x + r, h * .4, x + r, h); g.fill(); g.fillStyle = 'rgba(235,245,220,.5)'; for (let y = h - R() * 30; y > 0; y -= 26 + d * 10) g.fillRect(x + b * (1 - y / h) ** 2 - 1, y, r + 2, 2); }
      for (let i = 0; i < 520; i++) { const x = R() * w, y = R() ** 1.7 * h * .62; g.fillStyle = ['#4d7f48', '#6a9a50', '#37683f', '#eef5f2', '#8db26a'][i % 5]; g.save(); g.translate(x, y); g.rotate(.4 + R() * 1.6); g.beginPath(); g.ellipse(0, 0, 20 + R() * 16, 3 + R() * 3, 0, 0, 7); g.fill(); g.restore(); }
    }, true);
    const wallM = new THREE.MeshLambertMaterial({ map: wall, alphaTest: .4, side: THREE.DoubleSide });
    for (const d of [-1, 1]) for (let s0 = 150; s0 < 2200; s0 += 90) {
      const p = [], uv = [], id = [], n = []; for (let i = 0; i <= 9; i++) { const s = s0 + i * 10, x0 = center(s) + d * (half(s) + 19 + noise(s / 40, d * 3) * 3), x = inCut(s) && Math.abs(x0 - cutX(s)) < 12 ? cutX(s) + d * 13 : x0, y = land(x, s) - .6; for (const v of [0, 1]) { p.push(x - d * v * 3.4, y + v * 13, -s); uv.push(s / 17, v); n.push(-d * .6, .7, .3); } if (i < 9) { const k = i * 2; id.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); K.root.add(new THREE.Mesh(g, wallM));
    }
    /* 대숲 사이로 비껴드는 아침 햇살 */
    const rayT = canvasTex(64, 256, (g, w, h) => { const d = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w * 2 - 1, v = y / h, a = Math.exp(-u * u * 5) * (.7 + .3 * Math.sin(x * .9)) * Math.sin(Math.PI * v) ** .7, i = (y * w + x) * 4; d.data[i] = 255; d.data[i + 1] = 238; d.data[i + 2] = 180; d.data[i + 3] = Math.max(0, a) * 255; } g.putImageData(d, 0, 0); });
    const rayM = new THREE.MeshBasicMaterial({ map: rayT, transparent: true, opacity: .2, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    for (let s = 175; s < 2180; s += 34 + R() * 34) { const x = center(s) + (R() - .5) * half(s) * 1.6, y = land(x, s), w = 1.2 + R() * 2.2, g = new THREE.PlaneGeometry(w, 17), m = new THREE.Mesh(g, rayM); m.position.set(x + 3.6, y + 6.6, -s - 3); m.quaternion.setFromUnitVectors(new V(0, 1, 0), new V(.6, .68, -.42).normalize()); m.renderOrder = 2; K.root.add(m); }
    /* 돌탑과 석등 : 암자와 찻집 앞 */
    { const k = new Kit(), st = '#8f949f'; k.box(2.6, .5, 2.6, st, { p: [0, .25, 0], snow: .7 }); let y = .5; for (const [w, h] of [[1.7, 1.2], [1.4, .8], [1.1, .6], [.85, .45], [.6, .35]]) { k.box(w * .74, h, w * .74, '#a4a8b2', { p: [0, y + h / 2, 0] }); y += h; k.add(new THREE.ConeGeometry(w * .98, .36, 4), st, { p: [0, y + .16, 0], r: [0, Math.PI / 4, 0], snow: .3 }); y += .26; } k.rod(.04, .07, .8, '#6b707c', { p: [0, y + .4, 0] }, 5).ball(.13, '#a4a8b2', { p: [0, y + .55, 0], s: [1, .6, 1] }); const g = k.build();
      for (const h of [HOUSES[0], HOUSES[2]]) { const x = h.gx + h.side * 9.8, s = h.s - 3; K.add(g, prop, x, land(x, s) - .1, s, .3); } }
    { const k = new Kit(), l = new Kit(), st = '#9298a4'; k.rod(.42, .5, .25, st, { p: [0, .1, 0] }, 8).rod(.15, .19, 1, st, { p: [0, .7, 0] }, 8).rod(.4, .26, .18, st, { p: [0, 1.25, 0] }, 8).add(new THREE.ConeGeometry(.62, .34, 8), st, { p: [0, 2, 0], snow: .3 }).ball(.1, st, { p: [0, 2.22, 0] }); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.box(.09, .5, .09, st, { p: [x * .2, 1.58, z * .2] }); l.box(.34, .44, .34, '#ffd588', { p: [0, 1.58, 0] });
      const at = [], dots = []; for (let s = 60; s < 2260; s += 74) { const d = Math.round(s / 74) % 2 ? 1 : -1, x = center(s) + d * (half(s) + .9); if (inCut(s) && Math.abs(x - cutX(s)) < 7 || BARS.some(b => Math.abs(b.s - s) < 5)) continue; at.push({ x, s }); dots.push([x, land(x, s) + 1.58, -s]); } K.many(k.build(), at, { chunk: 220 }); K.many(l.build(), at, { mat: glow, chunk: 220, shadow: false }); K.glows(dots, 1.5, '#ffb45c'); }
    const sw = swing(bars), live = (s, t, dt) => sw.step(Math.min(dt, .03)); live.hit = sw.hit; return live;
  },
};

/* ═════════ 다랑이논 ═════════ */
{
  const stone = new THREE.Color('#857c70'), pale = new THREE.Color('#a89f90'), water = new THREE.Color('#58aee8'), sea = new THREE.Color('#2f86b8'), foam = new THREE.Color('#e8f6fb'), lip = new THREE.Color('#b8c9e6'), tmp = new THREE.Color();
  const cell = (i, s, d) => { const q = Math.floor((s + i * 23) / 74); return noise(q * 1.73 + i * 5.1 + d * 9, i * 3.7 + .5) > .12; };
  PLACES.terrace = {
    cols(s, hw) { const a = []; for (let i = 0; i <= 13; i++) a.push((i / 13 * 2 - 1) * hw); for (const d of [-1, 1]) { const b = [1.3]; for (let i = 0; i < 6; i++) { const e = tierEdge(i, s), n = i < 5 ? tierEdge(i + 1, s) : 92; b.push(e - .25, e + .3, e + .75, e + 1.15, (e + n) / 2 + .6); } b.push(96, 118); b.forEach(e => a.push(d * (hw + e))); } return a.sort((x, y) => x - y); },
    paint(T, x, s, o, e, n, q) {
      const d = Math.sign(o);
      if (s > LEN + 92) { const k = s - LEN - 92 + noise(x / 9, 3) * 5; if (k > 0) T.copy(foam).lerp(sea, smooth(k / 9)); return; }
      if (e > 2) for (let i = 0; i < 6; i++) { const t = e - tierEdge(i, s); if (t > -.1 && t < 1.1) { if (n.y < .93) T.copy(noise(x * 1.7, s * .8) > 0 ? stone : pale).lerp(tmp.set('#ffffff'), smooth(noise(x, s / 3) * 1.5 - .1) * .5); return; } if (t >= 1.1 && t < (i < 5 ? tierEdge(i + 1, s) - tierEdge(i, s) - .6 : 40) && s < 2140 && s > -60 && cell(i, s, d)) { T.lerp(water, .82); return; } }
      if (q) { const t = s - edgeOf(q, x); if (t > -1.8 && t < .3) T.lerp(lip, .75); }
    },
    build(K) {
      const R = K.R;
      /* 논둑 : 마른 풀이 비죽 나온 낮은 둑. 뛸 자리가 멀리서도 줄로 보인다 */
      const grass = new Kit(); for (let i = 0; i < 13; i++) { const u = (i / 12 - .5) * 2.3, h = .22 + (i * 7 % 5) * .05; grass.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([u - .045, 0, 0, u + .045, 0, 0, u + (i % 3 - 1) * .1, h, ((i * 5) % 3 - 1) * .1], 3)), ['#b99a58', '#a08246', '#cdb274', '#8a7040'][i % 4]); }
      const gG = grass.build(), tufts = [];
      for (const q of STEPS) {
        const w = half(q.s), g = sheet(46, 2, (u, v) => { const x = center(q.s) + u * (w + 34), s = edgeOf(q, x) - .28 + v * .34; return [x, land(x, s) + .05 + (1 - v * v) * .1, -s]; }), c = [], p = g.attributes.position; for (let i = 0; i < p.count; i++) { const o = Math.abs(p.getX(i) - center(q.s)); tmp.set('#8d7650').lerp(foam, o < w ? .38 + .3 * noise(p.getX(i) / 1.3, q.s) : .1 + .3 * noise(p.getX(i) / 2, q.s)); c.push(tmp.r, tmp.g, tmp.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); const m = new THREE.Mesh(g, prop); m.receiveShadow = true; K.root.add(m);
        for (let x = center(q.s) - w - 40; x < center(q.s) + w + 40; x += 2.1) { const s = edgeOf(q, x) - .3; tufts.push({ x, s, ry: -Math.atan((edgeOf(q, x + .5) - edgeOf(q, x - .5))), k: .8 + R() * .5 }); }
      }
      K.many(gG, tufts, { shadow: false });
      /* 벼 그루터기 : 눈 위로 줄줄이 */
      const stub = new Kit(); for (let i = 0; i < 9; i++) for (const t of [-.05, .05]) stub.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([(i - 4) * .36 - .05, 0, 0, (i - 4) * .36 + .05, 0, 0, (i - 4) * .36 + t * 1.6, .15, t], 3)), i % 2 ? '#c4a566' : '#a98a4e');
      const rows = []; for (let s = 24; s < 2200; s += 3.1) { if (s > 1106 && s < 1262) continue; const w = half(s); for (let o = -w - 1; o < w + 2; o += 3.3) { const x = center(s) + o + (Math.round(s / 3.1) % 2) * 1.2; if (Math.abs(o) < 2.4 || noise(x / 15, s / 21) < -.28 || HOUSES.some(h => Math.abs(h.s - s) < 7 && Math.abs(h.gx - x) < 5) || STEPS.some(q => Math.abs(edgeOf(q, x) - s) < 2.4)) continue; rows.push({ x, s, ry: turn(s) }); } }
      K.many(stub.build(), rows, { shadow: false, chunk: 80 });
      /* 하얀 곤포, 정자나무 */
      { const k = new Kit(); k.rod(.66, .66, 1.24, '#e9eef0', { p: [0, .62, 0], r: [0, 0, Math.PI / 2] }, 14); for (const x of [-.4, 0, .4]) k.rod(.672, .672, .05, '#b9c6cc', { p: [x, .62, 0], r: [0, 0, Math.PI / 2] }, 14); k.ball(.6, '#fbfdff', { p: [0, 1.2, 0], s: [1, .2, .6] });
        const at = []; for (const [s, d, n] of [[190, 1, 5], [520, -1, 4], [700, 1, 6], [1010, 1, 5], [1290, -1, 4], [1450, -1, 6], [1840, 1, 5], [2010, -1, 4]]) for (let i = 0; i < n; i++) { const x = center(s) + d * (half(s) + 5.4 + (i % 3) * 1.7), q = s + Math.floor(i / 3) * 1.6; at.push({ x, s: q, y: land(x, q) - .06, ry: Math.PI / 2 + turn(s) + (R() - .5) * .3 }); } K.many(k.build(), at); }
      for (const [s, d, e, z] of [[596, 1, 12, 1.15], [1424, -1, 13, 1], [2190, 1, 15, 1.35]]) { const x = center(s) + d * (half(s) + e); K.add(shape('zelkova'), prop, x, land(x, s), s, s, z); }
      /* 바닷가 : 방파제, 등대, 고깃배 */
      const y0 = land(center(LEN + 110), LEN + 110), S = LEN + 112;
      { const k = new Kit(), gx = 30; for (let i = 0; i < 26; i++) k.box(5.2, 2.2, 4.6, '#a9adb3', { p: [gx - 20 + i * 2.6, .1, 12 + i * 2.4], r: [0, -.75, 0], snow: .7 }); for (let i = 0; i < 46; i++) { const u = i / 45; k.rod(.34, .5, 2.4, '#90959c', { p: [gx - 21 + u * 66 + 3.2, .3 + (i % 3) * .35, 9 + u * 60 - 3], r: [i * 1.3, i, i * 2.1], snow: .75 }, 5); }
        const lx = gx + 46, lz = 73; k.rod(3, 3.6, 1.6, '#b9bdc4', { p: [lx, 1.6, lz], snow: .6 }, 12); for (let i = 0; i < 5; i++) k.rod(1.5 - i * .13 - .13, 1.5 - i * .13, 2.1, i % 2 ? '#fafafa' : '#e2392e', { p: [lx, 3.4 + i * 2.1, lz] }, 14); k.rod(1.35, 1.35, .22, '#e8ebee', { p: [lx, 13.1, lz] }, 14).rod(.62, .62, 1.3, '#ffe9a8', { p: [lx, 13.9, lz] }, 10).add(new THREE.ConeGeometry(.95, .9, 12), '#e2392e', { p: [lx, 15, lz], snow: .75 });
        const g = k.build(); g.scale(1, 1, -1); { const id = g.attributes.position.array; for (let i = 0; i < id.length; i += 9) for (let j = 0; j < 3; j++) { const t = id[i + j]; id[i + j] = id[i + 6 + j]; id[i + 6 + j] = t; } g.computeVertexNormals(); } K.add(g, prop, center(LEN), y0, S); }
      const boat = c => { const k = new Kit(), hull = sheet(10, 4, (u, v) => { const t = (v + 1) / 2, w = 1.35 * (1 - Math.max(0, u) ** 2.6) * (.55 + .45 * t); return [w, .1 + t * 1.15 + Math.max(0, u) ** 3 * .7, u * 4.2]; }); for (const x of [1, -1]) k.add(hull.clone(), c, { s: [x, 1, 1] }); k.add(sheet(2, 10, (u, v) => [u * 1.3 * (1 - Math.max(0, v) ** 2.6), 1.05 + Math.max(0, v) ** 3 * .5, v * 4]), '#caa679'); k.box(2.7, 1.2, .1, c, { p: [0, .7, -4.2] }).box(1.7, 1.7, 2.1, '#f5f7f8', { p: [0, 1.95, -1.6] }).box(1.95, .16, 2.4, '#e9eef2', { p: [0, 2.85, -1.6], snow: .5 }).box(1.3, .6, .06, '#33505f', { p: [0, 2.25, -.53] }).rod(.05, .07, 3.4, '#d8dde2', { p: [0, 4.2, -1.6] }, 6).rod(.04, .05, 3, '#d8dde2', { p: [0, 3, 1.4], r: [.35, 0, 0] }, 5); for (let i = 0; i < 6; i++) k.ball(.16, '#fff2c4', { p: [0, 3.2 + i * .1, -1 + i * .55] }); return k.build(); };
      const boats = [['#2f7fb8', -26, 22, .5], ['#d8523c', -14, 34, -.4], ['#3a9a7c', 10, 26, 1.1], ['#e6a532', -40, 48, .2]].map(([c, x, z, r], i) => { const m = K.add(boat(c), prop, center(LEN) + x, y0 - .35, S + z, r, 1.1); m.userData.i = i; return m; });
      const live = (s, t) => { if (s > LEN - 460) for (const m of boats) { const i = m.userData.i; m.position.y = y0 - .3 + Math.sin(t * 1.1 + i * 2) * .14; m.rotation.z = Math.sin(t * .9 + i) * .05; } }; return live;
    },
  };
}

/* ═════════ 눈보라 고개 ═════════ */
{
  const rock = new THREE.Color('#4d566c'), rock2 = new THREE.Color('#6b7488'), white = new THREE.Color('#ffffff');
  PLACES.pass = {
    paint(T, x, s, o, e, n) { if (e > .6 && n.y < .7) { T.copy(noise(x / 2.3, s / 3.1) > 0 ? rock : rock2); if (noise(x / 1.4 + 9, s / 5) > .25) T.lerp(white, .7); } },
    build(K) {
      const R = K.R, at = [], dots = [], pool = [];
      /* 길 양쪽의 등불. 벼랑 쪽에는 더 촘촘하다 */
      for (let s = -40; s < LEN - 30; s += 11) for (const d of [-1, 1]) {
        if (s > 1022 && s < 1176) continue; const edge = cliff(center(s) + d * (half(s) + 1), s), i = Math.round(s / 11); if (!edge && (i + (d > 0 ? 1 : 0)) % (s > 1900 ? 4 : 2)) continue; if (HOUSES.some(h => h.side === d && Math.abs(h.s - s) < 6)) continue;
        const x = center(s) + d * (half(s) + .8), y = land(x, s) - .1, ry = turn(s) + (d < 0 ? Math.PI : 0); at.push({ x, s, y, ry }); const c = Math.cos(ry), n = Math.sin(ry); dots.push([x - .6 * c, y + 2.36, -s + .6 * n]); pool.push([x - d * 1.4, s]);
      }
      /* 출렁다리 : 널판, 굵은 밧줄, 기둥 */
      const a = 1034, b = 1166, k = new Kit(), wood = ['#6e4a33', '#7d563b', '#5f3f2c', '#8a6245'], up = (x, s) => land(center(s), s) + .03;
      for (let s = a; s < b; s += .62) { const w = half(s) + .75, c = center(s); k.box(w * 2 + (R() - .5) * .3, .12, .5, wood[Math.floor(R() * 4)], { p: [c + (R() - .5) * .12, up(c, s) + .0, -s], r: [Math.atan((land(c, s + .5) - land(c, s - .5))), turn(s), (R() - .5) * .012] }); if (R() < .55) k.box(w * (.35 + R() * .5), .05, .46, '#eef4ff', { p: [c + (R() - .5) * w, up(c, s) + .07, -s], r: [Math.atan((land(c, s + .5) - land(c, s - .5))), turn(s), 0] }); }
      const rope = [], top = (s, d) => { const q = (s - a) / (b - a), c = center(s) + d * (half(s) + .85), y = land(center(s), s); return [c, y + 1.15 + 4.6 * (2 * q - 1) ** 2, -s]; };
      for (const d of [-1, 1]) {
        for (let s = a; s < b - 3; s += 3) { const p = top(s, d), q = top(s + 3, d), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], v = new V(q[0] - p[0], q[1] - p[1], q[2] - p[2]), l = v.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), v.normalize())); k.rod(.065, .065, l * 1.03, '#b99a6b', { p: m, r: [e.x, e.y, e.z] }, 5); k.box(.12, .05, l, '#f2f6ff', { p: [m[0], m[1] + .07, m[2]], r: [Math.atan2(q[1] - p[1], 3), 0, 0] }); k.rod(.028, .028, p[1] - land(center(s), s) + .1, '#a98a5e', { p: [p[0], (p[1] + land(center(s), s)) / 2, p[2]] }, 4); if (Math.round((s - a) / 3) % 5 === 2) dots.push([p[0] - d * .1, p[1] - .42, p[2]]); }
        for (const s of [a, b]) { const c = center(s) + d * (half(s) + .9), y = land(center(s), s); k.rod(.26, .34, 7, '#5b3a29', { p: [c, y + 2.6, -s] }, 8).ball(.36, '#f4f7ff', { p: [c, y + 6.15, -s], s: [1, .6, 1] }); }
      }
      for (const s of [a, b]) { const c = center(s), y = land(c, s), w = half(s) + 1; k.rod(.17, .17, w * 2 + 1.2, '#5b3a29', { p: [c, y + 5.4, -s], r: [0, 0, Math.PI / 2] }, 7).box(w * 2 + 1.1, .1, .3, '#f4f7ff', { p: [c, y + 5.62, -s] }); }
      { const m = K.add(k.build(), prop); m.receiveShadow = true; }
      const lit = new Kit(); for (const [x, y, z] of dots.filter(p => -p[2] > a && -p[2] < b)) lit.rod(.15, .15, .34, '#ffb044', { p: [x, y, z] }, 7); K.add(lit.build(), glow, 0, 0, 0, 0, 1, false);
      K.many(shape('lampK'), at, { chunk: 200 }); K.many(shape('lampL'), at, { chunk: 200, mat: glow, shadow: false });
      K.glows(dots, 3.4, '#ff8f33', { far: .55 });
      pools(K, pool, 3.6, 'rgba(255,170,80,.75)', 'rgba(255,140,50,.28)', .55);
      /* 골짜기 아래 마을 불빛 : 눈보라가 걷히면 보인다 */
      const far = []; for (let i = 0; i < 90; i++) { const s = 2350 + R() * 320, d = R() < .5 ? -1 : 1, x = center(s) + d * (half(s) + 18 + R() ** 1.4 * 60); far.push([x, land(x, s) + .7, -s]); } K.glows(far, .8, '#ff9a3c', { far: .3 });
      return null;
    },
  };
}

/* ═════════ 달동네 골목 ═════════ */
{
  const WARM = ['#ffc56b', '#ffd38c', '#ffb457', '#ffe0a6'], DIM = '#27305c', MW = 7.7;
  /* 창문 : 테두리, 불빛, 창살, 눈 쌓인 턱 */
  const win = (k, l, x, y, w, h, z, on = 0, bars = 0) => { k.box(w + .16, h + .16, .1, '#e6e2d8', { p: [x, y, z] }); (on < 0 ? k : l).box(w, h, .06, on < 0 ? DIM : WARM[on % 4], { p: [x, y, z + .04] }); k.box(.06, h, .05, '#e6e2d8', { p: [x, y, z + .075] }).box(w + .3, .1, .24, '#c9c4ba', { p: [x, y - h / 2 - .1, z + .1], snow: .5 }); for (let i = 0; i < bars; i++) k.box(.025, h + .1, .025, '#4a5068', { p: [x + (i / (bars - 1) - .5) * w, y, z + .17] }); };
  const gable = (k, y, L, D, top, z0, c, lap = .45, n = 1) => { for (const z of [-1, 1]) { k.add(sheet(n ? 16 : 2, 1, (u, v) => { const q = (v + 1) / 2; return [u * (L + lap), y + top - q * (top + .3) + Math.abs(Math.sin(u * 40)) * .04, z0 + z * q * (D + .5)]; }), c); k.add(sheet(n ? 9 : 4, n ? 3 : 1, (u, v) => { const q = (v + 1) / 2 * (.86 + .07 * Math.sin(u * 7 + z)); return [u * (L + lap - .05), y + top + .2 * (1 - q * .5) * (1 - Math.abs(u) ** 9) - q * (top + .3), z0 + z * q * (D + .5)]; }), '#eef3ff'); } for (const x of [-1, 1]) k.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([x * L, y - .1, z0 - D, x * L, y - .1, z0 + D, x * L, y + top - .06, z0], 3)), '#cfc7b6'); };
  const icicles = (k, x0, x1, y, z) => { for (let x = x0, i = 0; x < x1; x += .42, i++) k.add(new THREE.ConeGeometry(.04, .2 + (i * 7 % 5) * .08, 4), '#cfe4f7', { p: [x, y - .1, z], r: [Math.PI, 0, 0] }); };
  const tank = (k, x, y, z, c) => k.rod(.72, .78, 1.25, c, { p: [x, y + .95, z] }, 12).rod(.6, .72, .22, c, { p: [x, y + 1.68, z] }, 12).ball(.6, '#f4f7ff', { p: [x, y + 1.78, z], s: [1, .24, 1] }).box(1.5, .1, 1.5, '#5b6076', { p: [x, y + .28, z] });
  /* 집 모양들 : 앞면이 z=0, 집은 -z 쪽으로. 아래로 3m 묻혀 비탈을 메운다 */
  const FORM = [
    (k, l) => { // 0 파란 대문과 담장
      k.box(MW, 5.4, .3, '#d8d0be', { p: [0, -.35, -.15] }).box(MW, .5, .34, '#8b8fa0', { p: [0, .1, -.14] }).box(MW, .12, .56, '#464c66', { p: [0, 2.42, -.15] }).box(MW, .14, .48, '#eef3ff', { p: [0, 2.54, -.15] });
      for (const x of [-2.9, -.5]) k.box(.36, 5.6, .5, '#b9ac98', { p: [x, 0, -.1] }).box(.46, .12, .6, '#eef3ff', { p: [x, 2.86, -.1] }); k.box(2.1, .16, 1, '#464c66', { p: [-1.7, 2.62, -.05] }).box(2, .13, .92, '#eef3ff', { p: [-1.7, 2.75, -.05] });
      for (const x of [-2.18, -1.22]) k.box(.94, 2.2, .1, '#2f6fc0', { p: [x, 1.35, .02] }).box(.7, .8, .04, '#4f8fdc', { p: [x, 1.85, .08] }).box(.7, .8, .04, '#4f8fdc', { p: [x, .88, .08] }).ball(.07, '#e8c35a', { p: [x + (x < -1.7 ? .36 : -.36), 1.35, .1] });
      k.box(6.6, 6.2, 4.4, '#e6dcc8', { p: [.3, .6, -3.1] }); win(k, l, 2, 3, 1.5, .9, -.88, 0); win(k, l, -.2, 3, 1, .8, -.88, -1); gable(k, 3.7, 3.3, 2.3, 1.3, -3.1, '#5a6384'); k.box(.7, .5, .1, '#d04a3a', { p: [.4, 1.7, .03] });
    },
    (k, l) => { // 1 붉은 벽돌집, 옥상 물탱크
      k.box(MW - .3, 9.4, 6, '#99513f', { p: [0, 1.7, -3] }).box(MW - .16, .2, 6.1, '#cbc5ba', { p: [0, 3.2, -2.98] }).box(MW - .1, .55, 6.16, '#8d4a3a', { p: [0, 6.5, -3], snow: .6 }).box(MW - .16, .5, 6.1, '#8b8fa0', { p: [0, .05, -2.98] }); for (let i = 0; i < 11; i++) k.box(MW - .27, .03, .02, '#b46a55', { p: [0, .55 + i * .55, .01] });
      k.box(1.3, 2.3, .1, '#35594d', { p: [-2.3, 1.35, .03] }); l.box(.8, .5, .06, '#ffd38c', { p: [-2.3, 2, .09] }); k.box(1.7, .12, .95, '#b9b4aa', { p: [-2.3, 2.7, .4], snow: .5 }); win(k, l, .4, 1.75, 1.6, 1.1, .02, -1, 7); win(k, l, 2.6, 1.75, 1.2, 1.1, .02, 1, 6); win(k, l, -2.3, 4.7, 1.7, 1.2, .02, 0); win(k, l, .4, 4.7, 1.6, 1.2, .02, 3); win(k, l, 2.6, 4.7, 1.2, 1.2, .02, -1);
      k.box(.85, .6, .36, '#e4e6ea', { p: [1.55, 3.68, .2], snow: .6 }).rod(.2, .2, .03, '#6f7688', { p: [1.4, 3.68, .39], r: [Math.PI / 2, 0, 0] }, 10).rod(.035, .035, 6, '#e2b13a', { p: [3.45, 3.2, .07] }, 5).rod(.05, .05, 6.4, '#d8dbe2', { p: [-3.45, 3.2, .07] }, 5); tank(k, 1.8, 6.6, -2.6, '#e6b52c');
    },
    (k, l) => { // 2 축대 위의 집
      k.box(MW, 6.4, 3, '#717789', { p: [0, .2, -1.5] }); for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) k.box(1.2, .78, .1, ['#838a9d', '#777e92', '#8d94a6', '#6b7186'][(i * 3 + j * 5) % 4], { p: [-3.15 + i * 1.26 + (j % 2) * .3 - .15, .15 + j * .86, .03] }); k.box(MW, .2, 3.1, '#eef3ff', { p: [0, 3.46, -1.5] });
      for (let i = 0; i < 9; i++) k.box(.04, .8, .04, '#6fae9a', { p: [-3.6 + i * .9, 3.9, -.2] }); k.box(MW, .05, .05, '#6fae9a', { p: [0, 4.3, -.2] }); k.box(6.4, 2.8, 4.2, '#a9cfc2', { p: [0, 4.9, -3.6] }); win(k, l, -1.8, 5.1, 1.6, 1.1, -1.48, 2); win(k, l, 1.7, 5.1, 1.6, 1.1, -1.48, 0); k.box(1, 2, .08, '#c4553d', { p: [0, 4.6, -1.46] }); gable(k, 6.3, 3.2, 2.1, 1.2, -3.6, '#b4583c');
    },
    (k, l) => { // 3 낮은 기와집, 연통과 화분
      k.box(MW - .4, 5.6, 4.6, '#8fc0ae', { p: [0, -.1, -2.3] }).box(MW - .34, .6, 4.64, '#7f8598', { p: [0, .1, -2.3] }); l.box(1.5, 1.5, .06, '#ffc56b', { p: [-1.9, 1.6, .03] }); for (let i = 0; i <= 4; i++) k.box(.06, 2.2, .06, '#6b4a35', { p: [-2.65 + i * .375, 1.35, .07] }); for (const y of [.35, .85, 1.6, 2.4]) k.box(1.6, .06, .06, '#6b4a35', { p: [-1.9, y, .07] }); k.box(1.5, .6, .05, '#8a6244', { p: [-1.9, .55, .03] });
      win(k, l, 1.4, 1.7, 1.9, 1, .02, 1, 9); gable(k, 2.75, 3.65, 2.35, 1.25, -2.3, '#525a78', .3); icicles(k, -3.4, 3.4, 2.5, .5); k.rod(.09, .09, 1.6, '#a9afbd', { p: [3.1, 2.4, .2] }, 7).rod(.15, .15, .1, '#7f8598', { p: [3.1, 3.24, .2] }, 8);
      for (const [x, c] of [[.4, '#b5563c'], [.85, '#c96a48'], [2.9, '#b5563c']]) k.rod(.2, .14, .34, c, { p: [x, .5, .24] }, 8).ball(.2, '#f4f7ff', { p: [x, .7, .24], s: [1, .5, 1] });
    },
    (k, l) => { // 4 노란 회벽 이층집
      k.box(MW - .3, 8.6, 5.4, '#e0b96a', { p: [0, 1.3, -2.7] }).box(MW - .24, .5, 5.44, '#8b8fa0', { p: [0, .05, -2.7] }).box(MW - .1, .3, 5.6, '#c9c4ba', { p: [0, 5.7, -2.7], snow: .5 }); win(k, l, -2.4, 1.75, 1.5, 1.1, .02, 3, 7); k.box(1.1, 2.2, .1, '#7a4a36', { p: [0, 1.3, .03] }); l.box(.28, 1.2, .06, '#ffd38c', { p: [0, 1.55, .08] }); k.box(1.6, .12, .9, '#d0563e', { p: [0, 2.6, .4], snow: .5 }); win(k, l, 2.4, 1.75, 1.5, 1.1, .02, -1, 7);
      k.box(3.2, .16, 1, '#c9c4ba', { p: [-1.6, 3.3, .3], snow: .5 }); for (let i = 0; i < 9; i++) k.box(.04, .8, .04, '#e8ecf2', { p: [-3.15 + i * .39, 3.8, .76] }); k.box(3.2, .06, .06, '#e8ecf2', { p: [-1.6, 4.22, .76] }); win(k, l, -1.7, 4.4, 2, 1.4, .02, 0); win(k, l, 2, 4.4, 1.5, 1.1, .02, 2); tank(k, -2, 5.8, -2.6, '#3f86c8'); k.rod(.03, .03, 2, '#8b8fa0', { p: [2.6, 6.7, -1.4] }, 4).box(1.1, .03, .03, '#8b8fa0', { p: [2.6, 7.5, -1.4] }).box(.8, .03, .03, '#8b8fa0', { p: [2.6, 7.2, -1.4] });
    },
  ];
  const HUT = (k, l) => { k.box(6.2, 5.6, 4.6, '#c9bfb4', { p: [0, 0, 0] }); for (const [x, w, on] of [[-1.7, 1.3, 1], [1.5, 1.5, 0]]) (on ? l : k).box(w, .95, .06, on ? '#ffbe62' : DIM, { p: [x, 1.5, 2.33] }); l.box(.9, .8, .06, '#ffd38c', { p: [1.5, 1.5, 2.34] }); gable(k, 2.8, 3.1, 2.3, 1.2, 0, '#58607f', .3, 0); };
  const cache = {}; const form = (n, f) => cache[n] ??= (() => { const k = new Kit(), l = new Kit(); f(k, l); const a = k.build(), b = l.build(); a.userData.keep = b.userData.keep = true; return [a, b]; })();
  const front = (d, s) => turn(s) + (d > 0 ? -Math.PI / 2 : Math.PI / 2);

  /* 배달할 가게 : 불 켜진 큰 유리문, 줄무늬 차양, 간판 */
  const SHOP = [['파란 대문집', '#2f6fc0', '#ffffff'], ['별빛 슈퍼', '#e2433a', '#fff3c4'], ['골목 이발소', '#f4f1e8', '#c23a32'], ['연탄 가게', '#33343f', '#ffcf6a'], ['잔치 국수', '#d8842c', '#fff6dc']];
  function shop(K, h) {
    const [name, bg, fg] = SHOP[h.i], k = new Kit(), l = new Kit(), g = new THREE.Group(), z = 3.4;
    k.box(7.8, 6.6, 5, '#d9cdb8', { p: [0, .3, z - 2.5] }).box(7.84, .5, 5.04, '#7f8598', { p: [0, .1, z - 2.5] }); l.box(4.6, 2, .06, '#ffd994', { p: [-.7, 1.45, z + .03] }).box(1.1, .9, .06, '#ffc56b', { p: [2.9, 1.7, z + .03] }); for (let i = 0; i <= 4; i++) k.box(.09, 2.2, .1, '#8a5a3c', { p: [-3 + i * 1.15, 1.4, z + .06] }); for (const y of [.42, 1.1, 2.48]) k.box(4.7, .09, .1, '#8a5a3c', { p: [-.7, y, z + .06] });
    for (let i = 0; i < 12; i++) k.add(sheet(1, 2, (u, v) => [-3.2 + (i + .5 + u / 2) * .47, 2.95 - (v + 1) / 2 * .55, z + .05 + (v + 1) / 2 * 1.15]), i % 2 ? '#ffffff' : bg === '#f4f1e8' ? '#c23a32' : bg); k.box(5.7, .1, .7, '#eef3ff', { p: [-.4, 2.93, z + .35], r: [.44, 0, 0] });
    if (h.i === 1) { k.box(1.5, .85, .75, '#eef2f6', { p: [2.6, .75, z + .45], snow: .8 }).box(1.52, .2, .77, '#e2433a', { p: [2.6, .8, z + .45] }); for (let i = 0; i < 3; i++) k.box(.5, .3, .4, ['#e2a13a', '#3f86c8', '#d8523c'][i], { p: [-3.3, .4 + i * .31, z + .4], snow: .9 }); }
    if (h.i === 2) for (let i = 0; i < 9; i++) k.rod(.13, .13, .13, ['#e2433a', '#ffffff', '#2f6fc0'][i % 3], { p: [3.6, 1.2 + i * .13, z + .24] }, 10);
    if (h.i === 3) for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) k.rod(.155, .155, .28, (i + j) % 4 ? '#23222a' : '#c9b49f', { p: [1.9 + i * .33, .4 + j * .29, z + .25] }, 9);
    if (h.i === 4) { l.rod(.24, .24, .5, '#ff5a3c', { p: [2.2, 2.3, z + .5] }, 9).rod(.24, .24, .5, '#ff5a3c', { p: [3.3, 2.3, z + .5] }, 9); k.rod(.4, .34, .5, '#8b8fa0', { p: [2.8, .75, z + .5] }, 12).rod(.41, .41, .06, '#dfe4ec', { p: [2.8, 1.02, z + .5] }, 12); }
    gable(k, 3.6, 3.9, 2.5, 1.2, z - 2.5, '#525a78', .2);
    const body = new THREE.Mesh(k.build(), prop), lm = new THREE.MeshBasicMaterial({ vertexColors: true }), lit = new THREE.Mesh(l.build(), lm), sg = new THREE.Mesh(new THREE.BoxGeometry(4.7, .88, .16), K.sign(name, bg, fg, '#8a8070')); sg.position.set(-.5, 3.42, z + .22); body.castShadow = true; g.add(body, lit, sg);
    const x = center(h.s) + h.side * (half(h.s) + 3.6); g.position.set(x, land(x, h.s) + .1, -h.s); g.rotation.y = front(h.side, h.s); K.root.add(g); g.updateMatrixWorld(); return { g, lit };
  }

  /* 빨래 : 꽃이불, 내복, 바지, 수건. 얼어서 빳빳하다 */
  const clothM = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#3a3444' }); clothM.userData.keep = true;
  function laundry(K, b, n, dots) {
    const r = rng(500 + n), k = new Kit(), g = new THREE.Group(), W = b.w / 2 + .3, top = 2.02, rope = u => top + .22 * u * u + (b.full ? 0 : 0);
    const cloth = (x, w, h, c, z = 0, f = null) => k.add(sheet(4, 5, (u, v) => { const X = x + u * w / 2, t = (1 - v) / 2; return [X * 1 + Math.sin(t * 3 + x) * .02, rope(X / W) - t * h, z + Math.sin(u * 2.4 + x * 3) * .07 + Math.sin(t * 4 + x) * .05]; }), c);
    let x = -W + .7, i = Math.floor(r() * 6); while (x < W - .8) {
      const t = i++ % 6, dn = .92 + r() * .12;
      if (t === 0) { cloth(x + .85, 1.7, dn, '#f3e7d8'); for (let j = 0; j < 7; j++) { const px = x + .25 + (j % 4) * .4, py = rope(px / W) - .24 - (j % 2) * .4; k.ball(.12, ['#e2433a', '#e96a9a', '#f0a92b'][j % 3], { p: [px, py, .06], s: [1, 1, .3] }).ball(.05, '#fff2b0', { p: [px, py, .1], s: [1, 1, .3] }); } cloth(x + .85, 1.72, .12, '#5fa08a', .01); x += 2.05; }
      else if (t === 1 || t === 4) { const c = t === 1 ? '#e2433a' : '#f4f1ea'; cloth(x + .4, .56, .62, c); for (const d of [-1, 1]) k.add(sheet(1, 3, (u, v) => [x + .4 + d * (.28 + (1 - v) * .17) + u * .08, rope(x / W) - .04 - (1 - v) * .2, u * .02]), c); x += 1.05; }
      else if (t === 2) { const c = r() < .5 ? '#3a5fa8' : '#e2433a'; cloth(x + .32, .58, .3, c); for (const d of [-1, 1]) k.add(sheet(2, 4, (u, v) => [x + .32 + d * .17 + u * .11, rope(x / W) - .26 - (1 - v) * .36, Math.sin(v * 3 + d) * .05]), c); x += .9; }
      else if (t === 3) { cloth(x + .3, .55, .7, ['#7fc4b0', '#ffd257', '#9ab6ee'][Math.floor(r() * 3)]); cloth(x + .3, .56, .08, '#ffffff', .012); x += .82; }
      else { for (const d of [0, .26]) { k.add(sheet(1, 3, (u, v) => [x + .1 + d + u * .06, rope(x / W) - .02 - (1 - v) * .19, 0]), '#f0a92b').box(.2, .11, .1, '#f0a92b', { p: [x + .15 + d, rope(x / W) - .4, 0] }); } x += .7; }
    }
    const pts = Array.from({ length: 13 }, (_, j) => { const u = j / 6 - 1; return [u * W, rope(u), 0]; }); for (let j = 0; j < 12; j++) { const p = pts[j], q = pts[j + 1], dx = q[0] - p[0], dy = q[1] - p[1]; k.box(Math.hypot(dx, dy) * 1.02, .03, .03, '#e8ecf4', { p: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0], r: [0, 0, Math.atan2(dy, dx)] }); }
    for (const d of [-1, 1]) if (b.full || Math.abs(b.x + d * W - center(b.s)) < half(b.s) - 1) k.rod(.05, .07, 3.4, '#8a6244', { p: [d * W, .9, 0] }, 6);
    g.position.set(b.x, b.y, -b.s); g.rotation.y = turn(b.s); const inner = new THREE.Group(), m = new THREE.Mesh(k.build(), clothM); m.castShadow = true; inner.add(m); g.add(inner); K.root.add(g);
    /* 줄에 건 알전구 : 밤에도 멀리서 보인다 */
    const l = new Kit(), n0 = Math.max(4, Math.round(W * 1.1)); g.updateMatrixWorld(); for (let j = 0; j < n0; j++) { const u = (j + .5) / n0 * 2 - 1, y = rope(u) + .13; l.ball(.075, j % 3 ? '#ffe2a0' : '#ffb98a', { p: [u * W, y, .06] }); dots.push(new V(u * W, y, .06).applyMatrix4(g.matrixWorld).toArray()); } inner.add(new THREE.Mesh(l.build(), glow)); return inner;
  }

  /* 벽화 */
  const mural = i => canvasTex(768, 256, (g, w, h) => {
    const R = rng(40 + i); if (i === 0) { const a = g.createLinearGradient(0, 0, 0, h); a.addColorStop(0, '#1d2f6e'); a.addColorStop(1, '#5a7fcf'); g.fillStyle = a; g.fillRect(0, 0, w, h); for (let j = 0; j < 70; j++) { g.fillStyle = '#fff3b8'; g.beginPath(); g.arc(R() * w, R() * h * .7, 1 + R() * 2.6, 0, 7); g.fill(); } g.fillStyle = '#ffe28a'; g.beginPath(); g.arc(660, 62, 34, 0, 7); g.fill();
      g.fillStyle = '#e9f3ff'; g.beginPath(); g.moveTo(150, 150); g.bezierCurveTo(190, 70, 400, 60, 480, 130); g.bezierCurveTo(520, 150, 560, 120, 566, 84); g.bezierCurveTo(600, 110, 600, 150, 556, 176); g.bezierCurveTo(470, 236, 230, 236, 150, 150); g.fill(); g.fillStyle = '#9fc3ee'; g.beginPath(); g.moveTo(156, 160); g.bezierCurveTo(240, 226, 420, 226, 520, 182); g.bezierCurveTo(420, 200, 260, 200, 156, 160); g.fill(); g.fillStyle = '#26305c'; g.beginPath(); g.arc(214, 136, 7, 0, 7); g.fill(); g.strokeStyle = '#e9f3ff'; g.lineWidth = 7; g.lineCap = 'round'; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(300, 76); g.quadraticCurveTo(300 + d * 8, 40, 300 + d * 34, 34); g.stroke(); } }
    if (i === 1) { g.fillStyle = '#bfe3f5'; g.fillRect(0, 0, w, h); g.fillStyle = '#7dbb6a'; g.beginPath(); g.moveTo(0, 190); for (let x = 0; x <= w; x += 40) g.lineTo(x, 182 + Math.sin(x / 60) * 12); g.lineTo(w, h); g.lineTo(0, h); g.fill(); for (let j = 0; j < 13; j++) { const x = 34 + j * 58, y = 60 + (j % 3) * 30, r = 26 + (j % 2) * 8; g.strokeStyle = '#4f9147'; g.lineWidth = 7; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, 170, x, h); g.stroke(); for (let q = 0; q < 14; q++) { g.fillStyle = q % 2 ? '#ffc62e' : '#ffb01f'; g.save(); g.translate(x, y); g.rotate(q / 14 * 6.283); g.beginPath(); g.ellipse(r, 0, r * .55, r * .24, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = '#7a4a2a'; g.beginPath(); g.arc(x, y, r * .62, 0, 7); g.fill(); } }
    if (i === 2) { g.fillStyle = '#ffe6bf'; g.fillRect(0, 0, w, h); const C = ['#e8735a', '#f2a65a', '#7fc4b0', '#6f9fd8', '#c58ad0', '#f0c95a']; for (let q = 0; q < 3; q++) for (let j = 0; j < 9; j++) { const x = j * 92 - (q % 2) * 46, y = 70 + q * 62; g.fillStyle = C[(j + q * 2) % 6]; g.fillRect(x, y, 74, 90); g.fillStyle = C[(j + q * 2 + 3) % 6]; g.beginPath(); g.moveTo(x - 8, y); g.lineTo(x + 37, y - 34); g.lineTo(x + 82, y); g.fill(); g.fillStyle = '#fff6d8'; g.fillRect(x + 14, y + 18, 16, 18); g.fillRect(x + 44, y + 18, 16, 18); } }
  });

  PLACES.alley = {
    cols: (s, hw) => { const a = []; for (let i = 0; i <= 11; i++) a.push((i / 11 * 2 - 1) * hw); for (const d of [-1, 1]) for (const e of [.5, 3, 7, 12, 18, 26, 36, 50, 74]) a.push(d * (hw + e)); return a.sort((x, y) => x - y); },
    home: shop,
    build(K) {
      const R = K.R, open = (s, d) => d < 0 && s > 1016 && s < 1326, busy = (s, d) => HOUSES.some(h => h.side === d && Math.abs(h.s - s) < 7.7) || MOVERS.some(m => m.side === d && Math.abs(m.s - s) < 5.4), lists = FORM.map(() => []), huts = [], wall = [];
      const TINT = ['#ffffff', '#fff1dc', '#e6f0ff', '#ffe6e0', '#eaffee', '#f4f0ff'], murals = [[84, -1, 1], [700, 1, 2], [1352, -1, 0], [1880, 1, 1], [474, 1, 0]];
      for (const d of [-1, 1]) for (let s = -96, i = d > 0 ? 2 : 0; s < LEN + 200; s += MW * (1 + dir(s) * -d * .0) + .1, i++) {
        if (open(s, d) || busy(s, d) || murals.some(m => m[1] === d && Math.abs(m[0] - s) < 7.4)) continue; const x = center(s) + d * (half(s) + .22), t = (i * 7 + Math.floor(R() * 2) + (d > 0 ? 3 : 0)) % 5; lists[t].push({ x, s, y: land(center(s) + d * half(s), s) + .12, ry: front(d, s), c: TINT[Math.floor(R() * 6)] });
      }
      lists.forEach((q, i) => { const [a, b] = form(i, FORM[i]); K.many(a, q, { chunk: 130 }); K.many(b, q.map(p => ({ ...p, c: undefined })), { chunk: 130, mat: glow, shadow: false }); });
      /* 뒤쪽 언덕을 층층이 메운 집들 */
      for (const d of [-1, 1]) for (const [e, k] of [[13, 1], [21.5, .95], [31, 1], [42, 1.05]]) for (let s = -60 + e; s < LEN + 160; s += 8.6 + R() * 2.4) { const x = center(s) + d * (half(s) + e + R() * 2); if (R() < .12) continue; huts.push({ x, s, y: land(x, s) + (d * (s < 1420 ? 1 : -1) > 0 ? -.4 : -.2), ry: front(d, s) + (R() - .5) * .5, k, c: TINT[Math.floor(R() * 6)] }); }
      { const [a, b] = form('hut', HUT); K.many(a, huts, { chunk: 200, shadow: false }); K.many(b, huts.map(p => ({ ...p, c: undefined })), { chunk: 200, mat: glow, shadow: false }); }
      /* 집들 사이를 잇는 담. 트인 곳은 낮은 난간 */
      for (const d of [-1, 1]) for (let s0 = -120; s0 < LEN + 200; s0 += 60) {
        const k = new Kit(); for (let i = 0; i < 24; i++) { const s = s0 + i * 2.5, m = MOVERS.some(q => q.side === d && Math.abs(q.s - s - 1.25) < 3.4); if (m) continue; const o = open(s, d), H = o ? .95 : 2.1, w = [s, s + 2.55].map(q => { const x = center(q) + d * (half(q) + .42); return [x, land(center(q) + d * half(q), q), -q]; }), [A, B] = w, c = o ? '#a7adbd' : ['#c9bfae', '#b9b2a6', '#d4c6ae'][Math.floor(s / 17 + 99) % 3];
          k.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([A[0], A[1] - 1, A[2], B[0], B[1] - 1, B[2], A[0], A[1] + H, A[2], B[0], B[1] - 1, B[2], B[0], B[1] + H, B[2], A[0], A[1] + H, A[2]], 3)), c); const g = d * .5; k.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([A[0] - d * .12, A[1] + H + .06, A[2], B[0] - d * .12, B[1] + H + .06, B[2], A[0] + g, A[1] + H + .12, A[2], B[0] - d * .12, B[1] + H + .06, B[2], B[0] + g, B[1] + H + .12, B[2], A[0] + g, A[1] + H + .12, A[2]], 3)), '#f0f4ff');
          if (o) { k.rod(.03, .03, .75, '#6fae9a', { p: [A[0], A[1] + H + .4, A[2]] }, 5); } }
        if (open(s0 + 30, d)) { const pts = Array.from({ length: 25 }, (_, i) => s0 + i * 2.5).filter(s => open(s, d) && open(s + 2.5, d)); for (const s of pts) { const x0 = center(s) + d * (half(s) + .42), x1 = center(s + 2.5) + d * (half(s + 2.5) + .42), y0 = land(center(s) + d * half(s), s) + 1.72, y1 = land(center(s + 2.5) + d * half(s + 2.5), s + 2.5) + 1.72; k.box(.05, .05, Math.hypot(2.5, y1 - y0, x1 - x0) * 1.02, '#6fae9a', { p: [(x0 + x1) / 2, (y0 + y1) / 2, -s - 1.25], r: [Math.atan2(y1 - y0, 2.5), Math.atan2(-(x1 - x0), 2.5), 0], snow: .5 }); } }
        if (k.p.length) K.add(k.build(), prop, 0, 0, 0, 0, 1, false).receiveShadow = true;
      }
      for (const [s, d, i] of murals) { const x = center(s) + d * (half(s) + .3), m = K.add(new THREE.PlaneGeometry(13.6, 4.5), new THREE.MeshLambertMaterial({ map: mural(i), emissive: '#262430', side: THREE.DoubleSide }), x, land(center(s) + d * half(s), s) + 1.5, s, front(d, s), 1, false); m.rotation.order = 'YXZ'; m.rotation.z = Math.atan((land(center(s), s + 3) - land(center(s), s - 3)) / 6) * -d; }
      /* 계단 : 눈 사이로 드러난 턱 */
      const st = new Kit(); for (const [a, b] of STAIRS) for (let s = a; s < b; s += 1.05) { const w = half(s) * 2 - .3, x = center(s), y = (land(x - w * .3, s) + land(x + w * .3, s)) / 2, z = Math.atan((land(x + w * .4, s) - land(x - w * .4, s)) / (w * .8)); st.box(w, .16, .34, '#8f97ae', { p: [x, y - .015, -s], r: [0, turn(s), z] }).box(w, .05, .5, '#f3f6ff', { p: [x, y + .04, -s - .4], r: [-.24, turn(s), z] }); } { const m = K.add(st.build(), prop, 0, 0, 0, 0, 1, false); m.receiveShadow = true; }
      /* 가로등과 고인 빛, 전봇대와 전깃줄 */
      const lamps = [], dots = [], pool = [], poles = [], w = [];
      for (let s = -20, i = 0; s < LEN + 60; s += 25, i++) { const d = i % 2 ? 1 : -1; const q = busy(s, d) ? s + 8 : s, x = center(q) + d * (half(q) + .1), y = land(center(q) + d * half(q), q), ry = front(d, q); lamps.push({ x, s: q, y, ry }); const z = 1.02, lx = x + Math.sin(ry) * z, lz = -q + Math.cos(ry) * z; dots.push([lx, y + 4.74, lz]); pool.push([lx - d * .8, -lz, 1]); }
      for (let s = -44, i = 0; s < LEN + 120; s += 37, i++) { const d = i % 2 ? -1 : 1, x = center(s) + d * (half(s) + .35); poles.push({ x, s, y: land(center(s) + d * half(s), s), k: .92 }); }
      poles.forEach((p, i) => { const n = poles[i + 1], m = poles[i + 2]; for (const o of [-.78, 0, .78]) { if (n) K.sag(w, [p.x + o, p.y + 7.2, -p.s], [n.x + o, n.y + 7.2, -n.s], .9, 7); if (m) K.sag(w, [p.x + o * .7, p.y + 6.3, -p.s], [m.x + o * .7, m.y + 6.3, -m.s], 1.3, 9); } for (let j = 0; j < 3; j++) { const s = p.s + 6 + j * 7, d = Math.sign(center(p.s) - p.x), x = center(s) + d * (half(s) + 1); K.sag(w, [p.x, p.y + 6.6, -p.s], [x, land(center(s), s) + 4.6, -s], .5, 5); } });
      K.many(shape('lampK2'), lamps, { chunk: 420 }); K.many(shape('lampL2'), lamps, { chunk: 420, mat: glow, shadow: false }); K.many(shape('wirepole'), poles, { chunk: 420, shadow: false }); K.wires(w, '#141830'); K.glows(dots, 3.6, '#ffb45c', { far: .7 }); pools(K, pool, 6, 'rgba(255,190,110,.8)', 'rgba(255,160,80,.34)', .62);
      const bulbs = [], bars = BARS.map((b, i) => laundry(K, b, i, bulbs)), sw = swing(bars, .8); K.glows(bulbs, .95, '#ffb45c', { far: .5 });
      /* 골목에서 굴러 나오는 눈덩이 : 옆 골목의 어귀 */
      const balls = MOVERS.map(m => { const k = new Kit(); k.ball(m.r, '#f7faff', { soft: true, warp: null }, 2); for (let i = 0; i < 22; i++) { const a = i * 2.4, y = 1 - (i + .5) / 11, r = Math.sqrt(1 - y * y); k.ball(.16 + (i % 3) * .05, i % 4 ? '#e3ebfa' : '#c3cfe8', { p: [Math.cos(a) * r * m.r * .94, y * m.r * .94, Math.sin(a) * r * m.r * .94] }); }
        { const j = new Kit(), l = new Kit(); for (let i = 0; i < 6; i++) j.box(1.1, .34, 5.4, i % 2 ? '#aab2c6' : '#e9eefb', { p: [.4 + i * 1.02, .1 + i * .32, 0] }); for (const z of [-3.1, 3.1]) j.box(7, 4.6, .3, '#b9a994', { p: [3.8, 1.6, z] }).box(7, .16, .5, '#eef3ff', { p: [3.8, 3.98, z] }); j.box(.3, 6, 6.6, '#8c6f62', { p: [7.2, 3, 0] }); l.box(.1, 1.2, 1.4, '#ffc56b', { p: [7.02, 3.6, -1] }).ball(.16, '#ffe2a6', { p: [5.6, 4.9, 2.4] }); for (const [q, mt] of [[j, prop], [l, glow]]) { const o = K.add(q.build(), mt, center(m.s) + m.side * (half(m.s) + .2), land(center(m.s) + m.side * half(m.s), m.s), m.s, turn(m.s) + (m.side < 0 ? Math.PI : 0)); o.castShadow = false; } }
        const b = K.add(k.build(), prop, m.from, 0, m.s); b.visible = false; b.userData.free = true; return b; });
      const live = (s, t, dt) => { sw.step(Math.min(dt, .03)); MOVERS.forEach((m, i) => { const b = balls[i], near = m.s - s < 150 && m.s > s - 20 && !m.done; b.visible = near; if (!near) return; const x = m.on ? m.x : m.from, k = clamp(1 - Math.abs(x - center(m.s)) / (half(m.s) + 3.5)); b.position.set(x, land(clamp(x, center(m.s) - half(m.s), center(m.s) + half(m.s)), m.s) + m.r * .92 + (m.on ? 0 : .5), -m.s); b.rotation.z = -(x - m.from) / m.r; }); }; live.hit = sw.hit; return live;
    },
  };
}
