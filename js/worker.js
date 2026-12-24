// Baut Gebaeude- und Baumgeometrie je Kachel sowie die Gelaendeschatten, damit das Bild nicht ruckelt.
import { ShapeUtils, Vector2 } from './vendor/three.core.js';
let H, HN, C, CS, N, NR, ground, surf, bld, idx, trees, treeOff, canopy, cN;

const bil = (f, x, z) => {
  const u = Math.min(Math.max((x + H) / 10 - .5, 0), N - 1.001), v = Math.min(Math.max((z + HN) / 10 - .5, 0), NR - 1.001);
  const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i;
  return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + N] * (1 - a) + f[k + N + 1] * a) * b;
};
const rnd = s => () => (s = Math.imul(s ^ s >>> 15, s | 1), s ^= s + Math.imul(s ^ s >>> 7, s | 61), ((s ^ s >>> 14) >>> 0) / 4294967296);

function buildings(r, c) {
  const [off, n] = idx[r * C + c], dv = new DataView(bld.buffer, bld.byteOffset);
  const ox = -H + (c + .5) * CS, oz = -HN + (r + .5) * CS;
  let cap = 1 << 16, vn = 0; let pos = new Int16Array(cap * 4), nor = new Int8Array(cap * 4), col = new Uint8Array(cap * 4), aux = new Int16Array(cap * 2);
  const ind = [], cuts = [0], marks = [.12, .3, .6, 1]; let mi = 0, lo = 1e9, hi = -1e9, base, seed, p = off;
  const grow = () => { cap *= 2; const g = (A, a, k) => { const t = new A(cap * k); t.set(a); return t; }; pos = g(Int16Array, pos, 4); nor = g(Int8Array, nor, 4); col = g(Uint8Array, col, 4); aux = g(Int16Array, aux, 2); };
  const vert = (x, y, z, nx, ny, nz, R, G, B, A) => {
    if (vn >= cap) grow();
    pos.set([x * 10, y * 10, z * 10, 0], vn * 4); nor.set([nx * 127, ny * 127, nz * 127, 0], vn * 4); col.set([R, G, B, A], vn * 4); aux[vn * 2] = base * 10; aux[vn * 2 + 1] = seed; return vn++;
  };
  for (let b = 0; b < n; b++) {
    const nv = bld[p], t = bld[p + 1], fl = bld[p + 2], ang = bld[p + 3] / 255 * Math.PI, ev = dv.getUint16(p + 4, true) / 10, rh = dv.getUint16(p + 6, true) / 10, mn = dv.getUint16(p + 8, true) / 10;
    const f = [bld[p + 10], bld[p + 11], bld[p + 12]], rc = [bld[p + 13], bld[p + 14], bld[p + 15]]; p += 16;
    const v = []; let g0 = 1e9, g1 = 0, mx = 0, mz = 0;
    for (let i = 0; i < nv; i++, p += 4) { const x = dv.getInt16(p, true) / 10, z = dv.getInt16(p + 2, true) / 10; v.push([x, z]); const g = bil(ground, x + ox, z + oz); g0 = Math.min(g0, g); g1 += g / nv; mx += x / nv; mz += z / nv; }
    base = g1 + mn; seed = (b * 7919 + r * 131 + c * 17) % 32000;
    const y0 = mn > 0 ? base : g0 - 1.5, y1 = g1 + ev, top = y1 + rh; lo = Math.min(lo, y0); hi = Math.max(hi, top);
    const kind = fl & 1 ? 64 : fl & 8 ? (rh > 9 ? 64 : 128) : fl & 2 ? 255 : fl & 4 ? 192 : 128;
    // Achse des Firsts und Dachhoehe h(x,z)
    const ax = Math.cos(ang), az = -Math.sin(ang); let s0 = 1e9, s1 = -1e9, l0 = 1e9, l1 = -1e9;
    for (const [x, z] of v) { const s = -x * az + z * ax, l = x * ax + z * az; s0 = Math.min(s0, s); s1 = Math.max(s1, s); l0 = Math.min(l0, l); l1 = Math.max(l1, l); }
    const sm = (s0 + s1) / 2, hw = Math.max((s1 - s0) / 2, .5), side = q => -q[0] * az + q[1] * ax - sm;
    const gable = t === 1 && rh > .3, hy = q => gable ? y1 + rh * Math.max(0, 1 - Math.abs(side(q)) / hw) : y1;
    // Waende (bei Giebeln Zusatzpunkt am First)
    const ring = []; for (let i = 0; i < nv; i++) { const a = v[i], q = v[(i + 1) % nv]; ring.push(a); if (gable) { const u = side(a), w = side(q); if (u * w < -.01) { const k = u / (u - w); ring.push([a[0] + (q[0] - a[0]) * k, a[1] + (q[1] - a[1]) * k]); } } }
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], q = ring[(i + 1) % ring.length], dx = q[0] - a[0], dz = q[1] - a[1], L = Math.hypot(dx, dz); if (L < .05) continue;
      const nx = -dz / L, nz = dx / L, k = L < 3 ? 64 : kind;       // Ring laeuft gegen den Uhrzeigersinn (Nord oben), Aussenseite rechts
      const e = [vert(a[0], y0, a[1], nx, 0, nz, ...f, k), vert(q[0], y0, q[1], nx, 0, nz, ...f, k), vert(q[0], hy(q), q[1], nx, 0, nz, ...f, k), vert(a[0], hy(a), a[1], nx, 0, nz, ...f, k)];
      ind.push(e[0], e[1], e[2], e[0], e[2], e[3]);
    }
    const flat = (poly, h, nrm, cc = rc) => {
      if (poly.length < 3) return; const tr = ShapeUtils.triangulateShape(poly.map(q => new Vector2(q[0], -q[1])), []), s = poly.map(q => vert(q[0], h(q), q[1], ...nrm, ...cc, 0));
      for (const [i, j, k] of tr) { const A = poly[i], B = poly[j], D = poly[k], up = (B[1] - A[1]) * (D[0] - A[0]) - (B[0] - A[0]) * (D[1] - A[1]) > 0; ind.push(s[i], s[up ? j : k], s[up ? k : j]); }
    };
    const tri = (A, B, D, cc = rc) => {      // A,B,D = [x,y,z]
      let ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], wx = D[0] - A[0], wy = D[1] - A[1], wz = D[2] - A[2], X = uy * wz - uz * wy, Y = uz * wx - ux * wz, Z = ux * wy - uy * wx; const l = Math.hypot(X, Y, Z) || 1;
      if (Y < 0) { [B, D] = [D, B]; X = -X; Y = -Y; Z = -Z; }
      ind.push(...[A, B, D].map(q => vert(...q, X / l, Y / l, Z / l, ...cc, 0)));
    };
    if (gable) for (const sg of [1, -1]) {   // Haelfte links/rechts vom First
      const half = []; for (let i = 0; i < nv; i++) { const a = v[i], q = v[(i + 1) % nv], u = side(a) * sg, w = side(q) * sg; if (u >= 0) half.push(a); if (u * w < 0) { const k = u / (u - w); half.push([a[0] + (q[0] - a[0]) * k, a[1] + (q[1] - a[1]) * k]); } }
      const l = Math.hypot(rh, hw); flat(half, hy, [-az * sg * rh / l, hw / l, ax * sg * rh / l]);
    } else if (t === 2 && rh > .3) {         // Walmdach ueber dem umschreibenden Rechteck
      const P = (l, s, y) => [l * ax - s * az, y, l * az + s * ax], ins = Math.min(hw, (l1 - l0) / 2 - .2), e = [P(l0, s0, y1), P(l1, s0, y1), P(l1, s1, y1), P(l0, s1, y1)], R0 = P(l0 + ins, sm, top), R1 = P(l1 - ins, sm, top);
      tri(e[0], e[1], R1); tri(e[0], R1, R0); tri(e[2], e[3], R0); tri(e[2], R0, R1); tri(e[1], e[2], R1); tri(e[3], e[0], R0);
    } else if (t >= 3 && rh > .3) {          // Mansarde / Pyramide / Kuppel: Ringe zum Schwerpunkt
      const inset = Math.min(2.4, hw * .4), prof = t === 3 ? [[0, 0], [1, 1]] : t === 4 ? [[1, 0], [.02, 1]] : [[1, 0], [.92, .4], [.7, .72], [.38, .93], [.02, 1]];
      const mit = t === 3 && v.map((q, i) => {      // gleichmaessig nach innen versetzt, auch bei U-foermigen Grundrissen
        const a = v[(i + nv - 1) % nv], b = v[(i + 1) % nv], l1 = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, l2 = Math.hypot(b[0] - q[0], b[1] - q[1]) || 1, n1 = [(q[1] - a[1]) / l1, -(q[0] - a[0]) / l1], n2 = [(b[1] - q[1]) / l2, -(b[0] - q[0]) / l2], k = inset / Math.max(1 + n1[0] * n2[0] + n1[1] * n2[1], .5);
        return [(n1[0] + n2[0]) * k, (n1[1] + n2[1]) * k];
      });
      const at = ([k, h]) => t === 3 ? v.map((q, i) => [q[0] + mit[i][0] * k, y1 + rh * h, q[1] + mit[i][1] * k]) : v.map(q => [mx + (q[0] - mx) * k, y1 + rh * h, mz + (q[1] - mz) * k]);
      for (let i = 0; i + 1 < prof.length; i++) { const A = at(prof[i]), B = at(prof[i + 1]); for (let j = 0; j < nv; j++) { const k = (j + 1) % nv; tri(A[j], A[k], B[k]); tri(A[j], B[k], B[j]); } }
      if (t === 3) flat(at(prof[1]).map(q => [q[0], q[2]]), () => top, [0, 1, 0], [120, 116, 112]);
    } else flat(v, () => y1, [0, 1, 0]);
    while (mi < 4 && b + 1 >= n * marks[mi]) { cuts.push(ind.length); mi++; }
  }
  while (cuts.length < 5) cuts.push(ind.length);
  return { ox, oz, lo, hi, cuts, pos: pos.slice(0, vn * 4), nor: nor.slice(0, vn * 4), col: col.slice(0, vn * 4), aux: aux.slice(0, vn * 2), ind: new Uint32Array(ind) };
}

function treeChunk(r, c) {
  const k = r * C + c, n = treeOff.n[k], o = treeOff.o[k], T = treeOff.total, X = new Uint16Array(trees.buffer, 0, T), Z = new Uint16Array(trees.buffer, T * 2, T), S = new Uint8Array(trees.buffer, T * 4, T);
  const ox = -H + (c + .5) * CS, oz = -HN + (r + .5) * CS, out = [];
  for (let i = o; i < o + n; i++) { const x = X[i] / 65535 * 2 * H - H, z = H - Z[i] / 65535 * (H + HN), s = S[i] / 100 * 3.6; out.push(x - ox, bil(ground, x, z) + s * 1.05, z - oz, s); }
  const solo = out.length / 4, R = rnd(k * 9973 + 5), step = 9.5, m = CS / step | 0, h = [];
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    const x = ox - CS / 2 + (i + R()) * step, z = oz - CS / 2 + (j + R()) * step, s = 4.6 + R() * 2.6;
    if (canopy[((z + HN) / (2 * H) * cN | 0) * cN + ((x + H) / (2 * H) * cN | 0)] > 150) h.push([x - ox, bil(surf, x, z) + R() * 3 - .8, z - oz, s]);
  }
  for (let i = h.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [h[i], h[j]] = [h[j], h[i]]; }
  for (const q of h) out.push(...q);
  return { ox, oz, solo, data: new Float32Array(out) };
}

// Hoehe, ab der ein Punkt Sonne sieht: im Abendlicht versinkt der Kessel zuerst im Schatten.
function shadow(dx, dz, tan) {
  const M = 512, cs = 2 * H / M, R = (H + HN) / cs, o = new Float32Array(M * R);
  for (let j = 0; j < R; j++) for (let i = 0; i < M; i++) {
    const x = -H + (i + .5) * cs, z = -HN + (j + .5) * cs; let m = -1e4;
    for (let d = 50; d < 9000; d *= 1.12) { const X = x + dx * d, Z = z + dz * d; if (Math.abs(X) > H || Z > H || Z < -HN) break; m = Math.max(m, bil(surf, X, Z) - d * tan); if (560 - d * tan < m) break; }
    o[j * M + i] = Math.max(m, 0);
  }
  return o;
}

onmessage = ({ data: d }) => {
  if (d.t === 'init') { ({ H, HN, C, N, NR, ground, surf, bld, idx, trees, canopy, cN } = d); CS = 2 * H / C; const o = []; let s = 0; for (const n of d.cnt) { o.push(s); s += n; } treeOff = { n: d.cnt, o, total: s }; return; }
  if (d.t === 'shadow') { const o = shadow(d.dx, d.dz, d.tan); return postMessage({ t: 'shadow', o }, [o.buffer]); }
  const b = buildings(d.r, d.c), tr = treeChunk(d.r, d.c);
  postMessage({ t: 'chunk', r: d.r, c: d.c, b, tr }, [b.pos.buffer, b.nor.buffer, b.col.buffer, b.aux.buffer, b.ind.buffer, tr.data.buffer]);
};
