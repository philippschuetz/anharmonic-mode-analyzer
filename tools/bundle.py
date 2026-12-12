#!/usr/bin/env python3
"""Unpack / repack src/index.html (the recipe from CLAUDE.md §4, as a tool).

    python3 tools/bundle.py unpack [WORKDIR]   # template.html + editable assets -> WORKDIR
    python3 tools/bundle.py pack   [WORKDIR]   # write them back into src/index.html

WORKDIR defaults to ./.ama-work (git-ignored). An unchanged unpack/pack round trip is
byte-identical. Only the assets listed in EDITABLE are extracted; everything else in the
manifest (React, 3Dmol, Recharts, the runtime) is left alone.
"""
import base64, gzip, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "src", "index.html")
# file name in WORKDIR -> a marker found in the first bytes of the asset
EDITABLE = {"gaussian-parser.js": b"GaussianAnalyzer", "trend-plot.js": b"AMTrendPlot", "demo-logs.js": b"AMA_DEMOS"}


def _grab(s, k):
    return re.search(r'(<script type="__bundler/%s">)(.*?)(</script>)' % k, s, re.S)


def _dump(obj, compact):
    sep = (",", ":") if compact else (", ", ": ")
    return "\n" + json.dumps(obj, ensure_ascii=False, separators=sep).replace("</", "<\\u002F") + "\n  "


def _decode(entry):
    raw = base64.b64decode(entry["data"])
    return gzip.decompress(raw) if entry.get("compressed") else raw


def _encode(entry, raw):
    entry["data"] = base64.b64encode(gzip.compress(raw, mtime=0) if entry.get("compressed") else raw).decode()


def read_bundle(src=SRC):
    s = open(src, encoding="utf-8").read()
    return s, json.loads(_grab(s, "template").group(2)), json.loads(_grab(s, "manifest").group(2))


def write_bundle(s, template, manifest, src=SRC):
    m = _grab(s, "manifest"); s = s[:m.start(2)] + _dump(manifest, True) + s[m.end(2):]
    t = _grab(s, "template"); s = s[:t.start(2)] + _dump(template, False) + s[t.end(2):]
    open(src, "w", encoding="utf-8").write(s)


def unpack(wd):
    s, tpl, man = read_bundle()
    os.makedirs(wd, exist_ok=True)
    open(os.path.join(wd, "template.html"), "w", encoding="utf-8").write(tpl)
    index = {}
    for uuid, entry in man.items():
        raw = _decode(entry)
        for name, marker in EDITABLE.items():
            if marker in raw[:4000]:
                index[name] = uuid
                open(os.path.join(wd, name), "wb").write(raw)
    json.dump(index, open(os.path.join(wd, "assets.json"), "w"), indent=1)
    print("unpacked to", wd, index)


def pack(wd):
    s, _, man = read_bundle()
    tpl = open(os.path.join(wd, "template.html"), encoding="utf-8").read()
    index = json.load(open(os.path.join(wd, "assets.json")))
    for name, uuid in index.items():
        raw = open(os.path.join(wd, name), "rb").read()
        if raw != _decode(man[uuid]):
            _encode(man[uuid], raw); print("asset changed:", name)
    write_bundle(s, tpl, man)
    print("packed", SRC)


if __name__ == "__main__":
    if len(sys.argv) < 2 or sys.argv[1] not in ("unpack", "pack"):
        sys.exit(__doc__)
    wd = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, ".ama-work")
    {"unpack": unpack, "pack": pack}[sys.argv[1]](wd)
