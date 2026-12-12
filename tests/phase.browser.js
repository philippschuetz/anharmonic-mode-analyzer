// Phase view for print: arrows agree with the marks, family scope + zero chips, pinned anchor,
// print colours, key strip under the PNG, ±CSV, text-size control, GIF path, session fields.
const L = require('./lib'); const { chromium } = L.playwright();
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const T = []; const errs = []; const ok = (n, c, e) => T.push((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(e)));
function pngInfo(buf) {          // IHDR + alpha of pixel (0,0) via row 0 (prior row is zero)
  let off = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (off < buf.length) { const len = buf.readUInt32BE(off), type = buf.toString('ascii', off + 4, off + 8), d = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); ct = d[9]; } if (type === 'IDAT') idat.push(d); if (type === 'IEND') break; off += 12 + len; }
  const bpp = ct === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat));
  return { w, h, bpp, a0: bpp === 4 ? raw[1 + 3] : 255 };
}
(async () => {
 let b;
 try {
  b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/frame-ancestors|WebGL|GPU/i.test(m.text())) errs.push(m.text()); });
  await p.goto(L.APP); await p.waitForTimeout(2500);
  await p.locator('input[type=file]').first().setInputFiles([L.fx('FeFe_synth_freq.log')]);
  await p.waitForTimeout(3000);
  await p.locator('button:has-text("Preferences")').first().click(); await p.waitForTimeout(600);
  await p.locator('button', { hasText: /Daylight|Tageslicht/ }).first().click(); await p.waitForTimeout(800);
  await p.locator('button:has-text("Structure & Modes")').first().click(); await p.waitForTimeout(2500);
  // reach the component through React's fiber (test-only; the app exposes no handle)
  await p.evaluate(() => {
    const el = document.querySelector('button');
    let f = el[Object.keys(el).find(k => k.startsWith('__reactFiber'))];
    while (f && !(f.stateNode && f.stateNode.logic && f.stateNode.logic._phaseFor)) f = f.return;
    window.__C = f && f.stateNode.logic;
  });
  ok('Komponente gefunden', await p.evaluate(() => !!window.__C));
  await p.locator('button:has-text("1979.1")').first().click(); await p.waitForTimeout(1200);
  await p.locator('label:has-text("vectors")').first().click(); await p.waitForTimeout(400);
  await p.locator('label:has-text("phase")').first().click(); await p.waitForTimeout(400);
  const pz = p.locator('button:has-text("Pause")'); if (await pz.count()) { await pz.first().click(); await p.waitForTimeout(800); }

  // record what refreshMolecule draws
  const scene = (freq) => p.evaluate((freq) => {
    const C = window.__C, v3 = C._viewer, a = C.activeAnalysis();
    const m = a.modes.find(x => Math.abs(x.freqHarm - freq) < 0.2);
    C.selectMode(m.mode);
    return new Promise(res => setTimeout(() => {
      const arrows = [], labels = [], cyl = [];
      const oA = v3.addArrow.bind(v3), oL = v3.addLabel.bind(v3), oC = v3.addCylinder.bind(v3);
      v3.addArrow = (s) => { arrows.push(s); return oA(s); };
      v3.addLabel = (t, s) => { labels.push({ t, bg: s.backgroundColor, ink: s.fontColor, fs: s.fontSize, al: s.alignment }); return oL(t, s); };
      v3.addCylinder = (s) => { cyl.push(s); return oC(s); };
      C._sig3d = ''; C.maybeRefresh3D();
      v3.addArrow = oA; v3.addLabel = oL; v3.addCylinder = oC;
      const O = C._oriented(a), OC = O.coords, P = C._phaseFor(a, m);
      // which atom does each arrow belong to: the nearest centre to its start
      const atomOf = (s) => { let best = -1, bd = 1e9; OC.forEach((c, i) => { const d = Math.hypot(c[0] - s.x, c[1] - s.y, c[2] - s.z); if (d < bd) { bd = d; best = i; } }); return best; };
      const vec = {}; for (const ar of arrows) vec[atomOf(ar.start)] = [ar.end.x - ar.start.x, ar.end.y - ar.start.y, ar.end.z - ar.start.z];
      // bond-length change implied by the DRAWN arrows, for every marked bond with both arrows
      const implied = [];
      for (const mk of (P ? P.marks : [])) {
        const c = mk.c; if (mk.kind !== 'sign' || !vec[c.i] || !vec[c.j]) continue;
        const e = [0, 1, 2].map(k => OC[c.i][k] - OC[c.j][k]), L = Math.hypot(...e);
        const dl = [0, 1, 2].reduce((s, k) => s + e[k] / L * (vec[c.i][k] - vec[c.j][k]), 0);
        implied.push({ rel: c.rel, dl });
      }
      res({ mode: m.mode, flip: P && P.flip, nArrows: arrows.length, labels, nCyl: cyl.length, implied, marks: P ? P.marks.map(k => k.kind) : [] });
    }, 900));
  }, freq);

  // ---- 1. arrows show the half-cycle the marks describe — for flipped modes too ------------
  const flips = new Set(); let checked = 0, agree = 0;
  for (const f of [2008.5, 1979.1, 1941.3, 1936.7, 2127.5, 2128.1]) {
    const s = await scene(f); flips.add(s.flip);
    for (const x of s.implied) { checked++; if (Math.sign(x.dl) === Math.sign(x.rel)) agree++; }
  }
  ok('Testfälle mit flip = +1 und flip = −1', flips.size === 2, [...flips]);
  ok('gezeichnete Pfeile verlängern jede "+"-Bindung und verkürzen jede "−"-Bindung', checked >= 6 && agree === checked, [agree, checked]);

  // ---- 2. family scope, zero chips, all bonds, values ----------------------------------
  const C = await p.evaluate(() => window.__C._phaseColors());
  let s58 = await scene(1979.1);
  ok('#58 Familie: genau die vier C–O markiert', s58.labels.length === 4 && s58.nCyl === 4, [s58.labels.length, s58.nCyl]);
  ok('#58: zwei +, zwei −', s58.labels.filter(l => l.t === '+').length === 2 && s58.labels.filter(l => l.t === '−').length === 2, s58.labels.map(l => l.t));
  ok('Chips gefüllt in Phasenfarbe, zentriert', s58.labels.every(l => (l.bg === C.pos || l.bg === C.neg) && l.al === 'center'), s58.labels[0]);
  const s56 = await scene(1936.7);
  ok('#56: zwei Vorzeichen + zwei "0"-Chips (Fe1 unbeteiligt)', s56.labels.filter(l => l.t === '0').length === 2 && s56.nCyl === 2, s56.labels.map(l => l.t));
  await p.locator('input[data-k="phaseAll"]').check(); await p.waitForTimeout(500);
  const sAll = await scene(1979.1);
  ok('"alle Bindungen": Fe–C kommt dazu, keine 0-Chips', sAll.labels.length > 4 && !sAll.labels.some(l => l.t === '0'), sAll.labels.map(l => l.t));
  await p.locator('input[data-k="phaseAll"]').uncheck(); await p.locator('input[data-k="phaseValues"]').check(); await p.waitForTimeout(500);
  const sVal = await scene(1979.1);
  ok('Werte: Zahlen statt Zeichen, stärkste = +1.00', sVal.labels.some(l => l.t === '+1.00') && sVal.labels.every(l => /^[+−]\d\.\d\d$|^0\.00$/.test(l.t)), sVal.labels.map(l => l.t));
  await p.locator('input[data-k="phaseValues"]').uncheck(); await p.waitForTimeout(400);

  // ---- 3. print colours ----------------------------------------------------------------
  const Ls = (h) => { const l = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    const [r, g, bb] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const Y = 0.2126 * l(r) + 0.7152 * l(g) + 0.0722 * l(bb); return 116 * Math.cbrt(Y) - 16; };
  ok('+ und − in Graustufen unterscheidbar (ΔL* ≥ 20)', Math.abs(Ls(C.pos) - Ls(C.neg)) >= 20, [Ls(C.pos).toFixed(1), Ls(C.neg).toFixed(1)]);
  ok('keine Phasenfarbe im Rot von O oder im Blau von N', ![C.pos, C.neg].some(h => { const [r, g, bb] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return (r > 180 && g < 80 && bb < 80) || (bb > 180 && r < 90 && g < 120); }), [C.pos, C.neg]);

  // ---- 4. pinned anchor ----------------------------------------------------------------
  await p.locator('button:has-text("1979.1")').first().click(); await p.waitForTimeout(800);
  const before = (await scene(1979.1)).labels.map(l => l.t).join('');
  await p.locator('div[data-screen-label="Structure & Modes"] select').first().selectOption('12-13'); await p.waitForTimeout(900);
  const after = (await scene(1979.1)).labels.map(l => l.t).join('');
  const inv = before.split('').map(ch => ch === '+' ? '−' : ch === '−' ? '+' : ch).join('');
  ok('Pin auf C13–O14 invertiert das Muster von #58', after === inv, [before, after]);
  await p.locator('button:has-text("1936.7")').first().click(); await p.waitForTimeout(1200);
  const legend = await p.locator('div[data-screen-label="Structure & Modes"]').innerText();
  ok('Hinweis, wenn der Pin an der Mode nicht teilnimmt', /C13–O14 barely takes part/.test(legend), legend.slice(0, 300));
  await p.locator('div[data-screen-label="Structure & Modes"] select').first().selectOption(''); await p.waitForTimeout(500);

  // ---- 5. session carries the phase settings; an old payload gets the defaults ------------
  const ses = await p.evaluate(() => { const C = window.__C; C.setField('view3d', 'phaseAnchor', '18-19'); return new Promise(r => setTimeout(() => r(C._serializeSession()), 200)); });
  ok('Session speichert phaseAnchor/phaseValues/phaseAll', ses.view3d && ses.view3d.phaseAnchor === '18-19' && 'phaseValues' in ses.view3d && 'phaseAll' in ses.view3d, ses.view3d);
  await p.evaluate(() => window.__C.setField('view3d', 'phaseAnchor', null));

  // ---- 6. PNG: key strip below, transparent, text scale -----------------------------------
  await p.locator('button:has-text("1979.1")').first().click(); await p.waitForTimeout(1200);
  await p.locator('button:has-text("Export")').first().click(); await p.waitForTimeout(700);
  await p.locator('input[data-g="export3d"][data-k="transparent"]').check();
  const save = async (name) => { const dl = p.waitForEvent('download'); await p.locator('button:has-text("PNG")').first().click(); const f = L.out(name); await (await dl).saveAs(f); return pngInfo(fs.readFileSync(f)); };
  const plain = await save('b21_plain.png');
  await p.locator('input[data-g="export3d"][data-k="legend"]').check(); await p.waitForTimeout(300);
  const keyed = await save('b21_key.png');
  ok('Legende als Streifen UNTER dem Bild (gleiche Breite, höher)', keyed.w === plain.w && keyed.h > plain.h + 60, [plain.w, plain.h, keyed.w, keyed.h]);
  ok('mit Legende weiterhin transparent', keyed.bpp === 4 && keyed.a0 === 0, keyed);
  const sc1 = await scene(1979.1);
  await p.locator('button:has-text("2×")').first().click(); await p.waitForTimeout(300);
  ok('Schriftgröße 2× wirkt auf den Exportpfad', await p.evaluate(() => window.__C._expLabelScale()) === 2);
  const big = await save('b21_key_2x.png');
  ok('und das Bild bleibt gleich groß', big.w === keyed.w && big.h === keyed.h, [big, keyed]);

  // ---- 7. ±CSV -------------------------------------------------------------------------
  const dl = p.waitForEvent('download'); await p.locator('button:has-text("±CSV")').first().click();
  const cf = L.out('b21_phase.csv'); await (await dl).saveAs(cf);
  const lines = fs.readFileSync(cf, 'utf8').trim().split('\n');
  ok('CSV: Kopf + 6 Liganden-Streckschwingungen', lines.length === 7, lines.length);
  ok('CSV: eine Spalte je Ligandenbindung', /"q_C13-O14".*"q_C15-O16".*"q_C17-N18".*"q_C19-O20".*"q_C21-O22".*"q_C23-N24"/.test(lines[0]), lines[0]);
  const r59 = lines.find(l => l.startsWith('59,')).split(',');
  ok('CSV: #59 alle vier CO positiv', [7, 8, 10, 11].every(k => +r59[k] > 0.5), r59);

  // ---- 8. the GIF path still renders with marks ------------------------------------------
  const g = p.waitForEvent('download', { timeout: 60000 }); await p.locator('button:has-text("Save GIF")').first().click();
  const gf = L.out('b21.gif'); await (await g).saveAs(gf);
  ok('GIF mit Phasenmarken wird geschrieben', fs.statSync(gf).size > 20000, fs.statSync(gf).size);
  await p.locator('button:has-text("Export")').first().click(); await p.waitForTimeout(400);

  // ---- 9. toolbar readable on the white stage --------------------------------------------
  const shot = await p.screenshot({ clip: { x: 300, y: 935, width: 600, height: 10 } });
  const lumBar = await p.evaluate(async (b64) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
    const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; return s / (d.length / 4); }, shot.toString('base64'));
  ok('Werkzeugleiste auf heller Bühne hell (nicht mehr dunkler Verlauf)', lumBar > 0.75, lumBar);
  await b.close(); b = null;
 } catch (e) { console.log('EXCEPTION:', e.message.split('\n')[0]); if (b) await b.close().catch(() => {}); }
 console.log(T.join('\n')); console.log('--- Seitenfehler:', errs.length); errs.slice(0, 5).forEach(e => console.log('   ', e));
 process.exit(T.some(t => t.startsWith('  FAIL')) || errs.length ? 1 : 0);
})();
