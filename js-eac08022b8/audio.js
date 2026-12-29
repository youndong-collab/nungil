/* 소리 : 파일 없이 그 자리에서 만든다. 바람, 눈을 가르는 소리, 방울, 자진모리장단 */
let rs = 0, ac, out, music, fxOut, wind, glide, carve, rumble, gust, noiseB, on = true, tick = 0, next = 0, playing = false, heat = 0;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;

function loop(type, f, q) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseB; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(fxOut); s.start(0, Math.random() * 2); return { b, g }; }
function hit(f0, f1, t, vol, type = 'sine', at = ac.currentTime, to = fxOut) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + t); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .006); g.gain.exponentialRampToValueAtTime(.0008, at + t); o.connect(g).connect(to); o.start(at); o.stop(at + t + .02); }
function hiss(f, q, t, vol, type = 'bandpass', at = ac.currentTime, to = fxOut) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseB; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.0008, at + t); s.connect(b).connect(g).connect(to); s.start(at, Math.random() * 1.8, t + .05); }
const pluck = (f, at, vol = .12, t = .55) => { hit(f, f * .998, t, vol, 'triangle', at, music); hit(f * 2.003, f * 2, t * .45, vol * .3, 'sine', at, music); };

const flute = (f, at, vol = .1, t = .6) => { // 대금 같은 소리 : 천천히 부풀고 떨린다
  const o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), d = ac.createGain(); o.frequency.setValueAtTime(f * .985, at); o.frequency.linearRampToValueAtTime(f, at + .07); l.frequency.value = 5.2; d.gain.setValueAtTime(0, at); d.gain.linearRampToValueAtTime(f * .009, at + t * .6); l.connect(d).connect(o.frequency);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .07); g.gain.setValueAtTime(vol, at + t * .6); g.gain.linearRampToValueAtTime(0, at + t); o.connect(g).connect(music); o.start(at); l.start(at); o.stop(at + t + .02); l.stop(at + t + .02); hiss(f * 2, 3, t * .5, vol * .16, 'bandpass', at, music);
};
const reed = (f, at, vol = .07, t = .5) => { for (const [k, v, y] of [[1, 1, 'triangle'], [1.006, .7, 'triangle'], [2, .22, 'sine']]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = y; o.frequency.value = f * k; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol * v, at + .04); g.gain.setValueAtTime(vol * v, at + t * .55); g.gain.linearRampToValueAtTime(0, at + t); o.connect(g).connect(music); o.start(at); o.stop(at + t + .02); } }; // 손풍금

/* 길마다 다른 장단과 가락. drum : D 덩, k 덕, g 궁, t 딱. 가락의 숫자는 S의 몇째 음인가 */
const SCALE = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.26, 783.99], BRIGHT = [196, 220, 246.94, 293.66, 329.63, 392, 440, 493.88, 587.33, 659.26], CALM = [196, 220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.26], DARK = [146.83, 174.61, 196, 220, 261.63, 293.66, 349.23, 392, 440, 523.25];
const MUSIC = {
  ridge: { n: 12, per: 3, bpm: 112, S: SCALE, v: pluck, drum: 'D..k.gk.Dk.k', tune: ['5..6.7..6.5.', '4..5.4..2...', '5..6.7..8.7.', '6..5.7......', '8..7.8..9.8.', '7..6.5..4...', '5..4.5..6.7.', '5...........'], bass: [0, 3, 0, 4, 2, 3, 1, 0], at: [0, 6] },      // 자진모리
  grove: { n: 12, per: 3, bpm: 88, S: CALM, v: flute, long: 2.6, drum: 'D..g..k.kg..', tune: ['5.....6..7..', '6..5..4.....', '5.....7..8..', '7...........', '8..9..8..7..', '6..7..5.....', '4..5..6..5..', '5...........'], bass: [2, 1, 2, 4, 2, 3, 1, 2], at: [0, 6] },                     // 중중모리
  terrace: { n: 16, per: 4, bpm: 126, S: BRIGHT, v: pluck, drum: 'D.kkg.k.D.k.g.kk', tune: ['5.7.8.7.5.6.7...', '8.7.6.5.4.5.6...', '5.7.8.9.8.7.8...', '7.5.6.4.5.......', '8.8.9.8.7.8.7.6.', '7.7.8.7.6.7.5...', '4.5.6.7.8.7.6.4.', '5...7...5.......'], bass: [0, 3, 0, 1, 3, 4, 3, 0], at: [0, 6, 8, 14] }, // 휘모리
  pass: { n: 10, per: 2.5, bpm: 100, S: DARK, v: reed, long: 2, drum: 'D..k.g..k.', tune: ['5....6..5.', '4.........', '5..6.7..6.', '5.........', '8....7..6.', '7..6.5....', '4..5.6..4.', '5.........'], bass: [0, 1, 0, 2, 0, 1, 2, 0], at: [0, 5] },                                       // 엇모리
  alley: { n: 12, per: 4, bpm: 104, S: SCALE, v: reed, long: 3, drum: 'g...t...t...', tune: ['5...6...7...', '8.......7...', '6...7...5...', '4...........', '5...7...8...', '9.......8...', '7...5...6...', '5...........'], bass: [0, 4, 3, 1, 0, 2, 4, 0], at: [0], chord: true },                       // 왈츠
};
let M = MUSIC.ridge;
function seq() {
  if (!playing || !ac) return; const step = 60 / (M.bpm + heat * 16) / M.per;
  while (next < ac.currentTime + .14) {
    const i = tick % M.n, bar = Math.floor(tick / M.n) % 8, c = M.drum[i], n = M.tune[bar][i], S = M.S;
    if (c === 'D') { hit(120, 62, .34, .34, 'sine', next, music); hiss(2300, 1.4, .05, .15, 'bandpass', next, music); } if (c === 'k') hiss(2700, 1.8, .06, .13, 'bandpass', next, music); if (c === 'g') hit(105, 58, .28, .24, 'sine', next, music); if (c === 't') hiss(3400, 2.4, .04, .07, 'bandpass', next, music);
    if (n !== '.') { let l = 1; while (i + l < M.n && M.tune[bar][i + l] === '.') l++; M.long ? M.v(S[+n], next, .085, Math.min(l, M.long * 2) * step * 1.08) : M.v(S[+n], next, .1); }
    if (M.at.includes(i)) hit(S[M.bass[bar]] / 2, S[M.bass[bar]] / 2, .5, .13, 'triangle', next, music); if (M.chord && (i === 4 || i === 8)) for (const d of [2, 4]) pluck(S[M.bass[bar] + d], next, .035, .3); if (heat > .5 && i % 3 === 2) hiss(6200, 2, .04, .06, 'highpass', next, music);
    next += step; tick++;
  }
}
export const SND = {
  get on() { return on; },
  init() {
    if (ac) { ac.resume?.(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ac = new C(); out = ac.createGain(); out.gain.value = on ? .85 : 0; const lim = ac.createDynamicsCompressor(); out.connect(lim).connect(ac.destination); fxOut = ac.createGain(); fxOut.connect(out); music = ac.createGain(); music.gain.value = .55; music.connect(out);
    noiseB = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    wind = loop('bandpass', 500, .6); glide = loop('lowpass', 900, .4); carve = loop('bandpass', 2400, .8); rumble = loop('lowpass', 90, .8); gust = loop('bandpass', 420, 1.6); setInterval(seq, 40);
  },
  toggle() { on = !on; if (out) out.gain.setTargetAtTime(on ? .85 : 0, ac.currentTime, .03); return on; },
  stage(id) { M = MUSIC[id] ?? MUSIC.ridge; },
  music(v) { playing = v; if (ac && v) { tick = 0; next = ac.currentTime + .06; } },
  hush() { if (ac) [wind, glide, carve, rumble, gust].forEach(n => n.g.gain.setTargetAtTime(0, ac.currentTime, .08)); },
  sleep(v) { if (ac) v ? ac.suspend() : ac.resume(); },
  ride(g, ava) {
    if (!ac) return; const t = ac.currentTime, k = clamp(g.v / 45), set = (n, v, f) => { n.g.gain.setTargetAtTime(v, t, .06); if (f) n.b.frequency.setTargetAtTime(f, t, .08); }, down = !g.air && g.fall <= 0;
    set(wind, k * k * .3 + (g.air ? .1 : 0), 380 + k * 1100); set(glide, down ? .05 + k * .16 : 0, g.ice ? 2600 : 700 + k * 900); set(carve, down ? clamp((Math.abs(g.slip) - .8) / 8) * .3 : 0, g.ice ? 3600 : 1900); set(rumble, ava, 70 + ava * 90); heat = ava > .05 ? 1 : 0;
    const w = Math.abs(g.wind) / 12; set(gust, w * w * .5 + w * .16, 330 + w * 520); if (g.rattle && Math.abs(g.s - rs) > .95) { rs = g.s; hit(150 + Math.random() * 50, 70, .07, .13); hiss(1500, 1, .05, .07); }
    if (down && Math.random() < k * .06) hit(3100 + Math.random() * 900, 3000, .16, .018); // 썰매 방울
  },
  go(n) { if (ac) n ? hit(440, 440, .16, .2, 'triangle') : (hit(880, 880, .5, .24, 'triangle'), hit(1320, 1320, .4, .1)); },
  give(n) { if (!ac) return; [0, 2, 4, 5].forEach((d, i) => pluckFx(SCALE[Math.min(9, n + d)] * 2, ac.currentTime + i * .075)); hiss(1500, .7, .2, .16); },
  sweet() { if (ac) { hiss(900, .6, .5, .32); hit(280, 900, .34, .16, 'sawtooth'); [0, 1, 2].forEach(i => pluckFx(SCALE[5 + i * 2], ac.currentTime + i * .05)); } },
  land(k) { if (ac) { hit(150, 45, .25, .2 + k * .3); hiss(600, .5, .28, .16 + k * .25, 'lowpass'); } },
  crash() { if (ac) { hit(190, 38, .4, .6); hiss(420, .5, .7, .7, 'lowpass'); hiss(2600, .7, .25, .25); } },
  bump() { if (ac) { hit(230, 90, .12, .3); hiss(1300, .8, .12, .22); } },
  dump(cloth) { if (ac) { if (cloth) { hiss(700, .6, .3, .4, 'lowpass'); hit(420, 160, .18, .12, 'sawtooth'); } else { hiss(520, .5, .8, .75, 'lowpass'); hiss(2400, .7, .4, .25); hit(130, 45, .3, .4); } } },
  soft() { if (ac) { hiss(1900, .6, .32, .42); hit(170, 60, .16, .26); } },
  scrape(k) { if (ac) { hiss(1100, 1.1, .16, .12 + k * .3); hit(260, 120, .1, .1 + k * .2); } },
  close() { if (ac) hiss(1500, 1.2, .2, .3); },
  miss() { if (ac) { hit(330, 311, .2, .13, 'triangle'); hit(262, 247, .35, .13, 'triangle', ac.currentTime + .16); } },
  warn() { if (ac) [0, .22, .44].forEach(d => hit(620, 520, .16, .2, 'square', ac.currentTime + d)); },
  end() { if (ac) [0, 2, 4, 5, 7, 9].forEach((n, i) => pluckFx(SCALE[n], ac.currentTime + i * .11, .2)); },
};
const pluckFx = (f, at, v = .16) => { hit(f, f, .5, v, 'triangle', at); hit(f * 2, f * 2, .22, v * .3, 'sine', at); };
