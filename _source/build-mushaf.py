#!/usr/bin/env python3
"""Render the printed mushaf PDF into the page images the app reads.

    python3 build-mushaf.py --toc            # print the surah -> page table
    python3 build-mushaf.py --from 1 --to 569 # render pages (skips ones already there)

Output is ../mushaf/NNN.avif (1-based page number, three digits), A4 at 150 dpi.
The pages are read-only in the app: each is fetched the first time it is opened
and then kept by the service worker for offline reading.
"""

import argparse
import io
import os
import sys

import pymupdf
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
PDF = os.path.join(HERE, 'Holy-Quran-Mushaf.pdf')
OUT = os.path.normpath(os.path.join(HERE, '..', 'mushaf'))


def toc(doc):
    """Surah number -> first page. The PDF carries two bookmark sets (Arabic and
    English); only the Arabic one is complete and correct, so read that."""
    rows = []
    for _level, title, page in doc.get_toc(simple=True):
        name, _, num = title.rpartition(' -')
        num = num.strip()
        if not num.isdigit() or not name.strip():
            continue
        if any('\u0600' <= ch <= '\u06ff' for ch in name):
            rows.append({'n': int(num), 'name': name.strip(), 'page': int(page)})
    rows.sort(key=lambda r: r['n'])
    return rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--pdf', default=PDF)
    ap.add_argument('--out', default=OUT)
    ap.add_argument('--from', dest='start', type=int, default=1)
    ap.add_argument('--to', dest='end', type=int, default=0)
    ap.add_argument('--dpi', type=int, default=150)
    ap.add_argument('--quality', type=int, default=60)
    ap.add_argument('--speed', type=int, default=6)
    ap.add_argument('--force', action='store_true')
    ap.add_argument('--toc', action='store_true')
    args = ap.parse_args()

    doc = pymupdf.open(args.pdf)
    if args.toc:
        import json
        print(json.dumps({'pages': doc.page_count, 'surahs': toc(doc)}, ensure_ascii=False, indent=1))
        return

    os.makedirs(args.out, exist_ok=True)
    end = args.end or doc.page_count
    made = skipped = 0
    total = 0
    for p in range(args.start, min(end, doc.page_count) + 1):
        path = os.path.join(args.out, '%03d.avif' % p)
        if os.path.exists(path) and not args.force:
            skipped += 1
            total += os.path.getsize(path)
            continue
        pix = doc[p - 1].get_pixmap(dpi=args.dpi)
        img = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
        buf = io.BytesIO()
        img.save(buf, 'AVIF', quality=args.quality, speed=args.speed)
        with open(path, 'wb') as f:
            f.write(buf.getvalue())
        made += 1
        total += len(buf.getvalue())
    print('rendered %d, skipped %d, %d bytes (%.1f MB) in %s'
          % (made, skipped, total, total / 1048576.0, args.out))


if __name__ == '__main__':
    main()
