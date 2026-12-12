const L = require('./lib'); const { chromium } = L.playwright();
const path = require('path');
const T = []; const errs = []; const ok = (n, c, e) => T.push((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(e)));
(async () => {
 let b;
 try {
  b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1500, height: 950 }, locale: 'de-DE' });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(L.APP); await p.waitForTimeout(2500);
  const body = await p.locator('body').innerText();
  ok('Erststart folgt dem Browser: Deutsch', /Läuft vollständig im Browser/.test(body), body.slice(0, 200));
  ok('Startseite erklärt das Programm', /Liest Gaussian-Frequenzrechnungen/.test(body));
  await p.screenshot({ path: L.out('look_landing.png') });
  await p.locator('button:has-text("Erste Schritte")').first().click(); await p.waitForTimeout(500);
  ok('Hilfe öffnet auf Erste Schritte', /1 · Rechnung laden/.test(await p.locator('body').innerText()));
  await p.locator('button:has-text("Glossar")').first().click(); await p.waitForTimeout(400);
  ok('Glossar', /Kreuzanharmonizität/.test(await p.locator('body').innerText()));
  await p.screenshot({ path: L.out('look_help.png') });
  await p.locator('button:has-text("Tastaturk")').first().click(); await p.waitForTimeout(300);
  ok('Tastenkürzel-Reiter', await p.locator('text=Esc').count() > 0);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  const tryFile = async (f) => { await p.locator('input[type=file]').first().setInputFiles([L.fx(f)]); await p.waitForTimeout(1200); return await p.locator('body').innerText(); };
  ok('leere Datei', /Datei ist leer/.test(await tryFile('bad/empty.log')));
  ok('ORCA erkannt', /ORCA-Ausgabe/.test(await tryFile('bad/orca.out')));
  ok('kein Gaussian', /Keine Gaussian-Ausgabedatei/.test(await tryFile('bad/notes.txt')));
  const tr = await tryFile('bad/truncated.log');
  ok('abgeschnitten', /abgeschnitten/.test(tr), tr.slice(0, 400));
  // english browser
  const ctx2 = await b.newContext({ locale: 'en-US' }); const p2 = await ctx2.newPage();
  await p2.goto(L.APP); await p2.waitForTimeout(2500);
  ok('englischer Browser: Englisch', /Runs entirely in your browser/.test(await p2.locator('body').innerText()));
  // narrow window notice
  const ctx3 = await b.newContext({ viewport: { width: 760, height: 800 }, locale: 'en-US' }); const p3 = await ctx3.newPage();
  await p3.goto(L.APP); await p3.waitForTimeout(2500);
  ok('schmales Fenster: Hinweis', /laid out for a desktop/.test(await p3.locator('body').innerText()));
  await b.close(); b = null;
 } catch (e) { console.log('EXCEPTION:', e.message.split('\n')[0]); if (b) await b.close().catch(() => {}); }
 console.log(T.join('\n')); console.log('--- Seitenfehler:', errs.length); errs.slice(0, 5).forEach(e => console.log('   ', e));
 process.exit(T.some(t => t.startsWith('  FAIL')) || errs.length ? 1 : 0);
})();
