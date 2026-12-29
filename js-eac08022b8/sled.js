/* 썰매의 움직임. 1/120초씩 나아간다. 일어난 일은 ev에 쌓고, 그림과 소리는 main.js가 맡는다 */
import { center, half, ground, land, lane, near, ice, clamp, lerp, windAt, stair, cliff, BARS, MOVERS, WALL } from './course.js';

const G = 9.8, FALL = 19;               // FALL : 공중에서 떨어지는 빠르기. 실제보다 커야 땅에 잘 붙는다
export const TUNE = {
  turnSlow: 1.75, turnFast: 1.02,       // 느릴 때와 빠를 때의 방향 전환(라디안/초)
  tuckTurn: .7, grip: 5.2, iceGrip: 1.5,
  drag: .0023, tuckDrag: .0011,       // 몸을 숙이면 바람을 덜 받는다
  crash: 8.5,                           // 이보다 세게 부딪치면 넘어진다(m/s)
};

export class Sled {
  constructor() { this.ev = []; }
  reset(s) {
    this.s = s; this.x = center(s); this.y = ground(this.x, s); this.th = 0; this.om = 0;
    this.vx = 0; this.vs = 0; this.vy = 0; this.air = false; this.airT = 0; this.fall = 0; this.safe = 0; this.boost = 0;
    this.v = 0; this.slip = 0; this.stuck = 0; this.off = 0; this.lean = 0; this.tuck = 0; this.ice = false; this.gx = 0; this.gs = 0; this.seen = null; this.wind = 0; this.time = 0; this.rattle = false; this.ev.length = 0;
  }
  push(v) { this.vs = Math.cos(this.th) * v; this.vx = Math.sin(this.th) * v; }
  say(t, a) { this.ev.push([t, a]); }

  step(dt, steer, tuck) {
    const L = lane(this.x, this.s), head = Math.atan(L.d), from = this.s; this.time += dt;
    if (this.safe > 0) this.safe -= dt;
    if (this.boost > 0) this.boost -= dt;

    /* 넘어져 구르는 동안 */
    if (this.fall > 0) {
      this.fall -= dt; const k = Math.exp(-2.6 * dt); this.vx *= k; this.vs *= k;
      this.x += this.vx * dt; this.s += this.vs * dt; this.y = ground(this.x, this.s); this.v = Math.hypot(this.vx, this.vs); this.air = false;
      if (this.fall <= 0) this.back(L, 11);
      return;
    }

    let v = Math.hypot(this.vx, this.vs);
    this.tuck += ((tuck ? 1 : 0) - this.tuck) * Math.min(1, dt * 9);
    const onIce = this.ice = ice(this.s) && !this.air && Math.abs(this.x - L.c) < L.w;

    /* 방향 */
    const max = lerp(TUNE.turnSlow, TUNE.turnFast, clamp(v / 38)) * lerp(1, TUNE.tuckTurn, this.tuck) * (this.air ? .3 : 1);
    this.om += (steer * max - this.om) * Math.min(1, dt * 10);
    this.th += this.om * dt;
    let rel = this.th - head;
    if (!this.air) this.th -= rel * .95 * (1 - Math.abs(steer)) * clamp(v / 22) * dt;     // 손을 놓으면 길을 조금 따라간다
    const u = this.x - L.c, e = Math.abs(u) - L.w; this.off = e;
    if (e > 0 && !this.air) this.th -= Math.sign(u) * clamp(e / 4, 0, 1.4) * 1.5 * clamp(v / 20) * dt; // 둔덕이 길 안으로 밀어 준다
    rel = this.th - head; this.th = head + clamp(rel, -1.15, 1.15);

    /* 힘 : 비탈이 끄는 힘, 바람, 눈의 마찰 */
    const h = .6;
    this.gx = (ground(this.x + h, this.s) - ground(this.x - h, this.s)) / (2 * h);
    this.gs = (ground(this.x, this.s + h) - ground(this.x, this.s - h)) / (2 * h);
    const sn = Math.sin(this.th), cs = Math.cos(this.th);
    if (!this.air) {
      this.vx -= G * clamp(this.gx, -.8, .8) * .92 * dt; this.vs -= G * clamp(this.gs, -.6, .6) * .92 * dt;
      let f = this.vx * sn + this.vs * cs, l = this.vx * cs - this.vs * sn;
      const s0 = Math.hypot(f, l), grip = onIce ? TUNE.iceGrip : TUNE.grip;
      this.slip = l; l *= Math.exp(-grip * dt);
      const s1 = Math.hypot(f, l), keep = s1 + (s0 - s1) * .72;
      if (s1 > .01) { f *= keep / s1; l *= keep / s1; }
      const deep = clamp((e - .8) / 3), drag = lerp(TUNE.drag, TUNE.tuckDrag, this.tuck) * (onIce ? .85 : 1) * (this.boost > 0 ? .75 : 1);
      f -= Math.sign(f) * Math.min(Math.abs(f), ((onIce ? .06 : .36) + deep * (2.4 + f * f * .005) + drag * f * f) * dt);
      if (v < 17) f += (17 - v) * .5 * dt;                                                 // 느릴 때는 얼른 다시 빨라진다
      if (this.boost > 0 && f < 50) f += 9.5 * dt;
      this.vx = sn * f + cs * l; this.vs = cs * f - sn * l;
    } else this.slip *= Math.exp(-3 * dt);
    /* 옆바람 : 몸을 숙이면 덜 밀리고, 떠 있으면 더 밀린다 */
    this.wind = windAt(this.s, this.time); if (this.wind) { const w = this.wind * (1 - this.tuck * .45) * (this.air ? .55 : 1) * dt; this.vx += w * Math.cos(this.th); this.vs -= w * Math.sin(this.th); }
    this.x += this.vx * dt; this.s += this.vs * dt;

    /* 높이 */
    const g = ground(this.x, this.s), was = this.y, free = this.y + this.vy * dt - .5 * FALL * dt * dt;
    if (free > g + (this.air ? 0 : .025)) {
      this.y = free; this.vy -= FALL * dt; if (!this.air) { this.air = true; this.airT = 0; } this.airT += dt;
    } else {
      if (this.air) { const hit = (g - was) / dt - this.vy; this.air = false; if (this.airT > .16) this.say('land', { t: this.airT, hit }); this.vy = (g - was) / dt; }
      else this.vy += ((g - was) / dt - this.vy) * Math.min(1, dt * 40);
      this.y = g;
    }

    /* 부딪침 */
    near(this.s, p => {
      if (p.gone) return;
      const dx = this.x - p.x, ds = this.s - p.s, d2 = dx * dx + ds * ds, R = p.r + .62;
      if (d2 > (R + 1.5) ** 2) return;
      const d = Math.sqrt(d2) || .01, up = this.y - ground(p.x, p.s);
      if (d < R && p.soft && up < 2.4 * p.k) { p.gone = true; this.vx *= .8; this.vs *= .8; this.say('soft', p); }
      if (p.soft) return;
      if (d < R && this.safe <= 0 && up < (p.type === 'rock' ? 1.1 : 5) * p.k) {
        const nx = dx / d, ns = ds / d, vn = this.vx * nx + this.vs * ns;
        if (vn < 0) {
          if (-vn > TUNE.crash && !p.spring) return this.tumble(nx, ns, vn, p);
          if (p.spring) { /* 대나무는 휘었다가 길 안으로 되밀어 준다 */ const q = Math.sign(L.c - this.x) || 1, k = v * .84; this.th = head + q * (Math.abs(u) > L.w * .6 ? .2 : .13 * Math.sign(nx || q) * q); this.vx = Math.sin(this.th) * k; this.vs = Math.cos(this.th) * k; this.x = p.x + nx * R; this.safe = Math.max(this.safe, .35); this.say('bump', p); return; }
          this.vx -= nx * vn * 1.35; this.vs -= ns * vn * 1.35; this.vx *= .86; this.vs *= .86; this.say('bump', p);
        }
        this.x = p.x + nx * R; this.s = p.s + ns * R;
      } else if (d >= R && this.seen !== p && ds > -.2 && ds < .8 && v > 19 && up < 3) { this.seen = p; this.say('close', { p, side: Math.sign(p.x - this.x) }); this.vx *= 1.05; this.vs *= 1.05; }
    });
    /* 길을 가로지르며 구르는 것 */
    for (const m of MOVERS) {
      if (!m.on && !m.done && m.s - this.s < m.far && m.s > this.s) { m.on = true; m.t = 0; this.say('roll', m); }
      if (!m.on) continue; m.t += dt; m.x = m.from + m.side * -m.v * m.t; if ((m.x - center(m.s)) * -m.side > half(m.s) + (WALL ? -m.r : 7)) { m.on = false; m.done = true; continue; }
      if (Math.abs(m.s - this.s) < m.r + .5 && Math.abs(m.x - this.x) < m.r + .45 && this.y - land(this.x, this.s) < m.r * 1.6 && this.safe <= 0) { m.on = false; m.done = true; this.vx *= .55; this.vs *= .55; this.say('ball', m); }
    }
    /* 가로로 걸린 것 : 몸을 숙이면 밑으로 지난다 */
    for (const b of BARS) if (from < b.s && this.s >= b.s && Math.abs(this.x - b.x) < b.w / 2) {
      const top = this.y - b.y + lerp(1.12, .7, this.tuck);
      if (this.safe <= 0 && top > .9 && top < 2.5) { this.vx *= .6; this.vs *= .6; this.boost = 0; this.say('bar', b); } else if (top <= .9) { this.vx *= 1.03; this.vs *= 1.03; this.say('under', b); }
    }
    /* 골목의 담 */
    if (WALL && e > -.55) { const q = lane(this.x, this.s), sd = Math.sign(this.x - q.c), lim = q.w - .55; if (Math.abs(this.x - q.c) > lim) { this.x = q.c + sd * lim; const h = Math.atan(q.d), nx = Math.cos(h) * sd, ns = -Math.sin(h) * sd, vn = this.vx * nx + this.vs * ns; if (vn > 0) { this.vx -= nx * vn * 1.25; this.vs -= ns * vn * 1.25; const k = clamp(1 - vn * .045, .6, 1); this.vx *= k; this.vs *= k; if (vn > 1.2) this.say('scrape', { side: sd, hit: vn }); } if ((this.th - h) * sd > 0) this.th += (h - this.th) * Math.min(1, dt * 14); } }
    v = this.v = Math.hypot(this.vx, this.vs); this.rattle = !this.air && stair(this.s);
    this.lean += (steer - this.lean) * Math.min(1, dt * 9);

    if (e > 3.2 && cliff(this.x, this.s)) { this.fall = 1.15; this.boost = 0; this.say('cliff', { x: this.x + Math.sign(this.x - L.c) }); return; }
    /* 길을 아주 벗어났거나 멈춰 있으면 돌려놓는다 */
    this.stuck = v < 3 ? this.stuck + dt : 0;
    if (e > 24 || this.stuck > 1.6) { this.say('lost'); this.back(lane(this.x, this.s), 12); }
  }
  tumble(nx, ns, vn, p) {
    if (this.fall > 0) return;
    this.fall = 1.15; this.vx = nx * 4 + this.vx * .12; this.vs = ns * 4 + this.vs * .12; this.boost = 0; this.say('crash', p);
  }
  back(L, v) {
    this.fall = 0; this.x = L.c + clamp(this.x - L.c, -L.w * .45, L.w * .45); this.th = Math.atan(L.d); this.om = 0; this.vy = 0; this.air = false;
    this.push(v); this.y = ground(this.x, this.s); this.safe = 2.2; this.stuck = 0; this.v = v;
  }
}
