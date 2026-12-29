/* 모양을 만드는 연장 : 여러 조각을 색칠해 한 덩어리로 붙인다. snow를 주면 위를 보는 면에 눈이 쌓인다 */
import * as THREE from 'three';
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), W = new THREE.Color('#f4f7ff');
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3();

export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; }
  /* p 자리, r 돌림, s 크기, snow 눈이 쌓이는 기울기(0~1), soft 둥글게 */
  add(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = 1, snow = 0, soft = false, warp = null } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo, v = g.attributes.position, m = g.attributes.normal;
    M.compose(P.set(...p), Q.setFromEuler(E.set(...r)), Array.isArray(s) ? S.set(...s) : S.set(s, s, s));
    const nm = new THREE.Matrix3().getNormalMatrix(M);
    for (let i = 0; i < v.count; i += 3) {
      const T = [a, b, c].map((q, k) => { q.fromBufferAttribute(v, i + k); if (warp) warp(q); return q.applyMatrix4(M); });
      n.copy(b).sub(a).cross(t.copy(c).sub(a)).normalize();
      C.set(color); if (snow && n.y > snow) C.copy(W);
      for (let k = 0; k < 3; k++) {
        this.p.push(T[k].x, T[k].y, T[k].z); this.c.push(C.r, C.g, C.b);
        if (soft && m && !warp) { t.fromBufferAttribute(m, i + k).applyMatrix3(nm).normalize(); this.n.push(t.x, t.y, t.z); } else this.n.push(n.x, n.y, n.z);
      }
    }
    return this;
  }
  box(w, h, d, color, o) { return this.add(new THREE.BoxGeometry(w, h, d), color, o); }
  rod(r1, r2, h, color, o, seg = 6) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), color, o); }
  ball(r, color, o, d = 1) { return this.add(new THREE.IcosahedronGeometry(r, d), color, o); }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere(); return g;
  }
}
/* 가로세로로 나눈 휘어진 판. f(u,v) → [x,y,z], u와 v는 -1~1 */
export function sheet(nu, nv, f) {
  const g = new THREE.BufferGeometry(), p = [], id = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(...f(i / nu * 2 - 1, j / nv * 2 - 1));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i; id.push(k, k + nu + 1, k + 1, k + 1, k + nu + 1, k + nu + 2); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); g.computeVertexNormals(); return g;
}
export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; if (repeat) x.wrapS = x.wrapT = THREE.RepeatWrapping; return x;
}
