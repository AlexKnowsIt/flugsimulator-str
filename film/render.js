// node film/render.js <Zielordner> <w> <h> <fps> <von s> <bis s> [Schrittweite in Bildern]   (Webserver im Repo auf Port 8123)
const { chromium } = require('playwright'), fs = require('fs');
(async () => {
  const [out, w, h, fps, a, b, step = 1] = process.argv.slice(2).map((x, i) => i ? +x : x); fs.mkdirSync(out, { recursive: true });
  const br = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await br.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', e => { console.log('FEHLER', e.message); process.exit(1); }); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 600)));
  await p.goto(`http://localhost:8123/film/index.html?w=${w}&h=${h}`); await p.waitForFunction(() => window.film, null, { timeout: 90000 });
  const cuts = await p.evaluate(() => film.SHOTS.map(s => [s.a, s.b])); let shot = -1, t0 = Date.now(), n = 0;
  for (let f = Math.round(a * fps); f < Math.round(b * fps); f += step) {
    const file = `${out}/${String(f).padStart(5, '0')}.png`, T = f / fps, k = cuts.findIndex(c => T < c[1] - 1e-6); if (fs.existsSync(file)) continue;
    if (k !== shot) { shot = k; const [x, y] = cuts[k]; for (const u of [.999, .5, 0]) await p.evaluate(t => film.warm(t), x + (y - x) * u); }
    const d = await p.evaluate(t => { film.draw(t); return document.getElementById('c').toDataURL('image/png'); }, T); fs.writeFileSync(file + '.teil', Buffer.from(d.slice(22), 'base64')); fs.renameSync(file + '.teil', file); n++;
  }
  console.log(out, n, 'Bilder', ((Date.now() - t0) / Math.max(n, 1) / 1000).toFixed(2), 's/Bild'); await br.close();
})();
