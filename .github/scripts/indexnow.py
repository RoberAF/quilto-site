#!/usr/bin/env python3
"""Notify IndexNow (Bing, Yandex, Seznam, Naver...) about new or updated URLs.

Usage: indexnow.py --site https://example.com --key KEY URL [URL ...]
The key file must be served at https://example.com/KEY.txt without redirects.
"""
import argparse, json, sys, urllib.request
from urllib.parse import urlparse

ap = argparse.ArgumentParser()
ap.add_argument("--site", required=True)
ap.add_argument("--key", required=True)
ap.add_argument("urls", nargs="*")
a = ap.parse_args()
urls = sorted({u for u in a.urls if u.startswith(a.site)})
if not urls:
    print("indexnow: nothing to send"); sys.exit(0)
host = urlparse(a.site).netloc
body = json.dumps({"host": host, "key": a.key, "keyLocation": f"{a.site.rstrip('/')}/{a.key}.txt", "urlList": urls}).encode()
req = urllib.request.Request("https://api.indexnow.org/indexnow", data=body, headers={"Content-Type": "application/json; charset=utf-8"})
try:
    with urllib.request.urlopen(req, timeout=30) as r:
        print(f"indexnow: {r.status} for {len(urls)} URL(s)")
except urllib.error.HTTPError as e:
    print(f"indexnow: HTTP {e.code} {e.read()[:300]!r}")
    sys.exit(0 if e.code in (200, 202) else 1)
for u in urls:
    print("  ", u)
