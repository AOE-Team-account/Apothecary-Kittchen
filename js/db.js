const DB_NAME = "apothecary-kitchen";
const DB_VER = 2;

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
  const recRes = await fetch("./data/recipes.json");
  const ingRes = await fetch("./data/ingredients.json");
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

function emptyPlan() {
  const plan = {};
  for (const d of DAY_KEYS) plan[d] = { breakfast: null, lunch: null, dinner: null, prep: null };
  return plan;
}

function defaultPlan() {
  return {
    mon: { breakfast: null, lunch: "mapo-tofu", dinner: "miso-soup", prep: null },
    tue: { breakfast: null, lunch: "pho-bo", dinner: "goi-cuon", prep: null },
    wed: { breakfast: null, lunch: "pad-thai", dinner: "tom-yum-goong", prep: "jiaozi" },
    thu: { breakfast: null, lunch: "bibimbap", dinner: "kimchi-jjigae", prep: null },
    fri: { breakfast: null, lunch: "tacos-al-pastor", dinner: "guacamole", prep: null },
    sat: { breakfast: "croissant", lunch: "pizza-margherita", dinner: "tiramisu", prep: null },
    sun: { breakfast: "suutei-tsai", lunch: "qingzheng-yu", dinner: "yangzhou-fried-rice", prep: null }
  };
}

const SLOT_KEYS = ["breakfast", "lunch", "dinner", "prep"];
const DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
