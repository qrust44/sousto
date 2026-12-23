#!/usr/bin/env python3
"""Builds data/chains.json: food and drinks from restaurant chains in Czechia, only from the chains' own
published nutrition tables (no third-party databases, no estimates).

  python3 tools/chains/build.py SRC_DIR

SRC_DIR holds what tools/chains/fetch.sh downloads: the PDF tables (kfc.pdf, bk.pdf, ph.pdf, sbf.pdf,
sbd.pdf) and the pages read by fetch_mcdonalds.py (mc.json) and fetch_ugo.py (ugo.json). Needs pdftotext.

Every row is checked before it gets in: the energy has to match protein, carbs and fat (4/4/9 kcal per g,
plus 2 for fibre), sugars can't be more than carbs, and where a table gives both a portion and 100 g, the
two have to agree. Rows that fail (typos in the source tables, shifted columns) are left out and listed.

Sizes of one item that share the same values per 100 g (small/medium/large fries, Tall/Grande) become
one item with several portions. Starbucks gives drinks per cup only: 100 ml is worked out from the cup
size (Short 236 ml, Tall 354, Grande 473, Venti 591, cold Venti 709), and each size's portion is set
so it has exactly the calories in Starbucks' table.
"""
import json, re, subprocess, sys, unicodedata
from datetime import date
from pathlib import Path

SRC = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
OUT = Path(__file__).resolve().parents[2] / "data" / "chains.json"

CHAINS = [
    ("mc", "McDonald's", "https://www.mcdonalds.cz/menu/", "web, prosinec 2026"),
    ("kfc", "KFC", "https://amrestcdn.azureedge.net/kfc-web-ordering/CZ/KFC/KFC_NH_Alergeny.pdf", "listopad 2026"),
    ("bk", "Burger King", "https://cdn.sanity.io/files/czqk28jt/prod_bk_cz/ee38261e5cf176870921deb84892e313e7075296.pdf", "srpen 2025"),
    ("ph", "Pizza Hut", "https://sawepecomcdn.blob.core.windows.net/ph-web-ordering/CZ/PH/Legal_Documents/Nutri%C4%8Dn%C3%AD%20hodnoty_PIZZA%20HUT_CZ.pdf", "červenec 2022"),
    ("sb", "Starbucks", "https://www.starbucks.cz/sites/starbucks-cz-pwa/files/2026-11/Alergeny%20v%20n%C3%A1poj%C3%ADch%20%281%29_0.pdf", "listopad 2026"),
    ("ugo", "UGO", "https://www.ugo.cz/cs/produkty", "web, prosinec 2026"),
    ("ikea", "IKEA", "https://www.ikea.com/cz/cs/food/salesareas/restaurant/", "web, prosinec 2026"),
]
CI = {c[0]: i for i, c in enumerate(CHAINS)}
NK = ("kcal", "p", "c", "f", "fib", "sug", "salt")
rejected = []


def pdf(name, *args):
    return subprocess.run(["pdftotext", "-layout", *args, str(SRC / name), "-"], capture_output=True, text=True, check=True).stdout


def nums(s, comma=True):
    return [float(x.replace(",", ".")) for x in re.findall(r"\d+(?:[.,]\d+)?" if comma else r"\d+(?:\.\d+)?", s)]


def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def ok(ch, name, per, g=None, pkcal=None):
    """The checks every row has to pass."""
    k, p, c, f = per.get("kcal"), per.get("p"), per.get("c"), per.get("f")
    why = None
    if k is None or p is None or c is None or f is None: why = "chybí hodnoty"
    elif not 1 <= k <= 900: why = "kcal mimo rozsah"
    else:
        est = 4 * c + 4 * p + 9 * f + 2 * (per.get("fib") or 0)
        if abs(est - k) > max(15, .2 * k): why = f"energie nesedí ({k:.0f} kcal, ze složek {est:.0f})"
        elif per.get("sug") is not None and per["sug"] > c + .5: why = "cukrů víc než sacharidů"
        elif per.get("fib") is not None and per["fib"] > 40: why = "vláknina mimo rozsah"
        elif g and pkcal is not None and abs(k * g / 100 - pkcal) > max(6, .05 * pkcal): why = "porce nesedí se 100 g"
    if why: rejected.append((ch, name, why))
    return not why


items = []  # (chain, name, alt, per, [(g, label)])


def add(ch, name, per, portions, alt=""):
    per = {k: (round(per[k], 2) if per.get(k) is not None else None) for k in NK}
    items.append(dict(ch=ch, name=re.sub(r"\s+", " ", name).strip(), alt=alt, per=per, portions=portions))


# Sizes in names: "Shake jahodový malý", "Doom Soda M", "Hranolky Velké", "Bubble Tea Mango střední".
SIZE = r"(malý|malá|malé|střední|velký|velká|velké|small|medium|large|S|M|L|\d+(?:,\d+)?\s?ml|\d+(?:,\d+)?\s?l)"


def split_size(name):
    m = re.match(r"^(.*?)\s*/?\s*\b" + SIZE + r"$", name, re.I)
    return (m.group(1).strip(" /"), m.group(2)) if m and m.group(1).strip() else (name, "")


def merge(rows, ch):
    """rows: dicts with name, per, g, label. Same base name and the same values per 100 g → one item."""
    groups = {}
    for r in rows:
        groups.setdefault(r["base"], []).append(r)
    for base, rs in groups.items():
        clusters = []
        for r in rs:
            for cl in clusters:
                a, b = cl[0]["per"]["kcal"], r["per"]["kcal"]
                if abs(a - b) <= max(2, .03 * a): cl.append(r); break
            else: clusters.append([r])
        for cl in clusters:
            name = base if len(clusters) == 1 or len(cl) > 1 else cl[0]["name"]
            pts, seen = [], set()
            for r in sorted(cl, key=lambda r: r["g"] or 0):
                r["label"] = re.sub(r"(\d)(ks|ml)\b", r"\1 \2", r["label"] or "")
                if r["g"] and (r["g"], r["label"]) not in seen:
                    seen.add((r["g"], r["label"])); pts.append([round(r["g"], 1) if abs(r["g"] - round(r["g"])) > .05 else round(r["g"]), r["label"]])
            add(ch, name, cl[0]["per"], pts, cl[0].get("alt", ""))


# ---------- McDonald's (product pages: per portion and per 100 g) ----------
def mcdonalds():
    rows = []
    for x in json.load(open(SRC / "mc.json")):
        per, pk = x["per100"], x["portion"]["kcal"]
        if not per.get("kcal") or per["kcal"] < 1: continue
        g = pk / per["kcal"] * 100
        var, name = x["var"].strip(), x["name"]
        label = ""
        if re.fullmatch(r"(Malé|Střední|Velké|male|0[.,]\d+ l)", var, re.I): label = var.replace("male", "Malé").replace(".", ",")
        elif var in ("Klasická žemle", "Bezlepková žemle"):
            if var == "Bezlepková žemle": name += " (bezlepková žemle)"
        elif re.fullmatch(r"\d+ ?ks", var): label = var.replace("ks", " ks").replace("  ", " ")
        elif x["table"] > 0 and name.startswith("McFlurry"): name = f"{var} (topping k {name})"
        if x["cat"] == "happy-meal" and name == "Hranolky": continue  # the same as small fries
        if not ok("mc", name + (" " + label if label else ""), per, g, pk): continue
        rows.append(dict(name=name, base=name, per=per, g=g, label=label))
    # The same topping is listed under every McFlurry: keep it once.
    seen, out = set(), []
    for r in rows:
        if "(topping k" in r["name"]:
            key = r["name"].split(" (topping")[0]
            if key in seen: continue
            seen.add(key); r["name"] = r["base"] = key + " (McFlurry topping)"
        out.append(r)
    merge(out, "mc")


# ---------- KFC (one PDF table, per portion and per 100 g, names "česky / English") ----------
def kfc():
    rows = []
    for line in pdf("kfc.pdf").split("\n"):
        if not re.match(r"^ \S", line): continue
        parts = re.split(r"\s{2,}", line.strip())
        n = nums(re.sub(r"\d+\s*%", "", " ".join(parts[1:])))
        if len(n) < 17: continue
        full = parts[0]
        cs, _, en = full.partition(" / ") if " / " in full else full.partition("/")
        cs, en = cs.strip(), en.strip()
        per = dict(kcal=n[3], f=n[5], c=n[9], sug=n[11], p=n[13], salt=n[15])
        if not ok("kfc", full, per, n[0], n[4]): continue
        base, size = split_size(cs)
        if not size:
            _, size = split_size(full)
        # "Doom Bucket Strips 5 ks", "Smoky Cheese Donuts (1 ks)": the count is the portion.
        m = re.match(r"^(.*?)\s*\(?(\d+ ks)\)?$", base)
        if m: base, size = m.group(1), m.group(2)
        base = re.sub(r"\s*(standard|grande)$", "", base) if re.search(r"Bites", base) else base
        if re.search(r"Bites (standard|grande)", cs): size = cs.rsplit(" ", 1)[1]
        rows.append(dict(name=cs, base=base, per=per, g=n[0], label=size, alt=en))
    merge(rows, "kfc")


# ---------- Burger King (PDF: a portion row, then "na 100g") ----------
def burger_king():
    rows, prev = [], None
    for l in pdf("bk.pdf").split("\n"):
        m = re.match(r"^ (\S.*?)\s{2,}(\d+,\d+.*)$", l)
        if not m: continue
        name, n = m.group(1).strip(), nums(m.group(2))[:10]
        if len(n) < 10: prev = None; continue
        if name.lower().startswith("na 100"):
            if prev:
                per = dict(kcal=n[2], f=n[3], c=n[5], sug=n[6], fib=n[7], p=n[8], salt=n[9])
                if ok("bk", prev[0], per, prev[1], prev[2]):
                    nm = prev[0].replace("‘", "'").replace("’", "'")
                    mm = re.match(r"^(.*?)\s*\((\d+ ks)\)$", nm)
                    rows.append(dict(name=mm.group(1) if mm else nm, base=mm.group(1) if mm else nm, per=per, g=prev[1], label=mm.group(2) if mm else ""))
            prev = None
        else: prev = (name, n[0], n[2])
    merge(rows, "bk")


# ---------- Pizza Hut (PDF, 7/2022: portion and per 100 g; pizzas in five size sections) ----------
def pizza_hut():
    SECT = ["San Francisco těsto|malá", "San Francisco těsto|střední", "San Francisco těsto|velká", "PAN těsto|střední", "PAN těsto|velká"]
    rows, marg, diy = [], 0, False
    for l in pdf("ph.pdf").split("\n"):
        m = re.match(r"^(\S.*?)\s{2,}(\d.*)$", l.rstrip())
        if not m: continue
        name = m.group(1).strip()
        n = nums(re.sub(r"\d+%", "", m.group(2)), comma=False)
        if name == "Margherita": marg += 1
        if name.startswith("Pizza na "): diy = True
        if len(n) != 17: continue
        g, k, _, k1, _, f, f1, s, s1, c, c1, su, su1, p, p1, sa, sa1 = n
        per = dict(kcal=k1, f=f1, c=c1, sug=su1, p=p1, salt=sa1)
        if diy and (name[0].islower() or name.startswith("Pizza na ")): continue  # build-your-own bases and toppings
        if diy and name in ("Česneková", "BBQ"): name += " omáčka"
        label = ""
        if 1 <= marg <= 5 and not diy:
            dough, label = SECT[marg - 1].split("|")
            if name != "Sýrový okraj na pizzu": name = f"Pizza {name} ({dough})"
        mm = re.match(r"^(.*?)\s*\((\d+ ?ks)\)$", name) or re.match(r"^(Ben&Jerrys .*?) (\d+ml)$", name)
        base = name
        if mm: base, label = mm.group(1), mm.group(2)
        base = base.replace("Ben&Jerrys", "Ben & Jerry's")
        if not ok("ph", name + (" " + label if label else ""), per, g, k): continue
        rows.append(dict(name=base, base=base, per=per, g=g, label=label))
    merge(rows, "ph")


# ---------- Starbucks (PDFs: food per 100 g with a portion; drinks per cup size) ----------
CUP = {"solo": 30, "doppio": 60, "short": 236, "tall": 354, "grande": 473, "venti": 591, "trenta": 887}
ORD = list(CUP)


def starbucks():
    sec = ""
    for l in pdf("sbf.pdf", "-f", "12").split("\n"):
        m = re.match(r"Nutriční Hodnoty (?:ve |v )?(.*?) na 100g", l.strip())
        if m: sec = m.group(1); continue
        m = re.match(r'^\s+([A-Za-zÁ-ž"„].*?)\s{2,}(\d.*)$', l)
        if not m or "Starbucks ·" in l: continue
        n = nums(m.group(2))
        if len(n) == 10: g, _, k, f, _, c, su, fib, p, sa = n
        elif len(n) == 9: (g, _, k, f, _, c, su, p, sa), fib = n, None
        else: continue
        name = m.group(1).strip().replace("Lískooříškoovu", "Lískooříškovou")
        if name.startswith(("UGO ", "Rajec", "Vittel", "Perier")): continue
        per = dict(kcal=k, f=f, c=c, sug=su, fib=fib, p=p, salt=sa)
        if ok("sb", name, per): add("sb", name, per, [[round(g), ""]])
    # Drinks: a name line, then one row per size. Page breaks can fall inside a drink.
    lines, drinks, cur, prev = pdf("sbd.pdf").split("\n"), [], None, []
    for l in lines:
        s = l.strip()
        if not s: continue
        m = re.match(r"^(Short|Tall|Grande|Ven ?ti|Trenta|Solo|Doppio)\s+(\d.*)$", s)
        if m:
            size, n = m.group(1).replace(" ", "").lower(), nums(m.group(2))
            if len(n) < 9: continue
            if cur is not None and ORD.index(size) <= ORD.index(cur["sizes"][-1][0]): cur = None
            if cur is None:
                name = next((x for x in reversed(prev) if not x.startswith(("Velikost", "Starbucks ·", "Složení", "0 3", "Hodnoty jsou")) and not re.match(r"^\d+$", x)), None)
                cur = dict(name=name, sizes=[]); drinks.append(cur)
            cur["sizes"].append((size, dict(kcal=n[1], f=n[2], c=n[4], sug=n[5], fib=n[6], p=n[7], salt=n[8])))
            continue
        if cur is not None and (s.startswith(("Velikost", "Starbucks ·", "Složení", "0 3")) or re.match(r"^\d+$", s)): prev = (prev + [s])[-4:]; continue
        if cur is not None and not re.search(r"[\[\],;:%]|^[a-zá-ž]", s): cur, prev = None, []
        elif cur is not None: continue
        prev = (prev + [s])[-4:]
    seen = set()
    for d in drinks:
        name = d["name"]
        if not name or name in ("Tall", "Grande", "Short", "Venti"): continue
        name = name.replace("Nutt", "Nut").replace("GingerbreadCream", "Gingerbread Cream")
        name = re.sub(r"\s*-\s*(\S.*)$", r" (\1)", re.sub(r"(\S)- ", r"\1 - ", name))
        if name in seen: continue
        seen.add(name)
        cold = re.search(r"Iced|Cold|Frappuccino|Refresha|Ledov|Shaken", name)
        cup = lambda z: 709 if z == "venti" and cold else CUP[z]
        # 100 ml from the biggest size (the most exact); each size's portion keeps its own calories.
        z0, per0 = max(d["sizes"], key=lambda x: cup(x[0]))
        per = {k: (v * 100 / cup(z0) if v is not None else None) for k, v in per0.items()}
        if per["kcal"] < 1:  # tea, Americano: almost nothing, still loggable by cup
            per = {k: (v * 100 / cup(z0) if v is not None else None) for k, v in per0.items()}
            per["kcal"] = max(per["kcal"], 0)
        good = True
        for z, pz in d["sizes"]:
            pp = {k: (v * 100 / cup(z) if v is not None else None) for k, v in pz.items()}
            if pp["kcal"] >= 5 and not ok("sb", f"{name} {z}", pp): good = False
        if not good: continue
        pts = []
        for z, pz in d["sizes"]:
            g = pz["kcal"] / per["kcal"] * 100 if per["kcal"] >= 1 else cup(z)
            pts.append([round(g, 1) if abs(g - round(g)) > .05 else round(g), z.capitalize()])
        if per["kcal"] < 1: continue
        add("sb", name, per, pts)


# ---------- UGO (product pages: per 100 g or ml and one portion) ----------
def ugo():
    rows = []
    for x in json.load(open(SRC / "ugo.json")):
        per, name = x["per100"], x["name"]
        if not per.get("kcal") or name.startswith("MENU "): continue
        hd = x.get("portion_head") or ""
        m = re.search(r"na\s+(\d+(?:[.,]\d+)?)\s*(g|ml)", hd)
        g = float(m.group(1).replace(",", ".")) if m else None
        name = re.sub(r"^\d+\.?\s+", "", name)
        name = re.sub(r"\s+0,5l$", "", name).replace("malý malý", "malý")
        if not ok("ugo", name, per, g, x.get("pkcal") if g else None): continue
        base, size = split_size(name)
        rows.append(dict(name=name, base=base, per=per, g=g, label=size))
    merge(rows, "ugo")


# ---------- IKEA (item pages: per 100 g and the portion weight) ----------
# Soups are given for the dry mix, not the soup as served; a few rows are plainly not the dish named.
IKEA_OUT = {"Hermelín grilovaný": "hodnoty brusinek, ne sýra", "Cibulový kroužek": "hodnoty fritovacího oleje"}


def ikea():
    rows = []
    for x in json.load(open(SRC / "ikea.json")):
        name, per, g = x["name"].strip(), x["per100"], x["g"]
        if name.startswith("Polévka"): rejected.append(("ikea", name, "hodnoty pro sušenou směs")); continue
        if name in IKEA_OUT: rejected.append(("ikea", name, IKEA_OUT[name])); continue
        if not g or g > 2000: g = None
        name = {"Chocolate cake, 1,59 kg, Fz": "Čokoládový dort", "Croissant, vegan": "Croissant vegan", "Falafel Kulicky 4ks": "Falafel kuličky 4ks",
                "HOT DOG Vegetariánský": "Hot dog vegetariánský", "Cheesecake malina&borůvka": "Cheesecake malina & borůvka"}.get(name, name)
        if not ok("ikea", name, per): continue
        m = re.match(r"^(.*?)\s*(\d+)\s?ks$", name)
        label = f"{m.group(2)} ks" if m else ("½ porce" if name.endswith(" 1/2") else "")
        rows.append(dict(name=name, base=name, per=per, g=g, label=label))
    merge(rows, "ikea")


for f in (mcdonalds, kfc, burger_king, pizza_hut, starbucks, ugo, ikea):
    f()

# Same chain and name twice (a product listed in two menu sections): keep the first.
seen, out = set(), []
for it in items:
    key = (it["ch"], it["name"].lower())
    if key in seen: continue
    seen.add(key); out.append(it)
ids = set()
rows = []
for it in sorted(out, key=lambda x: (CI[x["ch"]], x["name"].lower())):
    i = it["ch"] + "-" + slug(it["name"])
    while i in ids: i += "-2"
    ids.add(i)
    p = it["per"]
    rows.append([i, CI[it["ch"]], it["name"], it["alt"], round(p["kcal"], 1), p["p"], p["c"], p["f"], p["fib"], p["sug"], p["salt"], it["portions"]])

OUT.write_text(json.dumps({
    "note": "Hodnoty z oficiálních tabulek řetězců (odkazy v chains). Nápoje Starbucks: 100 ml přepočteno z velikosti kelímku.",
    "made": date.today().isoformat(),
    "chains": [dict(id=c[0], name=c[1], url=c[2], date=c[3]) for c in CHAINS],
    "cols": ["id", "chain", "name", "alt", "kcal", "p", "c", "f", "fib", "sug", "salt", "portions [g, label]"],
    "rows": rows}, ensure_ascii=False, separators=(",", ":")) + "\n")
by = {}
for r in rows: by[CHAINS[r[1]][1]] = by.get(CHAINS[r[1]][1], 0) + 1
print(len(rows), "items:", by, file=sys.stderr)
print(len(rejected), "rows left out:", file=sys.stderr)
for r in rejected: print("  ", *r, sep=" | ", file=sys.stderr)
