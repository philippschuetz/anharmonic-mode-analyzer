// bondPhases on the synthetic Fe2(CO)4(CN)2 dithiolate (force-field normal modes, see mkfix.py).
// Replaces t_phase.js, whose reference logs are no longer in this container.
const L = require('./lib'); const G = L.loadParser(); const load = (f) => G.analyzeLog(require('fs').readFileSync(f, 'utf8'), L.PARAMS);
const a = load(L.fx('FeFe_synth_freq.log'));
let pass = 0, fail = 0; const ok = (n, c, e) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (e !== undefined ? '  -> ' + JSON.stringify(e) : '')); } };
const geom = { coords: a.coords, bonds: a.bonds };
const modeAt = (f) => a.modes.find(m => Math.abs(m.freqHarm - f) < 0.2);
const M59 = modeAt(2008.5), M58 = modeAt(1979.1), M57 = modeAt(1941.3), M56 = modeAt(1936.7), MCN = modeAt(2127.5);
// atom indices (0-based): Fe1 CO = C13-O14, C15-O16 ; Fe2 CO = C19-O20, C21-O22
const CO = [[12, 13], [14, 15], [18, 19], [20, 21]];
const row = (ph, i, j) => ph.list.find(c => Math.min(c.i, c.j) === i && Math.max(c.i, c.j) === j);
const pat = (m, opts) => { const ph = G.bondPhases(geom, m.disp, opts); return CO.map(([i, j]) => row(ph, i, j).rel); };
const sg = (v) => v.map(x => Math.abs(x) < 0.2 ? '0' : x > 0 ? '+' : '-').join('');

console.log('1) Grundvertrag (unverändert)');
const ph59 = G.bondPhases(geom, M59.disp);
ok('eine Zeile je Bindung', ph59.list.length === a.bonds.length, [ph59.list.length, a.bonds.length]);
ok('ohne Bindungen kein Absturz, flip = 1', (() => { const r = G.bondPhases({ coords: a.coords, bonds: [] }, M59.disp); return r.list.length === 0 && r.flip === 1 && r.ref === null; })());
ok('ohne Auslenkung kein Absturz', G.bondPhases(geom, null).list.length === 0);
ok('Referenz hat rel = +1 (ohne Pin)', Math.abs(row(ph59, ph59.ref.i, ph59.ref.j).rel - 1) < 1e-12);
ok('strongest == ref ohne Pin', ph59.strongest.i === ph59.ref.i && ph59.strongest.j === ph59.ref.j);

console.log('\n2) flip wird ausgeliefert und ist genau das, was q umdreht');
for (const m of [M59, M58, M57, M56, MCN]) {
  const ph = G.bondPhases(geom, m.disp);
  const c = row(ph, Math.min(ph.ref.i, ph.ref.j), Math.max(ph.ref.i, ph.ref.j));
  const e = [0, 1, 2].map(k => (a.coords[c.i][k] - a.coords[c.j][k]) / c.r);
  const qRaw = [0, 1, 2].reduce((s, k) => s + e[k] * (m.disp[c.i][k] - m.disp[c.j][k]), 0);
  if (!(Math.abs(qRaw) > 1e-9)) continue;
  ok('Mode ' + m.mode + ': c.q == flip · q(roh)', Math.abs(c.q - ph.flip * qRaw) < 1e-12 && (ph.flip === 1 || ph.flip === -1), [c.q, ph.flip, qRaw]);
}
ok('Fixture deckt beide Fälle ab (flip +1 und −1 kommen vor)',
   new Set([M59, M58, M57, M56, MCN].map(m => G.bondPhases(geom, m.disp).flip)).size === 2);

console.log('\n3) Die Physik: vier Phasenmuster der CO-Streckschwingungen');
ok('#59 (2008): alle vier in Phase', sg(pat(M59)) === '++++', sg(pat(M59)));
ok('#58 (1979): Fe1-Paar gegen Fe2-Paar', ['--++', '++--'].includes(sg(pat(M58))), sg(pat(M58)));
ok('#57 (1941): lokal gegenläufig an Fe1, Fe2 unbeteiligt', ['-+00', '+-00'].includes(sg(pat(M57))), sg(pat(M57)));
ok('#56 (1937): lokal gegenläufig an Fe2, Fe1 unbeteiligt', ['00-+', '00+-'].includes(sg(pat(M56))), sg(pat(M56)));
const fe = (ph) => ph.list.filter(c => (a.syms[c.i] === 'Fe') !== (a.syms[c.j] === 'Fe') && CO.some(([ci]) => c.i === ci || c.j === ci));
ok('Fe–C(O) gegen C–O (jede CO-Einheit in #59)', fe(ph59).every(c => c.rel < 0) && fe(ph59).length === 4, fe(ph59).map(c => c.rel.toFixed(2)));

console.log('\n4) Fixierter Bezug (opts.anchor)');
const free58 = pat(M58);
const pin = CO[0];   // C13–O14, in #58 negativ
const pinned58 = G.bondPhases(geom, M58.disp, { anchor: pin });
ok('Pin wird übernommen', pinned58.pinned && !pinned58.pinMissed && pinned58.ref.i === 12 && pinned58.ref.j === 13, [pinned58.pinned, pinned58.ref]);
ok('Pin-Bindung ist positiv', row(pinned58, 12, 13).rel > 0, row(pinned58, 12, 13).rel);
ok('ganzes Muster invertiert gegenüber auto', pat(M58, { anchor: pin }).every((v, k) => Math.abs(v + free58[k]) < 1e-12), [free58, pat(M58, { anchor: pin })]);
ok('Reihenfolge der Atomindizes egal', JSON.stringify(pat(M58, { anchor: [13, 12] })) === JSON.stringify(pat(M58, { anchor: pin })));
ok('strongest nennt weiterhin die stärkste Bindung', pinned58.strongest.i !== 12 || pinned58.strongest.j !== 13, pinned58.strongest);
const miss = G.bondPhases(geom, M56.disp, { anchor: pin });   // C13–O14 bewegt sich in #56 nicht
ok('unbeteiligte Pin-Bindung: Rückfall auf die stärkste, pinMissed', !miss.pinned && miss.pinMissed && miss.ref.i === miss.strongest.i, [miss.pinned, miss.pinMissed]);
ok('nicht existierende Pin-Bindung: pinMissed', G.bondPhases(geom, M58.disp, { anchor: [0, 23] }).pinMissed === true);
const flipD = M58.disp.map(d => [-d[0], -d[1], -d[2]]);
ok('Pin ist invariant gegen Gaussians Vorzeichen', JSON.stringify(pat({ disp: flipD }, { anchor: pin }).map(v => v.toFixed(9))) === JSON.stringify(pat(M58, { anchor: pin }).map(v => v.toFixed(9))));

console.log('\n5) Filter: Biegeschwingungen bekommen nichts');
const lows = a.modes.filter(m => m.freqHarm < 600);
const amps = lows.map(m => Math.max(...G.bondPhases(geom, m.disp).list.map(c => c.amp)));
ok('Gerüstmoden unter 600 cm⁻¹: stärkstes amp deutlich unter dem der CO-Moden', Math.max(...amps) < Math.min(...[M59, M58, M57, M56].map(m => Math.max(...G.bondPhases(geom, m.disp).list.map(c => c.amp)))),
   [Math.max(...amps).toFixed(2)]);
ok('CO-Streckschwingungen liegen nahe 1.7', [M59, M58, M57, M56].every(m => { const x = Math.max(...G.bondPhases(geom, m.disp).list.map(c => c.amp)); return x > 1.4 && x < 2.0; }));

console.log('\n' + pass + ' ok, ' + fail + ' fail');
process.exit(fail ? 1 : 0);
