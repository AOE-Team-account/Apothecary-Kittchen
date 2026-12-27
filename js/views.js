/* New UI flows: shuffle home, bookshelf, cover carousel, 3D deck,
   recipe detail chrome, step-by-step cooking, completion. Data, filters,
   servings, price book and custom recipes stay in app.js / custom.js. */

const BOOK_COLORS = ["#9c4034", "#5a3b28", "#8f6d2e", "#5f9084", "#5b7c9a", "#c4843c", "#7a5338", "#8aa78c"];

function coverFileName(key) {
  return String(key || "").replace(/:/g, "-").replace(/\s+/g, "-") + ".webp";
}

function coverSrc(key) {
  const path = "./assets/covers/" + coverFileName(key);
  return typeof assetUrl === "function" ? assetUrl(path) : path;
}

function shelfBookHtml(book, index) {
  const label = book.title + ", " + book.count + " " + tr("resultsUnit");
  const color = BOOK_COLORS[index % BOOK_COLORS.length];
  return `<button type="button" class="shelf-book" data-book="${escapeAttr(book.key)}" aria-label="${escapeAttr(label)}" title="${escapeAttr(label)}" style="--book-fallback:${color}">
    <span class="shelf-book-fallback">${escapeAttr(book.title)}</span>
    <img src="${escapeAttr(coverSrc(book.key))}" alt="${escapeAttr(book.title)}" loading="lazy" decoding="async" />
    <span class="shelf-book-count">${book.count}</span>
  </button>`;
}

function ui(key) {
  const path = "ui." + key;
  const value = tr(path);
  if (value && value !== path) return value;
  const fallback = I18N && I18N.en && I18N.en.ui && I18N.en.ui[key];
  return fallback || key;
}

function bookmarkId(src, id) {
  if (src === "lib") return "lib:" + id;
  if (src === "custom") return "custom:" + id;
  return id;
}
function isBookmarked(src, id) {
  const key = bookmarkId(src, id);
  return STATE.favorites.includes(key) || STATE.favorites.includes(id);
}
async function toggleBookmark(src, id) {
  const key = bookmarkId(src, id);
  if (isBookmarked(src, id)) {
    STATE.favorites = STATE.favorites.filter(x => x !== key && x !== id);
  } else {
    STATE.favorites.push(src === "cur" ? id : key);
  }
  await kvSet("favorites", STATE.favorites);
}

function recipeHref(src, id) {
  if (src === "lib") return "#/lib/" + id;
  if (src === "custom") return "#/custom/" + id;
  return "#/recipe/" + id;
}

function isRecipeHref(href) {
  return /^#\/(recipe|lib|custom)\//.test(href || "") && !/\/edit$/.test(href || "") && href !== "#/custom/new";
}

function currentRecipeKey(r) {
  r = r || route();
  if (r.name === "recipe") return "cur:" + r.id;
  if (r.name === "lib") return "lib:" + r.id;
  if (r.name === "custom" && r.id && r.id !== "new" && !r.edit) return "custom:" + r.id;
  return "";
}

function isRecipeDetailRoute(r) {
  r = r || route();
  return r.name === "recipe" || r.name === "lib" || (r.name === "custom" && r.id && r.id !== "new" && !r.edit);
}

function canRememberOrigin() {
  const r = route();
  if (isRecipeDetailRoute(r) || r.name === "cook" || r.name === "done") return false;
  return true;
}

function recipeKeyFromHref(href) {
  const h = String(href || "");
  if (h.startsWith("#/recipe/")) return "cur:" + h.slice(9);
  if (h.startsWith("#/lib/")) return "lib:" + h.slice(6);
  if (h.startsWith("#/custom/")) return "custom:" + h.slice(9);
  return "";
}

function rememberRecipeOrigin(recipeHrefValue) {
  if (!canRememberOrigin()) return;
  const recipe = recipeKeyFromHref(recipeHrefValue);
  if (!recipe) return;
  const origin = {
    recipe,
    hash: location.hash || "#/",
    scrollY: window.scrollY || window.pageYOffset || 0,
    deckKey: STATE.deckKey || "",
    deckIndex: STATE.deckIndex || 0,
    shuffleStub: STATE.shuffleStub || null,
    shuffleCount: STATE.shuffleCount || 0,
    shuffleIndex: STATE.shuffleIndex || 0,
    shuffleDeckSig: STATE.shuffleDeckSig || "",
    homeFilter: STATE.homeFilter || "daily",
    libQ: STATE.libQ || "",
    libCuisine: STATE.libCuisine || "",
    libType: STATE.libType || "",
    libTaste: STATE.libTaste || "",
    libNature: STATE.libNature || "",
    libMaxKcal: STATE.libMaxKcal || "",
    libCustomOnly: !!STATE.libCustomOnly,
    searchQ: STATE.searchQ || ""
  };
  STATE.recipeOrigin = origin;
  try { sessionStorage.setItem("ak-recipe-origin", JSON.stringify(origin)); } catch (e) {}
}

function readRecipeOrigin() {
  if (STATE.recipeOrigin) return STATE.recipeOrigin;
  try {
    const raw = sessionStorage.getItem("ak-recipe-origin");
    if (raw) STATE.recipeOrigin = JSON.parse(raw);
  } catch (e) {}
  return STATE.recipeOrigin || null;
}

function retractTarget() {
  const origin = readRecipeOrigin();
  const key = currentRecipeKey();
  if (origin && origin.recipe === key && origin.hash && origin.hash !== (location.hash || "#/")) return origin;
  return { hash: "#/", scrollY: 0 };
}

function applyRecipeOrigin(origin) {
  if (!origin) return;
  STATE.deckKey = origin.deckKey || STATE.deckKey;
  STATE.deckIndex = origin.deckIndex || 0;
  STATE.shuffleStub = origin.shuffleStub || STATE.shuffleStub;
  STATE.shuffleCount = origin.shuffleCount || STATE.shuffleCount;
  if (origin.shuffleDeckSig) STATE.shuffleDeckSig = origin.shuffleDeckSig;
  if (origin.shuffleIndex != null) STATE.shuffleIndex = origin.shuffleIndex;
  if (origin.homeFilter) STATE.homeFilter = origin.homeFilter;
  STATE.libQ = origin.libQ || "";
  STATE.libCuisine = origin.libCuisine || "";
  STATE.libType = origin.libType || "";
  STATE.libTaste = origin.libTaste || "";
  STATE.libNature = origin.libNature || "";
  STATE.libMaxKcal = origin.libMaxKcal || "";
  STATE.libCustomOnly = !!origin.libCustomOnly;
  STATE.searchQ = origin.searchQ || "";
  STATE._preserveDeck = !!(origin.hash && origin.hash.indexOf("#/deck/") === 0);
  STATE._restoreScroll = origin.scrollY || 0;
  STATE._restoreHash = origin.hash || "#/";
}

function retractToOrigin() {
  const origin = retractTarget();
  applyRecipeOrigin(origin);
  const next = origin.hash || "#/";
  if ((location.hash || "#/") === next) render();
  else location.hash = next;
}

function restoreOriginScroll() {
  if (STATE._restoreScroll == null) return;
  if (STATE._restoreHash && (location.hash || "#/") !== STATE._restoreHash) {
    STATE._restoreScroll = null;
    STATE._restoreHash = "";
    return;
  }
  const y = STATE._restoreScroll;
  requestAnimationFrame(() => window.scrollTo(0, y));
}

let originCaptureBound = false;
function bindOriginCapture() {
  if (originCaptureBound) return;
  originCaptureBound = true;
  document.addEventListener("click", ev => {
    const link = ev.target.closest && ev.target.closest("a[href]");
    if (!link) return;
    const href = link.getAttribute("href") || "";
    if (!isRecipeHref(href)) return;
    rememberRecipeOrigin(href);
  }, true);
}

function wheelDelta(ev) {
  let dy = ev.deltaY;
  let dx = ev.deltaX;
  if (ev.deltaMode === 1) { dy *= 16; dx *= 16; }
  else if (ev.deltaMode === 2) { dy *= 800; dx *= 800; }
  return Math.abs(dy) >= Math.abs(dx) ? dy : dx;
}

function bindWheelGesture(el, onStep) {
  if (!el || el._wheelBound) return;
  el._wheelBound = true;
  let acc = 0;
  let locked = false;
  let last = 0;
  let unlockTimer = 0;
  const releaseLater = () => {
    clearTimeout(unlockTimer);
    unlockTimer = setTimeout(() => { locked = false; acc = 0; }, 200);
  };
  el.addEventListener("wheel", ev => {
    const delta = wheelDelta(ev);
    if (!delta) return;
    ev.preventDefault();
    const now = Date.now();
    if (now - last > 240) { acc = 0; locked = false; }
    last = now;
    if (locked) { releaseLater(); return; }
    acc += delta;
    if (Math.abs(acc) < 46) return;
    const dir = acc > 0 ? 1 : -1;
    acc = 0;
    locked = true;
    onStep(dir);
    releaseLater();
  }, { passive: false });
}
function cookHref(src, id) { return "#/cook/" + src + "/" + id; }
function doneHref(src, id) { return "#/done/" + src + "/" + id; }

function noteKey(src, id) { return "ak-note:" + src + ":" + id; }
function cookKey(src, id) { return "ak-cook:" + src + ":" + id; }
function ingKey(src, id) { return "ak-ings:" + src + ":" + id; }

function loadNote(src, id) { return localStorage.getItem(noteKey(src, id)) || ""; }
function saveNote(src, id, text) { localStorage.setItem(noteKey(src, id), text); }
function loadCookStep(src, id) {
  const n = Number(localStorage.getItem(cookKey(src, id)));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}
function saveCookStep(src, id, n) { localStorage.setItem(cookKey(src, id), String(n)); }
function loadCheckedIngs(src, id) {
  try { return JSON.parse(localStorage.getItem(ingKey(src, id)) || "[]"); } catch (e) { return []; }
}
function saveCheckedIngs(src, id, arr) { localStorage.setItem(ingKey(src, id), JSON.stringify(arr)); }

function libItemById(id) {
  if (!STATE.libIndex) return null;
  return STATE.libIndex.items.find(x => x[0] === id) || null;
}

function stubFromLib(it) {
  return {
    src: "lib",
    id: it[0],
    nameEn: it[1],
    nameZh: it[2],
    nameHant: it[3],
    cuisine: it[4],
    type: it[5],
    kcal: it[6],
    nature: it[7],
    chunk: it[8],
    title: libItemName(it),
    subtitle: it[1]
  };
}
function stubFromCurated(r) {
  return {
    src: "cur",
    id: r.id,
    nameEn: (r.name && r.name.en) || r.id,
    nameZh: (r.name && r.name["zh-Hans"]) || "",
    nameHant: (r.name && r.name["zh-Hant"]) || "",
    cuisine: r.cuisine,
    type: r.category,
    kcal: r.nutrition && r.nutrition.calories,
    nature: natureOf(r),
    title: txt(r.name),
    subtitle: (r.name && r.name.en) || ""
  };
}
function stubFromCustom(rec) {
  return {
    src: "custom",
    id: rec.id,
    nameEn: rec.name,
    nameZh: rec.name,
    nameHant: rec.name,
    cuisine: "other",
    type: "main",
    kcal: rec.kcal,
    nature: rec.nature || "neutral",
    title: rec.name,
    subtitle: tr("custom.badge")
  };
}

function displayNames(stub) {
  const en = stub.nameEn || stub.title;
  const zh = lang() === "zh-Hant" ? (stub.nameHant || stub.nameZh) : (stub.nameZh || stub.nameEn);
  if (lang() === "en") return { primary: en, secondary: zh && zh !== en ? zh : "" };
  return { primary: zh || en, secondary: en && en !== zh ? en : "" };
}

function ensureLibIndex() {
  if (!STATE.libIndex && !STATE.libLoading) loadLibIndex();
}

function currentSeasonNature() {
  const m = new Date().getMonth();
  if (m <= 1 || m === 11) return "warm";
  if (m >= 5 && m <= 7) return "cool";
  if (m >= 2 && m <= 4) return "neutral";
  return "warm";
}

function shufflePool() {
  const filter = STATE.homeFilter || "daily";
  const out = [];
  if (filter === "custom") return STATE.custom.map(stubFromCustom);
  if (filter === "daily") {
    recommendedRecipes().forEach(r => out.push(stubFromCurated(r)));
    if (STATE.libIndex) {
      const rnd = mulberry32(dailySeed() + (STATE.recRefresh || 0) * 7919 + 17);
      const items = STATE.libIndex.items;
      const used = new Set();
      for (let i = 0; i < 18 && items.length; i++) {
        const idx = Math.floor(rnd() * items.length);
        if (used.has(idx)) continue;
        used.add(idx);
        out.push(stubFromLib(items[idx]));
      }
    }
    return out;
  }
  STATE.recipes.forEach(r => {
    if (filter === "tcm" && natureOf(r) !== currentSeasonNature() && natureOf(r) !== "warm" && natureOf(r) !== "cool") return;
    if (filter === "quick") {
      const mins = (r.prepMinutes || 0) + (r.cookMinutes || 0);
      if (mins > 30 && r.category !== "snack" && r.category !== "drink") return;
    }
    out.push(stubFromCurated(r));
  });
  if (STATE.libIndex) {
    for (const it of STATE.libIndex.items) {
      if (filter === "tcm" && it[7] !== currentSeasonNature()) continue;
      if (filter === "quick" && !(it[5] === "snack" || it[5] === "breakfast" || it[5] === "drink" || (it[6] != null && it[6] <= 350))) continue;
      out.push(stubFromLib(it));
    }
  }
  return out;
}

function shuffleDeckSignature() {
  return [
    STATE.homeFilter || "daily",
    STATE.recRefresh || 0,
    STATE.libIndex ? "lib" : "nolib",
    (STATE.custom || []).length
  ].join("|");
}

function ensureShuffleDeck() {
  const sig = shuffleDeckSignature();
  if (STATE.shuffleDeckSig === sig && Array.isArray(STATE.shuffleItems) && STATE.shuffleItems.length) {
    if (STATE.shuffleIndex >= STATE.shuffleItems.length) STATE.shuffleIndex = 0;
    if (STATE.shuffleIndex < 0) STATE.shuffleIndex = 0;
    STATE.shuffleStub = STATE.shuffleItems[STATE.shuffleIndex] || null;
    STATE.shuffleCount = STATE.shuffleItems.length ? STATE.shuffleIndex + 1 : 0;
    return STATE.shuffleItems;
  }
  const items = shufflePool();
  STATE.shuffleItems = items;
  STATE.shuffleDeckSig = sig;
  let idx = 0;
  if (STATE.shuffleStub) {
    const found = items.findIndex(p => p.src === STATE.shuffleStub.src && p.id === STATE.shuffleStub.id);
    if (found >= 0) idx = found;
  }
  STATE.shuffleIndex = idx;
  STATE.shuffleStub = items[idx] || null;
  STATE.shuffleCount = items.length ? idx + 1 : 0;
  return items;
}

function pickShuffleCard(forceNew, suppliedPool) {
  const pool = suppliedPool || ensureShuffleDeck();
  if (!pool.length) { STATE.shuffleStub = null; return null; }
  if (!forceNew && STATE.shuffleStub) {
    const still = pool.find(p => p.src === STATE.shuffleStub.src && p.id === STATE.shuffleStub.id);
    if (still) {
      STATE.shuffleIndex = pool.indexOf(still);
      STATE.shuffleCount = STATE.shuffleIndex + 1;
      return still;
    }
  }
  let index = Math.floor(Math.random() * pool.length);
  // A draw should reveal a new card whenever at least two choices exist.
  if (forceNew && pool.length > 1 && STATE.shuffleStub &&
      pool[index].src === STATE.shuffleStub.src && pool[index].id === STATE.shuffleStub.id) {
    index = (index + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
  }
  const pick = pool[index];
  STATE.shuffleStub = pick;
  STATE.shuffleIndex = index;
  STATE.shuffleCount = index + 1;
  return pick;
}

function cardFrontHtml(stub, opts) {
  const names = displayNames(stub);
  const marked = isBookmarked(stub.src, stub.id);
  const idx = opts && opts.indexLabel ? opts.indexLabel : "";
  return `<div class="face">
    <div class="card-kicker">
      <span>${escapeAttr(idx || ((tr("types." + stub.type) || stub.type) + " · " + cuisineLabel(stub.cuisine)))}</span>
      <button type="button" class="bookmark-btn" data-bookmark="${escapeAttr(stub.src + ":" + stub.id)}" aria-label="${escapeAttr(tr("favorites"))}">${marked ? "♥" : "♡"}</button>
    </div>
    <div class="card-art">${emblemSvg({ id: stub.id, type: stub.type, cuisine: stub.cuisine, nature: stub.nature, title: stub.title, nameEn: stub.nameEn, nameZh: stub.nameZh, nameHant: stub.nameHant })}</div>
    <div class="card-titles">
      <p class="en-name">${escapeAttr(names.primary)}</p>
      ${names.secondary ? `<p class="zh-name">${escapeAttr(names.secondary)}</p>` : ""}
    </div>
  </div>
  <div class="back">${cardBackSvg()}</div>`;
}

function shuffleCardHtml(stub, i, total) {
  const front = i === (STATE.shuffleIndex || 0);
  return `<article class="deck-card shuffle-deck-card"${front ? ' id="topShuffleCard"' : ""} data-deck-i="${i}" data-open="${escapeAttr(stub.src + ":" + stub.id)}">
      ${cardFrontHtml(stub, { indexLabel: String(i + 1).padStart(2, "0") + " / " + total })}
    </article>`;
}

function renderShuffleInner(items, index) {
  const windowCards = [];
  if (index > 0) windowCards.push(shuffleCardHtml(items[index - 1], index - 1, items.length));
  for (let i = index; i < Math.min(items.length, index + 5); i++) {
    windowCards.push(shuffleCardHtml(items[i], i, items.length));
  }
  return `<div class="shuffle-stage deck-stage" id="shuffleStage">${windowCards.join("")}<div class="deck-progress" aria-hidden="true"><i></i></div></div>`;
}

function renderHomeShuffle() {
  ensureLibIndex();
  const pool = ensureShuffleDeck();
  const stub = pool[STATE.shuffleIndex || 0] || null;
  const pills = [
    ["daily", ui("pillDaily")],
    ["tcm", ui("pillTcm")],
    ["quick", ui("pillQuick")],
    ["custom", ui("pillCustom")]
  ].map(([k, label]) => `<button type="button" class="pill ${STATE.homeFilter === k ? "active" : ""}" data-home-filter="${k}">${escapeAttr(label)}</button>`).join("");
  const stack = stub ? renderShuffleInner(pool, STATE.shuffleIndex || 0) : `<div class="panel"><div class="empty"><img class="empty-fox" src="./img/fox-empty@2x.png" alt=""><p>${tr("emptyShop")}</p></div></div>`;
  return `<section class="home-hero">
      <h2 class="home-greet">${escapeAttr(ui("greeting"))}</h2>
      <div class="pill-row">${pills}</div>
    </section>
    ${stack}
    <div class="shake-bar">
      <span class="idx">${stub ? ((STATE.shuffleIndex || 0) + 1) + " / " + pool.length : "0 / 0"}</span>
      <div class="shake-toggle">
        <span>${escapeAttr(ui("shakeDraw"))}</span>
        <button type="button" class="switch ${STATE.shakeOn ? "on" : ""}" id="shakeToggle" aria-pressed="${STATE.shakeOn ? "true" : "false"}"></button>
      </div>
      <button type="button" class="k-iconbtn" id="drawCard" aria-label="${escapeAttr(ui("drawCard"))}"><svg viewBox="0 0 24 24" fill="none" stroke="#5a3b28" stroke-width="1.8"><path d="M4 12a8 8 0 0 1 13.5-5.8L20 8"/><path d="M20 4v4h-4"/><path d="M20 12a8 8 0 0 1-13.5 5.8L4 16"/><path d="M4 20v-4h4"/></svg></button>
    </div>
    ${STATE.libLoading ? `<p class="muted" style="text-align:center">${tr("libraryLoading")}</p>` : ""}`;
}

function bookCatalog() {
  ensureLibIndex();
  const books = [];
  books.push({ key: "cabinet", group: "special", title: ui("bookCabinet"), count: STATE.recipes.length, type: "main", cuisine: "chinese", nature: "warm" });
  books.push({ key: "bookmarks", group: "special", title: ui("bookMarks"), count: STATE.favorites.length, type: "dessert", cuisine: "bakery", nature: "neutral" });
  books.push({ key: "custom", group: "special", title: ui("bookCustom"), count: STATE.custom.length, type: "snack", cuisine: "other", nature: "neutral" });
  books.push({ key: "daily", group: "special", title: ui("pillDaily"), count: 6, type: "main", cuisine: "chinese", nature: "warm" });
  const natureCount = {}, typeCount = {}, cuisineCount = {};
  if (STATE.libIndex) {
    for (const it of STATE.libIndex.items) {
      natureCount[it[7]] = (natureCount[it[7]] || 0) + 1;
      typeCount[it[5]] = (typeCount[it[5]] || 0) + 1;
      cuisineCount[it[4]] = (cuisineCount[it[4]] || 0) + 1;
    }
  }
  ["cold", "cool", "neutral", "warm", "hot", "mixed"].forEach(n => {
    books.push({ key: "nature:" + n, group: "nature", title: tr("natures." + n), count: natureCount[n] || 0, type: "soup", cuisine: "chinese", nature: n });
  });
  const types = STATE.libIndex ? (STATE.libIndex.meta.types || []) : ["main", "soup", "snack", "dessert", "drink", "bread"];
  types.forEach(t => {
    books.push({ key: "type:" + t, group: "type", title: tr("types." + t) || t, count: typeCount[t] || 0, type: t, cuisine: "international", nature: "neutral" });
  });
  const cuisines = STATE.libIndex ? (STATE.libIndex.meta.cuisines || []) : [];
  cuisines.forEach(c => {
    books.push({ key: "cuisine:" + c, group: "cuisine", title: cuisineLabel(c), count: cuisineCount[c] || 0, type: "main", cuisine: c, nature: "neutral" });
  });
  return books;
}

function itemsForBook(key) {
  ensureLibIndex();
  if (key === "cabinet") return STATE.recipes.map(stubFromCurated);
  if (key === "custom") return STATE.custom.map(stubFromCustom);
  if (key === "daily") return recommendedRecipes().map(stubFromCurated);
  if (key === "bookmarks") {
    const out = [];
    for (const fav of STATE.favorites) {
      if (fav.startsWith("lib:")) {
        const it = libItemById(fav.slice(4));
        if (it) out.push(stubFromLib(it));
      } else if (fav.startsWith("custom:")) {
        const rec = customById(fav.slice(7));
        if (rec) out.push(stubFromCustom(rec));
      } else {
        const r = recipeById(fav);
        if (r) out.push(stubFromCurated(r));
      }
    }
    return out;
  }
  if (key === "search") return searchStubs(STATE.searchQ || STATE.libQ || "");
  if (!STATE.libIndex) return [];
  if (key.startsWith("nature:")) return STATE.libIndex.items.filter(it => it[7] === key.slice(7)).map(stubFromLib);
  if (key.startsWith("type:")) return STATE.libIndex.items.filter(it => it[5] === key.slice(5)).map(stubFromLib);
  if (key.startsWith("cuisine:")) return STATE.libIndex.items.filter(it => it[4] === key.slice(8)).map(stubFromLib);
  return [];
}

function searchStubs(q) {
  const query = String(q || "").trim().toLowerCase();
  const out = [];
  STATE.recipes.forEach(r => {
    const blob = [txt(r.name), r.nativeName || "", r.id].join(" ").toLowerCase();
    if (!query || blob.includes(query)) out.push(stubFromCurated(r));
  });
  STATE.custom.forEach(rec => {
    if (!query || rec.name.toLowerCase().includes(query)) out.push(stubFromCustom(rec));
  });
  if (STATE.libIndex && query) {
    for (const it of STATE.libIndex.items) {
      if (out.length >= 400) break;
      if (it[1].toLowerCase().includes(query) || it[2].includes(query) || it[3].includes(query) || it[0].includes(query)) out.push(stubFromLib(it));
    }
  }
  return out;
}

function renderBookshelf() {
  if (!STATE.libIndex && !STATE.libLoading) loadLibIndex();
  if (!STATE.libIndex) {
    return `<div class="panel"><h2 class="section-title">${tr("navLibrary")}</h2><p class="muted">${tr("libraryLoading")}</p></div>`;
  }
  const books = bookCatalog();
  const groups = [
    ["special", ui("shelfSpecial")],
    ["nature", ui("shelfNature")],
    ["type", ui("shelfType")],
    ["cuisine", ui("shelfCuisine")]
  ];
  const shelves = groups.map(([g, label]) => {
    const row = books.filter(b => b.group === g);
    const spines = row.map((b, i) => shelfBookHtml(b, i)).join("");
    return `<section class="wood-shelf" data-shelf="${escapeAttr(g)}">
      <h3><span>${escapeAttr(label)}</span><span>${row.length}</span></h3>
      <div class="spine-row">${spines}</div>
      <div class="shelf-board"></div>
    </section>`;
  }).join("");
  return `<section class="shelf-page">
    <div class="shelf-head">
      <h2>${escapeAttr(ui("libraryEn"))}</h2>
      <p>${escapeAttr(ui("libraryLine"))}</p>
    </div>
    <div class="search-row lib-search-row">
      <input id="libQ" placeholder="${tr("librarySearch")}" value="${escapeAttr(STATE.libQ)}" />
    </div>
    <button type="button" class="btn filters-btn" data-sheet-open="libFilterSheet">${tr("filtersBtn")}${libFilterCount() ? ` (${libFilterCount()})` : ""}</button>
    <div class="sheet-wrap" id="libFilterSheet">
      <div class="sheet-backdrop" data-sheet-close></div>
      <div class="filter-sheet">
        <div class="filter-sheet-head"><strong>${tr("filtersBtn")}</strong><button type="button" class="btn primary" data-sheet-close>${tr("filtersDone")}</button></div>
        <div class="search-row lib-filters">
          <select id="libCuisine">
            <option value="">${tr("allCuisines")}</option>
            ${cuisineOptions(STATE.libIndex.meta.cuisines || [])}
          </select>
          <select id="libType">
            <option value="">${tr("allTypes")}</option>
            ${(STATE.libIndex.meta.types || []).map(c => `<option value="${escapeAttr(c)}" ${STATE.libType === c ? "selected" : ""}>${tr("types." + c) || c}</option>`).join("")}
          </select>
          ${STATE.libType === "bread" ? `<select id="libTaste">
            <option value="">${tr("allTastes")}</option>
            ${["sweet", "salty", "neutral"].map(t => `<option value="${t}" ${STATE.libTaste === t ? "selected" : ""}>${tr("tastes." + t)}</option>`).join("")}
          </select>` : ""}
          ${kcalSliderHtml()}
        </div>
        <div class="drawers">
          ${["cold","cool","neutral","warm","hot","mixed"].map(n => `<button class="drawer ${STATE.libNature === n ? "active" : ""}" data-libnature="${n}">${tr("natures." + n)}</button>`).join("")}
        </div>
      </div>
    </div>
    ${customToolbarHtml()}
    ${STATE.libQ || STATE.libCuisine || STATE.libType || STATE.libNature || STATE.libMaxKcal || STATE.libCustomOnly
      ? `<div id="libResults">${libDeckPreviewHtml()}</div>`
      : shelves}
  </section>`;
}

function filteredDeckStubs() {
  if (STATE.libCustomOnly) return filteredCustom().map(stubFromCustom);
  const curated = filteredCurated().map(stubFromCurated);
  const custom = filteredCustom().map(stubFromCustom);
  const lib = filteredLibrary().map(stubFromLib);
  return custom.concat(curated, lib);
}

function libDeckPreviewHtml() {
  const list = filteredDeckStubs();
  if (!list.length) return `<div class="empty"><img class="empty-fox" src="./img/fox-empty@2x.png" alt=""><p>${tr("emptyLibrary")}</p></div>`;
  STATE.deckKey = "search";
  STATE.deckItems = list;
  if (STATE.deckIndex >= list.length) STATE.deckIndex = 0;
  return `<p class="muted">${list.length} ${tr("resultsUnit")}</p>` + renderDeckInner(list, STATE.deckIndex || 0);
}

function renderCarousel(bookKey) {
  const books = bookCatalog().filter(b => {
    const cur = bookCatalog().find(x => x.key === bookKey);
    return cur ? b.group === cur.group : true;
  });
  let idx = books.findIndex(b => b.key === bookKey);
  if (idx < 0) idx = 0;
  STATE.carouselIndex = idx;
  const covers = books.map((b, i) => {
    const delta = i - idx;
    if (Math.abs(delta) > 2) return "";
    const x = delta * 118;
    const scale = delta === 0 ? 1 : 0.82;
    const z = 10 - Math.abs(delta);
    return `<article class="cover ${delta === 0 ? "front" : "side"}" data-book="${escapeAttr(b.key)}" aria-label="${escapeAttr(b.title)}" style="transform: translateX(${x}px) scale(${scale}); z-index:${z}">
      <span class="cover-fallback">${emblemSvg({ id: b.key, type: b.type, cuisine: b.cuisine, nature: b.nature, title: b.title })}<h3>${escapeAttr(b.title)}</h3></span>
      <img src="${escapeAttr(coverSrc(b.key))}" alt="${escapeAttr(b.title)}" loading="lazy" decoding="async" />
      <span class="shelf-book-count">${b.count}</span>
    </article>`;
  }).join("");
  const book = books[idx] || { title: bookKey, key: bookKey, count: 0 };
  return `<section class="carousel-page">
    <div class="detail-top">
      <a class="k-iconbtn" href="#/library" aria-label="${escapeAttr(tr("backToLibrary"))}">←</a>
      <strong>${escapeAttr(book.title)}</strong>
      <span></span>
    </div>
    <div class="cover-stage" id="coverStage">${covers}</div>
    <div class="carousel-nav">
      <button type="button" class="k-iconbtn" id="coverPrev">‹</button>
      <div>
        <div class="en-serif">${escapeAttr(book.title)}</div>
        <div class="muted">${book.count} ${tr("resultsUnit")}</div>
      </div>
      <button type="button" class="k-iconbtn" id="coverNext">›</button>
    </div>
    <a class="open-manual" href="#/deck/${encodeURIComponent(book.key)}">${escapeAttr(ui("openManual"))}</a>
  </section>`;
}

function renderDeck(bookKey) {
  const items = itemsForBook(bookKey);
  const previousKey = STATE.deckKey;
  STATE.deckItems = items;
  if (!items.length) {
    STATE.deckKey = bookKey;
    return `<div class="panel"><p><a class="btn" href="#/library">← ${tr("backToLibrary")}</a></p><div class="empty"><img class="empty-fox" src="./img/fox-empty@2x.png" alt=""><p>${tr("emptyLibrary")}</p></div></div>`;
  }
  if (STATE._preserveDeck) STATE._preserveDeck = false;
  else if (previousKey !== bookKey) STATE.deckIndex = 0;
  STATE.deckKey = bookKey;
  if (STATE.deckIndex >= items.length) STATE.deckIndex = 0;
  const book = bookCatalog().find(b => b.key === bookKey);
  return `<section class="deck-page">
    <div class="detail-top">
      <a class="k-iconbtn" href="${bookKey === "search" ? "#/library" : "#/book/" + encodeURIComponent(bookKey)}" aria-label="back">←</a>
      <strong>${escapeAttr((book && book.title) || ui("resultsDeck"))}</strong>
      <span class="muted">${(STATE.deckIndex + 1)} / ${items.length}</span>
    </div>
    ${renderDeckInner(items, STATE.deckIndex)}
  </section>`;
}

function deckCardHtml(stub, i, total) {
  return `<article class="deck-card" data-deck-i="${i}" data-open="${escapeAttr(stub.src + ":" + stub.id)}">
      ${cardFrontHtml(stub, { indexLabel: String(i + 1).padStart(2, "0") + " / " + total }).replace('<div class="back">', '<div class="back" hidden>')}
    </article>`;
}

function renderDeckInner(items, index) {
  const windowCards = [];
  if (index > 0) windowCards.push(deckCardHtml(items[index - 1], index - 1, items.length));
  for (let i = index; i < Math.min(items.length, index + 5); i++) {
    windowCards.push(deckCardHtml(items[i], i, items.length));
  }
  return `<div class="deck-stage" id="deckStage">${windowCards.join("")}<div class="deck-progress" aria-hidden="true"><i></i></div></div>
    <p class="muted deck-hint" style="text-align:center">${escapeAttr(ui("deckHint"))}</p>`;
}

function deckRestPose(depth) {
  if (depth < 0) return { y: -86, scale: 0.97, opacity: 0, z: 28, rx: 6 };
  return {
    y: depth * 14,
    scale: 1 - depth * 0.028,
    opacity: depth === 0 ? 1 : 0.92,
    z: 20 - depth,
    rx: 0
  };
}

function applyDeckPose(card, pose, animate) {
  if (!card) return;
  card.style.transition = animate ? "" : "none";
  card.style.transform = `translateY(${pose.y}px) scale(${pose.scale}) rotateX(${pose.rx || 0}deg)`;
  card.style.opacity = String(pose.opacity);
  card.style.zIndex = String(pose.z);
}

function deckCards(stage) {
  return [...stage.querySelectorAll(".deck-card")];
}

function deckCardAt(stage, index) {
  return stage.querySelector(`.deck-card[data-deck-i="${index}"]`);
}

function setDeckProgressCue(stage, progress) {
  const bar = stage.querySelector(".deck-progress i");
  if (!bar) return;
  const amount = Math.min(1, Math.abs(progress));
  bar.style.transform = `scaleX(${amount})`;
  bar.style.opacity = amount ? "1" : "0";
  stage.dataset.deckProgress = progress.toFixed(3);
}

function paintDeckProgress(stage, progress, index) {
  index = index == null ? (STATE.deckIndex || 0) : index;
  const animate = stage.classList.contains("is-animating");
  const next = Math.max(0, Math.min(1, progress));
  const prev = Math.max(0, Math.min(1, -progress));
  deckCards(stage).forEach(card => {
    const i = Number(card.dataset.deckI);
    const depth = i - index;
    if (depth < 0) {
      const from = deckRestPose(-1);
      const to = deckRestPose(0);
      applyDeckPose(card, {
        y: from.y + (to.y - from.y) * prev,
        scale: from.scale + (to.scale - from.scale) * prev,
        opacity: stage.dataset.deckFlip === "prev" ? 1 : Math.min(1, prev * 2.6),
        z: prev > 0.02 ? 30 : 8,
        rx: from.rx * (1 - prev)
      }, animate);
      return;
    }
    if (depth === 0) {
      if (next) {
        const leaving = stage.dataset.deckFlip === "next";
        applyDeckPose(card, {
          y: (leaving ? -196 : -118) * next,
          scale: 1 - 0.04 * next,
          opacity: leaving ? Math.max(0, 1 - next * 1.35) : 1,
          z: 26,
          rx: -16 * next
        }, animate);
      } else if (prev) {
        const back = deckRestPose(1);
        applyDeckPose(card, {
          y: back.y * prev,
          scale: 1 - (1 - back.scale) * prev,
          opacity: 1 - (1 - back.opacity) * prev,
          z: 18,
          rx: 6 * prev
        }, animate);
      } else {
        applyDeckPose(card, deckRestPose(0), animate);
      }
      return;
    }
    const from = deckRestPose(depth);
    const toward = next ? deckRestPose(depth - 1) : deckRestPose(depth + 1);
    const t = next || prev;
    const rising = next && depth === 1;
    applyDeckPose(card, {
      y: from.y + (toward.y - from.y) * t,
      scale: from.scale + (toward.scale - from.scale) * t,
      opacity: rising ? from.opacity + (1 - from.opacity) * t : from.opacity,
      z: rising ? 22 : from.z,
      rx: 0
    }, animate);
  });
  setDeckProgressCue(stage, progress);
  stage.dataset.deckMotion = progress > 0.02 ? "next" : progress < -0.02 ? "prev" : "rest";
}

function syncDeckWindow(stage, animate, items, index, cardHtml) {
  items = items || STATE.deckItems || [];
  index = index == null ? (STATE.deckIndex || 0) : index;
  cardHtml = cardHtml || deckCardHtml;
  const first = Math.max(0, index - 1);
  const last = Math.min(items.length - 1, index + 4);
  deckCards(stage).forEach(card => {
    const i = Number(card.dataset.deckI);
    if (i < first || i > last) card.remove();
  });
  for (let i = first; i <= last; i++) {
    if (!deckCardAt(stage, i)) stage.insertAdjacentHTML("beforeend", cardHtml(items[i], i, items.length));
  }
  deckCards(stage).forEach(card => {
    const depth = Number(card.dataset.deckI) - index;
    card.dataset.deckRole = depth < 0 ? "prev" : depth === 0 ? "front" : "back";
    applyDeckPose(card, deckRestPose(depth), !!animate);
  });
  const cue = stage.querySelector(".deck-progress");
  if (cue) stage.appendChild(cue);
  setDeckProgressCue(stage, 0);
  stage.dataset.deckMotion = "rest";
  if (stage && stage.id === "deckStage") {
    const label = document.querySelector(".deck-page .detail-top .muted");
    if (label && items.length) label.textContent = (index + 1) + " / " + items.length;
  }
}

function syncShuffleWindow(stage, animate) {
  const items = STATE.shuffleItems || [];
  const index = STATE.shuffleIndex || 0;
  syncDeckWindow(stage, animate, items, index, shuffleCardHtml);
  const front = deckCardAt(stage, index);
  stage.querySelectorAll("[id='topShuffleCard']").forEach(el => {
    if (el !== front) el.removeAttribute("id");
  });
  if (front) front.id = "topShuffleCard";
  const label = document.querySelector(".shake-bar .idx");
  if (label && items.length) label.textContent = (index + 1) + " / " + items.length;
}

function bindDeckBookmarks(stage) {
  stage.querySelectorAll("[data-bookmark]").forEach(btn => {
    if (btn.dataset.deckBound) return;
    btn.dataset.deckBound = "1";
    btn.onclick = async ev => {
      ev.preventDefault();
      ev.stopPropagation();
      const { src, id } = parseOpenKey(btn.dataset.bookmark);
      await toggleBookmark(src, id);
      btn.textContent = isBookmarked(src, id) ? "♥" : "♡";
    };
  });
}

function servingsPillsHtml(key, r) {
  const n = viewServingsFor(key, r);
  const base = servingsOf(r);
  const opts = [...new Set([1, 2, base, Math.min(24, base * 2), 4, 6].filter(x => x >= 1 && x <= 24))].sort((a, b) => a - b);
  return `<div class="serve-pills" id="servePills" data-servings-key="${escapeAttr(key)}">
    ${opts.map(v => `<button type="button" class="pill ${n === v ? "active" : ""}" data-serve="${v}">${v} ${tr("servings")}</button>`).join("")}
  </div>${servingsPickerHtml(key, r)}`;
}

function checkableIngredientsHtml(ings, scale, noteFn, src, id) {
  const checked = new Set(loadCheckedIngs(src, id));
  const parts = [];
  let last = "\0";
  let i = 0;
  for (const ing of ings || []) {
    const g = ing.group ? (typeof ing.group === "string" ? ing.group : txt(ing.group)) : "";
    if (g && g !== last) {
      last = g;
      parts.push(`<li class="ing-group">${escapeAttr(g)}</li>`);
    }
    const note = noteFn ? noteFn(ing) : (ing.note ? txt(ing.note) : "");
    const qty = scaledQtyText(ing, scale);
    const on = checked.has(i);
    parts.push(`<li class="ing-check ${on ? "done" : ""}">
      <span class="ing-ico">${(txt(ing.name) || "?").slice(0, 1)}</span>
      <span><strong>${escapeAttr(txt(ing.name))}</strong>${note ? `<div class="muted">${escapeAttr(note)}</div>` : ""}</span>
      <span class="muted">${escapeAttr(qty)}</span>
      <input type="checkbox" data-ing-check="${i}" ${on ? "checked" : ""} />
    </li>`);
    i++;
  }
  return parts.join("");
}

function lowCalToggleHtml(low, chosen, baseServings, src, id) {
  if (!low) return "";
  const on = !!(STATE.lowCalOn && STATE.lowCalOn[src + ":" + id]);
  return `<div class="toolbar">
      <button type="button" class="pill ${on ? "active" : ""}" id="lowCalToggle">${tr("lowCalorieVersion")}</button>
    </div>
    ${on ? lowCalHtml(low, chosen, baseServings) : ""}`;
}

function detailChromeStart(src, id) {
  const backHref = retractTarget().hash || "#/";
  return `<section class="detail-page">
    <div class="detail-top">
      <a class="k-iconbtn retract-btn" href="${escapeAttr(backHref)}" aria-label="${escapeAttr(ui("retract"))}">← ${escapeAttr(ui("retract"))}</a>
      <span>${escapeAttr(ui("recipeDetail"))}</span>
      <button type="button" class="bookmark-btn" data-bookmark="${escapeAttr(src + ":" + id)}">${isBookmarked(src, id) ? "♥" : "♡"}</button>
    </div>`;
}

function detailFooter(src, id, stepCount) {
  const resume = loadCookStep(src, id);
  const label = resume > 0 && resume < stepCount
    ? ui("continueCook").replace("{n}", String(resume + 1))
    : ui("makeSteps");
  return `</section>
    <div class="detail-foot">
      <button type="button" class="btn notes-btn" id="notesBtn">${escapeAttr(ui("notes"))}</button>
      <a class="cook-btn" href="${cookHref(src, id)}">${escapeAttr(label)} →</a>
    </div>
    ${STATE.notesOpen ? `<div class="notes-sheet" id="notesSheet">
      <strong>${escapeAttr(ui("notes"))}</strong>
      <textarea id="notesField">${escapeAttr(loadNote(src, id))}</textarea>
      <div class="toolbar"><button type="button" class="btn primary" id="notesSave">${escapeAttr(ui("saveNote"))}</button>
      <button type="button" class="btn" id="notesClose">${escapeAttr(tr("filtersDone"))}</button></div>
    </div>` : ""}`;
}

function renderRecipe(id) {
  const r = recipeById(id);
  if (!r) return `<div class="panel"><div class="empty"><img class="empty-fox" src="./img/fox-empty@2x.png" alt=""><p>${tr("emptyShop")}</p></div></div>`;
  const tcm = r.tcm || {};
  const flavors = (tcm.flavors || []).map(f => tr("flavorNames." + f) || f);
  const organs = (tcm.organs || []).map(f => tr("organNames." + f) || f);
  const natureText = natureShort(r);
  const n = r.nutrition || {};
  const time = (r.prepMinutes || 0) + (r.cookMinutes || 0);
  const chosen = viewServingsFor(r.id, r);
  const scale = chosen / servingsOf(r);
  const ings = checkableIngredientsHtml(r.ingredients, scale, i => i.note ? txt(i.note) : "", "cur", r.id);
  const steps = (r.steps || []).map((s, i) => `<li><span class="num">${i + 1}</span><div>${txt(s.text)}</div></li>`).join("");
  return detailChromeStart("cur", r.id) + `
    <div class="detail-hero">${emblemSvg({ id: r.id, type: r.category, cuisine: r.cuisine, nature: natureOf(r), title: txt(r.name), nameEn: r.name && r.name.en, nameZh: r.name && r.name["zh-Hans"], nameHant: r.name && r.name["zh-Hant"] })}</div>
    <div class="detail-body">
      <img class="red-chop" src="./img/shop-chop@2x.png" alt="">
      <h1 class="zh-title">${txt(r.name)}</h1>
      <p class="muted">${r.nativeName ? r.nativeName + " · " : ""}${tr("cuisine." + r.cuisine)} · ${time} ${tr("minutes")} · ${(r.steps || []).length} ${tr("steps")}</p>
      <p>${txt(r.summary)}</p>
      <div class="badge-row nature-row">${natureBadge(r, natureText)}</div>
      ${servingsPillsHtml(r.id, r)}
      ${r.taste ? `<div class="badge-row"><span class="badge">${tr("tasteLabel")}: ${tr("tastes." + r.taste)}</span></div>` : ""}
      <div class="macros">
        <div class="macro"><b>${n.calories ?? "—"}</b><span>${tr("calories")} · ${tr("perServing")}</span></div>
        <div class="macro"><b>${n.protein ?? "—"}g</b><span>${tr("protein")}</span></div>
        <div class="macro"><b>${n.fat ?? "—"}g</b><span>${tr("fat")}</span></div>
        <div class="macro"><b>${n.carbs ?? "—"}g</b><span>${tr("carbs")}</span></div>
      </div>
      ${kcalLinesHtml(n.calories ?? null, chosen, true)}
      <div class="toolbar">
        <button class="btn primary" id="addPlan">${tr("addPlan")}</button>
        <button class="btn" id="addList">${tr("addList")}</button>
        <button class="btn fav-btn" data-fav="${r.id}">${STATE.favorites.includes(r.id) ? "♥" : "♡"} ${tr("favorites")}</button>
      </div>
      <h2>${tr("ingredients")}</h2>
      <ul class="ing-list" id="ingList">${ings}</ul>
      <h2>${tr("steps")}</h2>
      <ol class="step-list">${steps}</ol>
      ${safetyLines(curatedSafety(r))}
      <div class="tcm-panel" style="margin-top:16px">
        <h3>${tr("tcmTitle")}</h3>
        <div class="badge-row">${flavors.map(f => `<span class="badge">${f}</span>`).join("") || "—"}</div>
        ${organs.length ? organLine(organs) : ""}
        <p>${txt(tcm.note) || ""}</p>
        ${tcm.caution ? `<p><strong>!</strong> ${txt(tcm.caution)}</p>` : ""}
        <div class="disclaimer">${tr("disclaimer")}</div>
        <div class="disclaimer">${tr("safetyNotice")}</div>
      </div>
      <p class="source-line">${tr("source")}: <a href="${escapeAttr(r.sourceUrl || "https://theunitools.com/en/data")}" target="_blank" rel="noopener">${r.source || ""}</a> · ${tr("license")}: <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">${r.license || ""}</a></p>
      <p class="source-line">${tr("adaptedNote")}</p>
      <p class="source-line">${tr("refNote")}</p>
    </div>
  ` + detailFooter("cur", r.id, (r.steps || []).length);
}

function renderLibRecipe(id) {
  if (!STATE.libIndex && !STATE.libLoading) loadLibIndex();
  if (!STATE.libIndex) return `<div class="panel"><p class="muted">${tr("libraryLoading")}</p></div>`;
  const it = STATE.libIndex.items.find(x => x[0] === id);
  if (!it) return `<div class="panel"><p><a class="btn" href="#/library">← ${tr("backToLibrary")}</a></p><div class="empty"><p>${tr("emptyLibrary")}</p></div></div>`;
  const chunk = STATE.libChunks[it[8]];
  if (!chunk) { loadLibChunk(it[8]); return `<div class="panel"><p class="muted">${tr("libraryLoading")}</p></div>`; }
  const r = chunk.find(x => x.id === id);
  if (!r) return `<div class="panel"><p><a class="btn" href="#/library">← ${tr("backToLibrary")}</a></p><div class="empty"><p>${tr("emptyLibrary")}</p></div></div>`;
  const tcm = r.tcm || {};
  const flavors = (tcm.flavors || []).map(f => tr("flavorNames." + f) || f);
  const organs = (tcm.organs || []).map(f => tr("organNames." + f) || f);
  const natureText = (tcm.natureLabel && txt(tcm.natureLabel)) || natureShort(r);
  const kcal = r.calories && r.calories.perServing != null ? r.calories.perServing : null;
  const chosen = viewServingsFor(r.id, r);
  const scale = chosen / servingsOf(r);
  const ings = checkableIngredientsHtml(r.ingredients, scale, i => libNoteText(i.note), "lib", r.id);
  const steps = (r.steps || []).map((s, i) => `<li><span class="num">${i + 1}</span><div>${escapeAttr(txt(s))}</div></li>`).join("");
  const loreMark = tcm.extrapolation
    ? `<div class="badge-row"><span class="badge extrap">${tr("extrapolated")}</span></div><p class="extrap-note">${tr("extrapolatedNote")}</p>`
    : `<div class="badge-row"><span class="badge">${tr("loreTag")}</span></div>`;
  return detailChromeStart("lib", r.id) + `
    <div class="detail-hero">${emblemSvg({ id: r.id, type: r.type, cuisine: r.cuisine, nature: natureOf(r), title: txt(r.name), nameEn: r.name && r.name.en, nameZh: r.name && r.name["zh-Hans"], nameHant: r.name && r.name["zh-Hant"] })}</div>
    <div class="detail-body">
      <h1 class="zh-title">${escapeAttr(txt(r.name))}</h1>
      <p class="muted">${escapeAttr(cuisineLabel(r.cuisine))} · ${tr("types." + r.type) || r.type} · ${(r.steps || []).length} ${tr("steps")}</p>
      <div class="badge-row nature-row">${natureBadge(r, natureText)}</div>
      ${loreMark}
      ${servingsPillsHtml(r.id, r)}
      ${kcalLinesHtml(kcal, chosen, r.calories && r.calories.estimate)}
      ${r.taste ? `<div class="badge-row"><span class="badge">${tr("tasteLabel")}: ${tr("tastes." + r.taste)}</span></div>` : ""}
      ${lowCalToggleHtml(r.lowCalorie, chosen, servingsOf(r), "lib", r.id)}
      <div class="toolbar">
        <button class="btn primary" id="libAddPlan">${tr("addPlan")}</button>
        <button class="btn" id="libAddList">${tr("addList")}</button>
      </div>
      <h2>${tr("ingredients")}</h2>
      <ul class="ing-list" id="ingList">${ings}</ul>
      <h2>${tr("steps")}</h2>
      <ol class="step-list">${steps}</ol>
      ${tipsHtml(r.tips)}
      ${researchSourcesHtml(r.researchSources)}
      ${safetyLines(r.safety)}
      <div class="tcm-panel" style="margin-top:16px">
        <h3>${tr("tcmTitle")}</h3>
        <div class="badge-row">${flavors.map(f => `<span class="badge">${f}</span>`).join("") || "—"}</div>
        ${organs.length ? organLine(organs) : ""}
        <p>${escapeAttr(txt(tcm.note) || "")}</p>
        ${tcm.caution ? `<p><strong>!</strong> ${escapeAttr(txt(tcm.caution))}</p>` : ""}
        <div class="disclaimer">${tr("disclaimer")}</div>
        <div class="disclaimer">${tr("safetyNotice")}</div>
      </div>
      <p class="source-line">${tr(r.id.startsWith("composed-") ? "composedSource" : "source")}: <a href="${escapeAttr(r.source || "")}" target="_blank" rel="noopener">${escapeAttr(r.source || "")}</a></p>
      <p class="source-line">${tr(r.id.startsWith("composed-") ? "composedNote" : "refNote")}</p>
    </div>
  ` + detailFooter("lib", r.id, (r.steps || []).length);
}

function renderCustomView(rec) {
  const r = customToView(rec);
  const chosen = viewServingsFor(r.id, r);
  const scale = chosen / servingsOf(r);
  const ings = checkableIngredientsHtml(r.ingredients, scale, () => "", "custom", rec.id);
  const steps = r.steps.map((s, i) => '<li><span class="num">' + (i + 1) + "</span><div>" + escapeAttr(s) + "</div></li>").join("");
  const asking = STATE.customDeleting === rec.id;
  const del = asking
    ? '<div class="custom-confirm" role="alert"><strong>' + escapeAttr(tr("custom.deleteAsk")) + '</strong> <button type="button" class="btn danger" id="customDeleteYes">' + escapeAttr(tr("custom.deleteYes")) + '</button> <button type="button" class="btn" id="customDeleteNo">' + escapeAttr(tr("custom.cancel")) + "</button></div>"
    : "";
  const natureText = rec.nature ? natureShort(r) : "";
  const tcm = rec.nature
    ? '<div class="badge-row nature-row">' + natureBadge(r, natureText) + "</div>"
    : '<p class="muted">' + escapeAttr(tr("custom.tcmUnset")) + "</p>";
  return detailChromeStart("custom", rec.id) +
    '<div class="detail-hero">' + emblemSvg({ id: rec.id, type: "main", cuisine: "other", nature: rec.nature || "neutral", title: rec.name }) + "</div>" +
    '<div class="detail-body">' +
    '<h1 class="zh-title">' + escapeAttr(rec.name) + "</h1>" +
    '<div class="badge-row"><span class="badge custom-badge" id="customBadge">' + escapeAttr(tr("custom.badgeFull")) + "</span></div>" +
    tcm +
    servingsPillsHtml(r.id, r) +
    kcalLinesHtml(rec.kcal, chosen, false) +
    lowCalToggleHtml(r.lowCalorie, chosen, servingsOf(r), "custom", rec.id) +
    '<div class="toolbar">' +
      '<button class="btn primary" id="customAddPlan">' + escapeAttr(tr("addPlan")) + "</button>" +
      '<button class="btn" id="customAddList">' + escapeAttr(tr("addList")) + "</button>" +
      '<a class="btn" id="customEdit" href="#/custom/' + escapeAttr(rec.id) + '/edit">' + escapeAttr(tr("custom.edit")) + "</a>" +
      '<button type="button" class="btn" id="customDelete">' + escapeAttr(tr("custom.delete")) + "</button>" +
    "</div>" + del +
    "<h2>" + tr("ingredients") + '</h2><ul class="ing-list" id="ingList">' + ings + "</ul>" +
    "<h2>" + tr("steps") + '</h2><ol class="step-list">' + steps + "</ol>" +
    tipsHtml(r.tips.map(x => x)) +
    '<p class="source-line">' + escapeAttr(tr("custom.yours")) + "</p>" +
    '<div class="disclaimer">' + tr("disclaimer") + "</div>" +
    '<div class="disclaimer">' + tr("safetyNotice") + "</div>" +
    "</div>" + detailFooter("custom", rec.id, r.steps.length);
}

function resolveCookRecipe(src, id) {
  if (src === "cur" || src === "recipe") {
    const r = recipeById(id);
    if (!r) return null;
    return {
      src: "cur", id, title: txt(r.name), type: r.category, cuisine: r.cuisine, nature: natureOf(r),
      steps: (r.steps || []).map(s => txt(s.text)),
      back: recipeHref("cur", id)
    };
  }
  if (src === "custom") {
    const rec = customById(id);
    if (!rec) return null;
    return { src: "custom", id, title: rec.name, type: "main", cuisine: "other", nature: rec.nature || "neutral", steps: rec.steps.slice(), back: recipeHref("custom", id) };
  }
  if (!STATE.libIndex) { loadLibIndex(); return { loading: true }; }
  const it = libItemById(id);
  if (!it) return null;
  const chunk = STATE.libChunks[it[8]];
  if (!chunk) { loadLibChunk(it[8]); return { loading: true }; }
  const r = chunk.find(x => x.id === id);
  if (!r) return null;
  return {
    src: "lib", id, title: txt(r.name), type: r.type, cuisine: r.cuisine, nature: natureOf(r),
    steps: (r.steps || []).map(s => txt(s)),
    back: recipeHref("lib", id)
  };
}

function renderCook(src, id) {
  const rec = resolveCookRecipe(src, id);
  if (!rec) return `<div class="panel"><p>${tr("emptyLibrary")}</p></div>`;
  if (rec.loading) return `<div class="panel"><p class="muted">${tr("libraryLoading")}</p></div>`;
  const steps = rec.steps || [];
  let i = STATE.cookIndex != null ? STATE.cookIndex : loadCookStep(rec.src, rec.id);
  if (i >= steps.length) i = Math.max(0, steps.length - 1);
  STATE.cookIndex = i;
  const text = steps[i] || "";
  const action = matchCookAction(text + " " + (steps[i] || ""));
  const next = steps[i + 1];
  const scale = STATE.cookScale || 1;
  const segs = steps.map((_, n) => `<i class="${n <= i ? "on" : ""}"></i>`).join("");
  return `<section class="cook-page" style="--cook-scale:${scale}">
    <div class="cook-head">
      <div class="detail-top">
        <a class="k-iconbtn" href="${rec.back}">←</a>
        <div>
          <div class="muted">${escapeAttr(ui("followAlong"))}</div>
          <h1>${escapeAttr(rec.title)}</h1>
        </div>
        <div class="cook-tools">
          <button type="button" class="k-iconbtn" id="cookAa" aria-label="Aa">Aa</button>
          <button type="button" class="k-iconbtn ${STATE.cookSpeak ? "active" : ""}" id="cookSpeak" aria-label="${escapeAttr(ui("readAloud"))}">♪</button>
        </div>
      </div>
    </div>
    <div class="seg-bar">${segs}</div>
    <div class="cook-step-label">${String(i + 1).padStart(2, "0")} / ${String(steps.length).padStart(2, "0")}</div>
    <div class="cook-stage" id="cookStage">${cookActionSvg(action)}</div>
    <p class="cook-text">${escapeAttr(text)}</p>
    ${next ? `<div class="cook-next-preview">${escapeAttr(ui("nextPreview"))}: ${escapeAttr(next)}</div>` : ""}
    <div class="cook-foot">
      <button type="button" id="cookPrev">← ${escapeAttr(ui("prevStep"))}</button>
      <button type="button" class="next" id="cookNext">${i >= steps.length - 1 ? escapeAttr(ui("finishCook")) : escapeAttr(ui("nextStep"))} →</button>
    </div>
  </section>`;
}

function renderDone(src, id) {
  const rec = resolveCookRecipe(src, id);
  if (!rec) return `<div class="panel"><p>${tr("emptyLibrary")}</p></div>`;
  if (rec.loading) return `<div class="panel"><p class="muted">${tr("libraryLoading")}</p></div>`;
  return `<section class="finish-page ${STATE.beautyView ? "beauty" : ""}" id="finishPage">
    <div class="finish-art" id="finishArt">${finishedDishSvg({ id: rec.id, type: rec.type, cuisine: rec.cuisine, nature: rec.nature, title: rec.title })}</div>
    <div class="finish-ui">
      <p class="en-serif">${escapeAttr(rec.title)}</p>
      <h1>${escapeAttr(ui("dishDone"))}</h1>
      <div class="finish-actions">
        <button type="button" class="btn" id="finishNote">${escapeAttr(ui("leaveNote"))}</button>
        <a class="btn" href="${cookHref(rec.src, rec.id)}">${escapeAttr(ui("cookAgain"))}</a>
        <a class="btn" href="${rec.back}">${escapeAttr(ui("backRecipe"))}</a>
      </div>
    </div>
    ${STATE.notesOpen ? `<div class="notes-sheet"><strong>${escapeAttr(ui("notes"))}</strong>
      <textarea id="notesField">${escapeAttr(loadNote(rec.src, rec.id))}</textarea>
      <div class="toolbar"><button type="button" class="btn primary" id="notesSave">${escapeAttr(ui("saveNote"))}</button>
      <button type="button" class="btn" id="notesClose">${escapeAttr(tr("filtersDone"))}</button></div></div>` : ""}
  </section>`;
}

function renderKTopbar(page) {
  return `<a class="k-iconbtn k-brand-mark" href="#/custom/new" aria-label="${escapeAttr(tr("custom.add"))}"><img src="./img/apothecary-duo.png" alt=""></a>
    <div class="k-title"><strong>${tr("shopName")}</strong><span>${tr("shopNameEn")}</span></div>
    <button type="button" class="k-iconbtn" id="searchOpen" aria-label="${escapeAttr(tr("search"))}"><svg viewBox="0 0 24 24" fill="none" stroke="#5a3b28" stroke-width="1.8"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/></svg></button>
    <button type="button" class="k-iconbtn" id="settingsOpen" aria-label="${escapeAttr(ui("settings"))}"><svg viewBox="0 0 24 24" fill="none" stroke="#5a3b28" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6.1 6.1l1.6 1.6M16.3 16.3l1.6 1.6M17.9 6.1l-1.6 1.6M7.7 16.3l-1.6 1.6"/></svg></button>
    <div class="settings-sheet" id="settingsSheet" hidden>
      <div class="lang-switch">
        <button data-lang="en" class="${lang()==="en"?"active":""}">EN</button>
        <button data-lang="zh-Hans" class="${lang()==="zh-Hans"?"active":""}">简</button>
        <button data-lang="zh-Hant" class="${lang()==="zh-Hant"?"active":""}">繁</button>
      </div>
    </div>
    <div class="search-overlay" id="searchOverlay" hidden>
      <div class="search-box">
        <input id="globalSearch" placeholder="${tr("librarySearch")}" value="${escapeAttr(STATE.searchQ || "")}" />
        <div class="search-hits" id="searchHits"></div>
        <div class="toolbar"><button type="button" class="btn" id="searchClose">${tr("filtersDone")}</button>
        <button type="button" class="btn primary" id="searchDeck">${escapeAttr(ui("openResults"))}</button></div>
      </div>
    </div>`;
}

function renderKBottom(page) {
  const morePages = ["custom", "plan", "list", "pantry", "setup", "sources", "cabinet"];
  return `<nav class="k-bottom">
      <a href="#/" class="${page === "home" ? "active" : ""}"><img src="./img/nav-shop.svg" alt=""><span>${escapeAttr(ui("navShuffle"))}</span></a>
      <a href="#/library" class="${page === "library" || page === "book" || page === "deck" ? "active" : ""}"><img src="./img/nav-library.svg" alt=""><span>${escapeAttr(ui("navShelf"))}</span></a>
      <a href="#/prices" class="${page === "prices" ? "active" : ""}"><img src="./img/nav-pricebook.svg" alt=""><span>${escapeAttr(ui("navShop"))}</span></a>
      <button type="button" id="moreTab" class="${morePages.includes(page) ? "active" : ""}">${moreSvg()}<span>${escapeAttr(ui("navMore"))}</span></button>
    </nav>
    <div class="k-more" id="moreSheet" hidden>
      <a href="#/cabinet">${tr("navHome")}</a>
      <a href="#/custom/new">${tr("custom.add")}</a>
      <a href="#/plan">${tr("navPlan")}</a>
      <a href="#/list">${tr("navList")}</a>
      <a href="#/pantry">${tr("pantryLink")}</a>
      <a href="#/setup">${tr("setupRedo")}</a>
      <a href="#/sources">${tr("navSources")}</a>
    </div>`;
}

function parseOpenKey(key) {
  const [src, ...rest] = String(key || "").split(":");
  return { src, id: rest.join(":") };
}

// Keep the same node and the same deck during the entire draw. The face is
// replaced only when the back is facing the viewer; no timeout re-renders it
// mid-animation. Locks are attached to the current card, so navigation can
// safely discard an old animation without mutating the new screen.
async function drawNewCard() {
  const card = document.getElementById("topShuffleCard");
  if (!card || card.classList.contains("is-shuffling") || route().name !== "home") return;
  const pool = ensureShuffleDeck();
  if (!pool.length) return;
  const stage = document.getElementById("shuffleStage");
  if (stage && (stage.classList.contains("is-animating") || stage.dataset.deckFlip)) return;
  const button = document.getElementById("drawCard");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const current = () => card.isConnected && document.getElementById("topShuffleCard") === card && route().name === "home";
  const reveal = () => {
    if (!current()) return false;
    const stub = pickShuffleCard(true, pool);
    if (!stub) return false;
    const label = ((STATE.shuffleIndex || 0) + 1) + " / " + pool.length;
    const next = document.createElement("template");
    next.innerHTML = cardFrontHtml(stub, { indexLabel: label });
    // Keep the illustrated back itself stable while inserting the new face.
    card.querySelector(".face").replaceWith(next.content.querySelector(".face"));
    card.dataset.open = stub.src + ":" + stub.id;
    const count = document.querySelector(".shake-bar .idx");
    if (count) count.textContent = label;
    bindBookmarkButtons(card);
    return true;
  };

  card.classList.add("is-shuffling");
  if (stage) stage.setAttribute("aria-busy", "true");
  if (button) button.disabled = true;
  const pose = (y, z, turn, scale) => "translate3d(0," + y + "px,0) rotateZ(" + z + "deg) rotateY(" + turn + "deg) scale(" + scale + ")";
  let animation;
  let revealed = false;
  const phase = async (frames, options) => {
    animation = card.animate(frames, { ...options, fill: "forwards" });
    await animation.finished;
    if (!current()) return false;
    card.style.transform = frames[frames.length - 1].transform;
    animation.cancel();
    animation = null;
    return true;
  };
  try {
    if (reduced || typeof card.animate !== "function") {
      revealed = reveal();
      return;
    }
    // Lift with a small tilt, turning over to show the illustrated back.
    if (!await phase([
      { transform: pose(0, 0, 0, 1), offset: 0 },
      { transform: pose(-10, -2.8, 64, .985), offset: .42 },
      { transform: pose(-14, -2.2, 180, .97), offset: 1 }
    ], { duration: 320, easing: "cubic-bezier(.38,.02,.55,1)" })) return;

    // A short, continuous second half of the flip carries the new card face
    // down onto the deck, then gently settles without an abrupt bounce.
    revealed = reveal();
    if (!revealed) return;
    await phase([
      { transform: pose(-14, -2.2, 180, .97), offset: 0 },
      { transform: pose(-6, 1.1, 318, .995), offset: .72 },
      { transform: pose(0, 0, 360, 1), offset: 1 }
    ], { duration: 390, easing: "cubic-bezier(.20,.68,.24,1)" });
  } catch (_) {
    // A browser or route can cancel Web Animations at any moment. A still
    // connected card remains usable, and only one recipe is drawn.
    if (!revealed && current()) reveal();
  } finally {
    if (animation) animation.cancel();
    card.style.removeProperty("transform");
    card.classList.remove("is-shuffling");
    if (stage) stage.removeAttribute("aria-busy");
    if (button) button.disabled = false;
    if (revealed && stage && stage.isConnected && route().name === "home") syncShuffleWindow(stage, false);
  }
}

function bindViews() {
  bindOriginCapture();
  restoreOriginScroll();
  const searchOpen = document.getElementById("searchOpen");
  const overlay = document.getElementById("searchOverlay");
  if (searchOpen && overlay) searchOpen.onclick = () => { overlay.hidden = false; const inp = document.getElementById("globalSearch"); if (inp) inp.focus(); fillSearchHits(); };
  const searchClose = document.getElementById("searchClose");
  if (searchClose && overlay) searchClose.onclick = () => { overlay.hidden = true; };
  const searchDeck = document.getElementById("searchDeck");
  if (searchDeck) searchDeck.onclick = () => {
    STATE.libQ = STATE.searchQ || "";
    STATE.deckIndex = 0;
    location.hash = "#/deck/search";
  };
  const globalSearch = document.getElementById("globalSearch");
  if (globalSearch) globalSearch.oninput = ev => { STATE.searchQ = ev.target.value; fillSearchHits(); };
  const settingsOpen = document.getElementById("settingsOpen");
  const settingsSheet = document.getElementById("settingsSheet");
  if (settingsOpen && settingsSheet) settingsOpen.onclick = () => { settingsSheet.hidden = !settingsSheet.hidden; };

  document.querySelectorAll("[data-home-filter]").forEach(btn => btn.onclick = () => {
    STATE.homeFilter = btn.dataset.homeFilter;
    STATE.shuffleStub = null;
    STATE.shuffleDeckSig = "";
    STATE.shuffleIndex = 0;
    render();
  });
  const shakeToggle = document.getElementById("shakeToggle");
  if (shakeToggle) shakeToggle.onclick = () => {
    STATE.shakeOn = !STATE.shakeOn;
    if (STATE.shakeOn) enableShake();
    render();
  };
  const drawCard = document.getElementById("drawCard");
  if (drawCard) drawCard.onclick = () => drawNewCard();
  bindShuffleDeck();

  document.querySelectorAll("[data-book]").forEach(el => el.onclick = () => {
    location.hash = "#/book/" + encodeURIComponent(el.dataset.book);
  });
  document.querySelectorAll(".shelf-book img, .cover img").forEach(img => {
    img.addEventListener("error", () => {
      const host = img.closest(".shelf-book, .cover");
      if (host) host.classList.add("cover-missing");
    });
  });
  const coverPrev = document.getElementById("coverPrev");
  const coverNext = document.getElementById("coverNext");
  if (coverPrev || coverNext) {
    const books = bookCatalog();
    const r = route();
    const cur = books.find(b => b.key === r.id);
    const group = cur ? books.filter(b => b.group === cur.group) : books;
    const idx = Math.max(0, group.findIndex(b => b.key === r.id));
    if (coverPrev) coverPrev.onclick = () => { const n = group[(idx - 1 + group.length) % group.length]; location.hash = "#/book/" + encodeURIComponent(n.key); };
    if (coverNext) coverNext.onclick = () => { const n = group[(idx + 1) % group.length]; location.hash = "#/book/" + encodeURIComponent(n.key); };
    bindWheelGesture(document.getElementById("coverStage"), dir => {
      const n = group[(idx + dir + group.length) % group.length];
      location.hash = "#/book/" + encodeURIComponent(n.key);
    });
  }

  bindDeck();
  bindDetail();
  bindCook();

  bindBookmarkButtons(document);
}

function bindBookmarkButtons(root) {
  root.querySelectorAll("[data-bookmark]").forEach(btn => btn.onclick = async ev => {
    ev.preventDefault(); ev.stopPropagation();
    if (btn.closest(".is-shuffling")) return;
    const { src, id } = parseOpenKey(btn.dataset.bookmark);
    await toggleBookmark(src, id);
    render();
  });
}

function fillSearchHits() {
  const box = document.getElementById("searchHits");
  if (!box) return;
  ensureLibIndex();
  const hits = searchStubs(STATE.searchQ || "").slice(0, 30);
  box.innerHTML = hits.map(s => `<a href="${recipeHref(s.src, s.id)}">${escapeAttr(s.title)} <span class="muted">${escapeAttr(s.subtitle || "")}</span></a>`).join("") || `<p class="muted">${tr("emptyLibrary")}</p>`;
}

function bindCardDeck(stage, api) {
  if (!stage) return;
  const FLIP_MS = 440;
  const WHEEL_THRESHOLD = 86;
  const TOUCH_THRESHOLD = 0.52;
  let startY = 0, dy = 0, dragging = false, moved = false;
  let wheelAcc = 0, wheelLocked = false, animating = false;
  let idleTimer = 0, unlockTimer = 0;
  api.sync(stage, false);
  bindDeckBookmarks(stage);

  const canFlip = dir => {
    const items = api.getItems();
    if (dir > 0) return api.getIndex() < items.length - 1;
    return api.getIndex() > 0;
  };
  const armDeckMotion = () => {
    stage.classList.add("is-animating");
    deckCards(stage).forEach(card => { card.style.transition = ""; });
    void stage.offsetWidth;
  };
  const springHome = () => {
    armDeckMotion();
    api.sync(stage, true);
    setTimeout(() => stage.classList.remove("is-animating"), FLIP_MS);
  };
  const commitFlip = dir => {
    if (animating || !canFlip(dir)) {
      springHome();
      return;
    }
    animating = true;
    stage.dataset.deckFlip = dir > 0 ? "next" : "prev";
    stage.classList.toggle("is-next", dir > 0);
    stage.classList.toggle("is-prev", dir < 0);
    armDeckMotion();
    api.paint(stage, dir > 0 ? 1 : -1);
    deckCards(stage).forEach(card => { card.style.transition = ""; });
    setTimeout(() => {
      api.setIndex(api.getIndex() + (dir > 0 ? 1 : -1));
      stage.classList.remove("is-animating", "is-next", "is-prev");
      api.sync(stage, false);
      bindDeckBookmarks(stage);
      stage.dataset.deckFlip = "";
      animating = false;
    }, FLIP_MS);
  };

  const onStart = y => { dragging = true; moved = false; startY = y; dy = 0; };
  const onMove = y => {
    if (!dragging || animating) return;
    dy = y - startY;
    if (Math.abs(dy) > 6) moved = true;
    let progress = dy < 0 ? Math.min(1, -dy / 150) : -Math.min(1, dy / 150);
    if ((progress > 0 && !canFlip(1)) || (progress < 0 && !canFlip(-1))) progress *= 0.28;
    api.paint(stage, progress);
  };
  const onEnd = () => {
    if (!dragging) return;
    dragging = false;
    const progress = dy < 0 ? Math.min(1, -dy / 150) : -Math.min(1, dy / 150);
    if (!moved && Math.abs(dy) < 8) {
      const card = deckCardAt(stage, api.getIndex());
      if (card) {
        const { src, id } = parseOpenKey(card.dataset.open);
        const href = recipeHref(src, id);
        rememberRecipeOrigin(href);
        location.hash = href;
      }
      return;
    }
    if (progress >= TOUCH_THRESHOLD && canFlip(1)) commitFlip(1);
    else if (progress <= -TOUCH_THRESHOLD && canFlip(-1)) commitFlip(-1);
    else springHome();
  };
  stage.addEventListener("pointerdown", ev => {
    if (ev.target.closest("[data-bookmark]") || animating) return;
    if (ev.target.closest("#topShuffleCard.is-shuffling")) return;
    stage.setPointerCapture(ev.pointerId);
    onStart(ev.clientY);
  });
  stage.addEventListener("pointermove", ev => onMove(ev.clientY));
  stage.addEventListener("pointerup", onEnd);
  stage.addEventListener("pointercancel", onEnd);

  const releaseWheelLock = () => {
    clearTimeout(unlockTimer);
    unlockTimer = setTimeout(() => { wheelLocked = false; wheelAcc = 0; }, 240);
  };
  stage.addEventListener("wheel", ev => {
    const delta = wheelDelta(ev);
    if (!delta) return;
    ev.preventDefault();
    if (animating || wheelLocked) {
      releaseWheelLock();
      return;
    }
    clearTimeout(idleTimer);
    wheelAcc += delta;
    let progress = Math.max(-1, Math.min(1, wheelAcc / WHEEL_THRESHOLD));
    if ((progress > 0 && !canFlip(1)) || (progress < 0 && !canFlip(-1))) progress *= 0.28;
    api.paint(stage, progress);
    if (Math.abs(wheelAcc) >= WHEEL_THRESHOLD && ((wheelAcc > 0 && canFlip(1)) || (wheelAcc < 0 && canFlip(-1)))) {
      const dir = wheelAcc > 0 ? 1 : -1;
      wheelAcc = 0;
      wheelLocked = true;
      commitFlip(dir);
      releaseWheelLock();
      return;
    }
    idleTimer = setTimeout(() => {
      if (!animating && !wheelLocked && Math.abs(wheelAcc) < WHEEL_THRESHOLD) {
        wheelAcc = 0;
        springHome();
      }
    }, 170);
  }, { passive: false });
}

function bindDeck() {
  bindCardDeck(document.getElementById("deckStage"), {
    getItems: () => STATE.deckItems || [],
    getIndex: () => STATE.deckIndex || 0,
    setIndex: n => { STATE.deckIndex = n; },
    sync: (stage, animate) => syncDeckWindow(stage, animate),
    paint: (stage, progress) => paintDeckProgress(stage, progress)
  });
}

function bindShuffleDeck() {
  bindCardDeck(document.getElementById("shuffleStage"), {
    getItems: () => STATE.shuffleItems || [],
    getIndex: () => STATE.shuffleIndex || 0,
    setIndex: n => {
      STATE.shuffleIndex = n;
      STATE.shuffleStub = (STATE.shuffleItems || [])[n] || null;
      STATE.shuffleCount = n + 1;
    },
    sync: (stage, animate) => syncShuffleWindow(stage, animate),
    paint: (stage, progress) => paintDeckProgress(stage, progress, STATE.shuffleIndex || 0)
  });
}

function bindDetail() {
  const retract = document.querySelector(".retract-btn");
  if (retract) retract.onclick = ev => {
    ev.preventDefault();
    retractToOrigin();
  };
  document.querySelectorAll("[data-serve]").forEach(btn => btn.onclick = () => {
    const key = document.getElementById("servePills") && document.getElementById("servePills").dataset.servingsKey;
    if (!key) return;
    setViewServings(key, btn.dataset.serve);
    render();
  });
  const low = document.getElementById("lowCalToggle");
  if (low) low.onclick = () => {
    const r = route();
    const src = r.name === "lib" ? "lib" : r.name === "custom" ? "custom" : "cur";
    const k = src + ":" + r.id;
    STATE.lowCalOn = STATE.lowCalOn || {};
    STATE.lowCalOn[k] = !STATE.lowCalOn[k];
    render();
  };
  document.querySelectorAll("[data-ing-check]").forEach(box => box.onchange = () => {
    const r = route();
    const src = r.name === "lib" ? "lib" : r.name === "custom" ? "custom" : "cur";
    const arr = loadCheckedIngs(src, r.id);
    const i = Number(box.dataset.ingCheck);
    const set = new Set(arr);
    if (box.checked) set.add(i); else set.delete(i);
    saveCheckedIngs(src, r.id, [...set]);
    box.closest(".ing-check").classList.toggle("done", box.checked);
  });
  const notesBtn = document.getElementById("notesBtn");
  if (notesBtn) notesBtn.onclick = () => { STATE.notesOpen = true; render(); };
  const notesClose = document.getElementById("notesClose");
  if (notesClose) notesClose.onclick = () => { STATE.notesOpen = false; render(); };
  const notesSave = document.getElementById("notesSave");
  if (notesSave) notesSave.onclick = () => {
    const r = route();
    const src = r.name === "done" ? r.src : r.name === "lib" ? "lib" : r.name === "custom" ? "custom" : "cur";
    const field = document.getElementById("notesField");
    saveNote(src, r.id, field ? field.value : "");
    STATE.notesOpen = false;
    render();
  };
}

function bindCook() {
  const recRoute = route();
  if (recRoute.name !== "cook" && recRoute.name !== "done") return;
  const rec = resolveCookRecipe(recRoute.src, recRoute.id);
  if (!rec || rec.loading) return;
  const steps = rec.steps || [];
  const go = n => {
    STATE.cookIndex = Math.max(0, Math.min(steps.length - 1, n));
    saveCookStep(rec.src, rec.id, STATE.cookIndex);
    if (STATE.cookSpeak) speakStep(steps[STATE.cookIndex]);
    render();
  };
  const prev = document.getElementById("cookPrev");
  const next = document.getElementById("cookNext");
  if (prev) prev.onclick = () => go((STATE.cookIndex || 0) - 1);
  if (next) next.onclick = () => {
    if ((STATE.cookIndex || 0) >= steps.length - 1) {
      saveCookStep(rec.src, rec.id, 0);
      STATE.cookIndex = 0;
      location.hash = doneHref(rec.src, rec.id);
    } else go((STATE.cookIndex || 0) + 1);
  };
  const aa = document.getElementById("cookAa");
  if (aa) aa.onclick = () => { STATE.cookScale = (STATE.cookScale || 1) >= 1.3 ? 1 : (STATE.cookScale || 1) + 0.15; render(); };
  const speak = document.getElementById("cookSpeak");
  if (speak) speak.onclick = () => {
    STATE.cookSpeak = !STATE.cookSpeak;
    if (STATE.cookSpeak) speakStep(steps[STATE.cookIndex || 0]);
    else if (window.speechSynthesis) speechSynthesis.cancel();
    render();
  };
  const stage = document.getElementById("cookStage");
  if (stage) {
    let sx = 0;
    stage.addEventListener("pointerdown", ev => { sx = ev.clientX; });
    stage.addEventListener("pointerup", ev => {
      const dx = ev.clientX - sx;
      if (dx < -40) next && next.click();
      if (dx > 40) prev && prev.click();
    });
  }
  if (recRoute.name === "cook") {
    bindWheelGesture(document.querySelector(".cook-page") || stage, dir => {
      go((STATE.cookIndex || 0) + dir);
    });
  }
  const finishArt = document.getElementById("finishArt");
  if (finishArt) finishArt.onclick = () => { STATE.beautyView = !STATE.beautyView; render(); };
  const finishNote = document.getElementById("finishNote");
  if (finishNote) finishNote.onclick = () => { STATE.notesOpen = true; render(); };
}

function speakStep(text) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang() === "en" ? "en-US" : lang() === "zh-Hant" ? "zh-TW" : "zh-CN";
  speechSynthesis.speak(u);
}

let shakeBound = false;
function enableShake() {
  if (shakeBound) return;
  shakeBound = true;
  let last = 0;
  window.addEventListener("devicemotion", ev => {
    if (!STATE.shakeOn || route().name !== "home") return;
    const a = ev.accelerationIncludingGravity;
    if (!a) return;
    const mag = Math.abs(a.x || 0) + Math.abs(a.y || 0) + Math.abs(a.z || 0);
    const now = Date.now();
    if (mag > 28 && now - last > 1200) { last = now; drawNewCard(); }
  });
}

// A returning visitor can still receive a cached pre-redesign app.js.
// That build strips body.kittchen-shell and paints the old dark chrome,
// so restore the new shell after every render if the class is missing.
(function keepRedesignedShell() {
  if (typeof render !== "function") return;
  const original = render;
  render = function () {
    original.apply(this, arguments);
    if (document.body.classList.contains("kittchen-shell")) return;
    document.body.classList.add("kittchen-shell");
    const r = typeof route === "function" ? route() : { name: "" };
    const immersive = ["recipe", "lib", "cook", "done"].includes(r.name) || (r.name === "custom" && r.id && r.id !== "new" && !r.edit);
    if (immersive && r.name !== "cook" && r.name !== "done") document.body.classList.add("detail-mode");
    if (r.name === "cook" || r.name === "done") document.body.classList.add("cook-mode");
    const mast = document.getElementById("mast");
    if (mast) mast.innerHTML = "";
    const top = document.getElementById("topbar");
    if (top) top.innerHTML = renderKTopbar(r.name);
    const shelf = document.getElementById("shelf");
    if (shelf) shelf.innerHTML = renderKBottom(r.name);
    document.querySelectorAll("[data-lang]").forEach(btn => btn.onclick = () => setLang(btn.dataset.lang));
    if (typeof bindViews === "function") bindViews();
  };
})();
