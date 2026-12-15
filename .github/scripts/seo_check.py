#!/usr/bin/env python3
"""Pre-publish checks for pages the SEO loop adds or changes.

Usage:
  seo_check.py --root DIR --site https://example.com [--sitemap FILE ...] [--forbid FILE] PAGE.html ...
  seo_check.py --root DIR --site https://example.com --changed-since origin/main [--path-prefix web/]

PAGE paths are relative to --root (e.g. blog/foo/index.html). With --changed-since, the
index.html files added or modified since that git ref are checked (paths taken from git,
minus --path-prefix). Exits 1 if any page has an error; warnings never fail.
"""
from __future__ import annotations

import argparse
import html
import json
import re
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlparse, unquote


def text(s: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()


def attr(tag: str, name: str) -> str | None:
    m = re.search(name + r'\s*=\s*"([^"]*)"', tag, re.I) or re.search(name + r"\s*=\s*'([^']*)'", tag, re.I)
    return html.unescape(m.group(1)) if m else None


def resolves(root: Path, path: str) -> bool:
    path = unquote(path.split("#")[0].split("?")[0])
    if not path or path == "/":
        return (root / "index.html").exists()
    rel = path.lstrip("/")
    cand = [root / rel, root / rel / "index.html", root / (rel.rstrip("/") + ".html")]
    return any(c.exists() and (c.is_file()) for c in cand)


def url_of(site: str, rel: str) -> str:
    rel = rel.replace("\\", "/")
    if rel.endswith("index.html"):
        rel = rel[: -len("index.html")]
    return site.rstrip("/") + "/" + rel.lstrip("/")


def check(root: Path, site: str, rel: str, sitemap_urls: set[str], forbid: list[re.Pattern]) -> tuple[list[str], list[str]]:
    errs, warns = [], []
    f = root / rel
    if not f.exists():
        return [f"missing file {rel}"], []
    s = f.read_text(encoding="utf-8", errors="replace")
    head = s.split("</head>")[0]
    noindex = bool(re.search(r'<meta[^>]+name="robots"[^>]+noindex', head, re.I))

    t = re.search(r"<title>(.*?)</title>", head, re.S | re.I)
    title = text(t.group(1)) if t else ""
    if not title:
        errs.append("no <title>")
    elif not 15 <= len(title) <= 75:
        warns.append(f"title length {len(title)}: {title!r}")

    md = re.search(r'<meta[^>]+name="description"[^>]*>', head, re.I)
    desc = attr(md.group(0), "content") if md else ""
    if not desc:
        errs.append("no meta description")
    elif not 60 <= len(desc) <= 175:
        warns.append(f"meta description length {len(desc)}")

    c = re.search(r'<link[^>]+rel="canonical"[^>]*>', head, re.I)
    canon = attr(c.group(0), "href") if c else None
    if not canon:
        errs.append("no canonical")
    elif not noindex and canon.rstrip("/") != url_of(site, rel).rstrip("/"):
        warns.append(f"canonical {canon} != {url_of(site, rel)}")

    h1s = re.findall(r"<h1[\s>]", s, re.I)
    if len(h1s) != 1:
        errs.append(f"{len(h1s)} <h1> tags")

    for i, block in enumerate(re.findall(r'<script[^>]+type="application/ld\+json"[^>]*>(.*?)</script>', s, re.S | re.I)):
        try:
            json.loads(block)
        except Exception as e:  # noqa: BLE001
            errs.append(f"JSON-LD block {i + 1} does not parse: {e}")

    host = urlparse(site).netloc
    broken = set()
    for href in re.findall(r'<a\s[^>]*href="([^"]+)"', s, re.I):
        href = html.unescape(href)
        if href.startswith(("mailto:", "tel:", "#", "javascript:")):
            continue
        u = urlparse(href)
        if u.scheme and u.netloc and u.netloc not in (host, "www." + host):
            continue
        path = u.path if u.scheme else href
        if not path.startswith("/"):
            path = "/" + str((Path(rel).parent / path)).lstrip("./")
        if not resolves(root, path):
            broken.add(path)
    if broken:
        errs.append("broken internal links: " + ", ".join(sorted(broken)[:10]))

    body = text(s.split("<body", 1)[-1])
    words = len(body.split())
    if words < 400:
        warns.append(f"only {words} words")
    for pat in forbid:  # a pattern written as "raw:<regex>" is matched against the raw HTML (head, JSON-LD) instead
        raw = pat.pattern.startswith("raw:")
        m = (re.compile(pat.pattern[4:], re.I).search(s) if raw else pat.search(body))
        if m:
            errs.append(f"forbidden phrase: {m.group(0)!r}")

    if sitemap_urls and not noindex and url_of(site, rel) not in sitemap_urls and url_of(site, rel).rstrip("/") not in sitemap_urls:
        errs.append("not in sitemap")
    return errs, warns


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--root", required=True, type=Path)
    ap.add_argument("--site", required=True)
    ap.add_argument("--sitemap", action="append", default=[], type=Path)
    ap.add_argument("--forbid", type=Path)
    ap.add_argument("--changed-since")
    ap.add_argument("--path-prefix", default="")
    ap.add_argument("pages", nargs="*")
    a = ap.parse_args()

    pages = list(a.pages)
    if a.changed_since:
        out = subprocess.run(["git", "diff", "--name-only", "--diff-filter=AM", a.changed_since, "--", f"{a.path_prefix}*index.html"],
                             capture_output=True, text=True, check=True).stdout.split()
        pages += [p[len(a.path_prefix):] if p.startswith(a.path_prefix) else p for p in out]
    if not pages:
        print("seo_check: no pages to check")
        return 0

    sitemap_urls: set[str] = set()
    for sm in a.sitemap:
        if sm.exists():
            sitemap_urls |= {u.strip() for u in re.findall(r"<loc>([^<]+)</loc>", sm.read_text(encoding="utf-8"))}
    forbid = []
    if a.forbid and a.forbid.exists():
        forbid = [re.compile(line.strip(), re.I) for line in a.forbid.read_text(encoding="utf-8").splitlines()
                  if line.strip() and not line.startswith("#")]

    failed = 0
    for rel in pages:
        errs, warns = check(a.root, a.site, rel, sitemap_urls, forbid)
        status = "FAIL" if errs else "ok"
        print(f"[{status}] {url_of(a.site, rel)}")
        for e in errs:
            print(f"   error: {e}")
        for w in warns:
            print(f"   warn:  {w}")
        failed += bool(errs)
    print(f"seo_check: {len(pages)} page(s), {failed} failed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
