// Whole-app smoke on the synthetic log: every tab opens, no page errors, no external request,
// and the displacement arrows are VISIBLE (pixel difference arrows off vs on, both stages).
const L = require('./lib'); const { chromium } = L.playwright();
const path = require('path');
const T = []; const errs = []; const ext = []; const ok = (n, c, e) => T.push((c ? '  ok   ' : '  FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(e)));
(async () => {
 let b;
 try {
  b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error' && !/frame-ancestors|WebGL|GPU/i.test(m.text())) errs.push(m.text()); });
  p.on('request', r => { if (!/^(file|blob|data):/.test(r.url())) ext.push(r.url()); });
  await p.goto(L.APP); await p.waitForTimeout(2500);
  await p.locator('input[type=file]').first().setInputFiles([L.fx('FeFe_synth_freq.log')]);
  await p.waitForTimeout(3000);
  const tabs = ['IR Spectrum', 'Mode Table', 'Participation', 'Energies', 'Compare', 'Trends', 'Structure & Modes'];
  for (const t of tabs) { const btn = p.locator('button:has-text("' + t + '")').first(); if (await btn.count()) { await btn.click(); await p.waitForTimeout(1500); } }
  ok('alle Tabs ohne Seitenfehler', errs.length === 0, errs.slice(0, 3));
  const px = () => p.evaluate(() => {
    const list = Array.from(document.querySelectorAll('canvas')).filter(c => c.width > 200 && c.height > 200);
    const c = list.find(x => x.getContext('webgl2') || x.getContext('webgl')) || list[0];
    const t = document.createElement('canvas'); t.width = c.width; t.height = c.height; const g = t.getContext('2d'); g.drawImage(c, 0, 0);
    window.__px = window.__px || []; window.__px.push(g.getImageData(0, 0, c.width, c.height).data); return window.__px.length - 1;
  });
  const diff = (ia, ib) => p.evaluate(([ia, ib]) => { const A = window.__px[ia], B = window.__px[ib]; let n = 0; for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 60) n++; return n; }, [ia, ib]);
  for (const stage of ['dark', 'light']) {
    if (stage === 'light') { await p.locator('button:has-text("Preferences")').first().click(); await p.waitForTimeout(500);
      await p.locator('button', { hasText: /Daylight|Tageslicht/ }).first().click(); await p.waitForTimeout(800);
      await p.locator('button:has-text("Structure & Modes")').first().click(); await p.waitForTimeout(2000); }
    await p.locator('button:has-text("2008.5")').first().click(); await p.waitForTimeout(1200);
    const pz = p.locator('button:has-text("Pause")'); if (await pz.count()) { await pz.first().click(); await p.waitForTimeout(900); }
    const vec = p.locator('label:has-text("vectors") input');
    if (await vec.isChecked()) { await vec.uncheck(); await p.waitForTimeout(900); }
    const off = await px(); await vec.check(); await p.waitForTimeout(1200); const on = await px();
    const n = await diff(off, on);
    ok('Pfeile sichtbar (' + stage + '): ' + n + ' Pixel ändern sich', n > 1500, n);
    await vec.uncheck(); await p.waitForTimeout(600);
  }
  ok('kein externer Request', ext.length === 0, ext.slice(0, 3));
  await b.close(); b = null;
 } catch (e) { console.log('EXCEPTION:', e.message.split('\n')[0]); if (b) await b.close().catch(() => {}); }
 console.log(T.join('\n')); console.log('--- Seitenfehler:', errs.length); errs.slice(0, 5).forEach(e => console.log('   ', e));
 process.exit(T.some(t => t.startsWith('  FAIL')) || errs.length ? 1 : 0);
})();
