const DB_NAME = "apothecary-kitchen";
const DB_VER = 3;

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = (ev) => {
      const db = req.result;
      if (!db.objectStoreNames.contains("recipes")) db.createObjectStore("recipes", { keyPath: "id" });
      if (!db.objectStoreNames.contains("ingredients")) db.createObjectStore("ingredients", { keyPath: "id" });
      if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
      // v2 (round 3): the catalog split "tofu" into "tofu-soft" / "tofu-firm";
      // drop the stale merged row so it does not linger in the price book.
      if (ev.oldVersion >= 1 && ev.oldVersion < 2 && db.objectStoreNames.contains("ingredients")) {
        req.transaction.objectStore("ingredients").delete("tofu");
      }
      // v3 (multi-dish meals): a plan slot used to hold ONE recipe id (or
      // null); it now holds a LIST of ids, so a meal can be a main + a
      // soup + a side. Rewrite the saved plan in the upgrade transaction
      // — lossless: every old id becomes a one-dish list, empty slots
      // become empty lists, nothing is dropped. app.js also normalises
      // on load, so a plan written in the old shape by any path is
      // migrated the first time it is read.
      if (ev.oldVersion >= 1 && ev.oldVersion < 3 && db.objectStoreNames.contains("kv")) {
        const kv = req.transaction.objectStore("kv");
        const get = kv.get("plan");
        get.onsuccess = () => {
          if (get.result !== undefined) kv.put(normalizePlan(get.result), "plan");
        };
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

async function putAll(storeName, items) {
  const db = await openDb();
  const tx = db.transaction(storeName, "readwrite");
  const store = tx.objectStore(storeName);
  for (const item of items) store.put(item);
  await txDone(tx);
}

async function getAll(storeName) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function kvGet(key, fallback) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("kv", "readonly");
    const req = tx.objectStore("kv").get(key);
    req.onsuccess = () => resolve(req.result === undefined ? fallback : req.result);
    req.onerror = () => reject(req.error);
  });
}

async function kvSet(key, value) {
  const db = await openDb();
  const tx = db.transaction("kv", "readwrite");
  tx.objectStore("kv").put(value, key);
  await txDone(tx);
}

async function seedIfNeeded() {
  const seeded = await kvGet("seeded", false);
  const recRes = await fetch(typeof assetUrl === "function" ? assetUrl("./data/recipes.json") : "./data/recipes.json");
  const ingRes = await fetch(typeof assetUrl === "function" ? assetUrl("./data/ingredients.json") : "./data/ingredients.json");
  const recipes = await recRes.json();
  const ingredients = await ingRes.json();
  const existing = await getAll("recipes");
  // Always refresh recipe corpus from the packaged JSON (user data lives in kv).
  await putAll("recipes", recipes.recipes || recipes);
  await putAll("ingredients", ingredients.ingredients || ingredients);
  if (!seeded) {
    // Round 7: a first launch starts with a completely EMPTY weekly ledger
    // and no pre-filled favourites; the setup flow (app.js) drafts the first
    // week. Returning users (seeded in an earlier round) keep their data —
    // nothing below runs for them.
    await kvSet("plan", emptyPlan());
    await kvSet("favorites", []);
    await kvSet("extraList", []);
    await kvSet("checked", []);
    await kvSet("setup", null);
    await kvSet("pantry", []);
    await kvSet("seeded", true);
  }
  return {
    recipes: await getAll("recipes"),
    ingredients: await getAll("ingredients"),
    shopMap: ingredients.shopMap || {}
  };
}

// Multi-dish meals: a plan slot holds a LIST of recipe ids (a plain id
// is a curated recipe, "lib:<id>" a library one — see parseSlot in
// app.js). slotDishes() reads ANY historical shape — a single id, null,
// or a list — so old saved plans keep working even before they are
// rewritten; normalizePlan() rewrites a whole plan to lists, losslessly.
function slotDishes(v) {
  if (Array.isArray(v)) return v.filter(x => typeof x === "string" && x);
  if (typeof v === "string" && v) return [v];
  return [];
}

function normalizePlan(plan) {
  const out = {};
  const src = plan && typeof plan === "object" ? plan : {};
  for (const d of DAY_KEYS) {
    out[d] = {};
    const day = src[d] && typeof src[d] === "object" ? src[d] : {};
    for (const s of SLOT_KEYS) out[d][s] = slotDishes(day[s]);
  }
  return out;
}

function emptyPlan() {
  const plan = {};
  for (const d of DAY_KEYS) plan[d] = { breakfast: [], lunch: [], dinner: [], prep: [] };
  return plan;
}

function defaultPlan() {
  return {
    mon: { breakfast: [], lunch: ["mapo-tofu"], dinner: ["miso-soup"], prep: [] },
    tue: { breakfast: [], lunch: ["pho-bo"], dinner: ["goi-cuon"], prep: [] },
    wed: { breakfast: [], lunch: ["pad-thai"], dinner: ["tom-yum-goong"], prep: ["jiaozi"] },
    thu: { breakfast: [], lunch: ["bibimbap"], dinner: ["kimchi-jjigae"], prep: [] },
    fri: { breakfast: [], lunch: ["tacos-al-pastor"], dinner: ["guacamole"], prep: [] },
    sat: { breakfast: ["croissant"], lunch: ["pizza-margherita"], dinner: ["tiramisu"], prep: [] },
    sun: { breakfast: ["suutei-tsai"], lunch: ["qingzheng-yu"], dinner: ["yangzhou-fried-rice"], prep: [] }
  };
}

const SLOT_KEYS = ["breakfast", "lunch", "dinner", "prep"];
const DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
