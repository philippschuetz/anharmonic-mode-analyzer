// Shared helpers for the AMA tests. No framework, no npm install: plain Node plus the
// Playwright that the environment provides (set PLAYWRIGHT=/path/to/playwright otherwise).
"use strict";
const fs = require("fs"), os = require("os"), path = require("path");
const ROOT = path.resolve(__dirname, "..");
const APP = "file://" + path.join(ROOT, "src", "index.html");
const OUT = path.join(os.tmpdir(), "ama-tests"); fs.mkdirSync(OUT, { recursive: true });
function playwright() {
  for (const c of [process.env.PLAYWRIGHT, "playwright", "/opt/node22/lib/node_modules/playwright"]) {
    if (!c) continue; try { return require(c); } catch (e) {}
  }
  throw new Error("Playwright not found — set PLAYWRIGHT=/path/to/node_modules/playwright");
}
const fx = (...p) => path.join(ROOT, "tests", "fixtures", ...p);   // committed synthetic fixtures
const demo = (...p) => path.join(ROOT, "demos", ...p);
const out = (name) => path.join(OUT, name);                         // screenshots, downloads
// the parser exactly as embedded in src/index.html
const { loadParser } = require(path.join(ROOT, "tools", "trim-log.js"));
const PARAMS = { bondTolFactor: 1.3, freqMatchTol: 2, topNBonds: 2, massWeightedPR: true, linearAngleDeg: 150, internalFracMin: 0.15, dominantShare: 50, coupledShare: 30 };
// the app's logic instance, reached through React's fiber (the app exposes no handle)
const GRAB = () => { const el = document.querySelector("button"); let f = el[Object.keys(el).find(k => k.startsWith("__reactFiber"))];
  while (f && !(f.stateNode && f.stateNode.logic && f.stateNode.logic._phaseFor)) f = f.return; window.__C = f && f.stateNode.logic; return !!window.__C; };
module.exports = { ROOT, APP, OUT, playwright, fx, demo, out, loadParser, PARAMS, GRAB };
