// Phase 2: series tools opt-in, structure-based isomers, method dimension, session behaviour.
const L = require('./lib'); const { chromium } = L.playwright();
const path = require('path'), fs = require('fs');
const T = []; const errs = []; const ok = (n, c, e) => T.push((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(e)));
(async () => {
 let b;
 try {
  b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/frame-ancestors|WebGL|GPU/i.test(m.text())) errs.push(m.text()); });
  await p.goto(L.APP); await p.waitForTimeout(2500);
  const files = ['GAS_A.log', 'PCM_A.log', 'SMD_A.log', 'SMD_B_swap.log', 'SMD_A_b3lyp.log'].map(f => L.fx('series', f));
  await p.locator('input[type=file]').first().setInputFiles(files); await p.waitForTimeout(4000);
  await p.evaluate(() => { const el = document.querySelector('button'); let f = el[Object.keys(el).find(k => k.startsWith('__reactFiber'))];
    while (f && !(f.stateNode && f.stateNode.logic && f.stateNode.logic._phaseFor)) f = f.return; window.__C = f.stateNode.logic; });
  const vis = async () => ({ grid: await p.locator('header button:has-text("Grid")').count(), csv: await p.locator('header button:has-text("CSV")').count(),
                             trends: await p.locator('nav button:has-text("Trends")').count() });
  const v0 = await vis();
  ok('Standard: kein Grid, kein CSV, kein Trends-Tab', v0.grid === 0 && v0.csv === 0 && v0.trends === 0, v0);
  await p.locator('nav button:has-text("Compare")').first().click(); await p.waitForTimeout(600);
  ok('Standard: Compare ohne Zuordnungen/Resonanzen', await p.locator('button:has-text("Bands")').count() === 0 && await p.locator('button:has-text("Resonances")').count() === 0);
  ok('Band-IDs aus', await p.evaluate(() => { const C = window.__C; const l = C.state.logs[0]; return C._bandIdFor(l.id, 58) === null; }));

  const meta = await p.evaluate(() => { const C = window.__C; return C.state.logs.map(l => ({ n: l.name, iso: C._metaFor(l).isomer, src: C._metaFor(l).isoSource, model: C._metaFor(l).modelKey, sol: C._metaFor(l).solventKey })); });
  const by = Object.fromEntries(meta.map(m => [m.n, m]));
  ok('Gas/PCM/SMD derselben Struktur = ein Isomer', by['GAS_A.log'].iso === by['PCM_A.log'].iso && by['PCM_A.log'].iso === by['SMD_A.log'].iso && by['GAS_A.log'].src === 'structure', meta);
  ok('Lageisomer (gleicher Bindungsgraph) wird getrennt', by['SMD_B_swap.log'].iso !== by['SMD_A.log'].iso, meta);
  ok('andere Methode: eigene Serie, Methode im Namen', /B3LYP/.test(by['SMD_A_b3lyp.log'].iso) && /BP86/.test(by['SMD_A.log'].iso) && by['SMD_A_b3lyp.log'].iso !== by['SMD_A.log'].iso, meta);
  ok('Modell und Solvens aus dem Log', by['GAS_A.log'].model === 'GAS' && by['PCM_A.log'].model === 'PCM' && by['SMD_A.log'].model === 'SMD' && by['SMD_A.log'].sol === 'water', meta);

  // switch on
  await p.locator('button:has-text("Preferences")').first().click(); await p.waitForTimeout(500);
  await p.locator('input[data-pref="seriesTools"]').check(); await p.waitForTimeout(700);
  const v1 = await vis();
  ok('eingeschaltet: Grid, CSV, Trends sichtbar', v1.grid === 1 && v1.csv === 1 && v1.trends === 1, v1);
  ok('Hinweisleiste erscheint', /Series comparison is on/.test(await p.locator('body').innerText()));
  ok('Band-IDs jetzt vergeben', await p.evaluate(() => { const C = window.__C; return C.state.logs.some(l => l.analysis.modes.some(m => C._bandIdFor(l.id, m.mode))); }));
  ok('Präferenz gespeichert', await p.evaluate(() => JSON.parse(localStorage.getItem('amaPrefs')).seriesTools === true));
  await p.locator('nav button:has-text("Trends")').first().click(); await p.waitForTimeout(2500);
  // override isomer name for the whole structure group
  await p.evaluate(() => { const C = window.__C; C.setIsomerName(C.state.logs.find(l => l.name === 'PCM_A.log').id, 'Fe2-Test'); });
  await p.waitForTimeout(400);
  const iso2 = await p.evaluate(() => { const C = window.__C; return C.state.logs.map(l => C._metaFor(l).isomer); });
  ok('Umbenennen gilt für die ganze Struktur, Methoden bleiben getrennt', iso2.filter(x => x === 'Fe2-Test · BP86/Gen').length === 3 && iso2.filter(x => x === 'Fe2-Test · B3LYP/Gen').length === 1, iso2);
  // switching off on the trends tab falls back to compare
  await p.evaluate(() => window.__C.setSeriesTools(false)); await p.waitForTimeout(600);
  ok('Ausschalten auf dem Trends-Tab -> Compare', await p.evaluate(() => window.__C.state.tab) === 'compare');
  // session: saved flag turns it back on
  const ses = await p.evaluate(() => { const C = window.__C; C.state.seriesTools = true; const s = C._serializeSession(); C.state.seriesTools = false; return s; });
  ok('Session trägt seriesTools und isoOverride', ses.seriesTools === true && ses.meta.isoOverride && Object.keys(ses.meta.isoOverride).length === 4, ses.meta && ses.meta.isoOverride);
  await p.evaluate((s) => window.__C._applySession(s), ses); await p.waitForTimeout(1500);
  ok('Sitzung mit Serien-State schaltet ein + Hinweis', await p.evaluate(() => window.__C.state.seriesTools) && /session uses the series/.test(await p.locator('body').innerText()));
  await p.evaluate(() => window.__C.setSeriesTools(false)); await p.waitForTimeout(300);
  const legacy = Object.assign({}, ses); delete legacy.seriesTools; legacy.trendView = { yKey: 'freq' };
  await p.evaluate((s) => window.__C._applySession(s), legacy); await p.waitForTimeout(1200);
  ok('alte Sitzung (ohne Flag, mit Trend-Ansicht) schaltet ein', await p.evaluate(() => window.__C.state.seriesTools));
  await p.evaluate(() => window.__C.setSeriesTools(false)); await p.waitForTimeout(300);
  const plain = Object.assign({}, ses); delete plain.seriesTools; delete plain.trendView; plain.meta = Object.assign({}, ses.meta, { grid: false, isoOverride: {} }); plain.bands = Object.assign({}, ses.bands, { overrides: {} }); plain.tab = 'structure'; plain.compare = Object.assign({}, ses.compare, { view: 'spectra' });
  await p.evaluate((s) => window.__C._applySession(s), plain); await p.waitForTimeout(1200);
  ok('alte Sitzung ohne Serien-Spuren bleibt aus', !(await p.evaluate(() => window.__C.state.seriesTools)));
  // file-name isomer that contradicts the structure
  await p.evaluate(() => { const C = window.__C; C.setState({ logs: [] }); });
  await p.waitForTimeout(300);
  fs.mkdirSync(L.out('conf'), { recursive: true });
  fs.copyFileSync(L.fx('series', 'SMD_A.log'), L.out('conf/SMD_11_Water.log')); fs.copyFileSync(L.fx('series', 'SMD_B_swap.log'), L.out('conf/PCM_11_Water.log'));
  await p.locator('input[type=file]').first().setInputFiles([L.out('conf/SMD_11_Water.log'), L.out('conf/PCM_11_Water.log')]); await p.waitForTimeout(3000);
  const conf = await p.evaluate(() => { const C = window.__C; return C.state.logs.map(l => ({ iso: C._metaFor(l).isomer, src: C._metaFor(l).isoSource, c: C._metaConflictText(l) })); });
  ok('Dateiname gewinnt', conf.every(c => c.src === 'name' && c.iso === '11'), conf);
  ok('Widerspruch Name vs. Struktur wird gemeldet', conf.every(c => /structure differs/.test(c.c)), conf);
  await b.close(); b = null;
 } catch (e) { console.log('EXCEPTION:', e.message.split('\n')[0]); if (b) await b.close().catch(() => {}); }
 console.log(T.join('\n')); console.log('--- Seitenfehler:', errs.length); errs.slice(0, 5).forEach(e => console.log('   ', e));
 process.exit(T.some(t => t.startsWith('  FAIL')) || errs.length ? 1 : 0);
})();
