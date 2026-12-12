// The amine C–N of the bridge must not join the cyanide band family or widen the window.
const L = require('./lib'); const { chromium } = L.playwright();
const T = []; const errs = []; const ok = (n, c, e) => T.push((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(e)));
(async () => {
 let b;
 try {
  b = await chromium.launch(); const p = await b.newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(L.APP); await p.waitForTimeout(2500);
  await p.locator('button[data-demo="fe2-model-series"]').click(); await p.waitForTimeout(4000);
  const r = await p.evaluate(() => { const el = document.querySelector('button'); let f = el[Object.keys(el).find(k => k.startsWith('__reactFiber'))];
    while (f && !(f.stateNode && f.stateNode.logic && f.stateNode.logic._phaseFor)) f = f.return; const C = f.stateNode.logic;
    const a = C.state.logs[0].analysis;
    const amine = a.modes.find(m => /^ν\(C-N\)/.test(m.specLabel || '') && m.freqHarm < 1800);
    const reg = C._bandRegistry();
    return { win: C._bandWindow(), amineLabel: amine && amine.specLabel, amineFam: amine && C._bandFamily(amine, a), ids: Object.values(reg.isomers || {}).flatMap(g => (g.ids || []).map(x => x.id + '@' + Math.round(x.refFreq))), regKeys: Object.keys(reg) };
  });
  ok('Brücken-C–N trägt ν(C-N)-Etikett (der Fall existiert)', /ν\(C-N\)/.test(r.amineLabel || ''), r);
  ok('…gehört aber nicht zur CN-Ligandenfamilie', r.amineFam === null, r);
  ok('Auto-Fenster beginnt erst bei den CO-Banden', r.win[0] >= 1850, r.win);
  ok('CN-Banden-IDs nur für die Cyanid-Streckungen', r.ids.filter(x => /^CN_/.test(x)).every(x => +x.split('@')[1] > 2000) && r.ids.filter(x => /^CN_/.test(x)).length === 2, r.ids);
  ok('vier CO-Banden', r.ids.filter(x => /^CO_/.test(x)).length === 4, r.ids);
  await b.close(); b = null;
 } catch (e) { console.log('EXCEPTION:', e.message.split('\n')[0]); if (b) await b.close().catch(() => {}); }
 console.log(T.join('\n')); console.log('--- Seitenfehler:', errs.length); errs.slice(0, 5).forEach(e => console.log('   ', e));
 process.exit(T.some(t => t.startsWith('  FAIL')) || errs.length ? 1 : 0);
})();
