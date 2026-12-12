// Phase 1: examples on the start page, lazy asset, Demo badge, series example switches the tools on.
const L = require('./lib'); const { chromium } = L.playwright();
const T = []; const errs = []; const ext = []; const ok = (n, c, e) => T.push((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(e)));
(async () => {
 let b;
 try {
  b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1500, height: 950 }, locale: 'de-DE' }); const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/WebGL|GPU/i.test(m.text())) errs.push(m.text()); });
  p.on('request', r => { if (!/^(file|blob|data):/.test(r.url())) ext.push(r.url()); });
  await p.goto(L.APP); await p.waitForTimeout(2500);
  ok('zwei Beispielkarten auf der Startseite', await p.locator('button[data-demo]').count() === 2);
  ok('Demo-Texte noch nicht geladen (lazy)', await p.evaluate(() => !window.AMA_DEMOS));
  await p.screenshot({ path: L.out('look_landing_demo.png') });
  await p.locator('button[data-demo="fe2-model-series"]').click(); await p.waitForTimeout(4000);
  const st = await p.evaluate(() => { const el = document.querySelector('button'); let f = el[Object.keys(el).find(k => k.startsWith('__reactFiber'))];
    while (f && !(f.stateNode && f.stateNode.logic && f.stateNode.logic._phaseFor)) f = f.return; const C = f.stateNode.logic; window.__C = C;
    return { n: C.state.logs.length, demo: C.state.logs.every(l => l.demo), series: C.state.seriesTools, iso: C.state.logs.map(l => C._metaFor(l).isomer), models: C.state.logs.map(l => C._metaFor(l).modelKey) }; });
  ok('Serien-Beispiel lädt drei Logs', st.n === 3, st);
  ok('alle als Demo markiert, Badge sichtbar', st.demo && await p.locator('span[title*="shipped"], span[title*="ausgeliefert"]').count() === 3, st);
  ok('Serienvergleich eingeschaltet + Hinweis', st.series && /Lösungsmittelserie/.test(await p.locator('body').innerText()), st);
  ok('ein Isomer, drei Modelle', new Set(st.iso).size === 1 && st.models.join() === 'GAS,PCM,SMD', st);
  await p.locator('nav button:has-text("Trends")').first().click(); await p.waitForTimeout(3000);
  ok('Trends zeigt das Beispiel', await p.evaluate(() => !!document.querySelector('.recharts-wrapper')));
  await p.screenshot({ path: L.out('look_demo_trends.png') });
  const ses = await p.evaluate(() => window.__C._serializeSession());
  ok('Session behält die Demo-Markierung', ses.logs.every(l => l.demo === true));
  await p.evaluate(() => window.__C.setState({ logs: [] })); await p.waitForTimeout(500);
  await p.locator('button[data-demo="fe2-model"]').click(); await p.waitForTimeout(2500);
  ok('Einzelbeispiel: ein Log', await p.evaluate(() => window.__C.state.logs.length) === 1);
  ok('kein externer Request', ext.length === 0, ext.slice(0, 3));
  await b.close(); b = null;
 } catch (e) { console.log('EXCEPTION:', e.message.split('\n')[0]); if (b) await b.close().catch(() => {}); }
 console.log(T.join('\n')); console.log('--- Seitenfehler:', errs.length); errs.slice(0, 5).forEach(e => console.log('   ', e));
 process.exit(T.some(t => t.startsWith('  FAIL')) || errs.length ? 1 : 0);
})();
