// tools/trim-log.js: shortens without changing what AMA reads, and refuses changes that would.
const L = require('./lib'); const fs = require('fs'); const { execFileSync } = require('child_process'); const path = require('path');
const T = require(path.join(L.ROOT, 'tools', 'trim-log.js'));
let pass = 0, fail = 0; const ok = (n, c, e) => { if (c) { pass++; console.log('  ok   ' + n); } else { fail++; console.log('  FAIL ' + n + (e !== undefined ? '  -> ' + JSON.stringify(e) : '')); } };
const inp = L.fx('padded.log'), out = L.out('padded_trim.log');
const msg = execFileSync('node', [path.join(L.ROOT, 'tools', 'trim-log.js'), inp, out]).toString();
const a = fs.readFileSync(inp, 'utf8'), b = fs.readFileSync(out, 'utf8');
ok('kürzt deutlich', b.length < 0.75 * a.length, [a.length, b.length]);
const GA = T.loadParser();
ok('Analyse identisch', T.fingerprint(GA, a) === T.fingerprint(GA, b));
ok('SCF-Zyklen entfernt, SCF Done bleibt', !/Cycle\s+\d+\s+Pass/.test(b) && /SCF Done/.test(b));
ok('vom wiederholten Mulliken-Block bleibt genau der letzte', (b.match(/Mulliken charges:/g) || []).length === 1);
const harmful = a.split('\n').filter(l => !/Frequencies --/.test(l)).join('\n');
ok('ein schädlicher Eingriff wird erkannt', T.fingerprint(GA, harmful) !== T.fingerprint(GA, a));
ok('meldet „analysis identical“', /analysis identical/.test(msg), msg);
console.log('\n' + pass + ' ok, ' + fail + ' fail'); process.exit(fail ? 1 : 0);
