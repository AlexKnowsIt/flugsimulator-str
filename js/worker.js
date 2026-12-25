// Baut Gebaeude- und Baumgeometrie je Kachel sowie die Gelaendeschatten, damit das Bild nicht ruckelt.
import { ShapeUtils, Vector2 } from './vendor/three.core.js';
let H, HN, C, CS, N, NR, ground, surf, bld, idx, trees, treeOff, canopy, cN;

const bil = (f, x, z) => {
  const u = Math.min(Math.max((x + H) / 10 - .5, 0), N - 1.001), v = Math.min(Math.max((z + HN) / 10 - .5, 0), NR - 1.001);
  const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i;
  return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + N] * (1 - a) + f[k + N + 1] * a) * b;
};
const rnd = s => () => (s = Math.imul(s ^ s >>> 15, s | 1), s ^= s + Math.imul(s ^ s >>> 7, s | 61), ((s ^ s >>> 14) >>> 0) / 4294967296);

/** Sammelt Ecken in Dezimetern; aux = Fusshoehe und Kennzahl fuer den Fassaden-Shader. */
function mesh(cap = 1 << 16) {
  let vn = 0, pos = new Int16Array(cap * 4), nor = new Int8Array(cap * 4), col = new Uint8Array(cap * 4), aux = new Int16Array(cap * 2); const ind = [];
  const grow = () => { cap *= 2; const g = (A, a, k) => { const t = new A(cap * k); t.set(a); return t; }; pos = g(Int16Array, pos, 4); nor = g(Int8Array, nor, 4); col = g(Uint8Array, col, 4); aux = g(Int16Array, aux, 2); };
  const m = { ind, base: 0, seed: 0,
    vert(x, y, z, nx, ny, nz, R, G, B, A) {
      if (vn >= cap) grow(); const i = vn * 4;
      pos[i] = x * 10; pos[i + 1] = y * 10; pos[i + 2] = z * 10; nor[i] = nx * 127; nor[i + 1] = ny * 127; nor[i + 2] = nz * 127; col[i] = R; col[i + 1] = G; col[i + 2] = B; col[i + 3] = A; aux[vn * 2] = m.base * 10; aux[vn * 2 + 1] = m.seed; return vn++;
    },
    /** Viereck a-b-c-d gegen den Uhrzeigersinn, von aussen gesehen */
    quad(a, b, c, d, cc, k = 64) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2], X = uy * wz - uz * wy, Y = uz * wx - ux * wz, Z = ux * wy - uy * wx, l = Math.hypot(X, Y, Z) || 1;
      const i = [a, b, c, d].map(q => m.vert(q[0], q[1], q[2], X / l, Y / l, Z / l, cc[0], cc[1], cc[2], k)); ind.push(i[0], i[1], i[2], i[0], i[2], i[3]);
    },
    /** Quader: Mitte x,z, halbe Laengen a (Achse ux,uz) und b (quer), Hoehe y0..y1; ohne Boden */
    box(x, z, ux, uz, a, b, y0, y1, cc, k = 64, top = cc) {
      const P = (i, j, y) => [x + ux * a * i - uz * b * j, y, z + uz * a * i + ux * b * j], e = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
      for (let i = 0; i < 4; i++) { const p = e[i], q = e[(i + 1) % 4]; m.quad(P(...p, y0), P(...q, y0), P(...q, y1), P(...p, y1), cc, k); }
      m.quad(P(-1, 1, y1), P(1, 1, y1), P(1, -1, y1), P(-1, -1, y1), top, k === 0 ? 0 : 64);
    },
    done: () => ({ pos: pos.slice(0, vn * 4), nor: nor.slice(0, vn * 4), col: col.slice(0, vn * 4), aux: aux.slice(0, vn * 2), ind: new Uint32Array(ind) }) };
  return m;
}

/** Stadtkachel; fine = nur die Kleinteile (Gauben, Kamine, Attiken, Balkone, Solaranlagen) fuer die Naehe */
function buildings(r, c, fine = false) {
  const [off, n] = idx[r * C + c], dv = new DataView(bld.buffer, bld.byteOffset);
  const ox = -H + (c + .5) * CS, oz = -HN + (r + .5) * CS, M = mesh(), { ind, vert } = M;
  const cuts = [0], marks = [.12, .3, .6, 1]; let mi = 0, lo = 1e9, hi = -1e9, base, seed, p = off;
  for (let b = 0; b < n; b++) {
    const nv = bld[p], t = bld[p + 1], fl = bld[p + 2], ang = bld[p + 3] / 255 * Math.PI, ev = dv.getUint16(p + 4, true) / 10, rh = dv.getUint16(p + 6, true) / 10, mn = dv.getUint16(p + 8, true) / 10;
    const f = [bld[p + 10], bld[p + 11], bld[p + 12]], rc = [bld[p + 13], bld[p + 14], bld[p + 15]]; p += 16;
    const v = []; let g0 = 1e9, g1 = 0, mx = 0, mz = 0;
    for (let i = 0; i < nv; i++, p += 4) { const x = dv.getInt16(p, true) / 10, z = dv.getInt16(p + 2, true) / 10; v.push([x, z]); const g = bil(ground, x + ox, z + oz); g0 = Math.min(g0, g); g1 += g / nv; mx += x / nv; mz += z / nv; }
    M.base = base = g1 + mn; M.seed = seed = (b * 7919 + r * 131 + c * 17) % 32000;
    const y0 = mn > 0 ? base : g0 - 1.5, y1 = g1 + ev, top = y1 + rh; lo = Math.min(lo, y0); hi = Math.max(hi, top);
    const kind = fl & 1 ? 64 : fl & 8 ? (rh > 9 ? 64 : 160) : fl & 2 ? 255 : fl & 4 ? 192 : 128;
    // Achse des Firsts und Dachhoehe h(x,z)
    const ax = Math.cos(ang), az = -Math.sin(ang); let s0 = 1e9, s1 = -1e9, l0 = 1e9, l1 = -1e9;
    for (const [x, z] of v) { const s = -x * az + z * ax, l = x * ax + z * az; s0 = Math.min(s0, s); s1 = Math.max(s1, s); l0 = Math.min(l0, l); l1 = Math.max(l1, l); }
    const sm = (s0 + s1) / 2, hw = Math.max((s1 - s0) / 2, .5), side = q => -q[0] * az + q[1] * ax - sm;
    const gable = t === 1 && rh > .3, hy = q => gable ? y1 + rh * Math.max(0, 1 - Math.abs(side(q)) / hw) : y1;
    if (fine) { if (!(fl & 1) && mn === 0) trim({ M, v, nv, t, fl, kind, f, rc, y0, y1, top, rh, hw, sm, l0, l1, ax, az, side, hy, gable, g1, ev, R: rnd(seed * 31 + 7) }); continue; }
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
  return { ox, oz, lo, hi, cuts, ...M.done() };
}

const within = (v, x, z) => { let k = false; for (let i = 0, j = v.length - 1; i < v.length; j = i++) if (v[i][1] > z !== v[j][1] > z && x < (v[j][0] - v[i][0]) * (z - v[i][1]) / (v[j][1] - v[i][1]) + v[i][0]) k = !k; return k; };
const BRICK = [128, 84, 70], METAL = [168, 172, 174], GLASS = [40, 48, 58], SOLAR = [44, 52, 74], WHITE = [232, 230, 224];
function trim({ M, v, nv, t, fl, kind, f, rc, y1, top, rh, hw, sm, l0, l1, ax, az, side, hy, gable, ev, R }) {
  const at = (l, s) => [l * ax - (s + sm) * az, l * az + (s + sm) * ax], ok = (l, s) => within(v, ...at(l, s)), Lr = l1 - l0;
  if (gable || t === 2 && rh > .3) {
    const slope = rh / hw, roofY = s => y1 + rh * (1 - Math.abs(s) / hw);
    // Dachueberstand mit Rinne an den Traufseiten
    for (let i = 0; i < nv && gable; i++) { const a = v[i], q = v[(i + 1) % nv], sa = side(a), sq = side(q); if (Math.abs(sa - sq) > .5 || Math.abs(sa) < hw - .5 || Math.hypot(q[0] - a[0], q[1] - a[1]) < 3) continue;
      const g = Math.sign(sa), o = .5, dx = -az * g * o, dz = ax * g * o, y = hy(a); M.quad([a[0] + dx, y - o * slope, a[1] + dz], [q[0] + dx, y - o * slope, q[1] + dz], [q[0], y + .1, q[1]], [a[0], y + .1, a[1]], rc, 0); M.quad([a[0] + dx, y - o * slope - .3, a[1] + dz], [q[0] + dx, y - o * slope - .3, q[1] + dz], [q[0] + dx, y - o * slope, q[1] + dz], [a[0] + dx, y - o * slope, a[1] + dz], METAL); }
    for (let k = Lr > 16 ? 2 : 1; k--;) { const l = l0 + Lr * (.2 + .6 * R()), s = hw * (R() - .5) * .7; if (ok(l, s)) M.box(...at(l, s), ax, az, .45, .35, roofY(s) - .6, Math.max(top + .7, roofY(s) + 1.2), BRICK); }
    const dorm = hw > 3.6 && rh > 2.6 && Lr > 7 && !(fl & 10) && R() < .55, w = .8 + R() * .5;
    if (dorm) for (const g of [1, -1]) { const m = Math.min(12, Lr / (w * 2 + 2.2) | 0); for (let k = 0; k < m; k++) {
      const l = l0 + Lr * (k + .5) / m, s1 = hw * .72, h = Math.min(1.6, rh * .5), s2 = Math.max(s1 - h / slope, .2), yb = roofY(s1), yt = yb + h; if (!ok(l - w, g * s1) || !ok(l + w, g * s1) || t === 2 && (l - l0 < hw || l1 - l < hw)) continue;
      const P = (dl, s, y) => { const q = at(l - dl * g, g * s); return [q[0], y, q[1]]; };      // dl laeuft von aussen gesehen nach links
      M.quad(P(w, s1, yb - .1), P(-w, s1, yb - .1), P(-w, s1, yt), P(w, s1, yt), f); M.quad(P(w - .25, s1 + .1, yb + .35), P(-w + .25, s1 + .1, yb + .35), P(-w + .25, s1 + .1, yt - .2), P(w - .25, s1 + .1, yt - .2), GLASS, 33);
      M.quad(P(w + .15, s1 + .25, yt), P(-w - .15, s1 + .25, yt), P(-w - .15, s2 - .3, yt + .25), P(w + .15, s2 - .3, yt + .25), rc, 0);
      M.quad(P(-w, s1, yb - .1), P(-w, s2, yt - .1), P(-w, s2, yt), P(-w, s1, yt), f); M.quad(P(w, s2, yt - .1), P(w, s1, yb - .1), P(w, s1, yt), P(w, s2, yt), f);
    } }
    if (!dorm && gable && R() < .2 && Lr > 7 && hw > 3) {      // Solaranlage auf der suedlicheren Dachseite
      const g = ax >= 0 ? 1 : -1, a = l0 + Lr * .18, b = l0 + Lr * (.5 + R() * .32), s1 = hw * .8, s2 = hw * .25, P = (l, s) => { const q = at(l, g * s); return [q[0], roofY(s) + .2, q[1]]; };
      if (ok(a, g * s1) && ok(b, g * s1) && ok(a, g * s2) && ok(b, g * s2)) M.quad(...(g > 0 ? [P(a, s1), P(b, s1), P(b, s2), P(a, s2)] : [P(b, s1), P(a, s1), P(a, s2), P(b, s2)]), SOLAR, 33);
    }
  } else if (t === 3 && rh > .3) {      // Mansarde: Gauben in Reihe
    for (let i = 0; i < nv; i++) { const a = v[i], q = v[(i + 1) % nv], L = Math.hypot(q[0] - a[0], q[1] - a[1]); if (L < 5) continue; const ux = (q[0] - a[0]) / L, uz = (q[1] - a[1]) / L, m = Math.min(24, L / 3.4 | 0), h = Math.min(rh * .75, 1.9);
      for (let k = 0; k < m; k++) { const d = L * (k + .5) / m; M.box(a[0] + ux * d + uz * 1, a[1] + uz * d - ux * 1, ux, uz, .75, .9, y1 + .2, y1 + .3 + h, f, 64, rc); const gx = a[0] + ux * d + uz * .0, gz = a[1] + uz * d - ux * .0, P = (e, y) => [gx + ux * e, y, gz + uz * e]; M.quad(P(-.5, y1 + .6), P(.5, y1 + .6), P(.5, y1 + h), P(-.5, y1 + h), GLASS, 33); } }
    for (let k = 0; k < Math.min(6, Lr / 9); k++) { const l = l0 + Lr * R(), s = hw * (R() - .5); if (ok(l, s)) M.box(...at(l, s), ax, az, .6, .4, top - .5, top + 1.3, BRICK); }
  } else if (t === 0) {
    if (ev > 4 && nv < 60) for (let i = 0; i < nv; i++) {      // Attika
      const a = v[i], q = v[(i + 1) % nv], L = Math.hypot(q[0] - a[0], q[1] - a[1]); if (L < 1) continue; const ux = (q[0] - a[0]) / L, uz = (q[1] - a[1]) / L, nx = uz * .4, nz = -ux * .4, h = y1 + .5, cc = fl & 6 ? METAL : WHITE;
      M.quad([a[0], y1, a[1]], [q[0], y1, q[1]], [q[0], h, q[1]], [a[0], h, a[1]], cc); M.quad([a[0], h, a[1]], [q[0], h, q[1]], [q[0] + nx, h, q[1] + nz], [a[0] + nx, h, a[1] + nz], cc); M.quad([q[0] + nx, y1, q[1] + nz], [a[0] + nx, y1, a[1] + nz], [a[0] + nx, h, a[1] + nz], [q[0] + nx, h, q[1] + nz], cc);
    }
    const A = Lr * hw * 2, put = (a, b, h, cc, k, tc) => { const l = l0 + Lr * (.12 + .76 * R()), s = hw * (R() - .5) * 1.5; if (ok(l - a, s - b) && ok(l + a, s + b) && ok(l - a, s + b) && ok(l + a, s - b)) M.box(...at(l, s), ax, az, a, b, y1, y1 + h, cc, k, tc); };
    if (A > 90 && ev > 5) { if (ev > 11) put(2.2, 1.8, 2.6, f); const m = Math.min(14, A / 160 | 0); for (let k = 0; k < m; k++) R() < .5 ? put(1 + R(), .8 + R() * .6, 1 + R() * .8, METAL) : put(.7, .7, .4, WHITE, 64, GLASS); }
    if (A > 300 && R() < .3) { const m = Math.min(10, hw * 1.5 / 1.9 | 0), a = Lr * (.15 + R() * .1); for (let k = 0; k < m; k++) { const s = -hw * .75 + k * 1.9, l = (l0 + l1) / 2; if (ok(l - a, s) && ok(l + a, s + 1)) { const P = (dl, ds, y) => { const q = at(l + dl, s + ds); return [q[0], y1 + y, q[1]]; }; M.quad(P(-a, 1, .3), P(a, 1, .3), P(a, 0, .8), P(-a, 0, .8), SOLAR, 33); } } }
  }
  // Balkone an Geschosswohnbauten
  if (kind === 128 && ev > 8.5 && ev < 45 && R() < .38) { let b = -1, bl = 9; for (let i = 0; i < nv; i++) { const a = v[i], q = v[(i + 1) % nv], L = Math.hypot(q[0] - a[0], q[1] - a[1]) * (.8 + R() * .4); if (L > bl) { bl = L; b = i; } }
    if (b >= 0) { const a = v[b], q = v[(b + 1) % nv], L = Math.hypot(q[0] - a[0], q[1] - a[1]), ux = (q[0] - a[0]) / L, uz = (q[1] - a[1]) / L, m = Math.min(6, L / 5.4 | 0), fls = Math.min(9, (ev - 1.5) / 3.05 | 0), cc = [METAL, WHITE, f][R() * 3 | 0];
      for (let k = 0; k < m; k++) for (let j = 1; j < fls; j++) { const d = L * (k + .5) / m; M.box(a[0] + ux * d - uz * .7, a[1] + uz * d + ux * .7, ux, uz, 1.5, .7, y1 - ev + j * 3.05 + .3, y1 - ev + j * 3.05 + 1.4, cc, 64, [96, 92, 88]); } } }
}

// ---------- Nahbereich aus Vektordaten ----------
let vec;
const HW = [6.2, 5.6, 5, 4.6, 3.9, 3.1, 2.8, 2.8, 2, 2.6, 1.2, .95, .8, 1.1, 1.5, 2]; HW[20] = 2; HW[21] = 1.8;
function decode(b) {
  const h = new Uint32Array(b.buffer, 0, 2), [n, m] = h; let o = 8; const take = (A, k) => { const a = new A(b.buffer, o, k); o += a.byteLength; return a; };
  const fx = take(Int32Array, n), fy = take(Int32Array, n), dx = take(Int16Array, m), dy = take(Int16Array, m), kind = take(Uint8Array, n), fl = take(Uint8Array, n), np = take(Uint8Array, n);
  const off = new Uint32Array(n + 1), P = new Float32Array((n + m) * 2), box = new Float32Array(n * 4);
  for (let i = 0, k = 0, d = 0; i < n; i++) { let x = fx[i], y = fy[i], x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; off[i] = k; for (let j = 0; j < np[i]; j++) { if (j) { x += dx[d]; y += dy[d++]; } const X = x * .2, Z = -y * .2; P[k++] = X; P[k++] = Z; x0 = Math.min(x0, X); x1 = Math.max(x1, X); z0 = Math.min(z0, Z); z1 = Math.max(z1, Z); } box.set([x0, x1, z0, z1], i * 4); off[i + 1] = k; }
  vec = { n, kind, fl, off, P, box }; vec.lamps = allLamps();
}
/** Alle Laternen der Karte, kartierte und entlang bebauter Strassen ergaenzte: ihr Licht soll schon von weitem zu sehen sein. */
function allLamps() {
  const { n: N, kind, fl, off, P } = vec, o = [], put = (x, z) => { if (Math.abs(x) < 10200 && z < 10200 && z > -17900) o.push(x, bil(ground, x, z), z); };
  for (let i = 0; i < N; i++) {
    const k = kind[i], f = fl[i], a = off[i], b = off[i + 1]; if (k === 50) { put(P[a], P[a + 1]); continue; } if (!(f & 2) || k < 2 || k > 7) continue;
    const hw = HW[k] * (f & 1 && k < 5 ? .8 : 1), G = rnd(i * 7919 + 13); let l = 0; for (let j = a + 2; j < b; j += 2) l += Math.hypot(P[j] - P[j - 2], P[j + 1] - P[j - 1]); if (l < 24) continue;
    let s = 0, nl = 8 + G() * 10, side = G() < .5 ? 1 : -1; for (let j = a; j + 2 < b; j += 2) { const L = Math.hypot(P[j + 2] - P[j], P[j + 3] - P[j + 1]) || 1, ux = (P[j + 2] - P[j]) / L, uz = (P[j + 3] - P[j + 1]) / L; for (; nl < s + L; nl += 32) { const d = nl - s, e = (hw + .7) * side; put(P[j] + ux * d - uz * e, P[j + 1] + uz * d + ux * e); side = -side; } s += L; }
  }
  return new Float32Array(o);
}
const LAYER = k => k >= 50 ? 0 : k >= 40 ? { 40: 0, 44: 1, 45: 2, 43: 2, 41: 3, 42: 3 }[k] : k >= 20 ? 6 : k === 15 ? 20 : k >= 9 ? 5 - (k === 12 || k === 14) : 18 - k;
function near(cx, cz, R, Rn, fine) {
  const { kind, fl, off, P, box } = vec, sel = [];
  for (let i = 0; i < vec.n; i++) if (box[i * 4] < cx + R && box[i * 4 + 1] > cx - R && box[i * 4 + 2] < cz + R && box[i * 4 + 3] > cz - R) sel.push(i);
  sel.sort((a, b) => LAYER(kind[a]) - LAYER(kind[b]));
  let cap = 1 << 16, vn = 0, F = new Float32Array(cap * 3), S = new Int16Array(cap * 4), T = new Uint8Array(cap * 4); const ind = [], cut = [];
  const vert = (x, z, l, nx, nz, sd, hw, k, f) => { if (vn >= cap) { cap *= 2; const g = (A, a, m) => { const t = new A(cap * m); t.set(a); return t; }; F = g(Float32Array, F, 3); S = g(Int16Array, S, 4); T = g(Uint8Array, T, 4); } F[vn * 3] = x - cx; F[vn * 3 + 1] = z - cz; F[vn * 3 + 2] = l; S[vn * 4] = nx * 8000; S[vn * 4 + 1] = nz * 8000; S[vn * 4 + 2] = sd; T[vn * 4] = k; T[vn * 4 + 1] = f; T[vn * 4 + 2] = hw * 20; return vn++; };
  const M = mesh(1 << 14), cars = [], lamps = [], traffic = [], rn = rnd(7), inR = (x, z, r) => Math.abs(x - cx) < r && Math.abs(z - cz) < r;
  for (const i of sel) {
    const k = kind[i], f = fl[i], a = off[i], n = (off[i + 1] - a) / 2, X = j => P[a + j * 2], Z = j => P[a + j * 2 + 1], G = rnd(i * 7919 + 13);
    if (k === 50) continue;
    if (k >= 40) {
      const poly = []; for (let j = 0; j < n; j++) poly.push([X(j), Z(j)]); let ux = 1, uz = 0, v0 = 0, ph = 0;
      if (k === 45) { let L = 0; for (let j = 0; j < n; j++) { const q = poly[(j + 1) % n], l = Math.hypot(q[0] - poly[j][0], q[1] - poly[j][1]); if (l > L) { L = l; ux = (q[0] - poly[j][0]) / l; uz = (q[1] - poly[j][1]) / l; } } ph = ((cx * ux + cz * uz) % 2.5 + 2.5) % 2.5; v0 = 1e9; for (const q of poly) v0 = Math.min(v0, -(q[0] - cx) * uz + (q[1] - cz) * ux);
        if (fine && inR(...poly[0], Rn)) { let u0 = 1e9, u1 = -1e9, v1 = -1e9; for (const q of poly) { const u = (q[0] - cx) * ux + (q[1] - cz) * uz; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v1 = Math.max(v1, -(q[0] - cx) * uz + (q[1] - cz) * ux); }
          for (let v = v0, row = 0; v < v1; v += row++ % 2 ? 5 : 11) for (let u = Math.ceil((u0 + ph) / 2.5) * 2.5 - ph; u < u1; u += 2.5) { if (G() > .62) continue; const pu = u + 1.25, pv = v + 2.5, x = cx + pu * ux - pv * uz, z = cz + pu * uz + pv * ux; if (within(poly, x + 2 * uz, z - 2 * ux) && within(poly, x - 2 * uz, z + 2 * ux)) cars.push(x, bil(ground, x, z), z, Math.atan2(ux, -uz) + (G() < .5 ? Math.PI : 0), G()); } } }
      const t = ShapeUtils.triangulateShape(poly.map(q => new Vector2(...q)), []), s = poly.map(q => vert(q[0], q[1], v0, ux, uz, ph * 1000, 0, k, f)); for (const q of t) ind.push(s[q[0]], s[q[1]], s[q[2]]); continue;
    }
    if (k >= 30) {      // Hecken, Mauern, Zaeune
      if (!inR(X(0), Z(0), Rn)) continue; const [w, h, cc] = k === 30 ? [.45, .9 + G() * .7, [84 + G() * 14, 102 + G() * 12, 58]] : k === 31 ? [.2, 1.4, [172, 164, 150]] : [.06, 1.3, [126, 128, 124]];
      for (let j = 0; j + 1 < n; j++) { const L = Math.hypot(X(j + 1) - X(j), Z(j + 1) - Z(j)); if (L < .3) continue; const m = Math.min(12, Math.ceil(L / 12)), ux = (X(j + 1) - X(j)) / L, uz = (Z(j + 1) - Z(j)) / L; for (let q = 0; q < m; q++) { const d = L * (q + .5) / m, x = X(j) + ux * d, z = Z(j) + uz * d, g = bil(ground, x, z); M.base = g; M.seed = 1; M.box(x - cx, z - cz, ux, uz, L / m / 2 + w * .5, w, g - .6, g + h, cc); } }
      continue;
    }
    const hw = HW[k] * (f & 1 && k > 0 && k < 5 ? .8 : 1), ext = k <= 14 ? hw * .7 : 0; if (k <= 8 && !cut.length) cut.push(ind.length);
    if (k === 15 && cut.length === 1) cut.push(ind.length);
    let l = 0, pa, pb;
    for (let j = 0; j < n; j++) {
      let ax = j ? X(j) - X(j - 1) : X(1) - X(0), az = j ? Z(j) - Z(j - 1) : Z(1) - Z(0), bx = j + 1 < n ? X(j + 1) - X(j) : ax, bz = j + 1 < n ? Z(j + 1) - Z(j) : az; const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1; ax /= la; az /= la; bx /= lb; bz /= lb; if (j) l += la;
      let nx = -(az + bz), nz = ax + bx; const q = Math.max(1 + ax * bx + az * bz, .5); nx /= q; nz /= q; const e = j === 0 ? -ext : j === n - 1 ? ext : 0, x = X(j) + ax * e, z = Z(j) + az * e, A = vert(x, z, l + e, nx, nz, 1, hw, k, f), B = vert(x, z, l + e, nx, nz, -1, hw, k, f); if (j) ind.push(pa, pb, A, A, pb, B); pa = A; pb = B;
    }
    if (k <= 6 && n > 1 && l > 25) traffic.push(k, f, n, ...P.subarray(a, a + n * 2));
    if (!(f & 2) || k < 2 || k > 7 || l < 24) continue;
    // Parkende Autos entlang bebauter Strassen
    let s = 0, nc = 11;
    for (let j = 0; j + 1 < n; j++) { const L = Math.hypot(X(j + 1) - X(j), Z(j + 1) - Z(j)) || 1, ux = (X(j + 1) - X(j)) / L, uz = (Z(j + 1) - Z(j)) / L, on = inR(X(j), Z(j), Rn + 100);
      for (; nc < s + L; nc += 6) if (fine && k >= 4 && nc < l - 11) for (const g of [1, -1]) { const a = G(), b = G(); if (a > (k > 4 ? .42 : .2) || !on) continue; const d = nc - s, x = X(j) + ux * d - uz * (hw - .75) * g, z = Z(j) + uz * d + ux * (hw - .75) * g; if (inR(x, z, Rn)) cars.push(x, bil(ground, x, z), z, Math.atan2(uz * g, ux * g), b); }
      s += L; }
  }
  if (fine) for (let i = 0, L = vec.lamps; i < L.length; i += 3) if (inR(L[i], L[i + 2], Rn)) lamps.push(L[i], L[i + 1], L[i + 2]);
  while (cut.length < 2) cut.push(ind.length); cut.push(ind.length);
  return { cx, cz, F: F.slice(0, vn * 3), S: S.slice(0, vn * 4), T: T.slice(0, vn * 4), ind: new Uint32Array(ind), cut, m: M.done(), cars: new Float32Array(cars), lamps: new Float32Array(lamps), traffic: new Float32Array(traffic) };
}

function treeChunk(r, c) {
  const pack = (s, q) => -(Math.round(s * 20) + q * .98);       // Radius in 5-cm-Schritten + Zufallswert fuer Art, Farbe und Drehung
  const k = r * C + c, n = treeOff.n[k], o = treeOff.o[k], T = treeOff.total, X = new Uint16Array(trees.buffer, 0, T), Z = new Uint16Array(trees.buffer, T * 2, T), S = new Uint8Array(trees.buffer, T * 4, T);
  const ox = -H + (c + .5) * CS, oz = -HN + (r + .5) * CS, out = [];
  for (let i = o; i < o + n; i++) { const x = X[i] / 65535 * 2 * H - H, z = H - Z[i] / 65535 * (H + HN), s = S[i] / 100 * 3.6; out.push(x - ox, bil(ground, x, z) + s * 1.05, z - oz, pack(s, (i * .6180339) % 1 * .86)); }
  const solo = out.length / 4, R = rnd(k * 9973 + 5), step = 9.5, m = CS / step | 0, h = [];
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    const x = ox - CS / 2 + (i + R()) * step, z = oz - CS / 2 + (j + R()) * step, s = 4.6 + R() * 2.6;
    if (canopy[((z + HN) / (2 * H) * cN | 0) * cN + ((x + H) / (2 * H) * cN | 0)] > 150) h.push([x - ox, bil(surf, x, z) + R() * 3 - .8, z - oz, pack(s, R())]);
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
  if (d.t === 'vec') { decode(d.b); return postMessage({ t: 'vec', lamps: vec.lamps }); }
  if (d.t === 'near') { const o = near(d.x, d.z, d.R, d.Rn, d.fine); return postMessage({ t: 'near', o }, [o.F.buffer, o.S.buffer, o.T.buffer, o.ind.buffer, ...Object.values(o.m).map(a => a.buffer), o.cars.buffer, o.lamps.buffer, o.traffic.buffer]); }
  if (d.t === 'fine') { const b = buildings(d.r, d.c, true); return postMessage({ t: 'fine', r: d.r, c: d.c, b }, [b.pos.buffer, b.nor.buffer, b.col.buffer, b.aux.buffer, b.ind.buffer]); }
  const b = buildings(d.r, d.c), tr = treeChunk(d.r, d.c);
  postMessage({ t: 'chunk', r: d.r, c: d.c, b, tr }, [b.pos.buffer, b.nor.buffer, b.col.buffer, b.aux.buffer, b.ind.buffer, tr.data.buffer]);
};
