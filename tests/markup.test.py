# Markup balance of the app template: an unclosed sc-if silently wrecks the layout.
import re, sys, json, gzip, base64
path = sys.argv[1] if len(sys.argv) > 1 else "/home/user/anharmonic-mode-analyzer/src/index.html"
s = open(path, encoding="utf-8").read()
if "__bundler/template" in s:
    s = json.loads(re.search(r'<script type="__bundler/template">(.*?)</script>', s, re.S).group(1))
m = s[:s.index('<script type="text/x-dc"')] if '<script type="text/x-dc"' in s else s
bad = 0
for tag in ["sc-if", "sc-for", "div", "button", "label", "span", "select", "details", "textarea"]:
    o = len(re.findall(r"<%s[\s>]" % tag, m)); c = len(re.findall(r"</%s>" % tag, m))
    if o != c: bad += 1; print("MISMATCH", tag, o, c)
print("markup balanced" if not bad else "markup BROKEN"); sys.exit(1 if bad else 0)
