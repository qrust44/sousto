# Sousto – počítání kalorií v telefonu

**Sousto** je webová aplikace (PWA) na počítání kalorií. Je primárně pro anglický trh, čeština je plnohodnotná. Jazyk se vybere podle telefonu a jde přepnout na první obrazovce nebo v Nastavení. Adresa: https://sousto.hrot.org/ (GitHub Pages z tohohle repozitáře, záznam CNAME `sousto` → `qrust44.github.io` u Porkbunu). Do 9. 12. 2026 byla na hrot.org/sousto/: tam teď zůstalo jen přesměrování, které záznamy z telefonu přenese sem (viz „Stěhování“ níž).

Bez účtu a bez serveru: všechno zůstává v prohlížeči v telefonu (IndexedDB). Ven jde jen číslo čárového kódu do Open Food Facts.

## Co umí (fáze 1)
- **Úvodní průvodce:** jazyk, co sledovat (jen kalorie / + bílkoviny / makra / všechno), cíl (zhubnout / udržet / nabrat), tělo (pohlaví, věk, výška, váha), běžný den bez cvičení (4 úrovně) a cvičení (kolikrát týdně, jaký trénink, jak dlouho). Z toho se cíle spočítají samy: klidový den = Mifflin–St Jeor × běžný pohyb ± cíl (hubnutí −20 %, nejvýš −500 kcal; nabírání +300), tréninkový den = klidový + trénink (čistý MET × váha × délka). Bílkoviny 1,3–1,8 g/kg (při BMI nad 27 z váhy pro BMI 25). Uživatel vidí výsledek a krátké vysvětlení; ruční úprava je schovaná pod odkazem. V Nastavení se čísla přepočítají, když se změní údaje.
- **Návod „Přidat na plochu“** s výběrem telefonu a prohlížeče (iPhone: Safari, Chrome, Firefox, Brave; Android: Chrome, Samsung Internet, Firefox, Brave), předvybere se ten, ve kterém je stránka otevřená. Na Androidu i tlačítko Instalovat, když to prohlížeč nabídne.
- **Na počítači** se ukáže úvodní stránka: co Sousto je (bez účtu, zdarma, bez reklam, offline), že funkce placené jinde jsou tu zdarma, 6 funkcí a velký QR kód s logem „otevři v telefonu“ (jde to přeskočit).
- **Značka v aplikaci:** logo je nápis „soust“ s nakousnutým kroužkem místo posledního o (velikost kroužku `RING` v `js/app.js`, úvodní animace má stejná čísla v `index.html` a `app.css`), ikona je samotný kroužek. Při spuštění v telefonu úvodní animace (asi 2,4 s, počítá se až od chvíle, kdy je opravdu vidět): „soust“ vyjede, poslední „o“ se nakreslí jako kolečko a třikrát se do něj kousne, pak se ukáže aplikace (na počítači se neukazuje, při omezení animací jen krátce hotové logo), na hlavní obrazovce nahoře logo.
- **Hlavní obrazovka:** kruh „zbývá X kcal“ s ukousnutím, které se posouvá s tím, kolik je snědeno; přes limit zčervená. Pod ním bílkoviny / makra / vláknina, cukr, sůl podle nastavení. Přepínač klidový / tréninkový den (jiný limit kcal, víc sacharidů). Listování dny dozadu.
- **4 tlačítka:** Skenovat (čárový kód kamerou: nativní BarcodeDetector, jinak ZXing; dvě stejná čtení a kontrolní číslice; jde napsat i ručně), Hledat (asi 120 základních potravin + vlastní jídla + oblíbené, bez ohledu na diakritiku), Rychle (jen kalorie a makra), Nedávné (oblíbené a nejčastější za 30 dní, jedním ťuknutím).
- **Jak jíš (bez AI):** v úvodu i v Nastavení styl (všechno, vegetarián, vegan, pescetarián, low-carb, carnivore) a důrazy (hodně ovoce a zeleniny, nebo zvlášť víc ovoce / víc zeleniny, víc bílkovin, víc vlákniny, méně cukru, méně soli). Každá základní potravina má v `foods.js` druh (`KIND`), podle něj se pozná, co ke stylu sedí. Hledání skryje, co nesedí, ale když to napíšeš, najde to (ve skupině „Nesedí k tomu, jak jíš“). Low-carb drží sacharidy na 100 g, carnivore na 25 g a nesleduje vlákninu, zbytek doplní tuky; víc bílkovin = +0,2 g/kg, méně cukru = limit 5 % kcal, víc vlákniny = 18 g na 1000 kcal místo 14, méně soli = limit 4 g místo 5.
- **Co si dát?** karta na hlavní obrazovce: zhruba 55 nápadů na jídlo složených ze základních potravin (`IDEAS` ve `foods.js`). Vybere ty, které sedí ke stylu a k jídlu dne, přepočítá porce (po čtvrtinách) na to, co na to jídlo zbývá, a seřadí je podle bílkovin, ovoce a zeleniny, cukru a toho, co už dnes bylo. „Zapsat“ přidá všechny části jedním ťuknutím. Při důrazu na ovoce a zeleninu je pod kruhem 5 teček, při „víc ovoce“ 2 a při „víc zeleniny“ 3 (porce = 80 g). „Ovoce a zelenina“ a samostatné „ovoce“ / „zelenina“ se navzájem vylučují.
- **Produkt chybí v Open Food Facts:** formulář na opsání etikety (na 100 g), uloží se natrvalo.
- Úprava a mazání záznamů s posuvníkem gramáže, „Vrátit“ po přidání i smazání, hvězdička = oblíbené.
- **Offline:** service worker drží všechny soubory, naskenované produkty jsou uložené v aplikaci.
- **Data:** stažení zálohy (JSON), obnovení ze zálohy, smazání všeho.

## Autoři a podpora
Na stránce pro počítač v patičce a v aplikaci dole v Nastavení: „Made by ⭐ Hrot and Claude“ (pixelová hvězda Hrotu, odkaz na hrot.org) a tlačítko „♥ Support me“ (česky „♥ Podpoř mě“). To otevře okno s podporou v pořadí Buy Me a Coffee, Liberapay, Bitcoin, Lightning, Monero (adresy jako na hrot.org/contact.html, `SUPPORT` v `js/app.js`).

## Soubory
- `index.html`, `app.css`, `manifest.webmanifest`, `sw.js` (při každé změně souborů zvýšit `V`), `CNAME` (adresa sousto.hrot.org pro GitHub Pages)
- `js/app.js` obrazovky a logika, `js/i18n.js` všechny texty (EN + CS), `js/foods.js` základní potraviny, `js/store.js` úložiště, `js/scan.js` čtečka a Open Food Facts
- `fonts/` Unbounded a Figtree (OFL), `vendor/` ZXing (Apache 2.0) a qrcode-generator (MIT)
- Ikony: `python3 make-icons.py` (potřebuje Pillow), logo jako SVG v křivkách: `python3 make-wordmark.py` (potřebuje fonttools)
- `store/` snímky obrazovky (používá je i hrot.org v sekci Development → Apps)

## Identita
Barvy: pistácie `#B5D06A`, okurka `#22351C`, malina `#E23D64` (bílkoviny, hlavní akce), žloutek `#FFC83D` (tréninkový den), smetana `#FBFAF3`, noc `#121A10`. Písma Unbounded (čísla, nadpisy) a Figtree (text). Logo: kruh s výrazným ukousnutím vpravo nahoře (tři oblouky, r = 13,5 na vzdálenosti 42 od středu), slovní značka malými písmeny „sousto“. Tón: kamarád, ne trenér, bez výčitek.

## Dál
2. AI z textu a hlasu (malý backend s limitem na uživatele), 3. AI z fotky jídla a etiket, 4. recepty s proměnnou, „co si mám ještě dát“, nákupní seznam, grafy, váha, série, připomínky, volitelný účet a synchronizace.

## Stěhování z hrot.org/sousto
Na staré adrese (repozitář qrust44.github.io, složka `sousto/`) je jen `index.html`, který si v telefonu přečte dosavadní záznamy (IndexedDB `sousto` / `kv`, případně localStorage `sousto`), zabalí je (gzip, base64url) a pošle sem v odkazu za `#import=`. Část za `#` se na server neposílá. Nová adresa je převezme jen tehdy, když tu ještě žádné záznamy nejsou. Starý service worker (`sousto/sw.js`) při aktualizaci smaže svou offline kopii, odregistruje se a stránku znovu načte, takže se přesměrování spustí i u lidí, kteří měli Sousto uložené offline.
