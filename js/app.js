let STATE = {
  lang: localStorage.getItem("ak-lang") || "zh-Hans",
  recipes: [],
  ingredients: [],
  plan: {},
  favorites: [],
  extraList: [],
  checked: [],
  q: "",
  nature: "",
  cuisine: "",
  type: "",
  onlyFav: false,
  season: "all",
  picker: null,
  // Library (the 10k bundle under data/library/) — index loads lazily on first
  // visit, detail chunks load on demand; nothing is fetched at startup.
  libIndex: null,
  libLoading: false,
  libQ: "",
  libCuisine: "",
  libType: "",
  libNature: "",
  libTaste: "",
  libMaxKcal: "",
  libLimit: 120,
  libChunks: {},
  libChunkLoading: {},
  // Round 7: price-book shop map (ingredient id -> shop item id for the few
  // preparation ids that are not sold on their own), the onboarding setup
  // and the pantry shelf.
  shopMap: {},
  setup: null,
  pantry: [],
  setupDraft: null,
  pickerQ: "",
  priceQ: "",
  pantryQ: ""
};

document.addEventListener("DOMContentLoaded", async () => {
  try {
    const data = await seedIfNeeded();
    STATE.recipes = data.recipes;
    STATE.ingredients = data.ingredients;
    STATE.shopMap = data.shopMap || {};
    STATE.setup = await kvGet("setup", null);
    STATE.pantry = await kvGet("pantry", []);
    STATE.plan = await kvGet("plan", defaultPlan());
    STATE.favorites = await kvGet("favorites", []);
    STATE.extraList = await kvGet("extraList", []);
    STATE.checked = await kvGet("checked", []);
    const savedLang = await kvGet("lang", STATE.lang);
    STATE.lang = savedLang || STATE.lang;
    window.addEventListener("hashchange", render);
    render();
  } catch (err) {
    document.getElementById("app").innerHTML = "<div class='panel'><p>Could not load the shop. Serve this folder over http, not as a raw file.</p><pre>" + String(err) + "</pre></div>";
  }
});

function lang() { return STATE.lang; }
function tr(path) { return t(lang(), path); }
function txt(obj) { return pickText(obj, lang()); }

// Quantity text for the curated slips: a "toTaste" unit renders as the
// localised to-taste word — no number, no raw unit string (fix 8).
function qtyText(quantity, unit) {
  if (unit === "toTaste") return tr("toTaste");
  return [quantity, unit].filter(v => v != null && v !== "").join(" ");
}

// Price-book unit cells (round 4 follow-up, fix 4): a catalogue "unit" is
// normally a real unit (g, kg, ml, tbsp, piece…) that reads the same in
// every locale, but key-style values are i18n keys, not units — "toTaste"
// sat raw in the unit column for celery, fresh chilli and six other rows.
// unitText() is the price book's unit localisation path: known keys are
// localised, a unitNames.* entry wins when one exists, real units pass
// through, and any other camelCase key-style value falls back to the
// localised to-taste word rather than rendering raw.
const REAL_UNITS = new Set(["g", "kg", "ml", "l", "tbsp", "tsp", "clove", "piece", "slice", "sprig", "pinch"]);
function unitText(unit) {
  if (!unit) return "";
  if (unit === "toTaste") return tr("toTaste");
  const named = tr("unitNames." + unit);
  if (named !== "unitNames." + unit) return named;
  if (!REAL_UNITS.has(unit) && /^[a-z]+([A-Z][a-z]*)+$/.test(unit)) return tr("toTaste");
  return unit;
}

// Library note text (fix 2): a note is an EN string, or an
// {en, zh-Hans, zh-Hant} object when the bundle generator had a curated
// translation. zh modes show the translation and hide untranslated notes
// entirely; EN always shows the original.
function libNoteText(note) {
  if (!note) return "";
  if (typeof note === "object") {
    if (lang() === "en") return note.en || "";
    return note[lang()] || "";
  }
  return lang() === "en" ? note : "";
}

// Library quantity text (fix 5): a quantity with no unit gets the localised
// count word (pc / 个 / 個） instead of a bare number.
function libQtyText(i) {
  const unit = i.unit || "";
  if (i.quantity != null && i.quantity !== "" && !unit) return `${i.quantity} ${tr("countWord")}`;
  return [i.quantity, unit].filter(v => v != null && v !== "").join(" ");
}

function setLang(next) {
  STATE.lang = next;
  localStorage.setItem("ak-lang", next);
  kvSet("lang", next);
  render();
}

function route() {
  const h = (location.hash || "#/").replace(/^#/, "");
  const parts = h.split("/").filter(Boolean);
  if (parts[0] === "recipe" && parts[1]) return { name: "recipe", id: parts[1] };
  if (parts[0] === "library") return { name: "library" };
  if (parts[0] === "lib" && parts[1]) return { name: "lib", id: parts[1] };
  if (parts[0] === "plan") return { name: "plan" };
  if (parts[0] === "setup") return { name: "setup" };
  if (parts[0] === "pantry") return { name: "pantry" };
  if (parts[0] === "list") return { name: "list" };
  if (parts[0] === "prices") return { name: "prices" };
  if (parts[0] === "sources") return { name: "sources" };
  return { name: "home" };
}

function recipeById(id) { return STATE.recipes.find(r => r.id === id); }
function ingById(id) { return STATE.ingredients.find(i => i.id === id); }

// The shop item a recipe ingredient is bought as (round 7): most ids are
// their own shop item; a few preparation ids (egg yolk, lemon zest…) map
// onto the whole food via ingredients.json's shopMap.
function shopIdFor(id) { return (STATE.shopMap && STATE.shopMap[id]) || id; }
function shopItemFor(id) { return ingById(shopIdFor(id)); }

// Plan slot values: a plain id is a curated recipe; "lib:<id>" is a library
// recipe (round 7 — the planner searches both shelves).
function parseSlot(v) {
  if (!v) return null;
  if (typeof v === "string" && v.startsWith("lib:")) return { src: "lib", id: v.slice(4) };
  return { src: "cur", id: v };
}
function slotRecipe(v) {
  const p = parseSlot(v);
  if (!p) return null;
  if (p.src === "cur") return recipeById(p.id);
  const chunkNo = libChunkNoOf(p.id);
  const chunk = chunkNo != null ? STATE.libChunks[chunkNo] : null;
  return chunk ? chunk.find(x => x.id === p.id) : null;
}
function libChunkNoOf(id) {
  if (!STATE.libIndex) return null;
  const it = STATE.libIndex.items.find(x => x[0] === id);
  return it ? it[8] : null;
}
function slotName(v) {
  const p = parseSlot(v);
  if (!p) return "";
  if (p.src === "cur") { const r = recipeById(p.id); return r ? txt(r.name) : p.id; }
  if (STATE.libIndex) {
    const it = STATE.libIndex.items.find(x => x[0] === p.id);
    if (it) return libItemName(it);
  }
  const r = slotRecipe(v);
  return r ? txt(r.name) : p.id;
}
function slotHref(v) {
  const p = parseSlot(v);
  if (!p) return "#/plan";
  return p.src === "cur" ? `#/recipe/${p.id}` : `#/lib/${p.id}`;
}

function natureOf(r) {
  return (r.tcm && r.tcm.nature) || "neutral";
}

const SEAL_NATURES = ["cold", "cool", "neutral", "warm", "hot", "mixed"];
const TYPE_MARKS = { main: "wok", soup: "soup", snack: "steam", dessert: "dessert", drink: "drink", bread: "bread" };

// The seals are shop stamps: the painted Chinese seal image renders in every
// language (EN included), never a localised text pill.
function sealKey(r) {
  const tcm = r.tcm || {};
  if (tcm.mixed) return "mixed";
  const nat = natureOf(r);
  return SEAL_NATURES.includes(nat) ? nat : null;
}

function leanText(lean) {
  const name = tr("natures." + lean);
  if (String(lang()).startsWith("zh")) return "偏" + name;
  return "leaning " + String(name).toLowerCase();
}

function sealBadge(r) {
  const nat = natureOf(r);
  const tcm = r.tcm || {};
  const key = sealKey(r);
  if (key) {
    let cap = "";
    if (key === "mixed") {
      // Full caption, not just the lean: "Mixed hot-cold, leaning warm" /
      // "寒热并见，偏温" (round 3 polish, fix 7).
      if (tcm.lean) {
        const base = lang() === "en" ? "Mixed hot-cold" : tr("natures.mixed");
        const sep = lang() === "en" ? ", " : "，";
        cap = `<span class="seal-cap">${base}${sep}${leanText(tcm.lean)}</span>`;
      }
      // EN readers can't read the seal script: always caption the nature in EN.
      else if (lang() === "en") cap = `<span class="seal-cap">Mixed hot-cold</span>`;
    } else if (tcm.lean) {
      cap = `<span class="seal-cap">${natureShort(r)}</span>`;
    } else if (lang() === "en") {
      cap = `<span class="seal-cap">${tr("natures." + key)}</span>`;
    }
    return `<span class="seal-wrap"><img class="seal-img" src="./img/seal-${key}@2x.png" alt="${escapeAttr(natureShort(r))}">${cap}</span>`;
  }
  return `<span class="seal ${nat}${tcm.lean ? " lean" : ""}">${natureShort(r)}</span>`;
}

function natureBadge(r, label) {
  const nat = natureOf(r);
  const key = sealKey(r);
  if (key) {
    return `<img class="seal-img lg" src="./img/seal-${key}@2x.png" alt="${escapeAttr(label)}"><span class="nature-text">${tr("natureLabel")} · ${label}</span>`;
  }
  return `<span class="seal ${nat}" style="position:static;display:inline-grid;width:auto;height:auto;padding:6px 10px;border-radius:999px">${tr("natureLabel")} · ${label}</span>`;
}

function typeMark(r) {
  const m = TYPE_MARKS[r.category];
  return m ? `<img class="type-mark" src="./img/type-${m}.svg" alt="">` : "";
}

function natureShort(r) {
  const tcm = r.tcm || {};
  if (tcm.mixed) {
    if (tcm.lean) {
      const lean = tr("natures." + tcm.lean);
      if (String(lang()).startsWith("zh")) return tr("natures.mixed") + "，偏" + lean;
      return "Mixed hot-cold, leaning " + String(lean).toLowerCase();
    }
    // Match the shop-card caption for a lean-less mixed seal in EN.
    if (lang() === "en") return "Mixed hot-cold";
    return tr("natures.mixed");
  }
  if (tcm.lean && tcm.nature) {
    const base = tr("natures." + tcm.nature);
    const lean = tr("natures." + tcm.lean);
    if (String(lang()).startsWith("zh")) return base + "，偏" + lean;
    return base + ", leaning " + String(lean).toLowerCase();
  }
  // Plain natures: the short card wording from i18n, NOT the stored long
  // natureLabel ("mixed: cooling and warming…, leaning warm" style) — the
  // recipe slip and the shop cards must agree (round 4 follow-up, fix 3).
  // A stored label is kept only for natures outside the six seal natures,
  // which have no i18n short form.
  if (!SEAL_NATURES.includes(natureOf(r)) && tcm.natureLabel) return txt(tcm.natureLabel);
  return tr("natures." + natureOf(r));
}

function organLine(organs) {
  if (!organs || !organs.length) return "";
  const tip = tr("organTooltip") || "";
  if (lang() === "zh-Hans") {
    return `<div class="organ-line" title="${escapeAttr(tip)}">传统说法：归${organs.join("、")}经</div>`;
  }
  if (lang() === "zh-Hant") {
    return `<div class="organ-line" title="${escapeAttr(tip)}">傳統說法：歸${organs.join("、")}經</div>`;
  }
  return `<div class="organ-line" title="${escapeAttr(tip)}">Traditional channels (归经): ${organs.join(", ")}</div>`;
}

function render() {
  document.body.className = "lang-" + lang();
  const r = route();
  document.getElementById("mast").innerHTML = renderMast();
  document.getElementById("shelf").innerHTML = renderShelf(r.name === "lib" ? "library" : r.name);
  const root = document.getElementById("app");
  if (r.name === "home") root.innerHTML = renderHome();
  else if (r.name === "recipe") root.innerHTML = renderRecipe(r.id);
  else if (r.name === "library") root.innerHTML = renderLibrary();
  else if (r.name === "lib") root.innerHTML = renderLibRecipe(r.id);
  else if (r.name === "plan") root.innerHTML = renderPlan();
  else if (r.name === "setup") root.innerHTML = renderSetup();
  else if (r.name === "pantry") root.innerHTML = renderPantry();
  else if (r.name === "list") root.innerHTML = renderList();
  else if (r.name === "prices") root.innerHTML = renderPrices();
  else if (r.name === "sources") root.innerHTML = renderSources();
  root.innerHTML += `<div class="foot-links">
    <a class="foot-pill" href="#/sources">${pawSvg()}<span>${tr("navSources")}</span></a>
    <a class="foot-pill" href="https://github.com/AOE-Team-account/Apothecary-Kittchen/issues" target="_blank" rel="noopener">${pawSvg()}<span>${tr("reportError")}</span></a>
  </div>`;
  bind();
}

// Little paw print for the footer pills (round 7): drawn, not a font glyph.
function pawSvg() {
  return `<svg class="paw" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><ellipse cx="12" cy="16" rx="4.9" ry="4"/><circle cx="4.6" cy="11.4" r="2.1"/><circle cx="8.4" cy="7.2" r="2.3"/><circle cx="13.4" cy="6.4" r="2.3"/><circle cx="18" cy="8.6" r="2.2"/></svg>`;
}

// Sources & licences page (round 6 legal pass; replaces the old
// ATTRIBUTION.md preview text). All strings live in i18n.js.
function renderSources() {
  const uniUrl = "https://theunitools.com/en/data";
  const ccUrl = "https://creativecommons.org/licenses/by-sa/4.0/";
  return `<div class="panel">
    <h2 class="section-title">${tr("navSources")} <small>sources &amp; licences</small></h2>
    <p>${tr("sourcesIntro")}</p>
    <h3>${tr("sourcesUniToolsTitle")}</h3>
    <p>${tr("sourcesUniTools")}</p>
    <p class="source-line">${tr("source")}: <a href="${uniUrl}" target="_blank" rel="noopener">UniTools World Recipes</a> · ${tr("license")}: <a href="${ccUrl}" target="_blank" rel="noopener">CC BY-SA 4.0</a></p>
    <h3>${tr("sourcesMealDBTitle")}</h3>
    <p>${tr("sourcesLibrary")}</p>
    <h3>${tr("sourcesFontsTitle")}</h3>
    <p>${tr("sourcesFonts")}</p>
    <h3>${tr("sourcesArtTitle")}</h3>
    <p>${tr("sourcesArt")}</p>
    <h3>${tr("sourcesCodeTitle")}</h3>
    <p>${tr("sourcesCode")}</p>
    <h3>${tr("tcmTitle")}</h3>
    <div class="disclaimer">${tr("disclaimer")}</div>
    <div class="disclaimer">${tr("safetyNotice")}</div>
  </div>`;
}

// Food-safety caution lines (round 6 legal pass). Library records carry a
// `safety` code list from the bundle generator (legal_overrides.py); the
// curated 44 are scanned here with the same patterns.
function safetyLines(codes) {
  if (!codes || !codes.length) return "";
  const map = tr("safetyCautions") || {};
  const lines = codes.filter(c => map[c]).map(c =>
    `<p class="safety-line"><strong>!</strong> ${escapeAttr(map[c])}</p>`).join("");
  return lines;
}

function curatedSafety(r) {
  const ingNames = (r.ingredients || []).map(i => ((i.name || {}).en || "")).join(" ").toLowerCase();
  const name = ((r.name || {}).en || "").toLowerCase();
  const steps = (r.steps || []).map(s => ((s || {}).text || {}).en || "").join(" ").toLowerCase();
  const codes = [];
  if (ingNames.includes("ackee") || name.includes("ackee")) codes.push("ackee");
  if (["cassava", "yuca", "manioc"].some(w => ingNames.includes(w) || name.includes(w))) codes.push("cassava");
  if (ingNames.includes("kidney bean")) codes.push("kidney-beans");
  if (/raw (egg|eggs|yolk|yolks)\b/.test(steps) || name.includes("tamago kake")) codes.push("raw-egg");
  if (/raw (fish|salmon|tuna|sea bream|mackerel|seafood|snapper|yellowtail)\b/.test(steps + " " + name)
      || name.includes("sashimi") || name.includes("crudo")) codes.push("raw-fish");
  // Round 8 rulings fix: alcohol caution widened to food dishes too —
  // same ALCOHOL_IDS rule as the library bundle (legal_overrides.py).
  if ((r.ingredients || []).some(i => CURATED_ALCOHOL_IDS.has(i.id))) codes.push("alcohol");
  return codes;
}

const CURATED_ALCOHOL_IDS = new Set(["absinthe", "aguardiente", "amaro", "angosturabitters", "aperol", "applebrandy", "apricotbrandy", "bananaliqueur", "beer", "benedictine", "blackberryliqueur", "bluecuracao", "bourbon", "brandy", "cachaca", "campari", "champagne", "chartreuse", "cherryliqueur", "chocolatebitters", "cider", "coconutrum", "coffeeliqueur", "cognac", "cremedeviolette", "darkrum", "demerararum", "dryvermouth", "elderflowerliqueur", "fernet", "gin", "grandmarnier", "maraschinoliqueur", "marsala", "melonliqueur", "mezcal", "orangebitters", "overproofrum", "palmwine", "passionfruitliqueur", "peachschnapps", "peychaudbitters", "peychaudsbitters", "pisco", "portwine", "prosecco", "rakia", "raspberryliqueur", "redwine", "ricewine", "ricewineyeast", "rum", "ryewhiskey", "sake", "scotchwhisky", "shaoxingwine", "sherry", "sparklingwine", "stout", "sweetvermouth", "tequila", "triplesec", "vodka", "whiskey", "whiterum", "whitewine", "wine", "yellowchartreuse"]);

function renderMast() {
  return `<img class="mascot-img" src="./img/fox-full@2x.png" alt="包包 Baobao, the Bun Fox">
    <div class="sign">
      <img class="sign-logo" src="./img/logo-full.png" alt="麻薯 Mochi, the kitten chef">
      <div class="sign-text">
        <h1 class="shop-name">${tr("shopName")}</h1>
        <div class="shop-name-en">${tr("shopNameEn")}</div>
        <p class="tagline">${tr("tagline")}</p>
      </div>
    </div>`;
}

function renderShelf(page) {
  const a = (href, key, mark, label) => `<a href="${href}" class="${page===key?"active":""}"><img class="nav-mark" src="./img/nav-${mark}.svg" alt="">${label}</a>`;
  return `<nav class="nav">
      <a href="#/" class="brand ${page==="home"?"active":""}" aria-label="${escapeAttr(tr("shopNameEn"))}"><img class="brand-logo" src="./img/logo-small.svg" alt=""></a>
      ${a("#/", "home", "shop", tr("navHome"))}
      ${a("#/library", "library", "library", tr("navLibrary"))}
      ${a("#/plan", "plan", "ledger", tr("navPlan"))}
      ${a("#/list", "list", "basket", tr("navList"))}
      ${a("#/prices", "prices", "pricebook", tr("navPrices"))}
    </nav>
    <div class="lang-switch">
      <button data-lang="en" class="${lang()==="en"?"active":""}">EN</button>
      <button data-lang="zh-Hans" class="${lang()==="zh-Hans"?"active":""}">简</button>
      <button data-lang="zh-Hant" class="${lang()==="zh-Hant"?"active":""}">繁</button>
    </div>`;
}

function filteredRecipes() {
  const q = STATE.q.trim().toLowerCase();
  const order = ["chinese","japanese","korean","thai","vietnamese","mexican","western","european","drinks","other"];
  return STATE.recipes.filter(r => {
    if (STATE.onlyFav && !STATE.favorites.includes(r.id)) return false;
    if (STATE.nature && natureOf(r) !== STATE.nature) return false;
    if (STATE.cuisine && !(r.tags || []).includes(STATE.cuisine) && r.cuisine !== STATE.cuisine) return false;
    if (STATE.type && r.category !== STATE.type && !(r.tags || []).includes(STATE.type)) return false;
    if (!q) return true;
    const blob = [txt(r.name), r.nativeName || "", txt(r.summary), r.id, (r.tags||[]).join(" ")].join(" ").toLowerCase();
    return blob.includes(q);
  }).sort((a,b) => {
    const ia = order.indexOf(a.cuisine); const ib = order.indexOf(b.cuisine);
    const pa = ia < 0 ? 99 : ia; const pb = ib < 0 ? 99 : ib;
    if (pa !== pb) return pa - pb;
    return txt(a.name).localeCompare(txt(b.name), lang());
  });
}

function renderHome() {
  const cuisines = ["chinese","japanese","korean","thai","vietnamese","mexican","western","texan","european","drinks","bakery"];
  const types = ["main","soup","snack","dessert","bread","drink"];
  const natures = ["cold","cool","neutral","warm","hot","mixed"];
  const list = filteredRecipes();
  const cards = list.map(r => {
    const fav = STATE.favorites.includes(r.id) ? "♥" : "♡";
    const kcal = r.nutrition && r.nutrition.calories != null ? `${r.nutrition.calories} ${tr("kcal")}` : "";
    return `<a class="card" href="#/recipe/${r.id}">
      ${sealBadge(r)}
      <h3>${txt(r.name)}</h3>
      <div class="meta">${typeMark(r)}${tr("cuisine."+r.cuisine) || r.cuisine} · ${tr("types."+r.category) || r.category}</div>
      ${kcal ? `<span class="kcal">${kcal}</span>` : ""}
      <button class="fav" data-fav="${r.id}" aria-label="favourite">${fav}</button>
    </a>`;
  }).join("");

  return `<div class="panel">
    <h2 class="section-title">${tr("navHome")} <small>the cabinet</small></h2>
    <div class="welcome">
      <p class="welcome-text">${tr("welcomeText")}</p>
    </div>
    <div class="search-row">
      <input id="q" placeholder="${tr("search")}" value="${escapeAttr(STATE.q)}" />
      <select id="cuisine">
        <option value="">${tr("allCuisines")}</option>
        ${cuisines.map(c => `<option value="${c}" ${STATE.cuisine===c?"selected":""}>${tr("cuisine."+c)}</option>`).join("")}
      </select>
      <select id="type">
        <option value="">${tr("allTypes")}</option>
        ${types.map(c => `<option value="${c}" ${STATE.type===c?"selected":""}>${tr("types."+c)}</option>`).join("")}
      </select>
    </div>
    <div class="drawers">
      ${natures.map(n => `<button class="drawer ${STATE.nature===n?"active":""}" data-nature="${n}">${tr("natures."+n)}</button>`).join("")}
      <button class="chip ${STATE.onlyFav?"active":""}" id="onlyFav">${tr("favorites")}</button>
    </div>
    ${list.length ? `<div class="grid">${cards}</div>` : `<div class="empty"><img class="empty-fox" src="./img/fox-empty@2x.png" alt=""><p>${tr("emptyShop")}</p></div>`}
  </div>`;
}

function renderRecipe(id) {
  const r = recipeById(id);
  if (!r) return `<div class="panel"><div class="empty"><img class="empty-fox" src="./img/fox-empty@2x.png" alt=""><p>${tr("emptyShop")}</p></div></div>`;
  const nat = natureOf(r);
  const tcm = r.tcm || {};
  const flavors = (tcm.flavors || []).map(f => tr("flavorNames."+f) || f);
  const organs = (tcm.organs || []).map(f => tr("organNames."+f) || f);
  // The slip badge uses the same short wording as the shop cards
  // (natureShort), not the stored long natureLabel (round 4 follow-up, fix 3).
  const natureText = natureShort(r);
  const n = r.nutrition || {};
  const time = (r.prepMinutes || 0) + (r.cookMinutes || 0);
  const ings = (r.ingredients || []).map(i => {
    const note = i.note ? txt(i.note) : "";
    const qty = qtyText(i.quantity, i.unit);
    return `<li><strong>${txt(i.name)}</strong> <span class="muted">${qty}</span>${note?`<div class="muted">${note}</div>`:""}</li>`;
  }).join("");
  const steps = (r.steps || []).map((s, i) => `<li><span class="num">${i+1}</span><div>${txt(s.text)}</div></li>`).join("");
  return `<div class="recipe-layout">
    <div class="panel slip">
      <div class="slip-inner">
        <img class="red-chop" src="./img/shop-chop@2x.png" alt="${escapeAttr(tr("shopName"))}">
        <h1 class="zh-title">${txt(r.name)}</h1>
        <p class="muted">${r.nativeName ? r.nativeName + " · " : ""}${tr("cuisine."+r.cuisine)} · ${r.servings || "?"} ${tr("servings")} · ${time} ${tr("minutes")}</p>
        <p>${txt(r.summary)}</p>
        ${r.taste ? `<div class="badge-row"><span class="badge">${tr("tasteLabel")}: ${tr("tastes." + r.taste)}</span></div>` : ""}
        <div class="macros">
          <div class="macro"><b>${n.calories ?? "—"}</b><span>${tr("calories")} · ${tr("perServing")}</span></div>
          <div class="macro"><b>${n.protein ?? "—"}g</b><span>${tr("protein")}</span></div>
          <div class="macro"><b>${n.fat ?? "—"}g</b><span>${tr("fat")}</span></div>
          <div class="macro"><b>${n.carbs ?? "—"}g</b><span>${tr("carbs")}</span></div>
        </div>
        <div class="toolbar">
          <button class="btn primary" id="addPlan">${tr("addPlan")}</button>
          <button class="btn" id="addList">${tr("addList")}</button>
          <button class="btn fav-btn" data-fav="${r.id}">${STATE.favorites.includes(r.id) ? "♥" : "♡"} ${tr("favorites")}</button>
        </div>
        <h2>${tr("ingredients")}</h2>
        <ul class="ing-list">${ings}</ul>
        <h2>${tr("steps")}</h2>
        <ol class="step-list">${steps}</ol>
        ${safetyLines(curatedSafety(r))}
        <p class="source-line">${tr("source")}: <a href="${escapeAttr(r.sourceUrl || "https://theunitools.com/en/data")}" target="_blank" rel="noopener">${r.source || ""}</a> · ${tr("license")}: <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">${r.license || ""}</a> · ${r.attribution || ""}</p>
        <p class="source-line">${tr("adaptedNote")}</p>
        <p class="source-line">${tr("refNote")}</p>
      </div>
    </div>
    <aside class="tcm-panel">
      <h3>${tr("tcmTitle")}</h3>
      <div class="badge-row nature-row">
        ${natureBadge(r, natureText)}
      </div>
      <div><strong>${tr("flavors")}</strong></div>
      <div class="badge-row">${flavors.map(f=>`<span class="badge">${f}</span>`).join("") || "—"}</div>
      ${organs.length ? organLine(organs) : ""}
      <p>${txt(tcm.note) || ""}</p>
      ${tcm.caution ? `<p><strong>!</strong> ${txt(tcm.caution)}</p>` : ""}
      <div class="disclaimer">${tr("disclaimer")}</div>
      <div class="disclaimer">${tr("safetyNotice")}</div>
    </aside>
  </div>`;
}

function planIsEmpty() {
  return DAY_KEYS.every(d => SLOT_KEYS.every(s => !STATE.plan[d]?.[s]));
}

function renderPlan() {
  // Library slot names come from the index; make sure it is on its way.
  if (!STATE.libIndex && !STATE.libLoading) loadLibIndex();
  const slots = SLOT_KEYS;
  const head = `<tr><th></th>${DAY_KEYS.map((d,i)=>`<th>${tr("days")[i]}</th>`).join("")}</tr>`;
  const rows = slots.map(slot => {
    const cells = DAY_KEYS.map(day => {
      const v = STATE.plan[day]?.[slot];
      if (v) return `<td><div class="slot"><a href="${slotHref(v)}"><strong>${escapeAttr(slotName(v))}</strong></a><br><button class="remove" data-open="${day}:${slot}" title="${tr("pickRecipe")}">✎</button><button class="remove" data-clear="${day}:${slot}">×</button></div></td>`;
      return `<td><div class="slot add-slot" data-open="${day}:${slot}">＋ ${tr("pickRecipe")}</div></td>`;
    }).join("");
    return `<tr><th>${tr(slot)}</th>${cells}</tr>`;
  }).join("");
  const invite = (!STATE.setup && planIsEmpty()) ? `<div class="empty-ledger">
      <h3>${tr("emptyLedgerTitle")}</h3>
      <p>${tr("emptyLedgerText")}</p>
      <a class="btn primary big" href="#/setup">${tr("startSetup")}</a>
    </div>` : "";
  const tools = STATE.setup ? `<div class="plan-tools">
      <span class="muted">${tr("setupPeople")}: ${STATE.setup.people || 2} · ${tr("setupMeals")}: ${STATE.setup.meals || 3}</span>
      <a class="btn" href="#/setup">${tr("setupRedo")}</a>
      <a class="btn" href="#/pantry">${tr("pantryLink")}</a>
      <button class="btn" id="resetWeek">${tr("resetWeek")}</button>
    </div>
    <p class="muted">${tr("planCustomise")}</p>
    <div class="disclaimer">${tr("safetyNotice")}</div>` : "";
  return `<div class="panel">
    <img class="panel-chop" src="./img/shop-chop@2x.png" alt="">
    <h2 class="section-title">${tr("navPlan")} <small>ledger</small></h2>
    ${invite}${tools}
    <div style="overflow:auto">
      <table class="ledger">${head}${rows}</table>
    </div>
    ${renderPicker()}
  </div>`;
}

function renderList() {
  // Library recipes in the plan need their chunks before the basket can
  // count them; ask for any that are missing (the view re-renders on arrival).
  if (STATE.libIndex) {
    const wanted = new Set();
    const collect = v => { const p = parseSlot(v); if (p && p.src === "lib") { const n = libChunkNoOf(p.id); if (n != null) wanted.add(n); } };
    for (const day of DAY_KEYS) for (const slot of SLOT_KEYS) collect(STATE.plan[day]?.[slot]);
    STATE.extraList.forEach(collect);
    for (const n of wanted) if (!STATE.libChunks[n] && !STATE.libChunkLoading[n]) loadLibChunk(n);
  }
  const groups = shoppingFromPlan();
  const keys = Object.keys(groups);
  if (!keys.length && !STATE.extraList.length) {
    return `<div class="panel"><h2 class="section-title">${tr("navList")}</h2><div class="empty"><img class="empty-fox" src="./img/fox-empty@2x.png" alt=""><p>${tr("emptyList")}</p></div></div>`;
  }
  let total = 0;
  let known = 0;
  const html = keys.map(g => {
    const items = groups[g].map(item => {
      const { amount, unit, names, price, priceKind } = item;
      if (price != null) { total += price; known++; }
      const checked = STATE.checked.includes(item.key);
      return `<label class="shop-item ${checked?"done":""}">
        <input type="checkbox" data-check="${item.key}" ${checked?"checked":""}/>
        <span><strong>${names}</strong><div class="muted">${item.toTaste && amount === 0 ? tr("toTaste") : `${amount} ${unit || ""}`}</div></span>
        <span class="muted">${priceKind === "user" ? tr("userSet") : (priceKind === "default" ? tr("defaultSet") : tr("unknownPrice"))}</span>
        <span class="price">${price != null ? "¥" + price.toFixed(1) : "—"}</span>
      </label>`;
    }).join("");
    return `<div class="list-group"><h3>${g}</h3>${items}</div>`;
  }).join("");
  return `<div class="panel">
    <h2 class="section-title">${tr("navList")} <small>basket</small></h2>
    <p class="muted">${tr("shoppingFromPlan")}</p>
    ${(STATE.pantry && STATE.pantry.length) ? `<p class="muted">${tr("basketPantryNote")} <a href="#/pantry">${tr("pantryLink")}</a></p>` : `<p class="muted"><a href="#/pantry">${tr("pantryLink")}</a></p>`}
    ${html}
    <div class="totals"><span>${tr("estimatedTotal")}</span><strong>¥ ${total.toFixed(1)}</strong><img class="totals-chop" src="./img/shop-chop@2x.png" alt=""></div>
    <p class="source-line">${tr("placeholderPrices")}</p>
  </div>`;
}

function renderPrices() {
  const season = STATE.season;
  const rows = STATE.ingredients.map(ing => {
    const user = (ing.userPrices && (ing.userPrices[season] ?? ing.userPrices.all)) || {};
    const def = ing.defaultPrice;
    const shown = user.price ?? def;
    const blob = [ing.id, ing.name.en, ing.name["zh-Hans"], ing.name["zh-Hant"]].join(" ").toLowerCase();
    return `<tr data-search="${escapeAttr(blob)}">
      <td>${txt(ing.name)}</td>
      <td>${unitText(ing.unit)}</td>
      <td>¥ ${def != null ? def : "—"}</td>
      <td><input data-price="${ing.id}" type="number" min="0" step="0.1" value="${user.price ?? ""}" placeholder="${def ?? ""}"></td>
      <td><input data-min="${ing.id}" type="number" min="0" step="0.1" value="${user.min ?? ""}" placeholder="${tr("min")}"></td>
      <td><input data-max="${ing.id}" type="number" min="0" step="0.1" value="${user.max ?? ""}" placeholder="${tr("max")}"></td>
    </tr>`;
  }).join("");
  const seasons = ["all","spring","summer","autumn","winter"];
  return `<div class="panel">
    <h2 class="section-title">${tr("navPrices")} <small>${tr("priceBookSub")}</small></h2>
    <p class="muted">${tr("placeholderPrices")}</p>
    <div class="season-tabs">
      ${seasons.map(s => `<button class="btn ${season===s?"primary":""}" data-season="${s}">${tr("seasons."+s)}</button>`).join("")}
    </div>
    <input id="priceQ" class="pantry-q" placeholder="${tr("pantrySearch")}" value="${escapeAttr(STATE.priceQ)}" />
    <div style="overflow:auto">
      <table class="price-table">
        <thead><tr><th></th><th>${tr("unit")}</th><th>${tr("defaultPrice")}</th><th>${tr("myPrice")}</th><th>${tr("min")}</th><th>${tr("max")}</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </div>`;
}

/* ---------------- The library (10k bundle) ----------------
   Bundle layout (generated by pipeline/build_library_bundle.py):
   data/library/index.json — light search index, rows are arrays:
     [id, nameEn, nameZhHans, nameZhHant, cuisine, type, kcal|null, natureKey, chunkNo, taste]
     taste (sweep 5) is the derived bakery tag for bread-type rows
     ("sweet" / "salty" / "neutral", "" for other types).
   data/library/chunk-NNN.json — { records: [full library records] }, ~250 per chunk.
   The index is fetched only when the library is first opened; a chunk is
   fetched only when one of its recipes is opened. */

function cuisineLabel(c) {
  const s = tr("cuisine." + c);
  if (s && s !== "cuisine." + c) return s;
  // Library-only cuisine keys have zh labels in LIB_CUISINE_ZH (fix 3);
  // EN keeps the title-case fallback.
  if (lang() !== "en" && typeof LIB_CUISINE_ZH !== "undefined" && LIB_CUISINE_ZH[c]) {
    return LIB_CUISINE_ZH[c][lang()] || LIB_CUISINE_ZH[c]["zh-Hans"];
  }
  return String(c || "").replace(/[_-]+/g, " ").replace(/\b\w/g, ch => ch.toUpperCase());
}

async function loadLibIndex() {
  if (STATE.libLoading || STATE.libIndex) return;
  STATE.libLoading = true;
  try {
    const res = await fetch("./data/library/index.json");
    STATE.libIndex = await res.json();
  } catch (e) {
    STATE.libIndex = { meta: { count: 0, cuisines: [], types: [] }, items: [] };
  }
  STATE.libLoading = false;
  const r = route();
  if (["library", "lib", "plan", "list", "setup"].includes(r.name)) render();
}

async function loadLibChunk(no) {
  if (STATE.libChunks[no] || STATE.libChunkLoading[no]) return;
  STATE.libChunkLoading[no] = true;
  try {
    const res = await fetch("./data/library/chunk-" + String(no).padStart(3, "0") + ".json");
    const data = await res.json();
    STATE.libChunks[no] = data.records || data;
  } catch (e) {
    STATE.libChunks[no] = [];
  }
  STATE.libChunkLoading[no] = false;
  if (["lib", "plan", "list"].includes(route().name)) render();
}

function libItemName(it) {
  return pickText({ en: it[1], "zh-Hans": it[2], "zh-Hant": it[3] }, lang());
}

function filteredLibrary() {
  const idx = STATE.libIndex;
  if (!idx) return [];
  const q = STATE.libQ.trim().toLowerCase();
  return idx.items.filter(it => {
    if (STATE.libCuisine && it[4] !== STATE.libCuisine) return false;
    if (STATE.libType && it[5] !== STATE.libType) return false;
    if (STATE.libType === "bread" && STATE.libTaste && it[9] !== STATE.libTaste) return false;
    if (STATE.libNature && it[7] !== STATE.libNature) return false;
    if (STATE.libMaxKcal && !(it[6] != null && it[6] <= Number(STATE.libMaxKcal))) return false;
    if (!q) return true;
    return it[1].toLowerCase().includes(q) || it[2].includes(q) || it[3].includes(q) || it[0].includes(q);
  });
}

// Curated cabinet hits for library search (fix 6): when a query is typed,
// the curated 44 are matched too and shown first, badged as cabinet picks,
// linking to the curated slip (#/recipe/<id>) rather than a library page.
// The library filters apply to them the natural way — cuisine by the
// recipe's cuisine key, type by category, nature by seal key, calories by
// nutrition.calories — and the result count below stays library-only.
function filteredCurated() {
  const q = STATE.libQ.trim().toLowerCase();
  if (!q) return [];
  return STATE.recipes.filter(r => {
    if (STATE.libCuisine && r.cuisine !== STATE.libCuisine) return false;
    if (STATE.libType && r.category !== STATE.libType) return false;
    if (STATE.libType === "bread" && STATE.libTaste && r.taste !== STATE.libTaste) return false;
    if (STATE.libNature && sealKey(r) !== STATE.libNature) return false;
    if (STATE.libMaxKcal && !(r.nutrition && r.nutrition.calories != null && r.nutrition.calories <= Number(STATE.libMaxKcal))) return false;
    const name = r.name || {};
    const blob = [name.en || "", name["zh-Hans"] || "", name["zh-Hant"] || "", r.nativeName || "", r.id].join(" ").toLowerCase();
    return blob.includes(q);
  });
}

function libResultsHtml() {
  const list = filteredLibrary();
  const curated = filteredCurated();
  const curatedHtml = curated.length ? `<div class="grid curated-hits">${curated.map(r => {
    const kcal = r.nutrition && r.nutrition.calories != null ? `${r.nutrition.calories} ${tr("kcal")}` : "";
    return `<a class="card curated" href="#/recipe/${r.id}">
      ${sealBadge(r)}
      <h3>${txt(r.name)}</h3>
      <div class="meta">${escapeAttr(cuisineLabel(r.cuisine))} · ${tr("types." + r.category) || r.category}</div>
      <span class="curated-tag">${tr("curatedTag")}</span>${kcal ? `<span class="kcal">${kcal}</span>` : ""}
    </a>`;
  }).join("")}</div>` : "";
  if (!list.length) {
    if (curatedHtml) return curatedHtml;
    return `<div class="empty"><img class="empty-fox" src="./img/fox-empty@2x.png" alt=""><p>${tr("emptyLibrary")}</p></div>`;
  }
  const shown = list.slice(0, STATE.libLimit);
  const cards = shown.map(it => {
    const stub = { tcm: { nature: it[7], mixed: it[7] === "mixed" } };
    return `<a class="card" href="#/lib/${it[0]}">
      ${sealBadge(stub)}
      <h3>${escapeAttr(libItemName(it))}</h3>
      <div class="meta">${escapeAttr(cuisineLabel(it[4]))} · ${tr("types." + it[5]) || it[5]}</div>
      ${it[6] != null ? `<span class="kcal">${it[6]} ${tr("kcal")}</span>` : ""}
    </a>`;
  }).join("");
  return `${curatedHtml}<p class="muted">${list.length} ${tr("resultsUnit")}</p>
    <div class="grid">${cards}</div>
    ${list.length > shown.length ? `<div class="toolbar"><button class="btn" id="libMore">${tr("showMore")} (${shown.length} / ${list.length})</button></div>` : ""}`;
}

function updateLibResults() {
  const el = document.getElementById("libResults");
  if (!el) return;
  el.innerHTML = libResultsHtml();
  bindLibMore();
}

function bindLibMore() {
  const b = document.getElementById("libMore");
  if (b) b.onclick = () => { STATE.libLimit += 120; updateLibResults(); };
}

// Cuisine filter options. In the zh UI, the Chinese regional cuisines
// (mainland, Taiwanese, Tibetan) sit together in a labelled group instead
// of being listed as peers of national cuisines (round 6 legal pass).
const REGIONAL_CHINESE_CUISINES = ["chinese", "taiwanese", "tibetan"];
function cuisineOptions(cuisines) {
  const opt = c => `<option value="${escapeAttr(c)}" ${STATE.libCuisine === c ? "selected" : ""}>${escapeAttr(cuisineLabel(c))}</option>`;
  if (lang() === "en") return cuisines.map(opt).join("");
  const regional = cuisines.filter(c => REGIONAL_CHINESE_CUISINES.includes(c));
  const rest = cuisines.filter(c => !REGIONAL_CHINESE_CUISINES.includes(c));
  return `<optgroup label="${escapeAttr(tr("regionalChinese"))}">${regional.map(opt).join("")}</optgroup>` + rest.map(opt).join("");
}

function renderLibrary() {
  if (!STATE.libIndex && !STATE.libLoading) loadLibIndex();
  if (!STATE.libIndex) {
    return `<div class="panel">
      <h2 class="section-title">${tr("navLibrary")} <small>the back shelves</small></h2>
      <p class="muted">${tr("libraryLoading")}</p>
    </div>`;
  }
  const meta = STATE.libIndex.meta || { cuisines: [], types: [] };
  const natures = ["cold", "cool", "neutral", "warm", "hot", "mixed"];
  return `<div class="panel">
    <h2 class="section-title">${tr("navLibrary")} <small>the back shelves</small></h2>
    <div class="welcome"><p class="welcome-text">${tr("libraryIntro")}</p></div>
    <div class="search-row lib-filters">
      <input id="libQ" placeholder="${tr("librarySearch")}" value="${escapeAttr(STATE.libQ)}" />
      <select id="libCuisine">
        <option value="">${tr("allCuisines")}</option>
        ${cuisineOptions(meta.cuisines)}
      </select>
      <select id="libType">
        <option value="">${tr("allTypes")}</option>
        ${meta.types.map(c => `<option value="${escapeAttr(c)}" ${STATE.libType === c ? "selected" : ""}>${tr("types." + c) || c}</option>`).join("")}
      </select>
      ${STATE.libType === "bread" ? `<select id="libTaste">
        <option value="">${tr("allTastes")}</option>
        ${["sweet", "salty", "neutral"].map(t => `<option value="${t}" ${STATE.libTaste === t ? "selected" : ""}>${tr("tastes." + t)}</option>`).join("")}
      </select>` : ""}
      <select id="libKcal">
        <option value="">${tr("anyCalories")}</option>
        ${[200, 300, 400, 500, 600, 800].map(k => `<option value="${k}" ${String(STATE.libMaxKcal) === String(k) ? "selected" : ""}>≤ ${k} ${tr("kcal")}</option>`).join("")}
      </select>
    </div>
    <div class="drawers">
      ${natures.map(n => `<button class="drawer ${STATE.libNature === n ? "active" : ""}" data-libnature="${n}">${tr("natures." + n)}</button>`).join("")}
    </div>
    <div id="libResults">${libResultsHtml()}</div>
  </div>`;
}

function renderLibRecipe(id) {
  if (!STATE.libIndex && !STATE.libLoading) loadLibIndex();
  if (!STATE.libIndex) {
    return `<div class="panel"><p class="muted">${tr("libraryLoading")}</p></div>`;
  }
  const it = STATE.libIndex.items.find(x => x[0] === id);
  if (!it) {
    return `<div class="panel"><p><a class="btn" href="#/library">← ${tr("backToLibrary")}</a></p><div class="empty"><img class="empty-fox" src="./img/fox-empty@2x.png" alt=""><p>${tr("emptyLibrary")}</p></div></div>`;
  }
  const chunk = STATE.libChunks[it[8]];
  if (!chunk) {
    loadLibChunk(it[8]);
    return `<div class="panel"><p class="muted">${tr("libraryLoading")}</p></div>`;
  }
  const r = chunk.find(x => x.id === id);
  if (!r) {
    return `<div class="panel"><p><a class="btn" href="#/library">← ${tr("backToLibrary")}</a></p><div class="empty"><img class="empty-fox" src="./img/fox-empty@2x.png" alt=""><p>${tr("emptyLibrary")}</p></div></div>`;
  }
  const tcm = r.tcm || {};
  const flavors = (tcm.flavors || []).map(f => tr("flavorNames." + f) || f);
  const organs = (tcm.organs || []).map(f => tr("organNames." + f) || f);
  const natureText = (tcm.natureLabel && txt(tcm.natureLabel)) || natureShort(r);
  const kcal = r.calories && r.calories.perServing != null ? r.calories.perServing : null;
  const ings = (r.ingredients || []).map(i => {
    const qty = libQtyText(i);
    const note = libNoteText(i.note);
    return `<li><strong>${escapeAttr(txt(i.name))}</strong> <span class="muted">${escapeAttr(qty)}</span>${note ? `<div class="muted">${escapeAttr(note)}</div>` : ""}</li>`;
  }).join("");
  const steps = (r.steps || []).map((s, i) => `<li><span class="num">${i + 1}</span><div>${escapeAttr(txt(s))}</div></li>`).join("");
  const loreMark = tcm.extrapolation
    ? `<div class="badge-row"><span class="badge extrap">${tr("extrapolated")}</span></div><p class="extrap-note">${tr("extrapolatedNote")}</p>`
    : `<div class="badge-row"><span class="badge">${tr("loreTag")}</span></div>`;
  return `<p><a class="btn" href="#/library">← ${tr("backToLibrary")}</a></p>
  <div class="recipe-layout">
    <div class="panel slip">
      <div class="slip-inner">
        <img class="red-chop" src="./img/shop-chop@2x.png" alt="${escapeAttr(tr("shopName"))}">
        <h1 class="zh-title">${escapeAttr(txt(r.name))}</h1>
        <p class="muted">${escapeAttr(cuisineLabel(r.cuisine))} · ${tr("types." + r.type) || r.type} · ${r.servings || "?"} ${tr("servings")}</p>
        ${kcal != null ? `<p><span class="kcal">${kcal} ${tr("kcal")} · ${tr("perServing")} (${tr("estimate")})</span></p>` : ""}
        ${r.taste ? `<div class="badge-row"><span class="badge">${tr("tasteLabel")}: ${tr("tastes." + r.taste)}</span></div>` : ""}
        <div class="toolbar">
          <button class="btn primary" id="libAddPlan">${tr("addPlan")}</button>
          <button class="btn" id="libAddList">${tr("addList")}</button>
        </div>
        <h2>${tr("ingredients")}</h2>
        <ul class="ing-list">${ings}</ul>
        <h2>${tr("steps")}</h2>
        <ol class="step-list">${steps}</ol>
        ${safetyLines(r.safety)}
        <p class="source-line">${tr("source")}: <a href="${escapeAttr(r.source || "")}" target="_blank" rel="noopener">${escapeAttr(r.source || "")}</a></p>
        <p class="source-line">${tr("refNote")}</p>
      </div>
    </div>
    <aside class="tcm-panel">
      <h3>${tr("tcmTitle")}</h3>
      ${loreMark}
      <div class="badge-row nature-row">
        ${natureBadge(r, natureText)}
      </div>
      <div><strong>${tr("flavors")}</strong></div>
      <div class="badge-row">${flavors.map(f => `<span class="badge">${f}</span>`).join("") || "—"}</div>
      ${organs.length ? organLine(organs) : ""}
      <p>${escapeAttr(txt(tcm.note) || "")}</p>
      ${tcm.caution ? `<p><strong>!</strong> ${escapeAttr(txt(tcm.caution))}</p>` : ""}
      <div class="disclaimer">${tr("disclaimer")}</div>
      <div class="disclaimer">${tr("safetyNotice")}</div>
    </aside>
  </div>`;
}

// Round 7 picker: one search over BOTH shelves — the curated counter and
// the whole library index — so any day can be customised with any recipe.
function pickerResults() {
  const q = STATE.pickerQ.trim().toLowerCase();
  const out = [];
  for (const r of STATE.recipes) {
    if (out.length >= 80) break;
    const blob = [r.name.en, r.name["zh-Hans"], r.name["zh-Hant"], r.id].join(" ").toLowerCase();
    if (!q || blob.includes(q)) out.push({ v: r.id, label: txt(r.name), tag: tr("curatedTag") });
  }
  if (STATE.libIndex) {
    for (const it of STATE.libIndex.items) {
      if (out.length >= 80) break;
      const hit = it[1].toLowerCase().includes(q) || it[2].includes(q) || it[3].includes(q) || it[0].includes(q);
      if (hit && (q || out.length < 40)) out.push({ v: "lib:" + it[0], label: libItemName(it), tag: tr("planFromLibrary") });
    }
  }
  return out;
}

function pickerResultsHtml() {
  const res = pickerResults();
  if (!res.length) return `<span class="muted">${tr("emptyLibrary")}</span>`;
  return res.map(o =>
    `<button class="btn pick-btn" data-pick="${escapeAttr(o.v)}">${escapeAttr(o.label)} <span class="pick-tag">${escapeAttr(o.tag)}</span></button>`).join(" ");
}

function renderPicker() {
  return `<div class="picker" id="picker"><div class="box"><h3>${tr("pickRecipe")}</h3>
    <input id="pickerQ" class="picker-q" placeholder="${tr("planSearchPh")}" value="${escapeAttr(STATE.pickerQ)}" />
    <div class="chips" id="pickerResults" style="margin-top:10px">${pickerResultsHtml()}</div></div></div>`;
}

// ---------- Round 7: first-launch setup, pantry shelf, plan drafting -----

// Foods a newcomer might want kept out of the week. `ids` match recipe
// ingredient ids exactly (the generated week is filtered on them for the
// curated shelf, and on `words` in recipe names for the library shelf,
// whose ingredient lists are not loaded at setup time).
const AVOID_OPTIONS = [
  { key: "peanut", ids: ["peanut", "peanutbutter", "peanutoil"], words: ["peanut", "花生"] },
  { key: "shrimp", ids: ["shrimp", "driedshrimp", "shrimppaste", "prawn", "prawns"], words: ["shrimp", "prawn", "虾", "蝦"] },
  { key: "crab", ids: ["crab", "crabmeat"], words: ["crab", "蟹"] },
  { key: "pork", ids: ["pork", "ham", "bacon", "lard", "sausage", "porkbelly", "porkribs", "porkmince", "porkshoulder", "porkloin", "chinesesausage"], words: ["pork", "ham", "bacon", "猪", "豬", "火腿"] },
  { key: "beef", ids: ["beef", "veal", "oxtail", "beefmince", "beefstock"], words: ["beef", "veal", "牛"] },
  { key: "lamb", ids: ["lamb", "mutton", "goat", "lambmince"], words: ["lamb", "mutton", "goat", "羊"] },
  { key: "chicken", ids: ["chicken", "chickenbreast", "chickenthighs", "chickenwings", "chickenstock", "chickenbroth"], words: ["chicken", "鸡", "雞"] },
  { key: "egg", ids: ["egg", "eggyolk", "eggwhite", "quaileggs", "centuryegg", "saltedegg", "duckegg"], words: [" egg", "eggs", "蛋"] },
  { key: "dairy", ids: ["milk", "cheese", "butter", "cream", "yogurt", "yoghurt", "condensedmilk", "evaporatedmilk", "mozzarella", "parmesan", "cheddar", "mascarpone", "ricotta", "sourcream", "doublecream", "whippingcream"], words: ["milk", "cheese", "butter", "cream", "奶", "芝士", "起司", "酪"] },
  { key: "soy", ids: ["tofu", "tofu-firm", "tofu-soft", "soymilk", "tempeh", "edamame", "beancurd", "miso", "tofu skin"], words: ["tofu", "豆腐", "豆奶", "豆浆", "豆漿"] },
  { key: "gluten", ids: ["flour", "wheatflour", "breadflour", "selfraisingflour", "wholemealflour", "wheat", "barley", "semolina", "couscous"], words: ["flour", "面粉", "麵粉", "小麦", "小麥"] },
  { key: "sesame", ids: ["sesame", "sesameseeds", "sesameoil", "sesamepaste", "tahini"], words: ["sesame", "芝麻"] },
  { key: "alcohol", ids: ["wine", "whitewine", "redwine", "shaoxingwine", "mirin", "sake", "beer", "rum", "darkrum", "whiterum", "vodka", "gin", "whisky", "whiskey", "bourbon", "tequila", "brandy", "cognac", "liqueur", "champagne", "sparklingwine", "prosecco", "cookingwine", "ricewine"], words: ["wine", "beer", "vodka", "whisky", "whiskey", "bourbon", "tequila", "sake", "酒"] },
  { key: "cilantro", ids: ["cilantro", "coriander", "corianderleaf"], words: ["cilantro", "coriander", "香菜", "芫荽"] },
  { key: "chilli", ids: ["chilli", "chili", "chillies", "chilipowder", "chiliflakes", "chilliflakes", "driedchillies", "freshchilli", "sichuanpepper", "pepperflakes", "jalapeno", "habanero", "birdseyechilli", "chillisauce", "chilisauce", "sriracha"], words: ["chilli", "chili", "辣椒"] }
];

function avoidOptionLabel(opt) {
  const cat = ingById(opt.ids[0]);
  return cat ? txt(cat.name) : opt.key;
}

function setupDraft() {
  if (!STATE.setupDraft) {
    const s = STATE.setup || {};
    STATE.setupDraft = {
      likesCuisines: [...(s.likesCuisines || [])],
      likesTypes: [...(s.likesTypes || [])],
      avoid: [...(s.avoid || [])],
      meals: s.meals || 3,
      people: s.people || 2
    };
  }
  return STATE.setupDraft;
}

function renderSetup() {
  if (!STATE.libIndex && !STATE.libLoading) loadLibIndex();
  const d = setupDraft();
  const cuisines = [...new Set(STATE.recipes.map(r => r.cuisine))];
  if (STATE.libIndex) for (const c of Object.keys(STATE.libIndex.cuisines || {})) if (!cuisines.includes(c)) cuisines.push(c);
  const cuisineChips = cuisines.map(c =>
    `<button class="chip ${d.likesCuisines.includes(c) ? "active" : ""}" data-like-cuisine="${c}">${cuisineLabel(c)}</button>`).join(" ");
  const typeChips = ["breakfast", "main", "soup", "salad", "side", "bread", "dessert", "drink"].map(t =>
    `<button class="chip ${d.likesTypes.includes(t) ? "active" : ""}" data-like-type="${t}">${tr("types." + t)}</button>`).join(" ");
  const avoidChips = AVOID_OPTIONS.map(o =>
    `<button class="chip ${d.avoid.includes(o.key) ? "active" : ""}" data-avoid="${o.key}">${escapeAttr(avoidOptionLabel(o))}</button>`).join(" ");
  const mealBtns = [1, 2, 3, 4].map(n =>
    `<button class="chip ${d.meals === n ? "active" : ""}" data-meals="${n}">${n}</button>`).join(" ");
  return `<div class="panel setup-panel">
    <img class="panel-chop" src="./img/shop-chop@2x.png" alt="">
    <h2 class="section-title">${tr("setupTitle")}</h2>
    <p>${tr("setupIntro")}</p>
    <h3>${tr("setupLikes")}</h3>
    <p class="muted">${tr("likesHint")}</p>
    <div class="chips">${cuisineChips}</div>
    <div class="chips">${typeChips}</div>
    <h3>${tr("setupAvoid")}</h3>
    <p class="muted">${tr("avoidHint")}</p>
    <div class="chips">${avoidChips}</div>
    <h3>${tr("setupMeals")}</h3>
    <div class="chips">${mealBtns}</div>
    <h3>${tr("setupPeople")}</h3>
    <div class="people-row">
      <button class="btn" id="peopleMinus">−</button>
      <strong id="peopleCount">${d.people}</strong>
      <button class="btn" id="peoplePlus">＋</button>
    </div>
    <div class="setup-actions">
      <button class="btn primary big" id="setupGo">${tr("setupGenerate")}</button>
      <button class="btn linklike" id="setupSkip">${tr("setupSkip")}</button>
    </div>
    <p class="muted">${tr("setupSavedNote")}</p>
    <div class="disclaimer">${tr("safetyNotice")}<br>${tr("disclaimer")}</div>
  </div>`;
}

const MEAL_SLOTS = { 1: ["dinner"], 2: ["lunch", "dinner"], 3: ["breakfast", "lunch", "dinner"], 4: ["breakfast", "lunch", "dinner", "prep"] };

function slotTypesFor(slot) {
  if (slot === "breakfast") return ["breakfast", "bread", "drink"];
  if (slot === "prep") return ["main", "bread", "soup"];
  return ["main", "soup", "salad", "side"];
}

function draftWeek() {
  const d = setupDraft();
  const avoidIds = new Set();
  const avoidWords = [];
  for (const key of d.avoid) {
    const opt = AVOID_OPTIONS.find(o => o.key === key);
    if (!opt) continue;
    opt.ids.forEach(i => avoidIds.add(i));
    avoidWords.push(...opt.words);
  }
  if (d.avoid.includes("gluten")) {
    for (const ing of STATE.ingredients) if (ing.id.includes("flour")) avoidIds.add(ing.id);
  }
  const cur = STATE.recipes
    .filter(r => !(r.ingredients || []).some(i => avoidIds.has(i.id)))
    .map(r => ({ v: r.id, cuisine: r.cuisine, type: r.category }));
  const lib = (STATE.libIndex ? STATE.libIndex.items : [])
    .filter(it => !avoidWords.some(w => (it[1] + " " + it[2] + " " + it[3] + " " + it[0]).toLowerCase().includes(w)))
    .map(it => ({ v: "lib:" + it[0], cuisine: it[4], type: it[5] }));
  const pool = cur.concat(lib);
  const liked = pool.filter(p =>
    (!d.likesCuisines.length || d.likesCuisines.includes(p.cuisine)) &&
    (!d.likesTypes.length || d.likesTypes.includes(p.type)));
  const active = MEAL_SLOTS[d.meals] || MEAL_SLOTS[3];
  const plan = {};
  const usedSet = new Set();
  for (const day of DAY_KEYS) {
    plan[day] = { breakfast: null, lunch: null, dinner: null, prep: null };
    for (const slot of SLOT_KEYS) {
      if (!active.includes(slot)) continue;
      const types = slotTypesFor(slot);
      let cand = (liked.length ? liked : pool).filter(p => types.includes(p.type) && !usedSet.has(p.v));
      if (!cand.length) cand = pool.filter(p => types.includes(p.type) && !usedSet.has(p.v));
      if (!cand.length) cand = pool.filter(p => !usedSet.has(p.v));
      if (!cand.length) cand = pool;
      const pick = cand.length ? cand[Math.floor(Math.random() * cand.length)] : null;
      plan[day][slot] = pick ? pick.v : null;
      if (pick) usedSet.add(pick.v);
    }
  }
  return plan;
}

function renderPantry() {
  const pantry = new Set(STATE.pantry || []);
  const aisles = ["produce", "meat", "dairy", "pantry", "bakery"];
  const sections = aisles.map(a => {
    const items = STATE.ingredients.filter(i => (i.aisle || "produce") === a);
    if (!items.length) return "";
    const lis = items.map(ing => {
      const blob = [ing.id, ing.name.en, ing.name["zh-Hans"], ing.name["zh-Hant"]].join(" ").toLowerCase();
      return `<label class="pantry-item" data-search="${escapeAttr(blob)}"><input type="checkbox" data-pantry="${ing.id}" ${pantry.has(ing.id) ? "checked" : ""}> ${escapeAttr(txt(ing.name))}</label>`;
    }).join("");
    return `<h3>${tr("aisles." + a)}</h3><div class="pantry-grid">${lis}</div>`;
  }).join("");
  return `<div class="panel">
    <img class="panel-chop" src="./img/shop-chop@2x.png" alt="">
    <h2 class="section-title">${tr("pantryTitle")}</h2>
    <p>${tr("pantryIntro")}</p>
    <input id="pantryQ" class="pantry-q" placeholder="${tr("pantrySearch")}" value="${escapeAttr(STATE.pantryQ)}" />
    ${sections}
  </div>`;
}

function aisleOf(id, name) {
  // Round 7: the expanded catalogue carries an explicit aisle per item.
  const cat = ingById(id);
  if (cat && cat.aisle) return cat.aisle;
  const n = (name || id || "").toLowerCase();
  if (/pork|beef|chicken|lamb|fish|shrimp|prawn|wing|duck|turkey|bacon/.test(n+id)) return "meat";
  if (/milk|egg|cheese|butter|yogurt|cream/.test(n+id)) return "dairy";
  if (/rice|flour|noodle|pasta|soy|oil|salt|sugar|vinegar|sauce|stock|spice|pepper|garlic|ginger/.test(n+id)) return "pantry";
  if (/bread|bun|tortilla|baguette/.test(n+id)) return "bakery";
  return "produce";
}
const AISLE_LABEL = { produce: "01", meat: "02", dairy: "03", pantry: "04", bakery: "05" };

function shoppingFromPlan() {
  const used = [];
  for (const day of DAY_KEYS) {
    for (const slot of SLOT_KEYS) {
      const id = STATE.plan[day]?.[slot];
      if (id) used.push(id);
    }
  }
  for (const id of STATE.extraList) used.push(id);
  // Round 7: quantities scale to the table size from the setup (recipe
  // servings -> people served). Without a setup the old 1:1 behaviour
  // stands. Items ticked on the pantry shelf are left out entirely.
  const people = STATE.setup && STATE.setup.people ? Number(STATE.setup.people) : null;
  const pantry = new Set(STATE.pantry || []);
  const bag = new Map();
  for (const id of used) {
    const r = slotRecipe(id);
    if (!r) continue;
    const scale = people && r.servings ? people / r.servings : 1;
    for (const ing of r.ingredients || []) {
      const sid = shopIdFor(ing.id);
      if (pantry.has(sid) || pantry.has(ing.id)) continue;
      const key = ing.id;
      // Basket lines carry the shop item's name, so the same food reads the
      // same in the basket as in the price book, whichever recipe it came
      // from (egg yolk is bought as whole eggs, lemon zest as lemons).
      const cat = shopItemFor(ing.id);
      const displayName = cat ? txt(cat.name) : txt(ing.name);
      const prev = bag.get(key) || { key, id: ing.id, shopId: sid, amount: 0, unit: "", toTaste: false, names: displayName, nameKey: displayName };
      // To-taste amounts carry no number: they flag the line instead of
      // summing in as 0 with a raw "toTaste" unit (fix 8).
      if (ing.unit === "toTaste") prev.toTaste = true;
      else {
        prev.amount += (Number(ing.quantity) || 0) * scale;
        if (!prev.unit) prev.unit = ing.unit;
      }
      bag.set(key, prev);
    }
  }
  const groups = {};
  for (const item of bag.values()) {
    item.amount = Math.round(item.amount * 10) / 10;
    const ing = shopItemFor(item.id);
    const priceInfo = priceFor(ing, item.amount, item.unit);
    item.price = priceInfo.price;
    item.priceKind = priceInfo.kind;
    const aisle = aisleOf(item.shopId || item.id, item.names);
    const label = tr("aisles."+aisle) || aisle;
    (groups[label] = groups[label] || []).push(item);
  }
  return groups;
}

function priceFor(ing, amount, unit) {
  if (!ing) return { price: null, kind: "unknown" };
  const season = STATE.season || "all";
  const user = ing.userPrices && (ing.userPrices[season] || ing.userPrices.all);
  const unitPrice = (user && user.price != null) ? user.price : ing.defaultPrice;
  const kind = (user && user.price != null) ? "user" : (ing.defaultPrice != null ? "default" : "unknown");
  if (unitPrice == null) return { price: null, kind: "unknown" };
  // defaultPrice is RMB per ingredient.unit (often per 100g or per piece, stored on the ingredient).
  const factor = Number(amount) || 1;
  const baseQty = ing.priceQty || 1;
  return { price: unitPrice * (factor / baseQty), kind };
}

function bind() {
  document.querySelectorAll("[data-lang]").forEach(btn => btn.onclick = () => setLang(btn.dataset.lang));
  const q = document.getElementById("q");
  if (q) q.oninput = ev => { STATE.q = ev.target.value; render(); };
  const cuisine = document.getElementById("cuisine");
  if (cuisine) cuisine.onchange = ev => { STATE.cuisine = ev.target.value; render(); };
  const type = document.getElementById("type");
  if (type) type.onchange = ev => { STATE.type = ev.target.value; render(); };
  // Library filters update only the results shelf, so the search box keeps focus.
  const libQ = document.getElementById("libQ");
  if (libQ) libQ.oninput = ev => { STATE.libQ = ev.target.value; STATE.libLimit = 120; updateLibResults(); };
  const libCuisine = document.getElementById("libCuisine");
  if (libCuisine) libCuisine.onchange = ev => { STATE.libCuisine = ev.target.value; STATE.libLimit = 120; updateLibResults(); };
  const libType = document.getElementById("libType");
  if (libType) libType.onchange = ev => {
    const wasBread = STATE.libType === "bread";
    STATE.libType = ev.target.value; STATE.libLimit = 120;
    if (STATE.libType !== "bread") STATE.libTaste = "";
    // The taste select exists only in the bread view, so entering or
    // leaving that view needs a full render; otherwise refresh results.
    if ((STATE.libType === "bread") !== wasBread) render(); else updateLibResults();
  };
  const libTaste = document.getElementById("libTaste");
  if (libTaste) libTaste.onchange = ev => { STATE.libTaste = ev.target.value; STATE.libLimit = 120; updateLibResults(); };
  const libKcal = document.getElementById("libKcal");
  if (libKcal) libKcal.onchange = ev => { STATE.libMaxKcal = ev.target.value; STATE.libLimit = 120; updateLibResults(); };
  document.querySelectorAll("[data-libnature]").forEach(btn => btn.onclick = () => {
    STATE.libNature = STATE.libNature === btn.dataset.libnature ? "" : btn.dataset.libnature;
    STATE.libLimit = 120;
    render();
  });
  bindLibMore();
  document.querySelectorAll(".drawer").forEach(btn => btn.onclick = () => {
    STATE.nature = STATE.nature === btn.dataset.nature ? "" : btn.dataset.nature;
    render();
  });
  const favFilter = document.getElementById("onlyFav");
  if (favFilter) favFilter.onclick = () => { STATE.onlyFav = !STATE.onlyFav; render(); };
  document.querySelectorAll("[data-fav]").forEach(btn => btn.onclick = async ev => {
    ev.preventDefault(); ev.stopPropagation();
    const id = btn.dataset.fav;
    if (STATE.favorites.includes(id)) STATE.favorites = STATE.favorites.filter(x => x !== id);
    else STATE.favorites.push(id);
    await kvSet("favorites", STATE.favorites);
    render();
  });
  const addPlan = document.getElementById("addPlan");
  if (addPlan) addPlan.onclick = () => {
    const id = route().id;
    STATE.picker = { day: "mon", slot: "lunch", immediate: id };
    openPicker(id);
  };
  const addList = document.getElementById("addList");
  if (addList) addList.onclick = async () => {
    const id = route().id;
    if (!STATE.extraList.includes(id)) STATE.extraList.push(id);
    await kvSet("extraList", STATE.extraList);
    location.hash = "#/list";
  };
  document.querySelectorAll("[data-clear]").forEach(btn => btn.onclick = async () => {
    const [day, slot] = btn.dataset.clear.split(":");
    STATE.plan[day][slot] = null;
    await kvSet("plan", STATE.plan);
    render();
  });
  document.querySelectorAll("[data-open]").forEach(el => el.onclick = () => {
    const [day, slot] = el.dataset.open.split(":");
    STATE.picker = { day, slot };
    document.getElementById("picker").classList.add("open");
  });
  const bindPickButtons = scope => {
    scope.querySelectorAll("[data-pick]").forEach(btn => btn.onclick = async () => {
      if (!STATE.picker) return;
      STATE.plan[STATE.picker.day][STATE.picker.slot] = btn.dataset.pick;
      await kvSet("plan", STATE.plan);
      STATE.picker = null;
      STATE.pickerQ = "";
      render();
    });
  };
  const picker = document.getElementById("picker");
  if (picker) {
    picker.onclick = ev => { if (ev.target.id === "picker") picker.classList.remove("open"); };
    bindPickButtons(picker);
    const pickerQ = document.getElementById("pickerQ");
    if (pickerQ) pickerQ.oninput = ev => {
      STATE.pickerQ = ev.target.value;
      const box = document.getElementById("pickerResults");
      if (box) { box.innerHTML = pickerResultsHtml(); bindPickButtons(box); }
    };
  }
  const libAddPlan = document.getElementById("libAddPlan");
  if (libAddPlan) libAddPlan.onclick = () => openPicker("lib:" + route().id);
  const libAddList = document.getElementById("libAddList");
  if (libAddList) libAddList.onclick = async () => {
    const v = "lib:" + route().id;
    if (!STATE.extraList.includes(v)) STATE.extraList.push(v);
    await kvSet("extraList", STATE.extraList);
    location.hash = "#/list";
  };
  const resetWeek = document.getElementById("resetWeek");
  if (resetWeek) resetWeek.onclick = async () => {
    for (const d of DAY_KEYS) STATE.plan[d] = { breakfast: null, lunch: null, dinner: null, prep: null };
    await kvSet("plan", STATE.plan);
    render();
  };
  // ---- Round 7 setup page ----
  const toggleDraft = (listName, value, btn) => {
    const d = setupDraft();
    const i = d[listName].indexOf(value);
    if (i >= 0) d[listName].splice(i, 1); else d[listName].push(value);
    btn.classList.toggle("active");
  };
  document.querySelectorAll("[data-like-cuisine]").forEach(btn => btn.onclick = () => toggleDraft("likesCuisines", btn.dataset.likeCuisine, btn));
  document.querySelectorAll("[data-like-type]").forEach(btn => btn.onclick = () => toggleDraft("likesTypes", btn.dataset.likeType, btn));
  document.querySelectorAll("[data-avoid]").forEach(btn => btn.onclick = () => toggleDraft("avoid", btn.dataset.avoid, btn));
  document.querySelectorAll("[data-meals]").forEach(btn => btn.onclick = () => { setupDraft().meals = Number(btn.dataset.meals); render(); });
  const peopleMinus = document.getElementById("peopleMinus");
  if (peopleMinus) peopleMinus.onclick = () => { const d = setupDraft(); d.people = Math.max(1, d.people - 1); document.getElementById("peopleCount").textContent = d.people; };
  const peoplePlus = document.getElementById("peoplePlus");
  if (peoplePlus) peoplePlus.onclick = () => { const d = setupDraft(); d.people = Math.min(10, d.people + 1); document.getElementById("peopleCount").textContent = d.people; };
  const setupGo = document.getElementById("setupGo");
  if (setupGo) setupGo.onclick = async () => {
    const d = setupDraft();
    STATE.setup = { likesCuisines: d.likesCuisines, likesTypes: d.likesTypes, avoid: d.avoid, meals: d.meals, people: d.people };
    STATE.plan = draftWeek();
    STATE.setupDraft = null;
    await kvSet("setup", STATE.setup);
    await kvSet("plan", STATE.plan);
    location.hash = "#/plan";
  };
  const setupSkip = document.getElementById("setupSkip");
  if (setupSkip) setupSkip.onclick = async () => {
    STATE.setup = { skipped: true, likesCuisines: [], likesTypes: [], avoid: [], meals: 3, people: 2 };
    STATE.setupDraft = null;
    await kvSet("setup", STATE.setup);
    location.hash = "#/plan";
  };
  // ---- Round 7 pantry shelf ----
  document.querySelectorAll("[data-pantry]").forEach(box => box.onchange = async () => {
    const id = box.dataset.pantry;
    if (box.checked) { if (!STATE.pantry.includes(id)) STATE.pantry.push(id); }
    else STATE.pantry = STATE.pantry.filter(x => x !== id);
    await kvSet("pantry", STATE.pantry);
  });
  const pantryQ = document.getElementById("pantryQ");
  if (pantryQ) pantryQ.oninput = ev => {
    STATE.pantryQ = ev.target.value;
    const q = STATE.pantryQ.trim().toLowerCase();
    document.querySelectorAll(".pantry-item").forEach(el => {
      el.style.display = (!q || (el.dataset.search || "").includes(q)) ? "" : "none";
    });
  };
  const priceQ = document.getElementById("priceQ");
  if (priceQ) priceQ.oninput = ev => {
    STATE.priceQ = ev.target.value;
    const q = STATE.priceQ.trim().toLowerCase();
    document.querySelectorAll(".price-table tbody tr").forEach(row => {
      row.style.display = (!q || (row.dataset.search || "").includes(q)) ? "" : "none";
    });
  };
  document.querySelectorAll("[data-check]").forEach(box => box.onchange = async () => {
    const key = box.dataset.check;
    if (box.checked) { if (!STATE.checked.includes(key)) STATE.checked.push(key); }
    else STATE.checked = STATE.checked.filter(x => x !== key);
    await kvSet("checked", STATE.checked);
    render();
  });
  document.querySelectorAll("[data-season]").forEach(btn => btn.onclick = () => { STATE.season = btn.dataset.season; render(); });
  document.querySelectorAll("[data-price],[data-min],[data-max]").forEach(inp => {
    inp.onchange = async () => {
      const id = inp.dataset.price || inp.dataset.min || inp.dataset.max;
      const ing = ingById(id);
      if (!ing) return;
      ing.userPrices = ing.userPrices || {};
      const slot = ing.userPrices[STATE.season] || (ing.userPrices[STATE.season] = {});
      if (inp.dataset.price) slot.price = inp.value === "" ? null : Number(inp.value);
      if (inp.dataset.min) slot.min = inp.value === "" ? null : Number(inp.value);
      if (inp.dataset.max) slot.max = inp.value === "" ? null : Number(inp.value);
      await putAll("ingredients", [ing]);
    };
  });
}

async function openPicker(id) {
  // Drop the chosen recipe into Monday lunch by default, then show the ledger.
  STATE.plan.mon = STATE.plan.mon || { breakfast:null,lunch:null,dinner:null,prep:null };
  STATE.plan.mon.lunch = id;
  await kvSet("plan", STATE.plan);
  location.hash = "#/plan";
}

function escapeAttr(s) {
  return String(s || "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;" }[c]));
}
