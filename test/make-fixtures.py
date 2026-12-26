#!/usr/bin/env python3
"""公式ドキュメント (github.com/Bloxdy/code-api) から検査用の名前一覧を作る。
使い方: python3 test/make-fixtures.py <code-api を clone したフォルダ>"""
import json, os, re, sys
D = sys.argv[1]
rd = lambda n: open(os.path.join(D, n), encoding="utf-8").read()

api = {}
for sec in re.split(r"^## ", rd("API_REFERENCE.md"), flags=re.M)[1:]:
    name = sec.split("\n", 1)[0].strip()
    if not re.fullmatch(r"\w+", name):
        continue
    body = sec.split("### Returns")[0]
    api[name] = [[m.group(1), m.group(2).strip()] for m in re.finditer(r"^\|\s*(\w+)\s*\|\s*`(.*?)`\s*\|", body, flags=re.M)]
heads = lambda f: [h.strip() for h in re.findall(r"^## (\w+)\s*$", rd(f), flags=re.M)]
blocks = [re.sub(r"\s*\[[A-Z,]+\]$", "", l) for l in rd("BLOCK_NAMES.txt").splitlines() if l and not l.startswith("#")]
items = [l for l in rd("ITEM_NAMES.txt").splitlines() if l and not l.startswith("#")]
snd = rd("SOUNDS_AND_MUSIC.md")
icons = rd("ICONS.md")
json.dump({
    "api": api, "callbacks": heads("CALLBACKS.md"), "clientOptions": heads("CLIENT_OPTIONS.md"), "entitySettings": heads("ENTITY_SETTINGS.md"),
    "blocks": blocks, "items": items,
    "sounds": re.findall(r"^`([^`]+)`\s*$", snd, flags=re.M), "music": re.findall(r"^\| `([^`]+)` \|", snd, flags=re.M),
    "icons": sorted(set(re.findall(r"^fa-\w+ fa-([\w-]+)$", icons, flags=re.M))),
    "skins": sorted(set(re.findall(r"\b[a-z_0-9]+\b", rd("SKINS_AND_POSES.md")))),
}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures.json"), "w"), ensure_ascii=False, separators=(",", ":"))
