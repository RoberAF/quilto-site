#!/usr/bin/env python3
"""Wire a new page into quiltoapp.com (static HTML, no build step).

  python3 seo-loop/site_tool.py add <slug> --label "Fat quarter size" --kind guide|calculator|size \
      --blurb "One line for the home card" [--date YYYY-MM-DD]
      Adds the page to: the footer of every page (column by kind; guides get their own column),
      the home page cards (guides and calculators) and sitemap.xml. Idempotent.

  python3 seo-loop/site_tool.py translation <en-slug> <lang> <lang-path> [--date YYYY-MM-DD]
      e.g. translation quilt-binding-calculator de de/quilt-binding-rechner
      Adds reciprocal hreflang links (en, every existing translation of that page, x-default=en)
      to the English page and all its translations, and adds the translated URL to sitemap.xml.

Run from the repository root.
"""
from __future__ import annotations

import argparse
import datetime
import html
import re
from pathlib import Path

ROOT = Path(".")
SITE = "https://quiltoapp.com"
COLUMN = {"calculator": "More calculators", "size": "Quilt sizes", "guide": "Guides"}


def pages():
    for f in sorted(ROOT.rglob("index.html")):
        if ".git" in f.parts or "node_modules" in f.parts:
            continue
        yield f


def prefix_for(f: Path) -> str:
    depth = len(f.relative_to(ROOT).parts) - 1
    return "./" if depth == 0 else "../" * depth


def add_sitemap(path: str, date: str) -> bool:
    sm = ROOT / "sitemap.xml"
    s = sm.read_text(encoding="utf-8")
    url = f"{SITE}/{path.strip('/')}/"
    if f"<loc>{url}</loc>" in s:
        return False
    s = s.replace("</urlset>", f"  <url><loc>{url}</loc><lastmod>{date}</lastmod></url>\n</urlset>")
    sm.write_text(s, encoding="utf-8")
    return True


def add(slug: str, label: str, kind: str, blurb: str, date: str) -> None:
    target = ROOT / slug / "index.html"
    if not target.exists():
        raise SystemExit(f"{target} does not exist: write the page first")
    col = COLUMN[kind]
    changed = 0
    for f in pages():
        s = f.read_text(encoding="utf-8")
        if '<footer class="site-footer"' not in s:
            continue
        pre = prefix_for(f)
        href = f"{pre}{slug}/"
        if f'<a href="{href}">' in s.split('<footer class="site-footer"', 1)[1]:
            continue
        if col == "Guides" and "<h2>Guides</h2>" not in s:
            s = re.sub(r"(<div><h2>Quilt sizes</h2><ul>.*?</ul></div>)", r"\1<div><h2>Guides</h2><ul></ul></div>", s, count=1, flags=re.S)
        new, n = re.subn(rf"(<div><h2>{re.escape(col)}</h2><ul>.*?)(</ul></div>)",
                         lambda m: f'{m.group(1)}<li><a href="{href}">{html.escape(label)}</a></li>{m.group(2)}', s, count=1, flags=re.S)
        if n:
            f.write_text(new, encoding="utf-8")
            changed += 1
    print(f"footer: {changed} page(s) updated")

    home = ROOT / "index.html"
    s = home.read_text(encoding="utf-8")
    card = f'<li><a href="./{slug}/"><strong>{html.escape(label)}</strong><span>{html.escape(blurb)}</span></a></li>'
    if f'href="./{slug}/"><strong>' not in s:
        if kind == "guide":
            if "<h2>Quilting guides</h2>" not in s:
                s = s.replace("<h2>Quilt sizes</h2>", '<h2>Quilting guides</h2><ul class="cards"></ul><h2>Quilt sizes</h2>', 1)
            s = re.sub(r'(<h2>Quilting guides</h2><ul class="cards">.*?)(</ul>)', lambda m: m.group(1) + card + m.group(2), s, count=1, flags=re.S)
        elif kind == "calculator":
            s = re.sub(r'(<h2>Units and blocks</h2><ul class="cards">.*?)(</ul>)', lambda m: m.group(1) + card + m.group(2), s, count=1, flags=re.S)
        home.write_text(s, encoding="utf-8")
        print("home: card added" if kind != "size" else "home: sizes are linked from the size chart, add that link by hand")
    print("sitemap: added" if add_sitemap(slug, date) else "sitemap: already there")


def translation(en_slug: str, lang: str, lang_path: str, date: str) -> None:
    en = ROOT / en_slug / "index.html"
    tr = ROOT / lang_path.strip("/") / "index.html"
    for f in (en, tr):
        if not f.exists():
            raise SystemExit(f"{f} does not exist")
    group = {"en": f"{SITE}/{en_slug}/"}
    # collect existing translations declared on the English page
    for m in re.finditer(r'<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">', en.read_text(encoding="utf-8")):
        if m.group(1) not in ("x-default",):
            group[m.group(1)] = m.group(2)
    group[lang] = f"{SITE}/{lang_path.strip('/')}/"
    block = "".join(f'<link rel="alternate" hreflang="{k}" href="{v}">\n' for k, v in group.items())
    block += f'<link rel="alternate" hreflang="x-default" href="{group["en"]}">\n'
    members = [ROOT / urlpath.replace(SITE + "/", "") / "index.html" for urlpath in group.values()]
    for f in members:
        if not f.exists():
            continue
        s = f.read_text(encoding="utf-8")
        s = re.sub(r'<link rel="alternate" hreflang="[^"]+" href="[^"]+">\n?', "", s)
        s = re.sub(r'(<link rel="canonical"[^>]*>\n?)', lambda m: m.group(1) + block, s, count=1)
        f.write_text(s, encoding="utf-8")
    print(f"hreflang: {len(members)} page(s) in the group {sorted(group)}")
    print("sitemap: added" if add_sitemap(lang_path, date) else "sitemap: already there")


def main() -> None:
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("add")
    a.add_argument("slug")
    a.add_argument("--label", required=True)
    a.add_argument("--kind", required=True, choices=sorted(COLUMN))
    a.add_argument("--blurb", default="")
    a.add_argument("--date", default=datetime.date.today().isoformat())
    t = sub.add_parser("translation")
    t.add_argument("en_slug")
    t.add_argument("lang")
    t.add_argument("lang_path")
    t.add_argument("--date", default=datetime.date.today().isoformat())
    args = ap.parse_args()
    if args.cmd == "add":
        add(args.slug, args.label, args.kind, args.blurb, args.date)
    else:
        translation(args.en_slug, args.lang, args.lang_path, args.date)


if __name__ == "__main__":
    main()
