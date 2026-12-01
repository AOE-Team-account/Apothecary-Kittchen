# 食补小铺 · Apothecary Kittchen

A free, curious little shop for recipes, meal planning, and traditional Chinese food-nature notes.

The English name is spelled Kittchen (with a double t) on purpose: the shop's mascot is a kitten.

**Repository:** [AOE-Team-account/Apothecary-Kittchen](https://github.com/AOE-Team-account/Apothecary-Kittchen)

This is a static web app. It is free, has no ads, and does no tracking. All of your language choice, meal plan, basket and prices stay in your own browser. Nothing is sold here.

Live site (once GitHub Pages is enabled): <https://aoe-team-account.github.io/Apothecary-Kittchen/>

## Features

- A curated cabinet of 44 recipes, plus a library of 10,010 recipes across world cuisines
- English, 简体中文 and 繁體中文
- Food-nature (traditional food lore) notes, calories, a weekly meal ledger, a market basket, and a placeholder price book in RMB
- Works entirely in the browser: no account, no server of our own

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

- Food-nature notes are traditional Chinese food lore, shared as culture. They are **not medical advice** and not a claim that any food prevents, treats or cures any condition.
- Recipes are for general home cooking and may contain errors. Check quantities, times and temperatures yourself, and cook meat, eggs and seafood thoroughly unless you accept the risk of eating them raw.
- Diet and allergen information here is **incomplete and not certified**. No recipe is guaranteed vegan, vegetarian, halal, kosher, pork-free, gluten-free, nut-free or free of any other ingredient. Hidden animal products and allergens are common. Check labels, and ask a doctor about allergies or a medically prescribed diet.
- Much of the wording, including library recipes, was prepared with AI assistance and spot-checked by people. Each library recipe names a "reference recipe" for comparison only; we are not affiliated with or endorsed by those sites.
- Prices are placeholder figures in RMB, not live market data, and not an offer to sell. Nothing is sold on this site.

## Privacy

See [PRIVACY.md](PRIVACY.md). This shop does not collect personal data. Your choices stay in your browser (localStorage and IndexedDB). There are no third-party requests, analytics or cookies from this app. GitHub Pages, as the host, may log IP addresses for security.

## Licences

| Part | Licence |
| --- | --- |
| Code (`index.html`, `js/`, `css/`) | [MIT](LICENSE) |
| Recipe data (`data/`) | [CC BY-SA 4.0](LICENSE-DATA) |
| Artwork (`img/`) | [All rights reserved](LICENSE-ART) |
| Fonts (`fonts/`) | [SIL Open Font License 1.1](fonts/OFL.txt) |

## Credits

- Curated cabinet recipes: adapted and translated from [UniTools World Recipes](https://theunitools.com/en/data), shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Changes: translated, edited, and food-nature notes added.
- Library: adapted in our own words from public recipe pages; each record names its reference page. Part of the earliest batch was gathered with the help of [TheMealDB](https://www.themealdb.com/). Thank you to TheMealDB and its contributors.
- Fonts: Cormorant Garamond, ZCOOL XiaoWei, Noto Serif SC, Noto Serif TC, Noto Sans SC and Noto Sans TC, under the SIL Open Font License 1.1.

The in-app [Sources & licences](#/sources) page repeats this information.

## Report an error

If a recipe looks wrong, unsafe or mistranslated, or if you hold rights in something here and want it corrected or removed, please [open an issue](https://github.com/AOE-Team-account/Apothecary-Kittchen/issues/new/choose).
