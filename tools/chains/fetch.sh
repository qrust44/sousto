#!/bin/sh
# Downloads the chains' own nutrition tables into DIR, then builds data/chains.json from them.
#   sh tools/chains/fetch.sh DIR
# When a chain publishes a new table, its link changes: update it here and in CHAINS in build.py.
set -e
D=${1:?usage: fetch.sh DIR}
mkdir -p "$D"
T=$(dirname "$0")
get() { curl -fsSL -A "Mozilla/5.0" -o "$D/$1" "$2"; }
get kfc.pdf "https://amrestcdn.azureedge.net/kfc-web-ordering/CZ/KFC/KFC_NH_Alergeny.pdf"
get bk.pdf "https://cdn.sanity.io/files/czqk28jt/prod_bk_cz/ee38261e5cf176870921deb84892e313e7075296.pdf"
get ph.pdf "https://sawepecomcdn.blob.core.windows.net/ph-web-ordering/CZ/PH/Legal_Documents/Nutri%C4%8Dn%C3%AD%20hodnoty_PIZZA%20HUT_CZ.pdf"
get sbf.pdf "https://www.starbucks.cz/sites/starbucks-cz-pwa/files/2026-11/Alergeny%20v%20Potravin%C3%A1ch%20.pdf"
get sbd.pdf "https://www.starbucks.cz/sites/starbucks-cz-pwa/files/2026-11/Alergeny%20v%20n%C3%A1poj%C3%ADch%20%281%29_0.pdf"
python3 -I "$T/fetch_mcdonalds.py" "$D/mc.json"
python3 -I "$T/fetch_ugo.py" "$D/ugo.json"
python3 -I "$T/fetch_ikea.py" "$D/ikea.json"
python3 -I "$T/build.py" "$D"
