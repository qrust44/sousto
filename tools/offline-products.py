#!/usr/bin/env python3
"""Builds data/products-cz.json: the most scanned products sold in Czechia, from Open Food Facts,
so Sousto finds them without internet (js/offline.js).

    python3 tools/offline-products.py            # downloads (about a minute) and writes the file
    python3 tools/offline-products.py DIR         # builds from pages already downloaded to DIR (p1.json, p2.json...)

The data is (c) Open Food Facts contributors, under the Open Database License (ODbL 1.0):
https://world.openfoodfacts.org/data. The file Sousto ships stays under that licence.
Only standard library.
"""
import json, os, sys, time, urllib.request
from datetime import date

PAGES, PER_PAGE, KEEP = 30, 100, 2000
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "products-cz.json")
FIELDS = "code,product_name,product_name_cs,product_name_en,brands,nutriments,serving_quantity,unique_scans_n"
# Open Food Facts' search service (search-a-licious); its main /api/v2/search answers 503 to bulk use.
URL = ('https://search.openfoodfacts.org/search?q=countries:%22en:czech-republic%22&sort_by=-unique_scans_n'
       f"&page_size={PER_PAGE}&fields={FIELDS}&page=")


def download(page):
    req = urllib.request.Request(URL + str(page), headers={"User-Agent": "Sousto/1 (calorie tracker; offline list)"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                return json.load(r)
        except Exception as e:  # rate limits and timeouts: wait and try again
            print(f"  page {page}: {e}, waiting", file=sys.stderr)
            time.sleep(30 * (attempt + 1))
    raise SystemExit(f"page {page} failed")


def pages():
    if len(sys.argv) > 1:
        d = sys.argv[1]
        for i in range(1, PAGES + 1):
            f = os.path.join(d, f"p{i}.json")
            if os.path.exists(f) and os.path.getsize(f):
                with open(f, encoding="utf-8") as fh:
                    yield json.load(fh)
        return
    for i in range(1, PAGES + 1):
        print(f"page {i}/{PAGES}", file=sys.stderr)
        yield download(i)
        time.sleep(2)


def num(n, k, top):
    v = n.get(k)
    try:
        v = float(v)
    except (TypeError, ValueError):
        return None
    return round(v, 1) if 0 <= v <= top else None


def clean(s, cap):
    return " ".join(str(s or "").split())[:cap]


def row(p):
    code = str(p.get("code") or "").strip()
    if not code.isdigit() or not 8 <= len(code) <= 14:
        return None
    n = p.get("nutriments") or {}
    kcal = num(n, "energy-kcal_100g", 900)
    if kcal is None and num(n, "energy_100g", 3800) is not None:
        kcal = round(num(n, "energy_100g", 3800) / 4.184, 1)
    name_cs = clean(p.get("product_name_cs") or p.get("product_name") or p.get("product_name_en"), 120)
    if kcal is None or kcal > 900 or not name_cs:
        return None
    pr, c, f = num(n, "proteins_100g", 100), num(n, "carbohydrates_100g", 100), num(n, "fat_100g", 100)
    # Labels with numbers that can't be right are left out: more than 100 g in 100 g,
    # or calories far from what protein, carbs and fat add up to.
    if None not in (pr, c, f):
        if pr + c + f > 105:
            return None
        calc = 4 * pr + 4 * c + 9 * f
        if abs(calc - kcal) > max(60, 0.35 * max(calc, kcal)):
            return None
    name_en = clean(p.get("product_name_en"), 120)
    b = p.get("brands") or ""
    brand = clean((b[0] if isinstance(b, list) and b else str(b) if not isinstance(b, list) else "").split(",")[0].replace("xx:", ""), 80)
    brand = brand[:1].upper() + brand[1:]
    try:
        serving = float(p.get("serving_quantity") or 0)
    except (TypeError, ValueError):
        serving = 0
    serving = round(serving, 1) if 0 < serving <= 2000 else 0
    return [code, name_cs, name_en if name_en != name_cs else "", brand, round(kcal), pr, c, f,
            num(n, "fiber_100g", 100), num(n, "sugars_100g", 100), num(n, "salt_100g", 100), serving]


def main():
    # The same product in several pack sizes has the same name, brand and calories: once is enough for search,
    # the other barcodes are kept apart (codes) so a scan of any of them still finds it.
    rows, seen, same = [], set(), {}
    for j in pages():
        for p in j.get("hits") or j.get("products") or []:
            r = row(p)
            if not r or r[0] in seen:
                continue
            seen.add(r[0])
            key = (r[1].lower(), r[3].lower(), r[4])
            if key in same:
                same[key].append(r[0])
                continue
            same[key] = []
            r.append(same[key])  # column 13: the other barcodes of the same product
            rows.append(r)
    rows = rows[:KEEP]
    if len(rows) < 100:
        raise SystemExit(f"only {len(rows)} products, not writing")
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    out = {"source": "Open Food Facts, https://world.openfoodfacts.org", "license": "ODbL 1.0, (c) Open Food Facts contributors",
           "made": date.today().isoformat(), "cols": ["code", "name", "name_en", "brand", "kcal", "p", "c", "f", "fib", "sug", "salt", "serving", "more_codes"],
           "rows": rows}
    with open(OUT, "w", encoding="utf-8") as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write("\n")
    print(f"{len(rows)} products, {os.path.getsize(OUT) // 1024} kB -> data/products-cz.json")


if __name__ == "__main__":
    main()
