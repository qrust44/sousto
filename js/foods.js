// Built-in basics, per 100 g (drinks per 100 ml). Approximate values from USDA FoodData Central
// and Czech food tables, rounded. Columns: id, English, Czech, kcal, protein, carbs, fat, fibre, sugar, salt, portions [g, en, cs].
const RAW = [
  ["roll", "Bread roll", "Rohlík", 290, 9, 56, 3.5, 2.5, 3, 1.3, [[43, "1 roll", "1 rohlík"]]],
  ["bread-rye", "Rye bread", "Chléb žitnopšeničný", 240, 8, 48, 1.5, 6, 3, 1.2, [[50, "1 slice", "1 krajíc"]]],
  ["bread-ww", "Wholemeal bread", "Celozrnný chléb", 247, 13, 41, 3.4, 7, 6, 1.1, [[40, "1 slice", "1 plátek"]]],
  ["oats", "Oats (dry)", "Ovesné vločky", 379, 13, 68, 6.5, 10, 1, 0, [[40, "1 serving", "1 porce"]]],
  ["muesli", "Muesli", "Müsli", 370, 10, 64, 6, 8, 20, 0.1, [[50, "1 bowl", "1 miska"]]],
  ["cornflakes", "Cornflakes", "Kukuřičné lupínky", 357, 7.5, 84, 0.4, 3, 8, 1.6, [[30, "1 bowl", "1 miska"]]],
  ["rice", "Rice, cooked", "Rýže vařená", 130, 2.7, 28, 0.3, 0.4, 0, 0, [[150, "1 portion", "1 porce"]]],
  ["pasta", "Pasta, cooked", "Těstoviny vařené", 158, 5.8, 31, 0.9, 1.8, 0.6, 0, [[200, "1 portion", "1 porce"]]],
  ["potato", "Potatoes, boiled", "Brambory vařené", 87, 1.9, 20, 0.1, 1.8, 0.9, 0, [[100, "1 potato", "1 brambora"], [200, "1 portion", "1 porce"]]],
  ["dumpling", "Bread dumpling", "Houskový knedlík", 220, 7, 45, 1.5, 2, 2, 1, [[40, "1 slice", "1 knedlík"]]],
  ["tortilla", "Wheat tortilla", "Tortilla pšeničná", 310, 8, 52, 7, 3, 3, 1.2, [[60, "1 tortilla", "1 tortilla"]]],
  ["pancake", "Pancake (crêpe)", "Palačinka", 227, 6, 28, 10, 1, 5, 0.4, [[70, "1 pancake", "1 palačinka"]]],
  ["egg", "Egg", "Vejce", 143, 12.6, 0.7, 9.5, 0, 0.4, 0.4, [[50, "1 egg", "1 vejce"]]],
  ["milk15", "Milk 1.5 %", "Mléko polotučné", 46, 3.4, 4.8, 1.5, 0, 4.8, 0.1, [[250, "1 glass", "1 sklenice"]]],
  ["milk35", "Milk 3.5 %", "Mléko plnotučné", 64, 3.3, 4.7, 3.5, 0, 4.7, 0.1, [[250, "1 glass", "1 sklenice"]]],
  ["yog-greek", "Greek yogurt 0 %", "Řecký jogurt 0 %", 59, 10, 3.6, 0.4, 0, 3.2, 0.1, [[150, "1 cup", "1 kelímek"]]],
  ["yog-white", "Plain yogurt 3 %", "Bílý jogurt 3 %", 63, 4, 5, 3, 0, 5, 0.1, [[150, "1 cup", "1 kelímek"]]],
  ["skyr", "Skyr", "Skyr", 63, 11, 4, 0.2, 0, 4, 0.1, [[150, "1 cup", "1 kelímek"]]],
  ["quark", "Quark, half-fat", "Tvaroh polotučný", 118, 17, 3.5, 4.5, 0, 3.5, 0.1, [[250, "1 tub", "1 vanička"]]],
  ["cottage", "Cottage cheese", "Cottage sýr", 98, 11, 3.4, 4.3, 0, 2.7, 0.9, [[150, "1 cup", "1 kelímek"]]],
  ["edam", "Edam cheese 30 %", "Eidam 30 %", 262, 28, 1, 16, 0, 0.5, 1.8, [[20, "1 slice", "1 plátek"]]],
  ["mozzarella", "Mozzarella", "Mozzarella", 254, 18, 2, 19, 0, 1, 0.6, [[125, "1 ball", "1 kulička"]]],
  ["parmesan", "Parmesan", "Parmazán", 431, 38, 4, 29, 0, 0.9, 1.6, [[10, "1 tbsp grated", "1 lžíce"]]],
  ["butter", "Butter", "Máslo", 717, 0.9, 0.1, 81, 0, 0.1, 0, [[10, "1 knob", "na chleba"]]],
  ["oil", "Olive oil", "Olivový olej", 884, 0, 0, 100, 0, 0, 0, [[13, "1 tbsp", "1 lžíce"]]],
  ["chicken", "Chicken breast, cooked", "Kuřecí prsa pečená", 165, 31, 0, 3.6, 0, 0, 0.2, [[150, "1 portion", "1 porce"]]],
  ["chicken-raw", "Chicken breast, raw", "Kuřecí prsa syrová", 110, 23, 0, 1.2, 0, 0, 0.2, [[150, "1 portion", "1 porce"]]],
  ["pork", "Pork tenderloin, cooked", "Vepřová panenka pečená", 143, 26, 0, 3.5, 0, 0, 0.1, [[150, "1 portion", "1 porce"]]],
  ["beef-mince", "Beef mince 20 %, raw", "Hovězí mleté 20 %", 254, 17, 0, 20, 0, 0, 0.2, [[125, "1 portion", "1 porce"]]],
  ["ham", "Ham", "Šunka", 110, 20, 1, 3, 0, 1, 2, [[20, "1 slice", "1 plátek"]]],
  ["salami", "Salami", "Salám", 400, 22, 1, 34, 0, 1, 4, [[8, "1 slice", "1 kolečko"]]],
  ["sausage", "Frankfurter", "Párek", 270, 12, 2, 24, 0, 1, 2, [[50, "1 sausage", "1 párek"]]],
  ["salmon", "Salmon, cooked", "Losos pečený", 206, 22, 0, 13, 0, 0, 0.2, [[125, "1 fillet", "1 filet"]]],
  ["tuna", "Tuna in water", "Tuňák ve vlastní šťávě", 116, 26, 0, 1, 0, 0, 0.8, [[120, "1 can", "1 konzerva"]]],
  ["tofu", "Tofu", "Tofu", 144, 15.7, 3.5, 8.7, 2.3, 0.6, 0, [[100, "1 portion", "1 porce"]]],
  ["lentils", "Lentils, cooked", "Čočka vařená", 116, 9, 20, 0.4, 8, 1.8, 0, [[200, "1 portion", "1 porce"]]],
  ["chickpeas", "Chickpeas, cooked", "Cizrna vařená", 164, 8.9, 27, 2.6, 7.6, 4.8, 0, [[150, "1 portion", "1 porce"]]],
  ["goulash", "Beef goulash", "Hovězí guláš", 130, 11, 5, 7, 1, 2, 1.1, [[250, "1 portion", "1 porce"]]],
  ["svickova", "Svíčková (beef in cream sauce)", "Svíčková na smetaně", 150, 9, 8, 9, 1, 4, 1, [[250, "1 portion", "1 porce"]]],
  ["schnitzel", "Pork schnitzel", "Vepřový řízek", 260, 20, 10, 15, 0.5, 0.5, 1, [[150, "1 schnitzel", "1 řízek"]]],
  ["fried-cheese", "Fried cheese", "Smažený sýr", 330, 16, 14, 23, 0.5, 1, 1.6, [[150, "1 portion", "1 porce"]]],
  ["bolognese", "Spaghetti bolognese", "Špagety boloňské", 150, 7, 20, 5, 1.5, 3, 0.7, [[350, "1 plate", "1 talíř"]]],
  ["pizza", "Pizza margherita", "Pizza margherita", 266, 11, 33, 10, 2.3, 3.6, 1.3, [[110, "1 slice", "1 dílek"], [400, "whole", "celá"]]],
  ["burger", "Hamburger", "Hamburger", 254, 13, 24, 12, 1.5, 5, 1.2, [[220, "1 burger", "1 burger"]]],
  ["fries", "French fries", "Hranolky", 312, 3.4, 41, 15, 3.8, 0.3, 0.5, [[150, "1 portion", "1 porce"]]],
  ["soup", "Chicken noodle soup", "Kuřecí vývar s nudlemi", 35, 2.5, 4, 1, 0.3, 0.4, 0.8, [[300, "1 bowl", "1 talíř"]]],
  ["banana", "Banana", "Banán", 89, 1.1, 23, 0.3, 2.6, 12, 0, [[120, "1 banana", "1 banán"]]],
  ["apple", "Apple", "Jablko", 52, 0.3, 14, 0.2, 2.4, 10, 0, [[180, "1 apple", "1 jablko"]]],
  ["orange", "Orange", "Pomeranč", 47, 0.9, 12, 0.1, 2.4, 9, 0, [[150, "1 orange", "1 pomeranč"]]],
  ["strawberries", "Strawberries", "Jahody", 32, 0.7, 7.7, 0.3, 2, 4.9, 0, [[150, "1 bowl", "1 miska"]]],
  ["blueberries", "Blueberries", "Borůvky", 57, 0.7, 14, 0.3, 2.4, 10, 0, [[100, "1 handful", "1 hrst"]]],
  ["grapes", "Grapes", "Hroznové víno", 69, 0.7, 18, 0.2, 0.9, 16, 0, [[100, "1 bunch", "1 hrozen"]]],
  ["tomato", "Tomato", "Rajče", 18, 0.9, 3.9, 0.2, 1.2, 2.6, 0, [[120, "1 tomato", "1 rajče"]]],
  ["cucumber", "Cucumber", "Okurka", 15, 0.7, 3.6, 0.1, 0.5, 1.7, 0, [[200, "half", "půlka"]]],
  ["pepper", "Bell pepper", "Paprika", 31, 1, 6, 0.3, 2.1, 4.2, 0, [[150, "1 pepper", "1 paprika"]]],
  ["carrot", "Carrot", "Mrkev", 41, 0.9, 10, 0.2, 2.8, 4.7, 0.2, [[80, "1 carrot", "1 mrkev"]]],
  ["broccoli", "Broccoli, cooked", "Brokolice vařená", 35, 2.4, 7, 0.4, 3.3, 1.4, 0, [[150, "1 portion", "1 porce"]]],
  ["greens", "Salad leaves", "Listový salát", 17, 1.3, 3, 0.2, 2, 1, 0, [[80, "1 bowl", "1 miska"]]],
  ["avocado", "Avocado", "Avokádo", 160, 2, 8.5, 14.7, 6.7, 0.7, 0, [[70, "half", "půlka"]]],
  ["choc-dark", "Dark chocolate 70 %", "Hořká čokoláda 70 %", 598, 7.8, 46, 43, 11, 24, 0, [[6, "1 square", "1 kostička"], [100, "1 bar", "1 tabulka"]]],
  ["choc-milk", "Milk chocolate", "Mléčná čokoláda", 535, 7.7, 59, 30, 3.4, 52, 0.2, [[6, "1 square", "1 kostička"], [100, "1 bar", "1 tabulka"]]],
  ["almonds", "Almonds", "Mandle", 579, 21, 22, 50, 12.5, 4.4, 0, [[30, "1 handful", "1 hrst"]]],
  ["walnuts", "Walnuts", "Vlašské ořechy", 654, 15, 14, 65, 6.7, 2.6, 0, [[30, "1 handful", "1 hrst"]]],
  ["pb", "Peanut butter", "Arašídové máslo", 588, 25, 20, 50, 6, 9, 1, [[16, "1 tbsp", "1 lžíce"]]],
  ["honey", "Honey", "Med", 304, 0.3, 82, 0, 0.2, 82, 0, [[7, "1 tsp", "1 lžička"]]],
  ["sugar", "Sugar", "Cukr", 387, 0, 100, 0, 0, 100, 0, [[4, "1 tsp", "1 lžička"]]],
  ["crisps", "Crisps", "Chipsy", 536, 7, 53, 35, 4.4, 0.5, 1.5, [[30, "1 handful", "1 hrst"], [60, "1 bag", "1 sáček"]]],
  ["icecream", "Vanilla ice cream", "Vanilková zmrzlina", 207, 3.5, 24, 11, 0.7, 21, 0.2, [[60, "1 scoop", "1 kopeček"]]],
  ["beer", "Beer, lager", "Pivo ležák 12°", 43, 0.4, 3.6, 0, 0, 0.2, 0, [[500, "1 pint (0.5 l)", "1 velké (0,5 l)"], [300, "small (0.3 l)", "malé (0,3 l)"]]],
  ["wine", "Wine", "Víno", 85, 0.1, 2.6, 0, 0, 0.6, 0, [[150, "1 glass", "1 sklenka"]]],
  ["cola", "Cola", "Kola", 42, 0, 10.6, 0, 0, 10.6, 0, [[330, "1 can", "1 plechovka"]]],
  ["oj", "Orange juice", "Pomerančový džus", 45, 0.7, 10, 0.2, 0.2, 8.4, 0, [[250, "1 glass", "1 sklenice"]]],
  ["cappuccino", "Cappuccino", "Cappuccino", 41, 2.2, 3.3, 2.1, 0, 3.3, 0.1, [[180, "1 cup", "1 šálek"]]],
  ["coffee", "Black coffee", "Černá káva", 2, 0.3, 0, 0, 0, 0, 0, [[150, "1 cup", "1 šálek"]]],
  // Added for the eating styles: more plant, fish and low-carb basics.
  ["soymilk", "Soy drink, unsweetened", "Sójový nápoj neslazený", 39, 3.3, 2.5, 1.8, 0.5, 1, 0.1, [[250, "1 glass", "1 sklenice"]]],
  ["oatmilk", "Oat drink", "Ovesný nápoj", 45, 1, 6.6, 1.5, 0.8, 3.3, 0.1, [[250, "1 glass", "1 sklenice"]]],
  ["soyyog", "Soy yogurt", "Sójový jogurt", 50, 4, 2.5, 2.3, 0.8, 1, 0.1, [[150, "1 cup", "1 kelímek"]]],
  ["tempeh", "Tempeh", "Tempeh", 192, 20, 7.6, 10.8, 5, 0.5, 0, [[100, "1 portion", "1 porce"]]],
  ["beans", "Red beans, cooked", "Červené fazole vařené", 127, 8.7, 22.8, 0.5, 6.4, 0.3, 0, [[150, "1 portion", "1 porce"]]],
  ["peas", "Green peas", "Hrášek", 81, 5.4, 14.5, 0.4, 5.1, 5.7, 0, [[100, "1 portion", "1 porce"]]],
  ["edamame", "Edamame", "Edamame", 121, 11.9, 8.9, 5.2, 5.2, 2.2, 0, [[100, "1 bowl", "1 miska"]]],
  ["hummus", "Hummus", "Hummus", 166, 7.9, 14.3, 9.6, 6, 0.3, 0.9, [[30, "2 tbsp", "2 lžíce"], [100, "1 tub", "1 vanička"]]],
  ["falafel", "Falafel", "Falafel", 333, 13.3, 31.8, 17.8, 4.9, 2, 0.8, [[17, "1 ball", "1 kulička"], [85, "5 balls", "5 kuliček"]]],
  ["plantprot", "Plant protein powder", "Rostlinný protein", 380, 78, 6, 7, 3, 1, 1.5, [[30, "1 scoop", "1 odměrka"]]],
  ["whey", "Whey protein", "Syrovátkový protein", 380, 78, 8, 5, 0, 5, 0.5, [[30, "1 scoop", "1 odměrka"]]],
  ["quinoa", "Quinoa, cooked", "Quinoa vařená", 120, 4.4, 21.3, 1.9, 2.8, 0.9, 0, [[150, "1 portion", "1 porce"]]],
  ["buckwheat", "Buckwheat, cooked", "Pohanka vařená", 92, 3.4, 20, 0.6, 2.7, 0.9, 0, [[150, "1 portion", "1 porce"]]],
  ["couscous", "Couscous, cooked", "Kuskus vařený", 112, 3.8, 23, 0.2, 1.4, 0.1, 0, [[150, "1 portion", "1 porce"]]],
  ["ricecake", "Rice cake", "Rýžový chlebíček", 387, 8, 82, 2.8, 4, 0.9, 0, [[8, "1 cake", "1 chlebíček"]]],
  ["sweetpotato", "Sweet potato, baked", "Batáty pečené", 90, 2, 20.7, 0.2, 3.3, 6.5, 0.1, [[150, "1 portion", "1 porce"]]],
  ["spinach", "Spinach", "Špenát", 23, 2.9, 3.6, 0.4, 2.2, 0.4, 0.2, [[100, "1 portion", "1 porce"]]],
  ["zucchini", "Courgette", "Cuketa", 17, 1.2, 3.1, 0.3, 1, 2.5, 0, [[200, "1 courgette", "1 cuketa"]]],
  ["mushrooms", "Mushrooms", "Žampiony", 22, 3.1, 3.3, 0.3, 1, 2, 0, [[100, "1 handful", "1 hrst"]]],
  ["cauliflower", "Cauliflower, cooked", "Květák vařený", 23, 1.8, 4.1, 0.5, 2.3, 2, 0, [[150, "1 portion", "1 porce"]]],
  ["vegmix", "Mixed vegetables, cooked", "Zeleninová směs vařená", 65, 2.9, 13, 0.5, 4, 3, 0.1, [[150, "1 portion", "1 porce"]]],
  ["sauerkraut", "Sauerkraut", "Kysané zelí", 19, 0.9, 4.3, 0.1, 2.9, 1.8, 1.7, [[100, "1 portion", "1 porce"]]],
  ["pear", "Pear", "Hruška", 57, 0.4, 15, 0.1, 3.1, 10, 0, [[170, "1 pear", "1 hruška"]]],
  ["kiwi", "Kiwi", "Kiwi", 61, 1.1, 15, 0.5, 3, 9, 0, [[75, "1 kiwi", "1 kiwi"]]],
  ["mango", "Mango", "Mango", 60, 0.8, 15, 0.4, 1.6, 13.7, 0, [[150, "half", "půlka"]]],
  ["raspberries", "Raspberries", "Maliny", 52, 1.2, 12, 0.7, 6.5, 4.4, 0, [[125, "1 bowl", "1 miska"]]],
  ["mandarin", "Mandarin", "Mandarinka", 53, 0.8, 13.3, 0.3, 1.8, 10.6, 0, [[80, "1 mandarin", "1 mandarinka"]]],
  ["dates", "Dates, dried", "Datle sušené", 282, 2.5, 75, 0.4, 8, 63, 0, [[24, "3 dates", "3 datle"]]],
  ["chia", "Chia seeds", "Chia semínka", 486, 17, 42, 31, 34, 0, 0, [[12, "1 tbsp", "1 lžíce"]]],
  ["sunflower", "Sunflower seeds", "Slunečnicová semínka", 584, 21, 20, 51, 8.6, 2.6, 0, [[15, "1 tbsp", "1 lžíce"]]],
  ["peanuts", "Peanuts", "Arašídy", 567, 26, 16, 49, 8.5, 4, 0, [[30, "1 handful", "1 hrst"]]],
  ["cashews", "Cashews", "Kešu", 553, 18, 30, 44, 3.3, 6, 0, [[30, "1 handful", "1 hrst"]]],
  ["jam", "Jam", "Džem", 250, 0.4, 62, 0, 1, 50, 0, [[20, "1 tbsp", "1 lžíce"]]],
  ["turkey", "Turkey breast, cooked", "Krůtí prsa pečená", 147, 30, 0, 2, 0, 0, 0.2, [[150, "1 portion", "1 porce"]]],
  ["chicken-thigh", "Chicken thigh, cooked, skinless", "Kuřecí stehno bez kůže", 177, 24, 0, 8.2, 0, 0, 0.2, [[150, "1 portion", "1 porce"]]],
  ["steak", "Beef steak, cooked", "Hovězí steak", 217, 30, 0, 10, 0, 0, 0.1, [[200, "1 steak", "1 steak"]]],
  ["bacon", "Bacon, fried", "Slanina opečená", 470, 33, 1, 37, 0, 0, 4, [[10, "1 rasher", "1 plátek"]]],
  ["cod", "Cod, cooked", "Treska pečená", 105, 23, 0, 0.9, 0, 0, 0.3, [[150, "1 fillet", "1 filet"]]],
  ["trout", "Trout, cooked", "Pstruh pečený", 150, 22, 0, 7, 0, 0, 0.1, [[150, "1 fillet", "1 filet"]]],
  ["sardines", "Sardines in oil, drained", "Sardinky v oleji", 208, 25, 0, 11.5, 0, 0, 0.8, [[90, "1 can", "1 konzerva"]]],
  ["shrimp", "Prawns, cooked", "Krevety vařené", 99, 24, 0.2, 0.3, 0, 0, 0.6, [[100, "1 portion", "1 porce"]]],
  ["mackerel", "Smoked mackerel", "Uzená makrela", 305, 19, 0, 25, 0, 0, 2.5, [[100, "1 portion", "1 porce"]]],
  ["kefir", "Kefir", "Kefír", 55, 3.4, 4.5, 2, 0, 4.5, 0.1, [[250, "1 glass", "1 sklenice"]]],
  ["feta", "Feta", "Feta", 264, 14, 4, 21, 0, 4, 2.5, [[50, "1 portion", "1 porce"]]],
];

// What each food is, for the eating styles. Capitals say what animal it comes from:
// M meat, F fish or seafood, D dairy, E egg, H honey. Small letters are the group:
// g grain or starch, f fruit, v vegetable, p plant protein, n nuts and seeds, s sweet or snack, x drink, k cooked dish.
const KIND = {
  roll: "g", "bread-rye": "g", "bread-ww": "g", oats: "g", muesli: "g", cornflakes: "g", rice: "g", pasta: "g", potato: "g",
  dumpling: "gDE", tortilla: "g", pancake: "gDE", egg: "E", milk15: "D", milk35: "D", "yog-greek": "D", "yog-white": "D",
  skyr: "D", quark: "D", cottage: "D", edam: "D", mozzarella: "D", parmesan: "D", butter: "D", oil: "",
  chicken: "M", "chicken-raw": "M", pork: "M", "beef-mince": "M", ham: "M", salami: "M", sausage: "M", salmon: "F", tuna: "F",
  tofu: "p", lentils: "p", chickpeas: "p", goulash: "Mk", svickova: "MDk", schnitzel: "MEk", "fried-cheese": "DEk",
  bolognese: "Mk", pizza: "Dk", burger: "Mk", fries: "g", soup: "Mk",
  banana: "f", apple: "f", orange: "f", strawberries: "f", blueberries: "f", grapes: "f",
  tomato: "v", cucumber: "v", pepper: "v", carrot: "v", broccoli: "v", greens: "v", avocado: "v",
  "choc-dark": "s", "choc-milk": "sD", almonds: "n", walnuts: "n", pb: "n", honey: "sH", sugar: "s", crisps: "s", icecream: "sD",
  beer: "x", wine: "x", cola: "x", oj: "x", cappuccino: "xD", coffee: "x",
  soymilk: "x", oatmilk: "x", soyyog: "p", tempeh: "p", beans: "p", peas: "v", edamame: "p", hummus: "p", falafel: "pk", plantprot: "p",
  whey: "D", quinoa: "g", buckwheat: "g", couscous: "g", ricecake: "g", sweetpotato: "g", spinach: "v", zucchini: "v",
  mushrooms: "v", cauliflower: "v", vegmix: "v", sauerkraut: "v", pear: "f", kiwi: "f", mango: "f", raspberries: "f",
  mandarin: "f", dates: "fs", chia: "n", sunflower: "n", peanuts: "n", cashews: "n", jam: "s",
  turkey: "M", "chicken-thigh": "M", steak: "M", bacon: "M", cod: "F", trout: "F", sardines: "F", shrimp: "F", mackerel: "F",
  kefir: "D", feta: "D"
};

export const FOODS = RAW.map(([id, en, cs, kcal, p, c, f, fib, sug, salt, portions]) => ({
  id: "b:" + id, en, cs, per: { kcal, p, c, f, fib, sug, salt }, kind: KIND[id] ?? "",
  portions: portions.map(([g, pe, pc]) => ({ g, en: pe, cs: pc }))
}));

// Accent-insensitive matching, so "knedlik" finds "knedlík".
export const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/* ---------- eating styles ---------- */
export const DIETS = ["omni", "veg", "vegan", "pesc", "lowcarb", "carni"];
// Does one basic food fit a style? Low-carb and carnivore go by the numbers too.
export function fits(food, diet) {
  const k = food.kind || "", per = food.per;
  if (diet === "veg") return !/[MF]/.test(k);
  if (diet === "pesc") return !/M/.test(k);
  if (diet === "vegan") return !/[MFDEH]/.test(k);
  if (diet === "lowcarb") return per.c <= 15 && per.sug <= 10;
  if (diet === "carni") return /[MFDE]/.test(k) && per.c <= 5 && !/[sxk]/.test(k);
  return true;
}
// Fruit and vegetables count towards "5 a day" (juice doesn't).
export const isFV = food => /[fv]/.test(food.kind || "") && !/s/.test(food.kind || "");
// Which of the two it is, for when someone counts fruit and veg separately.
export const fvKind = food => isFV(food) ? (/f/.test(food.kind) ? "fruit" : "veg") : "";

// Meal ideas, built from the basics above. Grams are one normal portion; Sousto scales them to fit.
// slots: b breakfast, l lunch, d dinner, s snack.
const IDEAS_RAW = [
  ["oats-banana", "Porridge with banana", "Ovesná kaše s banánem", "b", [["oats", 50], ["milk15", 200], ["banana", 120]]],
  ["oats-soy", "Porridge on soy drink with blueberries", "Kaše na sójovém nápoji s borůvkami", "b", [["oats", 50], ["soymilk", 200], ["blueberries", 100], ["chia", 12]]],
  ["skyr-berries", "Skyr with blueberries and walnuts", "Skyr s borůvkami a ořechy", "bs", [["skyr", 150], ["blueberries", 100], ["walnuts", 15]]],
  ["yog-muesli", "Yogurt with muesli and strawberries", "Jogurt s müsli a jahodami", "b", [["yog-white", 150], ["muesli", 40], ["strawberries", 100]]],
  ["eggs-bread", "Eggs on rye bread with tomato", "Vejce s chlebem a rajčetem", "b", [["egg", 100], ["bread-rye", 50], ["tomato", 120]]],
  ["eggs-bacon", "Eggs and bacon", "Vajíčka se slaninou", "b", [["egg", 150], ["bacon", 20]]],
  ["quark-fruit", "Quark with strawberries", "Tvaroh s jahodami", "bs", [["quark", 200], ["strawberries", 150]]],
  ["tofu-scramble", "Tofu scramble with spinach on toast", "Míchané tofu se špenátem a chlebem", "b", [["tofu", 150], ["spinach", 100], ["bread-ww", 40], ["oil", 5]]],
  ["pb-toast", "Peanut butter toast with banana", "Chléb s arašídovým máslem a banánem", "b", [["bread-ww", 80], ["pb", 16], ["banana", 120]]],
  ["soyyog-bowl", "Soy yogurt with raspberries and seeds", "Sójový jogurt s malinami a semínky", "bs", [["soyyog", 150], ["raspberries", 125], ["sunflower", 15]]],
  ["avo-toast", "Avocado toast with an egg", "Chléb s avokádem a vejcem", "b", [["bread-ww", 80], ["avocado", 70], ["egg", 50]]],
  ["cottage-veg", "Cottage cheese with pepper and cucumber", "Cottage s paprikou a okurkou", "bs", [["cottage", 150], ["pepper", 150], ["cucumber", 100]]],
  ["omelette", "Ham and cheese omelette", "Omeleta se šunkou a sýrem", "bd", [["egg", 150], ["ham", 40], ["edam", 20], ["butter", 5]]],
  ["chicken-rice", "Chicken, rice and broccoli", "Kuře s rýží a brokolicí", "ld", [["chicken", 150], ["rice", 150], ["broccoli", 150]]],
  ["salmon-potato", "Salmon with potatoes and salad", "Losos s bramborem a salátem", "ld", [["salmon", 125], ["potato", 200], ["greens", 80]]],
  ["lentil-rice", "Lentils with rice and tomatoes", "Čočka s rýží a rajčaty", "ld", [["lentils", 200], ["rice", 150], ["tomato", 120]]],
  ["chickpea-couscous", "Chickpea couscous salad", "Cizrnový salát s kuskusem", "ld", [["chickpeas", 150], ["couscous", 150], ["pepper", 75], ["cucumber", 100], ["oil", 10]]],
  ["tofu-stirfry", "Tofu stir-fry with rice", "Tofu se zeleninou a rýží", "ld", [["tofu", 150], ["vegmix", 150], ["rice", 150], ["oil", 10]]],
  ["tempeh-quinoa", "Tempeh with quinoa and spinach", "Tempeh s quinoou a špenátem", "ld", [["tempeh", 100], ["quinoa", 150], ["spinach", 100], ["oil", 5]]],
  ["bean-wrap", "Bean wrap with avocado", "Fazolová tortilla s avokádem", "ld", [["tortilla", 60], ["beans", 120], ["tomato", 120], ["avocado", 35]]],
  ["tuna-pasta", "Pasta with tuna and tomatoes", "Těstoviny s tuňákem a rajčaty", "ld", [["pasta", 200], ["tuna", 120], ["tomato", 120]]],
  ["turkey-sweetpotato", "Turkey with sweet potato and salad", "Krůtí prsa s batáty a salátem", "ld", [["turkey", 150], ["sweetpotato", 200], ["greens", 80]]],
  ["steak-broccoli", "Steak with buttered broccoli", "Steak s brokolicí na másle", "ld", [["steak", 200], ["broccoli", 150], ["butter", 10]]],
  ["steak-eggs", "Steak and eggs", "Steak s vejci", "ld", [["steak", 200], ["egg", 100]]],
  ["cod-potato", "Cod with potatoes and carrot", "Treska s bramborem a mrkví", "ld", [["cod", 150], ["potato", 200], ["carrot", 80]]],
  ["trout-buckwheat", "Trout with buckwheat and cucumber", "Pstruh s pohankou a okurkou", "ld", [["trout", 150], ["buckwheat", 150], ["cucumber", 100]]],
  ["shrimp-pasta", "Prawn pasta with spinach", "Těstoviny s krevetami a špenátem", "ld", [["shrimp", 100], ["pasta", 200], ["spinach", 100], ["oil", 10]]],
  ["pork-sauerkraut", "Pork with sauerkraut and potatoes", "Vepřová panenka se zelím a bramborem", "ld", [["pork", 150], ["sauerkraut", 100], ["potato", 200]]],
  ["chicken-avo-salad", "Chicken salad with avocado", "Salát s kuřetem a avokádem", "ld", [["chicken", 120], ["greens", 80], ["tomato", 120], ["avocado", 70], ["oil", 10]]],
  ["greek-salad", "Salad with eggs and feta", "Salát s vejci a fetou", "ld", [["egg", 100], ["feta", 50], ["greens", 80], ["cucumber", 100], ["tomato", 120]]],
  ["falafel-wrap", "Falafel wrap with hummus", "Falafel v tortille s hummusem", "ld", [["falafel", 85], ["hummus", 30], ["tortilla", 60], ["cucumber", 100]]],
  ["caprese", "Mozzarella, tomatoes and bread", "Mozzarella s rajčaty a chlebem", "ld", [["mozzarella", 125], ["tomato", 240], ["bread-ww", 40]]],
  ["edamame-bowl", "Edamame rice bowl", "Miska s rýží a edamame", "ld", [["edamame", 100], ["rice", 150], ["carrot", 80], ["cucumber", 100]]],
  ["chicken-thighs", "Chicken thighs in butter", "Kuřecí stehna na másle", "ld", [["chicken-thigh", 200], ["butter", 10]]],
  ["sardine-bread", "Sardines on rye with tomato", "Sardinky s chlebem a rajčetem", "lds", [["sardines", 90], ["bread-rye", 50], ["tomato", 120]]],
  ["mackerel-eggs", "Smoked mackerel with eggs", "Uzená makrela s vejci", "ld", [["mackerel", 100], ["egg", 100]]],
  ["chicken-cauli", "Chicken thighs with cauliflower", "Kuřecí stehna s květákem", "ld", [["chicken-thigh", 150], ["cauliflower", 200], ["butter", 10]]],
  ["mushroom-buckwheat", "Buckwheat with mushrooms and peas", "Pohanka s žampiony a hráškem", "ld", [["buckwheat", 200], ["mushrooms", 150], ["peas", 100], ["oil", 10]]],
  ["apple-almonds", "Apple and almonds", "Jablko a mandle", "s", [["apple", 180], ["almonds", 20]]],
  ["greek-blue", "Greek yogurt with blueberries", "Řecký jogurt s borůvkami", "s", [["yog-greek", 150], ["blueberries", 100]]],
  ["carrot-hummus", "Carrots and hummus", "Mrkev s hummusem", "s", [["carrot", 160], ["hummus", 50]]],
  ["banana-pb", "Banana with peanut butter", "Banán s arašídovým máslem", "s", [["banana", 120], ["pb", 16]]],
  ["ham-cheese", "Ham and cheese", "Šunka se sýrem", "s", [["ham", 60], ["edam", 40]]],
  ["kefir-banana", "Kefir and a banana", "Kefír a banán", "s", [["kefir", 250], ["banana", 120]]],
  ["whey-shake", "Protein shake with milk", "Proteinový koktejl s mlékem", "s", [["whey", 30], ["milk15", 250]]],
  ["plant-shake", "Plant protein shake with banana", "Rostlinný proteinový koktejl s banánem", "s", [["plantprot", 30], ["soymilk", 250], ["banana", 120]]],
  ["edamame-snack", "A bowl of edamame", "Miska edamame", "s", [["edamame", 150]]],
  ["fruit-bowl", "Kiwi and mandarins", "Kiwi a mandarinky", "s", [["kiwi", 150], ["mandarin", 160]]],
  ["boiled-eggs", "Two boiled eggs", "Dvě vejce natvrdo", "s", [["egg", 100]]],
  ["veg-sticks", "Pepper and cucumber sticks", "Paprika a okurka na kousky", "s", [["pepper", 150], ["cucumber", 200]]],
  ["pear-cashews", "Pear and cashews", "Hruška a kešu", "s", [["pear", 170], ["cashews", 20]]],
  ["ricecake-pb", "Rice cakes with peanut butter", "Rýžové chlebíčky s arašídovým máslem", "s", [["ricecake", 24], ["pb", 16]]],
  ["salmon-butter", "Salmon in butter", "Losos na másle", "ld", [["salmon", 150], ["butter", 10]]],
  ["tuna-eggs", "Tuna with boiled eggs", "Tuňák s vejci natvrdo", "lds", [["tuna", 120], ["egg", 100]]],
  ["cottage-ham", "Cottage cheese with ham", "Cottage se šunkou", "bs", [["cottage", 150], ["ham", 40]]],
  ["muesli-oat", "Muesli with oat drink and a pear", "Müsli s ovesným nápojem a hruškou", "b", [["muesli", 50], ["oatmilk", 200], ["pear", 170]]],
  ["hummus-toast", "Hummus on rye with cucumber", "Chléb s hummusem a okurkou", "bs", [["bread-rye", 80], ["hummus", 50], ["cucumber", 100]]],
];
const byId = Object.fromEntries(FOODS.map(f => [f.id.slice(2), f]));
export const IDEAS = IDEAS_RAW.map(([id, en, cs, slots, parts]) => ({
  id, en, cs, slots, parts: parts.map(([f, g]) => { if (!byId[f]) throw new Error("idea " + id + ": no food " + f); return { food: byId[f], g }; })
}));
// An idea fits when every part does; low-carb counts the whole plate instead.
export function ideaFits(idea, diet) {
  if (diet === "lowcarb") {
    const c = idea.parts.reduce((s, x) => s + x.food.per.c * x.g / 100, 0), sug = idea.parts.reduce((s, x) => s + x.food.per.sug * x.g / 100, 0);
    return c <= 30 && sug <= 15;
  }
  return idea.parts.every(x => fits(x.food, diet));
}
