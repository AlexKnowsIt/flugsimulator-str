// Handgebaute Wahrzeichen. Lage aus OpenStreetMap (Meter ab Kartenmitte, n = Nord), Masse aus Recherche bzw. Grundriss.
import * as THREE from './vendor/three.module.js';
const con = [196, 192, 182], alu = [206, 210, 212], glass = [120, 140, 150], red = [196, 44, 36], white = [240, 240, 236], sand = [206, 182, 138], sandD = [182, 156, 116], slate = [92, 92, 100], green = [104, 142, 124], steel = [150, 156, 160], gold = [214, 170, 70];
const PLAIN = 64, FLAT = 128, PALACE = 160, OFFICE = 192;

export function buildLandmarks(world, scene) {
  let S = world.Solid(); const D = Math.PI / 180, main = S;
  /** Werkzeugkasten an einem Ort; Winkel in Grad gegen den Uhrzeigersinn ab Ost, wie auf der Karte. */
  const at = (x, n, deg = 0, dy = 0) => {
    const g = world.groundAt(x, -n) + dy, M = new THREE.Matrix4().makeRotationY(deg * D).setPosition(x, g, -n), nm = new THREE.Matrix3().getNormalMatrix(M);
    const add = (geo, col, kind = PLAIN, base = g) => {
      const q = geo.index ? geo.toNonIndexed() : geo, p = q.attributes.position, m = q.attributes.normal, v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M); S.p.push(v.x, v.y, v.z); v.fromBufferAttribute(m, i).applyMatrix3(nm).normalize(); S.n.push(v.x, v.y, v.z); S.c.push(...(typeof col === 'function' ? col(p.getX(i), p.getY(i), p.getZ(i)) : col), Math.abs(v.y) > .7 && kind !== PLAIN ? PLAIN : kind); S.a.push(base, 7); }
    };
    const k = {
      g, add,
      box: (w, h, d, x0 = 0, y0 = 0, z0 = 0, col = con, kind, r = 0) => add(new THREE.BoxGeometry(w, h, d).rotateY(r * D).translate(x0, y0 + h / 2, z0), col, kind),
      cyl: (r0, r1, h, y0, col = con, kind, seg = 32, x0 = 0, z0 = 0) => add(new THREE.CylinderGeometry(r1, r0, h, seg).translate(x0, y0 + h / 2, z0), col, kind),
      // Rundbau aus ebenen Feldern, damit der Fassaden-Shader Fenster setzen kann
      facets: (r, h, y0, col, kind, seg, x0 = 0, z0 = 0) => { const g = new THREE.CylinderGeometry(r, r, h, seg, 1, true).toNonIndexed(); g.computeVertexNormals(); add(g.translate(x0, y0 + h / 2, z0), col, kind); },
      dome: (r, h, y0, col, x0 = 0, z0 = 0, seg = 32) => add(new THREE.SphereGeometry(r, seg, 10, 0, 6.2832, 0, Math.PI / 2).scale(1, h / r, 1).translate(x0, y0, z0), col),
      // rot-weisse Antenne
      mast: (r0, r1, y0, y1, n) => { for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, y = y0 + (y1 - y0) * a; k.cyl(r0 + (r1 - r0) * a, r0 + (r1 - r0) * b, (y1 - y0) / n, y, i % 2 ? white : red, PLAIN, 10); } },
      gable: (w, h, d, y0, col, x0 = 0, z0 = 0) => { const s = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]); add(new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x0 - w / 2, y0, z0), col); },
      // Mansarddach: steiler Fuss, flacher First, an allen Seiten geneigt
      mansard: (w, d, y0, h, col, x0 = 0, z0 = 0) => { const s = Math.min(h * .3, d * .2), fr = (a, b, e, f, y, H) => { const g = new THREE.BoxGeometry(1, H, 1).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) > 0; p.setXYZ(i, p.getX(i) * (t ? e : a) + x0, t ? y + H : y, p.getZ(i) * (t ? f : b) + z0); } g.computeVertexNormals(); add(g, col); }; fr(w, d, w - 2 * s, d - 2 * s, y0, h * .6); fr(w - 2 * s, d - 2 * s, w - d * .8, .4, y0 + h * .6, h * .4); },
    };
    return k;
  };

  // Fernsehturm (1956): 216,6 m, Schaft 10,8 -> 5,1 m, Korb ab 136 m
  { const t = at(17, -1587); t.cyl(13, 13, 4, 0, con, OFFICE); let r = 5.4; for (const [y, q] of [[30, 4.2], [70, 3.3], [136, 2.55]]) { const y0 = { 30: 0, 70: 30, 136: 70 }[y]; t.cyl(r, q, y - y0, y0, con); r = q; }
    t.cyl(2.6, 6.6, 3, 135, alu); t.cyl(6.6, 7.5, 9, 138, glass, OFFICE); for (const y of [138, 141, 144, 147]) t.cyl(7.0 + (y - 138) * .1, 7.1 + (y - 138) * .1, .7, y - .2, alu); t.cyl(7.6, 7.6, 1.2, 147.2, alu); t.cyl(5.6, 5.6, 3, 148.4, con); t.cyl(6.1, 6.1, 1.1, 150.5, alu); t.cyl(4.6, 4.6, 2.6, 151.5, con); t.cyl(3, 2.6, 6, 154, con); t.mast(1.5, .35, 160, 216.6, 9); }
  // Fernmeldeturm Frauenkopf: 192,4 m
  { const t = at(1161, -711); t.cyl(4.6, 3, 142, 0, con); t.cyl(9, 21, 5, 28, con); t.cyl(21, 21, 5, 33, glass, OFFICE); for (const y of [45, 53, 61, 69]) t.cyl(12.6, 12.6, .8, y, con); t.mast(1.4, .4, 142, 192.4, 8); }
  // Funkturm im Neckartal
  { const t = at(2331, 375); t.cyl(4, 3, 70, 0, con); t.cyl(8, 8, 6, 62, alu, OFFICE); t.mast(1, .3, 70, 93, 5); }
  // Grabkapelle auf dem Wuerttemberg (Salucci, 1820-24): Rundbau mit Kuppel, drei Saeulenportiken und Apsis
  { const t = at(5782, 1352, 155); for (let i = 0; i < 4; i++) t.cyl(17.5 - i * 1.1, 17.5 - i * 1.1, .7, -1 + i * .7, [190, 178, 150], PLAIN, 48);
    t.cyl(10, 10, 12, 1.8, sand, PLAIN, 40); t.cyl(10.6, 10.6, .9, 13.4, sandD, PLAIN, 40); t.cyl(9.2, 9.2, 2.6, 14.2, sand, PLAIN, 40); t.cyl(9.6, 9.6, .5, 16.6, sandD, PLAIN, 40); t.dome(9.1, 6.2, 17, [122, 136, 128], 0, 0, 40); t.cyl(1.4, 1.2, 1.2, 22.8, sand, PLAIN, 12); t.box(.3, 3.4, .3, 0, 24, 0, gold); t.box(1.8, .3, .3, 0, 26, 0, gold);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, R = (x, z) => [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)]; const [bx, bz] = R(10, 0); t.box(k % 2 ? 11 : 6, 9, k % 2 ? 6 : 11, bx, 1.8, bz, sand);
      const [px, pz] = R(13, 0); t.box(k % 2 ? 11.6 : 6, 1.1, k % 2 ? 6 : 11.6, px, 9.6, pz, sandD); if (k === 2) { t.box(6, 7.8, 11, px, 1.8, pz, sand); }
      else for (const z of [-4.6, -1.6, 1.6, 4.6]) { const [cx, cz] = R(15, z); t.cyl(.55, .48, 7.9, 1.8, sand, PLAIN, 10, cx, cz); }
      const s = new THREE.Shape([new THREE.Vector2(-5.8, 0), new THREE.Vector2(5.8, 0), new THREE.Vector2(0, 2.5)]); t.add(new THREE.ExtrudeGeometry(s, { depth: 7, bevelEnabled: false }).rotateY(Math.PI / 2).translate(9, 10.7, 0).rotateY(-a), sandD); } }
  // Mercedes-Benz Museum: dreieckig gerundete Doppelhelix, 47,5 m
  { const t = at(3222, 2025, 142), P = 72, rad = (a, y) => 36 * (1 + .10 * Math.cos(3 * a)) * (.93 + .07 * Math.sin(y / 47.5 * 3)); const ring = (y0, y1, col, kind, k = 1) => { const g = new THREE.CylinderGeometry(1, 1, 1, P, 1, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), tilt = 2.2 * Math.sin(1.5 * a + y0 * .13), y = Math.min(47, Math.max(0, (p.getY(i) > 0 ? y1 : y0) + tilt)), r = rad(a, y) * k; p.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r); } g.computeVertexNormals(); t.add(g, col, kind); };
    for (let y = 0; y < 46; y += 7.8) { ring(y, y + 4.9, [186, 192, 196], PLAIN, 1.02); ring(y + 4.9, y + 7.8, [44, 54, 62], OFFICE, .985); }
    t.cyl(33, 33, .6, 46, [150, 152, 154], PLAIN, 48); t.cyl(7, 7, 2.5, 46, glass, PLAIN, 24); t.box(110, 5, 90, 0, -4.4, 0, [176, 172, 164]); }
  // MHPArena (Neckarstadion): Membrandach als Speichenrad
  { const t = at(3086, 2478, 141), P = 96, el = (g, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) f(p, i); g.computeVertexNormals(); return g; };
    const band = (r0, r1, y0, y1, col, wave = 0) => t.add(el(new THREE.CylinderGeometry(1, 1, 1, P, 1, true), (p, i) => { const a = Math.atan2(p.getZ(i), p.getX(i)), top = p.getY(i) > 0, r = top ? r1 : r0, c = Math.cos(a), s = Math.sin(a), e = .62, X = Math.sign(c) * Math.abs(c) ** e, Z = Math.sign(s) * Math.abs(s) ** e; p.setXYZ(i, X * r[0], (top ? y1 : y0) + (wave && !top ? wave * Math.abs(Math.sin(a * 24)) : 0), Z * r[1]); }), col);
    t.box(116, .5, 78, 0, .2, 0, [74, 132, 52]); for (const [w, d, x, z] of [[105, .5, 0, 34], [105, .5, 0, -34], [.5, 68, 52.5, 0], [.5, 68, -52.5, 0], [.5, 68, 0, 0]]) t.box(w, .1, d, x, .7, z, white);
    band([60, 41], [96, 74], .5, 15, [186, 36, 40]); band([98, 76], [124, 100], 17, 33, [176, 172, 170]); band([126, 102], [130, 106], 0, 37.6, [150, 154, 158]); band([126, 103], [130, 107], 37.4, 38.2, white);
    band([64, 46], [130, 107], 33, 38, [236, 238, 240]); band([63, 45], [64, 46], 30, 33, [200, 206, 210]); }
  // Gaskessel Gaisburg: 102,5 m, 67 m Durchmesser
  { const t = at(2177, 2034); t.cyl(33.5, 33.5, 92, 0, [178, 186, 186], PLAIN, 48); for (let y = 11; y < 92; y += 11.5) t.cyl(34.3, 34.3, .7, y, [140, 148, 150], PLAIN, 48); for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832; t.box(.8, 92, .8, Math.cos(a) * 33.8, 0, Math.sin(a) * 33.8, [148, 156, 158]); } t.dome(33.5, 8, 92, [160, 168, 168], 0, 0, 48); t.cyl(4, 4, 3, 99.4, steel); }
  // Killesbergturm: Seilnetzturm mit vier Plattformen
  { const t = at(-1386, 3912); t.cyl(.5, .4, 40.4, 0, steel, PLAIN, 10); [8, 16, 24, 31].forEach((y, i) => t.cyl(5.4 - i * .9, 5.4 - i * .9, .4, y, alu, PLAIN, 24)); for (let i = 0; i < 24; i++) for (const s of [1, -1]) { const a = i / 24 * 6.2832, b = a + s * 1.0, A = new THREE.Vector3(Math.cos(a) * 8, 0, Math.sin(a) * 8), B = new THREE.Vector3(Math.cos(b) * 1.2, 35, Math.sin(b) * 1.2), g = new THREE.CylinderGeometry(.06, .06, A.distanceTo(B), 4).rotateX(Math.PI / 2); g.lookAt(B.clone().sub(A)); t.add(g.translate(...A.clone().add(B).multiplyScalar(.5)), steel); } }
  // Kunstmuseum: Glaswuerfel um einen Steinkern
  { const t = at(-916, 918, 149); t.box(29, 26, 29, 0, 0, 0, [128, 146, 156], OFFICE); t.box(25, .5, 25, 0, 26, 0, [186, 190, 192]); for (let i = -14.5; i <= 14.6; i += 4.14) for (const s of [-1, 1]) { t.box(.25, 26, .25, i, 0, s * 14.7, white); t.box(.25, 26, .25, s * 14.7, 0, i, white); } }
  // Stadtbibliothek: Wuerfel 45 x 45 x 40 m
  { const t = at(-511, 2236, 177); t.box(44, 40, 44, 0, 0, 0, [214, 216, 214]); for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) for (let k = 0; k < 4; k++) { const u = -19.5 + c * 4.88, g = new THREE.BoxGeometry(3.1, 2.9, .3).translate(u, 2.2 + r * 4.3, 22.1).rotateY(k * Math.PI / 2); t.add(g, [96, 124, 140], OFFICE); } t.box(34, .6, 34, 0, 40, 0, [150, 176, 186]); }
  // Porsche Museum: schwebender weisser Koerper auf drei Kernen
  { const t = at(-2764, 7129, 173); t.box(130, 6, 52, 0, 0, 0, [120, 124, 128], OFFICE); for (const x of [-42, 4, 44]) t.box(13, 12, 14, x, 4, 0, [90, 94, 98]); const s = new THREE.Shape([[-72, 14], [-58, 10], [52, 10], [74, 16], [70, 27], [-40, 28], [-74, 22]].map(q => new THREE.Vector2(...q))); t.add(new THREE.ExtrudeGeometry(s, { depth: 60, bevelEnabled: false }).translate(0, 0, -30), [238, 240, 240]); t.box(.6, 8, 48, 72.6, 17.5, 0, glass, OFFICE); }
  // Kraftwerk Muenster: 180-m-Kamin
  { const t = at(2173, 5043); t.cyl(7, 4.2, 156, 0, [190, 186, 178]); t.mast(4.2, 3.9, 156, 180, 4); }
  // SLT 107 Schwabenlandtower, Fellbach
  { const t = at(6749, 5152, 102); t.box(28, 107, 21, 0, 0, 0, [226, 226, 222], FLAT); for (let y = 6; y < 106; y += 3.1) t.box(30.4, .35, 23.4, Math.sin(y * .13) * .8, y, Math.cos(y * .13) * .8, white); }
  // Stiftskirche: zwei ungleiche Tuerme
  { const t = at(-887, 738, 43); t.box(56, 14, 26, 3, 0, 0, sand); t.gable(56, 13, 27, 14, [122, 72, 54], 3); t.box(11, 46, 11, -20, 0, 5, sand); t.cyl(5.6, 5.2, 11, 46, sand, PLAIN, 8, -20, 5); t.cyl(5.6, .2, 5, 57, slate, PLAIN, 8, -20, 5); t.box(8, 34, 8, 25, 0, 11, sand); t.cyl(5.7, .2, 16, 34, slate, PLAIN, 4, 25, 11);
    const gl = [62, 66, 78], lt = [212, 192, 150], bogen = (x, y, z, w, h, r = 0) => { const q = r * D, g = new THREE.BoxGeometry(w, h, .4).translate(0, h / 2, 0), c = new THREE.CylinderGeometry(w / 2, w / 2, .4, 12).rotateX(Math.PI / 2).scale(1, 1.5, 1).translate(0, h, 0); for (const o of [g, c]) t.add(o.rotateY(q).translate(x, y, z), gl); };      // Spitzbogenfenster
    for (let i = 0; i < 7; i++) for (const g of [-1, 1]) { const x = -11 + i * 5.6; if (g < 0 || x < 19) bogen(x, 2.4, g * 13.1, 2.2, 7.4); t.box(1.1, 11.5, 1.6, x - 2.8, 0, g * 13.6, lt); t.box(1.2, .6, 1.2, x - 2.8, 11.5, g * 13.4, slate); }
    t.box(57, .6, 27, 3, 13.6, 0, lt); for (const y of [13, 27, 38, 45.6]) t.box(11.8, .7, 11.8, -20, y, 5, lt); for (const y of [12, 23, 33.6]) t.box(8.7, .6, 8.7, 25, y, 11, lt);
    for (const g of [-1, 1]) { for (const u of [-2.2, 2.2]) { bogen(-20 + u, 30, 5 + g * 5.4, 1.6, 4.6); bogen(-20 + g * 5.4, 30, 5 + u, 1.6, 4.6, 90); } bogen(-20, 17, 5 + g * 5.4, 1.5, 6); bogen(-20 + g * 5.4, 17, 5, 1.5, 6, 90); bogen(25, 25.5, 11 + g * 3.9, 2, 4.4); bogen(25 + g * 3.9, 25.5, 11, 2, 4.4, 90);
      t.add(new THREE.CylinderGeometry(1.9, 1.9, .3, 24).rotateX(Math.PI / 2).translate(-20, 41.8, 5 + g * 5.5), white); t.add(new THREE.CylinderGeometry(1.9, 1.9, .3, 24).rotateZ(Math.PI / 2).translate(-20 + g * 5.5, 41.8, 5), white); }
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; bogen(-20 + Math.sin(a) * 5, 48, 5 + Math.cos(a) * 5, 1.5, 4.4, a / D); } t.cyl(6, 6, .5, 56.6, lt, PLAIN, 8, -20, 5); t.cyl(.15, .1, 3, 61.8, gold, PLAIN, 6, -20, 5); t.cyl(.15, .1, 2.6, 49.8, gold, PLAIN, 6, 25, 11); }
  // Hauptbahnhof: Mercedes-Stern auf dem Turm, Platz mit Lichtaugen ueber der Tiefbahnsteighalle
  { const t = at(-533, 1481, 59, 56); t.cyl(.3, .3, 6, 0, steel, PLAIN, 8); t.add(new THREE.TorusGeometry(3.4, .22, 8, 40).translate(0, 8.5, 0), white); for (let i = 0; i < 3; i++) t.add(new THREE.CylinderGeometry(.1, .4, 3.4, 6).translate(0, 1.7, 0).rotateZ(i * 2.0944).translate(0, 8.5, 0), white); }
  { const t = at(-521, 1666, 149); t.box(158, 1.6, 88, 0, 0, 0, [204, 198, 186]); const hall = (n, m, x0, z0) => { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x = x0 + (i - (n - 1) / 2) * 21, z = z0 + (j - (m - 1) / 2) * 21; t.cyl(6.6, 6, 1.4, 1.5, white, PLAIN, 24, x, z); t.add(new THREE.SphereGeometry(5.8, 20, 8, 0, 6.2832, 0, 1.3).scale(1, .62, 1).rotateZ(.22).translate(x, 2.4, z), [126, 156, 170], OFFICE); } }; hall(7, 4, 0, 0); }
  // Schlossplatz: Jubilaeumssaeule mit Concordia
  { const t = at(-747, 947); t.box(7, 4.5, 7, 0, 0, 0, [170, 160, 150], PLAIN, 24); t.cyl(1.3, 1.05, 19, 4.5, [190, 172, 160], PLAIN, 16); t.box(3, 1, 3, 0, 23.5, 0, sandD); t.cyl(.7, .3, 4.8, 24.5, [92, 120, 104], PLAIN, 8); }
  // Schloss Solitude: Kuppel, Neues Schloss: Mitteltrakt mit Kuppel
  { const t = at(-7765, 1855, 147); t.cyl(10.5, 10.5, 5, 9, [244, 238, 220], FLAT); t.dome(10.8, 8, 14, green); t.cyl(1, .6, 3, 21.6, gold); }
  // Neues Schloss: ueberhoehter Mittelbau zum Ehrenhof mit Balustradenfiguren
  { const t = at(-590, 882, 69), w = [232, 222, 194]; t.box(27, 21, 37, 0, 0, 0, w, PALACE); t.box(28.4, 1, 38.4, 0, 21, 0, white); t.cyl(20, 13, 6, 22, [112, 116, 112], PLAIN, 4); t.dome(6.5, 5, 28, [104, 124, 116]); t.cyl(.8, .3, 3, 32.8, gold, PLAIN, 8);
    for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) t.cyl(.42, .22, 2.6, 22, white, PLAIN, 6, i * 4.2, s * 18.4); for (let i = 0; i < 6; i++) t.cyl(.7, .6, 14, 4, white, PLAIN, 10, -10 + i * 4, -19.3), t.cyl(.7, .6, 14, 4, white, PLAIN, 10, -10 + i * 4, 19.3);
    for (const [x, n, q] of [[-600, 961, 157], [-692, 866, 157], [-650, 975, 157], [-705, 852, 157]]) { const f = at(x, n, q); f.box(2, 2.4, 2, 0, 18, 0, white); f.cyl(.5, .2, 2.4, 20.4, white, PLAIN, 6); } }
  // Altes Schloss: vier Fluegel um den Arkadenhof, runde Ecktuerme mit Kegeldach
  { const st = [212, 186, 142], ro = [150, 76, 52], P = [[-807, 763], [-768, 741], [-747, 781], [-781, 809]], hh = [17, 15, 21, 15];
    P.forEach((a, i) => { const b = P[(i + 1) % 4], dx = b[0] - a[0], dn = b[1] - a[1], L = Math.hypot(dx, dn) + 13, t = at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(dn, dx) / D); t.box(L, hh[i], 14, 0, 0, 0, st, PALACE); t.gable(L + .6, 9, 15.4, hh[i], ro); for (const s of [-1, 1]) { t.box(5, 5, 3, s * L * .22, hh[i] + 1, 5.4, st); t.box(5, 5, 3, s * L * .22, hh[i] + 1, -5.4, st); }
      const side = 7.15; for (let k = 0; k < 9; k++) for (const s of [1, -1]) t.box(2.2, 3, .3, -14 + k * 3.5, 1, s * side, [96, 82, 68]); });
    for (const [x, n, r, h] of [[-764, 730, 8, 21], [-736, 781, 7.6, 21], [-819, 762, 5.8, 21], [-781, 822, 5, 17]]) { const t = at(x, n); t.cyl(r, r, h, 0, st, PLAIN, 28); t.cyl(r + .5, r + .5, .8, h - .4, [182, 156, 116], PLAIN, 28); t.cyl(r + .7, .1, r * 1.15, h + .4, ro, PLAIN, 28); for (let k = 0; k < 10; k++) for (const y of [5, 10, 15]) { const a = k / 10 * 6.283; t.box(1, 1.7, 1, Math.cos(a) * (r - .35), y, Math.sin(a) * (r - .35), [62, 62, 64], PLAIN, -a / D); } } }
  // Rathausturm: heller Stein, Uhr und Haube
  { const t = at(-886, 555, 133); t.box(10, 60, 9, 0, 0, 0, [214, 204, 184]); for (const s of [-1, 1]) t.box(1.4, 38, .3, s * 2.2, 6, 0, [92, 100, 106]), t.box(1.2, 38, 9.4, s * 2.2, 6, 0, [92, 100, 106]); t.box(8, 3, 7, 0, 60, 0, [170, 180, 176], OFFICE); }
  { const t = at(-886, 555, 133, 61); t.cyl(4, 1.5, 4, 2, green, PLAIN, 4); for (let k = 0; k < 4; k++) t.add(new THREE.CylinderGeometry(2.4, 2.4, .3, 24).rotateX(Math.PI / 2).translate(0, -8, k % 2 ? 5.05 : 4.6).rotateY(k * Math.PI / 2), white); }
  // Residenzschloss Ludwigsburg (1704-33): Neuer Hauptbau im Sueden, Alter Hauptbau im Norden, dazwischen Galerien, Seitenfluegel und zwei Kapellen
  S = world.Solid();
  { const oc = [226, 198, 138], tr = [238, 230, 210], ro = [136, 80, 60], dk = [58, 62, 66], st = [206, 194, 168];
    // Fluegel: Putzfassade mit Gesims, Mansarddach, Gauben auf beiden Laengsseiten, Kamine; blind = Seite (+1 / -1) ohne Gauben
    const wing = (x, n, deg, L, d, h, r, o = {}) => { const t = at(x, n, deg), k = Math.max(1, Math.round((L - 5) / 6.6)), s = Math.min(r * .3, (d + .6) * .2);
      t.box(L, h + 3, d, 0, -3, 0, oc, PALACE); t.box(L + .5, 1.1, d + .5, 0, -.2, 0, st); t.box(L + .7, .4, d + .7, 0, h - .5, 0, tr); t.box(L + 1.3, .5, d + 1.3, 0, h, 0, tr); t.mansard(L + .6, d + .6, h + .5, r, ro);
      for (const X of [-1, 1]) for (const Z of [-1, 1]) t.box(.9, h, .9, X * (L / 2 - .25), 0, Z * (d / 2 - .25), tr);
      if (r > 3.5) for (const g of [1, -1]) if (o.blind !== g) for (let i = 0; i < k; i++) { const u = (i - (k - 1) / 2) * 6.6, z = g * (d / 2 - s * .35), y = h + .5 + r * .16, hh = r * .3; t.box(1.7, hh, 1.8, u, y, z - g * .5, tr); t.box(1.05, hh - .5, .2, u, y + .25, z + g * .45, dk); t.box(2.1, .25, 2.3, u, y + hh, z - g * .4, ro); }
      for (let i = 0; i < Math.floor(L / 19); i++) { const u = (i - (Math.floor(L / 19) - 1) / 2) * 19 + 4; t.box(1.9, 2.6, 1, u, h + r - .9, (i % 2 ? 1 : -1) * d * .12, [176, 150, 122]); t.box(2.2, .3, 1.3, u, h + r + 1.7, (i % 2 ? 1 : -1) * d * .12, st); } return t; };
    const urn = (t, x, y, z) => { t.box(.8, .8, .8, x, y, z, tr); t.cyl(.25, .5, .7, y + .8, tr, PLAIN, 8, x, z); t.dome(.5, .6, y + 1.5, tr, x, z, 8); };
    const balustrade = (t, x0, x1, y, z) => { const L = x1 - x0; t.box(L, .25, .45, (x0 + x1) / 2, y, z, tr); t.box(L, .2, .5, (x0 + x1) / 2, y + 1.1, z, tr); for (let x = x0; x <= x1 + .01; x += L / Math.round(L / .9)) t.box(.22, .9, .22, x, y + .25, z, tr); };
    const portal = (t, z, w, g) => { for (let i = 0; i < 4; i++) t.cyl(.55, .48, 7.6, 1, tr, PLAIN, 12, (i - 1.5) * w / 3, z + g * 1.6); t.box(w + 2, 1, 3.4, 0, 0, z + g * 1.2, st); t.box(w + 2, 1, 3, 0, 8.6, z + g * 1.1, tr); balustrade(t, -w / 2 - .8, w / 2 + .8, 9.6, z + g * 2.4); for (let i = -1; i <= 1; i++) { t.box(2.1, 4.6, .3, i * w / 3, 1, z + g * .1, dk); t.add(new THREE.CylinderGeometry(1.05, 1.05, .3, 16).rotateX(Math.PI / 2).translate(i * w / 3, 5.6, z + g * .1), dk); } };
    const pediment = (t, w, h, y, z, g) => { const f = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]); t.add(new THREE.ExtrudeGeometry(f, { depth: 1.6, bevelEnabled: false }).translate(0, y, z - .8), tr); f.getPoints(); t.add(new THREE.CylinderGeometry(h * .26, h * .26, .3, 20).rotateX(Math.PI / 2).translate(0, y + h * .38, z + g * .95), gold); };
    // Neuer Hauptbau mit Gartenrisalit
    wing(405, 14376, 2, 116, 24, 17, 8); wing(339, 14375, 2, 19, 30, 18, 9); wing(470.5, 14379, 2, 20, 29, 18, 9);
    { const t = wing(405, 14375, 2, 38, 29, 20, 10); t.facets(10.5, 23, -2, oc, PALACE, 18, 0, 10); t.cyl(11, 11.2, .8, 20.6, tr, PLAIN, 36, 0, 10); t.cyl(10.9, 10.9, .5, 9.6, tr, PLAIN, 36, 0, 10); t.dome(10.6, 5.5, 21.4, ro, 0, 10); for (let i = 0; i < 9; i++) { const a = (i + .5) / 9 * Math.PI; urn(t, Math.cos(a) * 10.4, 21.4, 10 + Math.sin(a) * 10.4); }
      portal(t, -14.5, 13, -1); pediment(t, 17, 5, 20.5, -14.6, -1); for (const x of [-15, -9.5, 9.5, 15]) urn(t, x, 20.5, -14.6); for (let i = 0; i < 5; i++) t.box(16 - i * 1.4, .3, 2.6 - i * .5, 0, -1.2 + i * .3, 22 - i * .3, st); }
    // Galerien zum Hof mit Arkaden und Dachbalustrade
    for (const [x, n, d, g] of [[363.5, 14425, 9.5, 1], [441.5, 14426, 9, -1]]) { const t = wing(x, n, 92.4, 74, d, 10, 3.4); for (let i = 0; i < 14; i++) { const u = -33.8 + i * 5.2, z = g * (d / 2 + .05); t.box(2.6, 3.2, .25, u, .3, z, dk); t.add(new THREE.CylinderGeometry(1.3, 1.3, .25, 18).rotateX(Math.PI / 2).translate(u, 3.5, z), dk); t.box(.7, 9.6, .5, u + 2.6, 0, z, tr); } for (const q of [1, -1]) balustrade(t, -36, 36, 10.5, q * (d / 2 + .1)); }
    // Seitenfluegel: Ordensbau und Riesenbau
    { const t = wing(361.5, 14503, 90.5, 84, 17, 15, 7); pediment(t, 15, 4, 15.5, 8.9, 1); portal(t, 8.5, 9, 1); } { const t = wing(437, 14506, 92, 88, 16, 15, 7); pediment(t, 15, 4, 15.5, -8.4, -1); portal(t, -8, 9, -1); }
    // Alter Hauptbau mit Belvedere und Uhr
    { const t = wing(397, 14558, 3.5, 58, 24, 20, 9); portal(t, 12, 12, 1); pediment(t, 16, 4.6, 20.5, 12.3, 1); t.box(12, 6, 9, 0, 28, 0, oc, PALACE); t.box(13, .6, 10, 0, 34, 0, tr); t.mansard(12.4, 9.4, 34.6, 4, ro); t.cyl(1.5, 1.5, 2.6, 38, tr, PLAIN, 8); t.dome(1.8, 1.8, 40.6, green, 0, 0, 12); t.cyl(.14, .06, 2.6, 42.3, gold, PLAIN, 6); t.add(new THREE.CylinderGeometry(1.5, 1.5, .3, 24).rotateX(Math.PI / 2).translate(0, 31.4, 4.7), white); for (const x of [-6.2, 6.2]) for (const z of [-4.6, 4.6]) urn(t, x, 34.6, z); }
    wing(342, 14543, 4, 13, 14, 14, 6); wing(451, 14554.5, 5, 15, 14, 14, 6); wing(357, 14545, 4, 20, 6, 9, 3); wing(436, 14552, 4, 18, 8, 9, 3); wing(334, 14467, 91, 33, 19, 13, 7); wing(349, 14461, 2, 14, 6, 9, 3); wing(451, 14465.5, 0, 16, 7, 9, 3);
    // Ordenskapelle und Schlosskapelle: Kuppelrund mit Laterne
    for (const [x, n, X, N, L] of [[342, 14505, 338, 14504.5, 28], [459, 14511, 462, 14511, 35]]) { wing(X, N, 0, L, 14, 13, 5); const t = at(x, n); t.facets(12, 18, -3, oc, PALACE, 20); t.cyl(12.6, 12.9, .8, 15, tr, PLAIN, 40); t.dome(12.2, 7.6, 15.8, ro, 0, 0, 40); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .4; t.box(1.8, 1.8, 1.4, Math.cos(a) * 9.6, 18.4, Math.sin(a) * 9.6, tr, PLAIN, -a / D + 90); } t.cyl(2.3, 2.3, 3.4, 23, tr, PLAIN, 8); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; t.box(.9, 2.2, .3, Math.cos(a) * 2.2, 23.6, Math.sin(a) * 2.2, dk, PLAIN, -a / D + 90); } t.dome(2.7, 2.6, 26.4, green, 0, 0, 16); t.cyl(.12, .12, 2.4, 28.9, gold, PLAIN, 6); t.box(1, .16, .16, 0, 30.4, 0, gold); }
    // Schlosshof: Brunnen und Schilderhaeuser
    { const t = at(400, 14470); t.cyl(6, 6, .9, 0, st, PLAIN, 8); t.cyl(5.4, 5.4, .3, .75, [92, 122, 132], PLAIN, 8); t.cyl(.9, .6, 2.6, .5, st, PLAIN, 12); t.cyl(2, 2.2, .4, 3, st, PLAIN, 16); t.cyl(.35, .3, 2, 3.4, st, PLAIN, 10); t.dome(.5, .7, 5.3, gold, 0, 0, 8); for (const x of [-9, 9]) for (const z of [-9, 9]) { t.cyl(.9, .7, .8, 0, st, PLAIN, 10, x, z); t.dome(.9, 1.1, .8, [76, 104, 58], x, z, 10); } } }
  // Seeschloss Monrepos: ovaler Mittelbau zum See, Walmdach
  { const t = at(-1545, 16632, -49), oc = [230, 208, 160], tr = [240, 234, 218], ro = [118, 80, 66]; t.box(37, 14, 21, 0, -4, 0, oc, PALACE); t.box(38, .6, 22, 0, 10, 0, tr); t.mansard(37.4, 21.4, 10.6, 5, ro); t.facets(9, 15, -4, oc, PALACE, 16, 0, 9); t.cyl(9.5, 9.6, .7, 11, tr, PLAIN, 32, 0, 9); t.dome(9.2, 6, 11.7, ro, 0, 9); t.cyl(1.4, 1.2, 2, 17.2, tr, PLAIN, 10, 0, 9); t.box(48, 4, 30, 0, -7.6, 1, [190, 178, 152]); }
  { const m = S.mesh(world.lmMat); m.geometry.computeBoundingSphere(); scene.add(m); S = main; }
  // Start- und Landebahnbefeuerung, Tower EDDS
  { const t = at(1180, -8720); t.cyl(4, 3, 34, 0, con); t.cyl(4, 7, 4, 34, con); t.cyl(7, 7.6, 4, 38, glass, OFFICE, 12); t.cyl(8, 8, 1, 42, white, PLAIN, 12); t.mast(.3, .1, 43, 50, 4); }

  const m = S.mesh(world.lmMat); m.frustumCulled = false; scene.add(m);
  return { at, begin: () => { S = world.Solid(); }, end: () => S.mesh(world.lmMat) };
}

/** Weihnachtsmarkt auf Marktplatz, Schillerplatz, Karlsplatz und Schlossplatz samt Lichterketten auf der Koenigstrasse. */
export function buildXmas(world, kit) {
  const G = new THREE.Group(), pos = [], col = [], lamp = (x, y, z, c, s = 1) => { pos.push(x, y, z, s); col.push(...c); }, warm = [1, .66, .28], R = (() => { let s = 7; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
  kit.begin(); const D = Math.PI / 180;
  const stalls = (x, n, deg, nx, nz, dx, dz) => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const u = (i - (nx - 1) / 2) * dx, v = (j - (nz - 1) / 2) * dz, X = x + u * Math.cos(deg * D) - v * Math.sin(deg * D), N = n + u * Math.sin(deg * D) + v * Math.cos(deg * D), t = kit.at(X, N, deg); t.box(4, 2.6, 2.8, 0, 0, 0, [128, 84, 50]); t.gable(4.6, 1.5, 3.6, 2.6, [120, 60, 44]); for (let k = 0; k < 6; k++) lamp(X + (R() - .5) * 5, t.g + 2.8 + R() * 1.2, -N + (R() - .5) * 4, warm); } };
  const tree = (x, n, h) => { const t = kit.at(x, n); for (let i = 0; i < 6; i++) t.cyl(h * .24 * (1 - i / 6.4), h * .04 * (6 - i) / 6, h * .28, h * (.06 + i * .14), [34, 74, 42], 64, 14); for (let i = 0; i < 170; i++) { const f = R(), a = i * 2.4, r = h * .24 * (1 - f) + .3; lamp(x + Math.cos(a) * r, t.g + h * (.1 + f * .88), -n + Math.sin(a) * r, i % 5 ? warm : [1, .25, .2], .8); } lamp(x, t.g + h * 1.04, -n, [1, .9, .55], 5); };
  stalls(-852, 592, 43, 7, 3, 7, 9); stalls(-838, 800, 43, 5, 3, 7, 9); stalls(-705, 735, 52, 7, 4, 7, 9); stalls(-722, 900, 66, 9, 2, 8, 10); stalls(-880, 660, 60, 2, 6, 14, 7);
  tree(402, 14512, 20);      // Schlosshof Ludwigsburg
  tree(-790, 970, 27); tree(-862, 580, 22); tree(-833, 790, 17);
  // Koenigstrasse vom Bahnhof bis zur Rotebuehlstrasse
  const K = [[-622, 1330], [-800, 990], [-905, 830], [-1130, 520]]; for (let i = 0; i + 1 < K.length; i++) { const [a, b] = [K[i], K[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, nn = (b[0] - a[0]) / L; for (let d = 0; d < L; d += 22) for (let k = -5; k <= 5; k++) { const x = a[0] + (b[0] - a[0]) * d / L + nx * k * 1.6, n = a[1] + (b[1] - a[1]) * d / L + nn * k * 1.6; lamp(x, world.groundAt(x, -n) + 11 - 2.5 * Math.cos(k * .3), -n, warm); } }
  { const g = world.groundAt(17, 1587); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; lamp(17 + Math.cos(a) * 8, g + 148, 1587 + Math.sin(a) * 8, i % 4 ? warm : [1, .3, .2], 2.2); } }
  G.add(kit.end());
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Float32Array(pos), 4), 3, 0)); g.setAttribute('s', new THREE.InterleavedBufferAttribute(g.attributes.position.data, 1, 3)); g.setAttribute('c', new THREE.Float32BufferAttribute(col, 3));
  const lights = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: world.U, vertexShader: 'attribute float s; attribute vec3 c; varying vec3 vC; uniform float uTime, uNight; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); float z = -m.z, p = 1100. * s / z; vC = c * (.75 + .25 * sin(uTime * 3. + position.x * 5.)) * (.35 + uNight) * clamp(p, .12, 1.); gl_PointSize = clamp(p, 2., 34.); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec3 vC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vC * (exp(-r * r * 5.) + .8 * smoothstep(.35, .1, r)) * step(r, 1.), 1.); }' })); lights.frustumCulled = false; G.add(lights);
  // Schneefall: Flocken in einem Wuerfel, der mit der Kamera wandert
  const n = 2600, f = new Float32Array(n * 3).map(() => Math.random()), sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(f, 3));
  const snow = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: world.U, vertexShader: 'uniform float uTime; varying float A; void main(){ vec3 B = vec3(90.), p = position * B; p.y -= uTime * (2.2 + position.x); p.x += sin(uTime * .8 + position.z * 40.) * 1.2; p = mod(p - cameraPosition, B) - B * .5 + cameraPosition; vec4 m = viewMatrix * vec4(p, 1.); A = smoothstep(45., 20., -m.z) * smoothstep(1., 5., -m.z); gl_PointSize = clamp(75. / -m.z, 1.5, 7.); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying float A; uniform float uNight; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(mix(.95, .62, uNight)), A * smoothstep(1., .3, r) * .75); }' })); snow.frustumCulled = false; G.add(snow);
  G.visible = false; return G;
}

// Ziele: Name, Lage, Hoehe des Schildes ueber Grund, Startentfernung, Blickrichtung (Grad, 0 = Nord), Hoehe ueber Grund, kurzer Text
export const SIGHTS = [
  ['Schlossplatz & Innenstadt', -685, 932, 45, 1900, 35, 330, 'Neues Schloss, Königsbau und Kunstmuseum im Talkessel'],
  ['Altes Schloss & Stiftskirche', -815, 760, 35, 900, 95, 170, 'Renaissancehof, Schillerplatz und die zwei ungleichen Kirchtürme'],
  ['Rathaus & Marktplatz', -886, 555, 75, 800, 40, 170, 'Rathausturm mit Uhr, dahinter Süden und Karlshöhe'],
  ['Feuerbach', -2350, 4350, 60, 1900, 175, 330, 'Stadtbezirk im Feuerbachtal zwischen Killesberg und Lemberg'],
  ['Fernsehturm', 17, -1587, 225, 850, 345, 190, '1956, 216,6 m – der erste Fernsehturm aus Stahlbeton'],
  ['Grabkapelle Württemberg', 5782, 1352, 35, 750, 235, 75, 'Rotenberg über Untertürkheim, 1820–24 für Königin Katharina'],
  ['Hauptbahnhof', -533, 1481, 75, 1300, 60, 260, 'Bonatzbau mit Turm, dahinter die Lichtaugen des neuen Bahnhofs'],
  ['MHPArena & Wasen', 3086, 2478, 50, 1500, 130, 260, 'Neckarstadion, Mercedes-Benz Museum und Cannstatter Wasen'],
  ['Mercedes-Benz Museum', 3222, 2025, 60, 900, 320, 170, 'Doppelhelix von UNStudio, 2006'],
  ['Birkenkopf', -4298, -528, 25, 1500, 50, 210, 'Monte Scherbelino, 511 m: Trümmerberg mit Blick in den Kessel'],
  ['Killesbergturm', -1386, 3912, 50, 1100, 200, 160, 'Seilnetzturm im Höhenpark'],
  ['Gaskessel Gaisburg', 2177, 2034, 110, 1300, 300, 200, '102,5 m hoch, Landmarke im Neckartal'],
  ['Schloss Solitude', -7779, 1835, 40, 1300, 20, 200, 'Rokoko-Lustschloss über dem Langen Feld'],
  ['Max-Eyth-See', 1803, 7154, 20, 1500, 190, 260, 'Neckarschleife mit Steillagen-Weinbergen bei Hofen'],
  ['Schwabenlandtower', 6749, 5152, 115, 1400, 60, 200, 'Fellbach, 107 m – Kappelberg dahinter'],
  ['Schloss Hohenheim', 1767, -6404, 35, 1300, 10, 220, 'Universität und Gärten auf den Fildern'],
  ['Flughafen & Messe', 200, -8800, 40, 2300, 200, 330, 'EDDS mit Blick zur Schwäbischen Alb'],
  ['Residenzschloss Ludwigsburg', 400, 14460, 50, 650, 200, 150, 'Barockschloss von 1704–33 mit den Gärten des Blühenden Barock'],
  ['Porsche Museum', -2764, 7129, 45, 1200, 150, 200, 'Zuffenhausen'],
  ['Fernmeldeturm Frauenkopf', 1161, -711, 200, 1200, 120, 180, '192 m, der „kleine Bruder“ des Fernsehturms'],
];
