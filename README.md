# 狐喵喵的厨房 · Apothecary Kittchen

A free, curious little shop for recipes, meal planning, and traditional Chinese food-nature notes.

The English name is spelled Kittchen (with a double t) on purpose: the shop's mascot is a kitten.

**Repository:** [AOE-Team-account/Apothecary-Kittchen](https://github.com/AOE-Team-account/Apothecary-Kittchen)

This is a static web app. It is free, has no ads, and does no tracking. Everything you do here — your language choice, meal plan, pantry, basket and your own prices — stays in your own browser, on your own device. Nothing is sold here.

Live site: <https://aoe-team-account.github.io/Apothecary-Kittchen/>

## Features

- A curated cabinet of 44 recipes, plus a library of **50,273 recipes across 202 cuisines and an international collection** — including a candy shelf of homemade marshmallows, gummies and other sweets
- English, 简体中文 and 繁體中文
- Food-nature notes (traditional Chinese food lore; for other cuisines the lore is extrapolated and marked as such), calories, and per-recipe safety caution banners where a dish needs one
- **Recommended today**: a shelf that changes every day, picked on your device from the local date (works offline), with a Refresh button that rerolls the shelf
- A weekly meal ledger whose meal slots hold **more than one dish** — a main, a soup and a side for the same dinner — plus a pantry shelf, so the market basket lists only what you still need to buy
- A price book with a **reference-store selector**: 11 stores — Walmart, Costco and Sam's Club (US); Walmart, Real Canadian Superstore and Costco (Canada); 大全聯 Mega PX Mart (Taiwan); Walmart and 大润发 (China); ParknShop and Wellcome (Hong Kong). Every price is tagged **Published price** or **Estimate**; the method and the dataset's `updated` date are written up on the in-app Sources & licences page, and the figures are refreshed monthly by `pipeline/refresh_prices.py`
- **Local-market prices**: type in your own per-ingredient prices — they are stored only on your device and override the reference store
- An **Estimated week** total on the ledger, worked out from the same prices as the basket
- A phone-friendly shell: card-shuffle home, a 3D bookshelf, a flipping recipe deck, step-by-step cooking, and a More sheet for the ledger, basket, pantry and sources
- The original warm apothecary palette, cabinet of 44 recipes, 50,273-recipe library, servings scaling, low-calorie notes, price book and custom recipes all stay in place
- Works entirely in the browser: no account, no server of our own, no tracking

## Run locally

Serve the repository root over HTTP (the app will not load its data files from a raw `file://` path):

```bash
python3 -m http.server 8765
```

Then open <http://127.0.0.1:8765/>.

To mimic the GitHub Pages project-site path:

```bash
mkdir -p /tmp/ak-pages && cp -R . /tmp/ak-pages/Apothecary-Kittchen
cd /tmp/ak-pages
python3 -m http.server 8765
```

Then open <http://127.0.0.1:8765/Apothecary-Kittchen/>.

## Disclaimers

Please read [DISCLAIMER.md](DISCLAIMER.md) in full. In short:

- Food-nature notes are traditional Chinese food lore, shared as culture and education. They are **not medical advice**, and no food here is a medicine; this site promises no health outcome.
- Recipes are for general home cooking. They are **not checked for allergens** and are not medically reviewed: nuts, peanuts, gluten, dairy, egg, soy, shellfish, sesame and other allergens can hide in ingredients, so check every ingredient and label yourself. Cook meat, eggs and seafood thoroughly unless you accept the risk of eating them raw.
- Some dishes carry extra risks: very hot sugar syrup in candy-making, gummies and hard candy around young children, honey (never for babies under 1 year old), raw kidney beans and raw cassava. Some recipes carry their own caution banner in the app; [DISCLAIMER.md](DISCLAIMER.md) is the general backstop.
- Much of the wording, including library recipes, was prepared with AI assistance and spot-checked by people. Each library recipe names a "reference recipe" for comparison only; we are not affiliated with or endorsed by those sites.
- Prices are a mix of published prices and estimates, each tagged as such. They are **not live shop prices** and not an offer to sell. Nothing is sold on this site.

## Privacy

See [PRIVACY.md](PRIVACY.md). This shop does not collect personal data. Your choices stay in your browser (localStorage and IndexedDB), on your own device — including your meal plan, pantry and the prices you type in. There are no third-party requests, analytics or cookies from this app. GitHub Pages, as the host, may log IP addresses for security.

## Licences

| Part | Licence |
| --- | --- |
| Code (`index.html`, `js/`, `css/`) | [MIT](LICENSE) |
| Recipe data (`data/`) | [CC BY-SA 4.0](LICENSE-DATA) |
| Artwork (`img/`) | [All rights reserved](LICENSE-ART) |
| Fonts (`fonts/`) | [SIL Open Font License 1.1](fonts/OFL.txt) |

## Credits

- Curated cabinet recipes: adapted and translated from [UniTools World Recipes](https://theunitools.com/en/data), shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Changes: translated, edited, and food-nature notes added.
- Library: 50,273 recipes. 25,349 were adapted in our own words from public recipe pages, and each names its reference page; the other 24,924 are original International combinations, each linked to the cooking-technique reference it follows, with calories estimated from USDA FoodData Central. Recipe-level credits are in [data/library/recipe-additions-provenance.json](data/library/recipe-additions-provenance.json). Part of the earliest batch was gathered with the help of [TheMealDB](https://www.themealdb.com/). Thank you to TheMealDB and its contributors.
- Fonts: Cormorant Garamond, ZCOOL XiaoWei, Noto Serif SC, Noto Serif TC, Noto Sans SC and Noto Sans TC, under the SIL Open Font License 1.1.

The in-app [Sources & licences](#/sources) page repeats this information, and carries the price method, the safety notes and the privacy note in full.

## Report an error, or ask for a removal

If a recipe looks wrong, unsafe or mistranslated, or if you hold rights in something here and want it corrected or removed, please [open an issue](https://github.com/AOE-Team-account/Apothecary-Kittchen/issues/new/choose).
