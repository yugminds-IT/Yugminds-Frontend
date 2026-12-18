import * as THREE from "three";

/* Fast stand-ins for two three.js helpers that key every vertex with a string (slow on the car's
   ~72k-triangle shell). Both key on numbers instead, so coordinates must stay within ±3.27. */

/* Joins vertices that sit within 1e-4 of each other, so normals smooth across the seams. Same job
   as three's mergeVertices (~280 ms on the shell, this ~30 ms), but keyed on position and side
   (x >= 0) only: right when the uv follows from those two, as the shell's does (each side's uv is
   in its own half of the livery). Expects position and uv, unindexed. */
export function weldByPosition(g: THREE.BufferGeometry) {
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  const q = (v: number) => ~~(v * 1e4 + 0.5) + 32768; // the same rounding as three's mergeVertices
  const seen = new Map<number, number>();
  const index = new Uint32Array(p.count);
  const pos: number[] = [];
  const uvs: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const key = (p.getX(i) >= 0 ? 0 : 2 ** 48) + q(p.getX(i)) * 2 ** 32 + q(p.getY(i)) * 2 ** 16 + q(p.getZ(i));
    let k = seen.get(key);
    if (k === undefined) {
      k = seen.size;
      seen.set(key, k);
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      uvs.push(uv.getX(i), uv.getY(i));
    }
    index[i] = k;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
}

/* The same segments as new THREE.EdgesGeometry(geo, thresholdAngle), in the same order: edges where
   neighbouring faces turn by more than the angle, plus unshared (boundary) edges. Mirrors three's
   algorithm step for step (~0.4 s on the shell); only the keys are numbers instead of strings. */
export function edgesByAngle(geo: THREE.BufferGeometry, thresholdAngle = 1) {
  const thresholdDot = Math.cos(THREE.MathUtils.DEG2RAD * thresholdAngle);
  const index = geo.getIndex();
  const pos = geo.getAttribute("position");
  const count = index ? index.count : pos.count;
  const q = (v: number) => Math.round(v * 1e4) + 32768; // EdgesGeometry's own rounding
  const ids = new Map<number, number>(); // rounded position -> small id, so an edge key is one number
  const id = (i: number) => {
    const key = q(pos.getX(i)) * 2 ** 32 + q(pos.getY(i)) * 2 ** 16 + q(pos.getZ(i));
    let v = ids.get(key);
    if (v === undefined) ids.set(key, (v = ids.size));
    return v;
  };
  const tri = new THREE.Triangle();
  const corners = [tri.a, tri.b, tri.c];
  const normal = new THREE.Vector3();
  const vi = [0, 0, 0];
  const h = [0, 0, 0];
  const edges = new Map<number, { i0: number; i1: number; normal: THREE.Vector3 } | null>();
  const out: number[] = [];
  for (let i = 0; i < count; i += 3) {
    for (let k = 0; k < 3; k++) {
      vi[k] = index ? index.getX(i + k) : i + k;
      corners[k].fromBufferAttribute(pos, vi[k]);
      h[k] = id(vi[k]);
    }
    if (h[0] === h[1] || h[1] === h[2] || h[2] === h[0]) continue; // degenerate
    tri.getNormal(normal);
    for (let j = 0; j < 3; j++) {
      const n = (j + 1) % 3;
      const key = h[j] * 2 ** 26 + h[n];
      const rev = edges.get(h[n] * 2 ** 26 + h[j]);
      if (rev) {
        if (normal.dot(rev.normal) <= thresholdDot) out.push(corners[j].x, corners[j].y, corners[j].z, corners[n].x, corners[n].y, corners[n].z);
        edges.set(h[n] * 2 ** 26 + h[j], null);
      } else if (!edges.has(key)) {
        edges.set(key, { i0: vi[j], i1: vi[n], normal: normal.clone() });
      }
    }
  }
  for (const e of edges.values()) {
    if (e) out.push(pos.getX(e.i0), pos.getY(e.i0), pos.getZ(e.i0), pos.getX(e.i1), pos.getY(e.i1), pos.getZ(e.i1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
  return g;
}
