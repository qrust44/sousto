# Sousto – počítání kalorií v telefonu

**Sousto** je webová aplikace (PWA) na počítání kalorií. Je primárně pro anglický trh, čeština je plnohodnotná. Jazyk se vybere podle telefonu a jde přepnout na první obrazovce nebo v Nastavení. Adresa: https://sousto.hrot.org/ (GitHub Pages z tohohle repozitáře, záznam CNAME `sousto` → `qrust44.github.io` u Porkbunu). Do 9. 12. 2026 byla na hrot.org/sousto/: tam teď zůstalo jen přesměrování, které záznamy z telefonu přenese sem (viz „Stěhování“ níž).

Bez účtu: všechno zůstává v prohlížeči v telefonu (IndexedDB). Ven jde jen číslo čárového kódu a hledaný text do Open Food Facts a, když si je člověk zapne, připomínky (viz níže).

## Co umí (fáze 1)
- **Úvodní průvodce:** jazyk, co sledovat (jen kalorie / + bílkoviny / makra / všechno), cíl (zhubnout / udržet / nabrat), tělo (pohlaví, věk, výška, váha), běžný den bez cvičení (4 úrovně) a cvičení (kolikrát týdně, jaký trénink, jak dlouho). Z toho se cíle spočítají samy: klidový den = Mifflin–St Jeor × běžný pohyb ± cíl (hubnutí −20 %, nejvýš −500 kcal; nabírání +300), tréninkový den = klidový + trénink (čistý MET × váha × délka). Bílkoviny 1,3–1,8 g/kg (při BMI nad 27 z váhy pro BMI 25). Uživatel vidí výsledek a krátké vysvětlení; ruční úprava je schovaná pod odkazem. V Nastavení se čísla přepočítají, když se změní údaje.
- **Návod „Přidat na plochu“** s výběrem telefonu a prohlížeče (iPhone: Safari, Chrome, Firefox, Brave; Android: Chrome, Samsung Internet, Firefox, Brave), předvybere se ten, ve kterém je stránka otevřená. Na Androidu i tlačítko Instalovat, když to prohlížeč nabídne.
- **Na počítači** se ukáže úvodní stránka: co Sousto je (bez účtu, zdarma, bez reklam, offline), že funkce placené jinde jsou tu zdarma, 6 funkcí a velký QR kód s logem „otevři v telefonu“ (jde to přeskočit).
- **Značka v aplikaci:** logo je nápis „soust“ s nakousnutým kroužkem místo posledního o (velikost kroužku `RING` v `js/app.js`, úvodní animace má stejná čísla v `index.html` a `app.css`), ikona je samotný kroužek. Při spuštění v telefonu úvodní animace (asi 2,4 s, počítá se až od chvíle, kdy je opravdu vidět): „soust“ vyjede, poslední „o“ se nakreslí jako kolečko a třikrát se do něj kousne, pak se ukáže aplikace (na počítači se neukazuje, při omezení animací jen krátce hotové logo), na hlavní obrazovce nahoře logo.
- **Hlavní obrazovka:** kruh „zbývá X kcal“ s ukousnutím, které se posouvá s tím, kolik je snědeno; přes limit zčervená. Pod ním bílkoviny / makra / vláknina, cukr, sůl podle nastavení. Přepínač klidový / tréninkový den (jiný limit kcal, víc sacharidů). Listování dny dozadu.
- **4 tlačítka:** Skenovat (čárový kód kamerou: nativní BarcodeDetector, jinak ZXing; dvě stejná čtení a kontrolní číslice; jde napsat i ručně), Hledat (asi 190 základních potravin + vlastní jídla + oblíbené + produkty z obchodů, bez ohledu na diakritiku), Rychle (jen kalorie a makra), Nedávné (oblíbené a nejčastější za 30 dní, jedním ťuknutím).
- **Hledání:** slova můžou být v libovolném pořadí a s jakoukoli českou koncovkou („jogurty proteinové“ najde „Proteinový jogurt“). Od 3 písmen se po krátké pauze hledá i v **produktech z obchodů** (Open Food Facts, `searchOFF` v `js/scan.js`, služba search.openfoodfacts.org): česky nejdřív produkty prodávané v Česku, anglicky podle jednotek ve Spojeném království nebo v USA, a když je jich málo, doplní se zbytek světa. Českým slovům se uřízne koncovka (proteinový → protein*), výsledky musí mít hledané slovo v názvu a ty se všemi slovy jdou první. Vybraný produkt se uloží mezi tvoje jídla jako po naskenování. Offline se ukáže jen hláška, místní hledání funguje dál. Pod výsledky je napsané, že se hledaný text posílá do Open Food Facts.
- **Jak jíš (bez AI):** v úvodu i v Nastavení styl (všechno, vegetarián, vegan, pescetarián, low-carb, carnivore) a důrazy (hodně ovoce a zeleniny, nebo zvlášť víc ovoce / víc zeleniny, víc bílkovin, víc vlákniny, méně cukru, méně soli). Každá základní potravina má v `foods.js` druh (`KIND`), podle něj se pozná, co ke stylu sedí. Hledání skryje, co nesedí, ale když to napíšeš, najde to (ve skupině „Nesedí k tomu, jak jíš“). Low-carb drží sacharidy na 100 g, carnivore na 25 g a nesleduje vlákninu, zbytek doplní tuky; víc bílkovin = +0,2 g/kg, méně cukru = limit 5 % kcal, víc vlákniny = 18 g na 1000 kcal místo 14, méně soli = limit 4 g místo 5.
- **Co si dát?** karta na hlavní obrazovce: zhruba 55 nápadů na jídlo složených ze základních potravin (`IDEAS` ve `foods.js`). Vybere ty, které sedí ke stylu a k jídlu dne, přepočítá porce (po čtvrtinách) na to, co na to jídlo zbývá, a seřadí je podle bílkovin, ovoce a zeleniny, cukru a toho, co už dnes bylo. „Zapsat“ přidá všechny části jedním ťuknutím. Při důrazu na ovoce a zeleninu je pod kruhem 5 teček, při „víc ovoce“ 2 a při „víc zeleniny“ 3 (porce = 80 g). „Ovoce a zelenina“ a samostatné „ovoce“ / „zelenina“ se navzájem vylučují.
- **Pití:** pod živinami řádek s kapkou: + přidá sklenici vody (250 ml), ťuknutí na řádek otevře Pití: 12 druhů (voda, perlivá, čaj, káva, káva s mlékem, mléko, džus, limonáda, limonáda bez cukru, energy drink, bez cukru, pivo), množství 100/250/330/500 ml nebo přesně, dnešní seznam s mazáním. Každý druh má podíl, kolik se počítá do pití (`DRINKS` v `js/app.js`: většina 1, káva 0,9, džus a limonáda 0,9, energy drink 0,85, pivo 0,6), a pití s kaloriemi se zapíše i jako jídlo (`ref` `dr:…`, smazání jednoho smaže i druhé). Cíl: automaticky asi 30 ml na kg váhy + asi 0,5 l na hodinu tréninku v tréninkový den, nebo vlastní v litrech, nebo vypnuto (`waterMode`, `water`). Ke dni se ukládá `drinks` (a starší `water` z 1.7.0 se počítá jako voda).
- **Přehled** (ikona sloupečků vedle ozubeného kola): série dní v řadě se zápisem (laskavě, vynechaný den nevadí; při prvním zápisu dne se ukáže i v hlášce), posledních 7 dní jako sloupečky proti cíli s průměry (šipkami starší týdny), váha s grafem vyhlazeného trendu (každé vážení se počítá asi z desetiny, záznamy jdou smazat) a **chytrý cíl**: z jídla a změny váhy za posledních až 28 dní (aspoň 4 vážení přes 14 dní a jídlo zapsané aspoň 70 % dní) spočítá, kolik tělo opravdu spálí (7 700 kcal na kg), a navrhne posun denního cíle. Jde po krocích nejvýš 250 kcal a pak týden čeká na nová data; „Teď ne“ odloží o týden. U automatických čísel se uloží jako `adj` (projeví se v rozpisu „Upraveno podle tvé váhy“, jde vrátit), u ručních se posunou obě čísla. Červená tečka na ikoně, když čeká návrh. Zapsaná váha aktualizuje váhu v profilu.
- **Kopírování:** u každého jídla tři tečky: přidat do dneška (u starších dní), uložit jako recept, smazat celé jídlo (s Vrátit). U staršího dne dole „Zkopírovat celý den do dneška“. V Nedávných nahoře „Jako včera“ po jídlech nebo celý den.
- **Recepty:** v Hledání „Nový recept“: název, suroviny (vyhledají se jako jídlo, gramy jdou přepsat), počet porcí. Zapisuje se jako jídlo na 100 g celku s porcemi 1 porce / 2 porce / celý recept; ovoce a zelenina se do teček počítají podílem (`fvp`). V Hledání skupina „Moje recepty“, úprava přes odkaz v okně s gramy. Recept jde uložit i z jídla dne.
- **Recepty z aplikace Panev** ([panev.hrot.org](https://panev.hrot.org), recepty a vaření od stejného autora): v aplikaci Panev jde v Nastavení zapnout tlačítko „Do Sousta“. To otevře odkaz `https://sousto.hrot.org/#recipe=…` s názvem jídla a hodnotami na jednu porci. Sousto ho přečte (`readRecipeLink` v `js/app.js`) a otevře okno s gramy jako u každého jídla: předvyplněná je jedna porce a jsou tam pilulky ½ porce, 1 porce a 2 porce. Zapisuje se na 100 g (`ref` `pv:…`, podtitul „Panev“) a ovoce a zelenina se počítají do teček podílem (`fvp`). Když odkaz nemá váhu porce, otevře se Rychlý zápis s vyplněnými čísly. Pokud Sousto ještě nemá hotový úvodní průvodce, recept počká, až průvodce skončí. Na iPhonu se odkaz z aplikace na ploše otevře v Safari, ne v Soustu na ploše. Panev ho proto zároveň zkopíruje a stačí ho **vložit do Hledání** v Soustu. Sousto nic neposílá zpátky. Formát odkazu je níže.
- **Nákupní seznam:** v Nápadech u každého nápadu „Na nákup“ (přidá suroviny), košík v hlavičce s počtem; odškrtávání, vlastní položky, smazání odškrtnutých, sdílení textu.
- **Produkt chybí v Open Food Facts:** formulář na opsání etikety (na 100 g), uloží se natrvalo.
- Úprava a mazání záznamů s posuvníkem gramáže, „Vrátit“ po přidání i smazání, hvězdička = oblíbené.
- **Offline:** service worker drží všechny soubory, naskenované produkty jsou uložené v aplikaci.
- **Připomínky** (Nastavení → Připomínky, vypnuté, dokud je člověk nezapne): snídaně, oběd, večeře, pití (3×) a vážení (jednou týdně), každá s vlastním časem a vypínačem, tlačítko „Poslat zkoušku“. Na iPhonu jen z ikony na ploše (iOS 16.4+), na Androidu v Chromu všude. Text oznámení skládá až telefon ze svých dat („Zbývá 640 kcal“, „Zatím 1,2 l z 2,5 l“), takže server nezná nic o jídle. Ťuknutí na pití nebo vážení otevře rovnou správné okno.
- **Server připomínek** (`push/worker.js`, Cloudflare Worker `sousto-push` + D1, cron každou minutu): ukládá jen adresu odběru od Applu/Googlu, časové pásmo, jazyk a zapnuté časy. Posílá prázdný budíček (šifrovaný podle RFC 8291, podepsaný VAPID), mrtvé odběry maže. Soukromý klíč VAPID je jen jako tajemství Workeru (`VAPID_PRIVATE`, `VAPID_PUBLIC`), v repozitáři není. Nasazení: tabulky `subs` a `slots` (`push/schema.sql`), vazba `DB`, cron `* * * * *`.
- **Jednotky** (Nastavení, i v úvodním průvodci u údajů o těle): metrické, britské (stone a libry, stopy a palce, pinty a unce) a americké (libry, stopy a palce, unce). Uložené je všechno pořád v kg, cm a ml (`units` jen mění, co se ukáže a píše; váha se ukládá na setiny kg, aby libry „necestovaly“). Jídlo zůstává v gramech, jak je na etiketách. První volba podle jazyka telefonu (en-US → americké, en-GB → britské).
- **Aktualizace:** nová verze se stáhne na pozadí a aplikace se do ní přepne sama, když to nikoho neruší: hned, pokud není nic otevřené, jinak při odchodu do pozadí. Při návratu do popředí se kontroluje, jestli nějaká není.
- **Data:** stažení zálohy (JSON), obnovení ze zálohy, přenos do jiného telefonu (záloha přes sdílení: AirDrop, zpráva…; kde sdílení souborů nejde, stáhne se), tabulka CSV (jídla, pití, váha; česky se středníkem a desetinnou čárkou, ochrana proti vzorcům), smazání všeho. Záloha a obnova berou i `weights`, `recipes` a `shop`.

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
2. AI z textu a hlasu (malý backend s limitem na uživatele), 3. AI z fotky jídla a etiket, 4. odznak na ikoně a zkratky na Androidu, volitelný účet a synchronizace.

## Odkaz na recept z aplikace Panev (`#recipe=`)
```
https://sousto.hrot.org/#recipe=j.<base64url(JSON)>
https://sousto.hrot.org/#recipe=g.<base64url(gzip(JSON))>
```
`j.` je JSON v UTF-8, `g.` totéž zabalené gzipem. base64url je base64 s `-` a `_` a bez `=` na konci. Část za `#` se na server neposílá. Všechny hodnoty jsou na **jednu porci**, chybějící klíče se berou jako neznámé:

```json
{"app":"panev","v":1,"name":"Shakshuka","lang":"cs","portion_g":509,"kcal":476,"protein":21.5,"carbs":39.4,
 "fat":25.7,"fiber":7.3,"sugar":13.1,"salt":2,"fvp":0.7,"fruit":0,"veg":0.7}
```

- `app` musí být `"panev"` a `v` musí být `1`, jinak se odkaz nepřijme.
- `name` je povinný, `kcal` taky (0–5000).
- `portion_g` je váha porce v gramech.
- `protein`, `carbs`, `fat`, `fiber`, `sugar` a `salt` jsou v gramech.
- `fvp` je podíl ovoce a zeleniny v porci (0–1). `fruit` a `veg` ho dělí na ovoce a zeleninu. Když chybí, počítá se celé `fvp` jako zelenina.
- Hodnoty mimo rozsah se oříznou a odkaz, který nejde přečíst, ukáže jen hlášku.

## Stěhování z hrot.org/sousto
Na staré adrese (repozitář qrust44.github.io, složka `sousto/`) je jen `index.html`, který si v telefonu přečte dosavadní záznamy (IndexedDB `sousto` / `kv`, případně localStorage `sousto`), zabalí je (gzip, base64url) a pošle sem v odkazu za `#import=`. Část za `#` se na server neposílá. Nová adresa je převezme jen tehdy, když tu ještě žádné záznamy nejsou. Starý service worker (`sousto/sw.js`) při aktualizaci smaže svou offline kopii, odregistruje se a stránku znovu načte, takže se přesměrování spustí i u lidí, kteří měli Sousto uložené offline.
