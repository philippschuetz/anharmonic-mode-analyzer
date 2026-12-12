#!/usr/bin/env python3
"""Embed the example calculations from demos/ into src/index.html.

    python3 tools/embed-demos.py            # reads demos/demos.json and the logs it names

demos/demos.json:
    {"demos": [{"id": "...", "series": false,
                "title": {"en": "...", "de": "..."}, "desc": {"en": "...", "de": "..."},
                "files": ["name-as-shown.log", ...]}]}

Two things are written:
  * the catalogue (without log text) into the template line marked `// @demo-catalog`,
    so the start page can list the examples without loading anything;
  * one manifest asset with fixed UUID ASSET_DEMOS that sets window.AMA_DEMOS = {files},
    loaded only when someone clicks an example (same lazy path as Recharts, no fetch).

Logs should be shortened with tools/trim-log.js first; that tool refuses to write a
shortened log that would analyse differently.
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bundle  # noqa: E402

DEMO_UUID = "b7f1c0aa-3d21-4a55-9d16-2c0a5f7e1104"     # = ASSET_DEMOS in the template
DEMO_DIR = os.path.join(bundle.ROOT, "demos")


def main():
    spec = json.load(open(os.path.join(DEMO_DIR, "demos.json"), encoding="utf-8"))
    catalog, files = [], {}
    for d in spec["demos"]:
        for name in d["files"]:
            path = os.path.join(DEMO_DIR, name)
            if not os.path.isfile(path):
                sys.exit("missing demo log: " + path)
            files[name] = open(path, encoding="utf-8", errors="replace").read()
        catalog.append({k: d[k] for k in ("id", "title", "desc", "series", "files") if k in d})
    asset = ("/* AMA_DEMOS: example calculations, written by tools/embed-demos.py. */\n"
             "window.AMA_DEMOS = " + json.dumps({"files": files}, ensure_ascii=False) + ";\n").encode("utf-8")

    s, tpl, man = bundle.read_bundle()
    line = re.search(r"this\.DEMOS = .*?; // @demo-catalog", tpl)
    if not line:
        sys.exit("template has no `// @demo-catalog` line")
    tpl = tpl[:line.start()] + "this.DEMOS = " + json.dumps(catalog, ensure_ascii=False) + "; // @demo-catalog" + tpl[line.end():]
    entry = man.get(DEMO_UUID) or {"mime": "application/javascript", "compressed": True}
    bundle._encode(entry, asset)
    man[DEMO_UUID] = entry
    bundle.write_bundle(s, tpl, man)
    kb = len(entry["data"]) * 3 // 4 // 1024
    print("embedded %d example(s), %d log(s), asset %d KB (gzip)" % (len(catalog), len(files), kb))


if __name__ == "__main__":
    main()
