#!/usr/bin/env python3
"""IKEA food in Czechia (restaurant, bistro, Swedish café): per 100 g and the portion weight, from each
item's page on ikea.com (the same data the IKEA Food app shows).   python3 fetch_ikea.py OUT.json"""
import json, re, sys, time, urllib.request

UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131 Safari/537.36"}
B = "https://www.ikea.com/cz/cs/food/salesareas/"
AREAS = {"restaurant": "Restaurace", "bistro": "Bistro", "swedish-cafe": "Švédská kavárna"}
CODES = {"NUT_NRG_KCAL_EU": "kcal", "NUT_PROTEIN_TOT": "p", "NUT_CARB_TOT": "c", "NUT_FAT_TOT": "f", "NUT_FIBRE": "fib", "NUT_FIBER": "fib", "NUT_CARB_SUG": "sug", "NUT_SALT": "salt"}


def data(u):
    for _ in range(3):
        try:
            s = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read().decode("utf8", "replace")
            return json.loads(re.search(r'<script id="__NEXT_DATA__" type="application/json">(.*?)</script>', s, re.S).group(1))["props"]["pageProps"]
        except Exception as e:
            err = e; time.sleep(2)
    print("ERR", u, err, file=sys.stderr)
    return None


out, seen = [], set()
for area, label in AREAS.items():
    pp = data(B + area + "/") or {}
    for r in pp.get("reducedProducts", []):
        pid = r["item"]["id"]
        if pid in seen: continue
        seen.add(pid)
        d = data(f"{B}{area}/{pid}/")
        if not d: continue
        it = d["product"]["item"]
        per = {}
        for n in it.get("nutrients") or []:
            k = CODES.get(n.get("paramCode"))
            if k and n.get("value") not in (None, ""):
                per[k] = float(str(n["value"]).replace(",", "."))
        w = re.match(r"([\d.]+)\s*(kg|g|l|ml)", it.get("totalWeight") or "")
        g = None if not w else float(w.group(1)) * (1000 if w.group(2) in ("kg", "l") else 1)
        out.append(dict(url=f"{B}{area}/{pid}/", area=label, name=it.get("title") or it.get("shortDescription"), g=g, per100=per))
        time.sleep(.3)
json.dump(out, open(sys.argv[1], "w"), ensure_ascii=False, indent=1)
print(len(out), "items", file=sys.stderr)
