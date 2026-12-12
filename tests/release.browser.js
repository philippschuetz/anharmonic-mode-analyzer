// Phase 4: version, methods text, publisher block (no placeholders), third-party notices, CSP.
const L = require('./lib'); const { chromium } = L.playwright();
const path = require('path'), fs = require('fs');
const T = []; const errs = []; const ext = []; const ok = (n, c, e) => T.push((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(e)));
(async () => {
 let b;
 try {
  b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1500, height: 950 }, locale: 'de-DE' });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/WebGL|GPU/i.test(m.text())) errs.push(m.text()); });
  p.on('request', r => { if (!/^(file|blob|data):/.test(r.url())) ext.push(r.url()); });
  await p.goto(L.APP); await p.waitForTimeout(2500);
  await p.locator('input[type=file]').first().setInputFiles([L.fx('FeFe_synth_freq.log')]); await p.waitForTimeout(3000);
  await p.locator('button:has-text("Einstellungen")').first().click(); await p.waitForTimeout(700);
  const body = await p.locator('body').innerText();
  ok('Version 1.1.0 im About', /v1\.1\.0/.test(body));
  ok('keine Platzhalter mehr', !/\[Name \/ Institution\]|example\.com|\[Hosting|\[Straße|\[\+49/.test(body), (body.match(/\[[^\]]{0,30}\]/g) || []).slice(0, 5));
  ok('Herausgeber + Verweis auf die Website', /Herausgeber/.test(body) && /Website der AG Horch/.test(body));
  const mt = await p.locator('textarea[data-methods]').inputValue();
  ok('Methodenangaben mit Version und Parametern', /AMA\) v1\.1\.0/.test(mt) && /1\.30/.test(mt) && /150°/.test(mt) && /2\.0 cm⁻¹/.test(mt), mt.slice(0, 200));
  await p.locator('button:has-text("Methodenangaben kopieren")').click(); await p.waitForTimeout(500);
  ok('Kopieren meldet sich', /Kopiert\./.test(await p.locator('body').innerText()));
  const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  ok('Zwischenablage enthält den Absatz', clip === mt, clip.slice(0, 80));
  ok('Drittanbieter-Liste', /3Dmol\.js/.test(body) && /Recharts/.test(body) && /BSD-3-Clause/.test(body));
  await p.locator('summary:has-text("Lizenztexte")').click(); await p.waitForTimeout(300);
  const pre = await p.locator('details pre').innerText();
  ok('Lizenztexte vollständig (3Dmol, React, lodash, d3)', /University of Pittsburgh/.test(pre) && /Facebook/.test(pre) && /OpenJS Foundation/.test(pre) && /Mike Bostock/.test(pre), pre.length);
  const ses = await p.evaluate(() => { const el = document.querySelector('button'); let f = el[Object.keys(el).find(k => k.startsWith('__reactFiber'))];
    while (f && !(f.stateNode && f.stateNode.logic && f.stateNode.logic._phaseFor)) f = f.return; const C = f.stateNode.logic; window.__C = C; return C._serializeSession(); });
  ok('Session trägt appVersion', ses.appVersion === '1.1.0' && ses.version === 2);
  const meta = await p.evaluate(() => window.__C.buildMetadataCsv());
  ok('metadata.csv: Spalte ama_version', /ama_version/.test(meta.split('\n')[0]) && /"1\.1\.0"|,1\.1\.0/.test(meta.split('\n')[1]), meta.split('\n').slice(0, 2));
  const csp = fs.readFileSync(require('path').join(L.ROOT, 'src', 'index.html'), 'utf8');
  ok('CSP ohne unpkg und ohne frame-ancestors', !/unpkg\.com[^"]*"/.test((csp.match(/Content-Security-Policy" content="[^"]*"/) || [''])[0]) && !/frame-ancestors/.test((csp.match(/Content-Security-Policy" content="[^"]*"/) || [''])[0]));
  // Trends still loads its libraries with the tighter CSP
  await p.evaluate(() => window.__C.setSeriesTools(true)); await p.waitForTimeout(400);
  await p.locator('nav button:has-text("Trends")').first().click(); await p.waitForTimeout(3000);
  ok('Trends lädt Recharts unter der neuen CSP', await p.evaluate(() => !!window.Recharts && !!window.AMTrendPlot));
  ok('kein externer Request', ext.length === 0, ext.slice(0, 3));
  await b.close(); b = null;
 } catch (e) { console.log('EXCEPTION:', e.message.split('\n')[0]); if (b) await b.close().catch(() => {}); }
 console.log(T.join('\n')); console.log('--- Seitenfehler:', errs.length); errs.slice(0, 5).forEach(e => console.log('   ', e));
 process.exit(T.some(t => t.startsWith('  FAIL')) || errs.length ? 1 : 0);
})();
