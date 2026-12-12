#!/usr/bin/env node
/* Shorten a Gaussian log for embedding as an AMA example — without changing what AMA reads.

     node tools/trim-log.js IN.log OUT.log      shorten, verify, write
     node tools/trim-log.js --stats IN.log      which sections take the space

   Exclusion list, not a whitelist: anything no rule names stays in. Every rule is tried on
   its own and kept only if `analyzeLog` (with the UI's default parameters) gives exactly the
   same result afterwards — modes, displacements, VPT2 tables, Δ matrix, resonances, job
   info, energies, orbitals, populations. The combined result is checked once more; if it
   differs in any way, nothing is written and the exit code is 1.

   The parser is taken from src/index.html itself, so the check always uses the parser that
   will read the example. */
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib");

const ROOT = path.resolve(__dirname, "..");
const PARAMS = { bondTolFactor: 1.3, linearAngleDeg: 150, internalFracMin: 0.15, dominantShare: 50, coupledShare: 30, massWeightedPR: true, topNBonds: 2, freqMatchTol: 2.0 };

function loadParser() {
  const html = fs.readFileSync(path.join(ROOT, "src", "index.html"), "utf8");
  const man = JSON.parse(html.match(/<script type="__bundler\/manifest">([\s\S]*?)<\/script>/)[1]);
  for (const k of Object.keys(man)) {
    let raw = Buffer.from(man[k].data, "base64");
    if (man[k].compressed) raw = zlib.gunzipSync(raw);
    const src = raw.toString("utf8");
    if (src.slice(0, 400).includes("GaussianAnalyzer")) {
      const window = {}; new Function("window", src)(window);
      return window.GaussianAnalyzer;
    }
  }
  throw new Error("parser asset not found in src/index.html");
}

// Everything AMA derives from a log, as one comparable string (functions evaluated or dropped).
function fingerprint(GA, text) {
  let a;
  try { a = GA.analyzeLog(text, PARAMS); } catch (e) { return "THROWS: " + e.message; }
  const dm = typeof a.deltaMatrix === "function" ? a.deltaMatrix([[0, 6000]]) : null;
  return JSON.stringify([a, dm], (k, v) => (typeof v === "function" ? undefined : (typeof v === "number" && !isFinite(v) ? String(v) : v)));
}

// ---- rules -------------------------------------------------------------------------------
// Section headers Gaussian repeats for every displaced geometry of a numerical-derivative
// (freq=anharm) job. AMA reads the LAST occurrence of each, so all earlier ones can go.
const REPEATED_HEADERS = [
  /^\s+Population analysis using the SCF [Dd]ensity\./, /^\s+Orbital symmetries:/, /^\s+Mulliken charges:/,
  /^\s+Mulliken charges and spin densities:/, /^\s+Dipole moment \(field-independent basis, Debye\):/,
  /^\s+Quadrupole moment \(field-independent basis, Debye-Ang\):/, /^\s+Traceless Quadrupole moment/,
  /^\s+Octapole moment/, /^\s+Hexadecapole moment/, /^\s+Condensed to atoms \(all electrons\):/,
  /^\s+Distance matrix \(angstroms\):/, /^\s+Rotational constants \(GHZ\):/, /^\s+Leave Link/, /^\s+\(Enter /,
  /^\s+Atomic Center\s+\d+ is at/, /^\s+Electrostatic Properties/, /^\s+Isotropic Fermi Contact Couplings/,
];
const isHeader = (line) => REPEATED_HEADERS.some(r => r.test(line)) || /^\s+-{20,}\s*$/.test(line) || /^\s*$/.test(line);
const RULES = [
  { id: "scf-iterations", desc: "SCF cycle-by-cycle lines",
    apply: (L) => L.filter(l => !/^\s+(Cycle\s+\d+\s+Pass\s+\d|E= -?\d+\.\d+\s+Delta-E=|DIIS: error=|ErrMax=|RMSDP=|Damping current iteration|Iteration\s+\d+ A\^-1 A deviation|Skip diagonalization|Rare condition|Restarting incremental Fock|Inv3:|Coeff-Com:|Coeff-En:|Coeff:|EnCoef did|Gap=\s)/.test(l)) },
  { id: "force-constant-tables", desc: "cubic and quartic force-constant tables",
    apply: (L) => dropBlocks(L, /(CUBIC|QUARTIC) FORCE CONSTANTS IN NORMAL MODES/i, (l) => /^\s*$/.test(l) || /^\s+[=]{10,}/.test(l)) },
  ...REPEATED_HEADERS.map((h, k) => ({ id: "repeated:" + h.source.replace(/\\s\+|\^|\\/g, " ").trim().slice(0, 40), desc: "earlier copies of a repeated section",
    apply: (L) => keepLastBlock(L, h) })),
];
// remove blocks that start at `start` and run until the first line `stop(line)` is true
function dropBlocks(L, start, stop) {
  const out = []; let skip = false;
  for (let i = 0; i < L.length; i++) {
    if (!skip && start.test(L[i])) { skip = true; continue; }
    if (skip) { if (stop(L[i]) && i + 1 < L.length && !/^\s+\d/.test(L[i + 1])) skip = false; else continue; }
    out.push(L[i]);
  }
  return out;
}
// keep only the last block of a repeated section; a block runs to the next header line
function keepLastBlock(L, header) {
  const starts = []; L.forEach((l, i) => { if (header.test(l)) starts.push(i); });
  if (starts.length < 2) return L;
  const drop = new Set();
  for (const s of starts.slice(0, -1)) { drop.add(s); for (let j = s + 1; j < L.length && !isHeader(L[j]); j++) drop.add(j); }
  return L.filter((_, i) => !drop.has(i));
}

// ---- stats ------------------------------------------------------------------------------
function stats(text) {
  const L = text.split("\n"); const acc = new Map(); let cur = "(start)";
  for (const l of L) {
    const h = /^\s{0,2}\S.{3,60}?[:.]?\s*$/.test(l) && /[A-Za-z]{4}/.test(l) && !/^\s+-?\d/.test(l) ? l.trim().replace(/-?\d+(\.\d+)?(D[-+]\d+)?/g, "#").slice(0, 60) : null;
    if (h) cur = h;
    const e = acc.get(cur) || { n: 0, bytes: 0 }; e.bytes += l.length + 1; if (h) e.n++; acc.set(cur, e);
  }
  const top = [...acc.entries()].sort((a, b) => b[1].bytes - a[1].bytes).slice(0, 30);
  console.log("total %s KB; largest sections (header · occurrences · KB):", (text.length / 1024).toFixed(0));
  for (const [h, e] of top) console.log("  %s KB  ×%s  %s", (e.bytes / 1024).toFixed(0).padStart(6), String(e.n).padStart(4), h);
}

function main() {
  const args = process.argv.slice(2);
  if (args[0] === "--stats") { stats(fs.readFileSync(args[1], "utf8")); return; }
  if (args.length < 2) { console.error("usage: node tools/trim-log.js IN.log OUT.log | --stats IN.log"); process.exit(2); }
  const [inp, out] = args;
  const GA = loadParser();
  const text = fs.readFileSync(inp, "utf8");
  const ref = fingerprint(GA, text);
  if (ref.startsWith("THROWS")) { console.error("AMA cannot read the input log: " + ref); process.exit(1); }
  let lines = text.split("\n");
  for (const r of RULES) {
    const next = r.apply(lines);
    if (next.length === lines.length) continue;
    const saved = lines.join("\n").length - next.join("\n").length;
    if (fingerprint(GA, next.join("\n")) === ref) { lines = next; console.log("  kept     %s  (−%s KB)", r.id, (saved / 1024).toFixed(0)); }
    else console.log("  REJECTED %s  — would change what AMA reads", r.id);
  }
  const result = lines.join("\n");
  if (fingerprint(GA, result) !== ref) { console.error("combined result differs — nothing written"); process.exit(1); }
  fs.writeFileSync(out, result);
  console.log("%s: %s KB → %s KB, analysis identical", path.basename(out), (text.length / 1024).toFixed(0), (result.length / 1024).toFixed(0));
}
if (require.main === module) main();
module.exports = { loadParser, fingerprint, RULES };
