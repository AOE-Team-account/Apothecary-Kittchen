/* Custom recipes (round 12).
   Users write their own recipes; they are stored ONLY on this device
   (IndexedDB, kv key "customRecipes") and never sent anywhere. A custom
   recipe is turned into the same shape the library page uses
   (customToView), so the existing renderers do the work: servings
   scaling, the low-calorie box, kcal totals, the TCM seal. The nature
   is a picker (six seals or "not set") - never free text - and typed
   words that sound like health claims only raise a warning. */

const CUSTOM_KEY = "customRecipes";
const CUSTOM_MAX = 300;
const CUSTOM_NATURES = ["cold", "cool", "neutral", "warm", "hot", "mixed"];
const CUSTOM_UNITS = [
  { k: "g", l: { en: "g", "zh-Hans": "克", "zh-Hant": "克" } },
  { k: "kg", l: { en: "kg", "zh-Hans": "千克", "zh-Hant": "公斤" } },
  { k: "ml", l: { en: "ml", "zh-Hans": "毫升", "zh-Hant": "毫升" } },
  { k: "l", l: { en: "l", "zh-Hans": "升", "zh-Hant": "公升" } },
  { k: "tsp", l: { en: "tsp", "zh-Hans": "茶匙", "zh-Hant": "茶匙" } },
  { k: "tbsp", l: { en: "tbsp", "zh-Hans": "汤匙", "zh-Hant": "湯匙" } },
  { k: "cup", l: { en: "cup", "zh-Hans": "杯", "zh-Hant": "杯" } },
  { k: "piece", l: { en: "pc", "zh-Hans": "个", "zh-Hant": "個" } },
  { k: "clove", l: { en: "clove", "zh-Hans": "瓣", "zh-Hant": "瓣" } },
  { k: "slice", l: { en: "slice", "zh-Hans": "片", "zh-Hant": "片" } },
  { k: "pinch", l: { en: "pinch", "zh-Hans": "撮", "zh-Hant": "撮" } },
  { k: "whole", l: { en: "whole", "zh-Hans": "整个", "zh-Hant": "整個" } }
];
const CUSTOM_UNIT_KEYS = CUSTOM_UNITS.map(u => u.k).concat(["toTaste"]);
const CUSTOM_PLURAL_EN = { cup: "cups", clove: "cloves", slice: "slices", pinch: "pinches" };
// The 12 most common ingredient groups in the library, with the library's own wording.
const CUSTOM_GROUPS = [
  { k: "filling", n: { en: "Filling", "zh-Hans": "馅料", "zh-Hant": "餡料" } },
  { k: "base", n: { en: "Base", "zh-Hans": "底料", "zh-Hant": "底料" } },
  { k: "dressing", n: { en: "Dressing", "zh-Hans": "拌汁", "zh-Hant": "拌汁" } },
  { k: "vegetables", n: { en: "Vegetables", "zh-Hans": "蔬菜", "zh-Hant": "蔬菜" } },
  { k: "sauce", n: { en: "Sauce", "zh-Hans": "酱汁", "zh-Hant": "醬汁" } },
  { k: "topping", n: { en: "Topping", "zh-Hans": "浇头", "zh-Hant": "配料" } },
  { k: "seasoning", n: { en: "Seasoning", "zh-Hans": "调味料", "zh-Hant": "調味料" } },
  { k: "egg", n: { en: "Egg mixture", "zh-Hans": "蛋液", "zh-Hant": "蛋液" } },
  { k: "marinade", n: { en: "Marinade", "zh-Hans": "腌料", "zh-Hant": "醃料" } },
  { k: "dough", n: { en: "Dough", "zh-Hans": "面团", "zh-Hant": "麵糰" } },
  { k: "batter", n: { en: "Batter", "zh-Hans": "面糊", "zh-Hant": "麵糊" } },
  { k: "garnish", n: { en: "Garnish", "zh-Hans": "配料", "zh-Hant": "配料" } }
];
const CUSTOM_GROUP_KEYS = CUSTOM_GROUPS.map(g => g.k);
const CUSTOM_LIMITS = { name: 80, ing: 60, own: 30, step: 600, tip: 400, low: 800, ings: 40, steps: 40, tips: 20 };

/* ---------- cleaning (used on load, on save and on import) ---------- */
function cStr(v, max) {
  return String(typeof v === "string" ? v : (typeof v === "number" ? v : "")).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max);
}
// "2", "0.5", "0,5", "1/2", "1 1/2", "½" -> number, or NaN
function customParseAmount(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : NaN;
  let s = String(v == null ? "" : v).trim();
  if (!s) return NaN;
  const FR = { "½": "1/2", "¼": "1/4", "¾": "3/4", "⅓": "1/3", "⅔": "2/3", "⅛": "1/8" };
  s = s.replace(/[½¼¾⅓⅔⅛]/g, c => " " + FR[c]).replace(/\s+/g, " ").trim().replace(",", ".");
  let m = s.match(/^(\d+) (\d+)\/(\d+)$/);
  if (m) return Number(m[3]) ? Number(m[1]) + Number(m[2]) / Number(m[3]) : NaN;
  m = s.match(/^(\d+)\/(\d+)$/);
  if (m) return Number(m[2]) ? Number(m[1]) / Number(m[2]) : NaN;
  if (/^(\d+(\.\d+)?|\.\d+)$/.test(s)) return Number(s);
  return NaN;
}
function customNum(v, min, max) {
  if (v === "" || v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}
function customNewId() {
  return "custom-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
// Rebuilds a record from ONLY the fields we know, with every value checked.
function customClean(raw) {
  if (!raw || typeof raw !== "object") return null;
  const id = typeof raw.id === "string" && /^custom-[a-z0-9]{4,40}$/.test(raw.id) ? raw.id : null;
  const name = cStr(raw.name, CUSTOM_LIMITS.name);
  if (!id || !name) return null;
  const ings = [];
  for (const x of (Array.isArray(raw.ingredients) ? raw.ingredients : []).slice(0, CUSTOM_LIMITS.ings)) {
    if (!x || typeof x !== "object") continue;
    const iname = cStr(x.name, CUSTOM_LIMITS.ing);
    if (!iname) continue;
    const unit = CUSTOM_UNIT_KEYS.includes(x.unit) ? x.unit : "g";
    let q = null;
    if (unit !== "toTaste") {
      q = customParseAmount(x.quantity);
      if (!(q > 0 && q <= 100000)) continue;
    }
    let groupKey = CUSTOM_GROUP_KEYS.includes(x.groupKey) ? x.groupKey : (x.groupKey === "own" ? "own" : "");
    const groupOwn = groupKey === "own" ? cStr(x.groupOwn, CUSTOM_LIMITS.own) : "";
    if (groupKey === "own" && !groupOwn) groupKey = "";
    ings.push({ name: iname, quantity: q, unit, groupKey, groupOwn });
  }
  const steps = (Array.isArray(raw.steps) ? raw.steps : []).slice(0, CUSTOM_LIMITS.steps).map(s => cStr(s, CUSTOM_LIMITS.step)).filter(Boolean);
  if (!ings.length || !steps.length) return null;
  const tips = (Array.isArray(raw.tips) ? raw.tips : []).slice(0, CUSTOM_LIMITS.tips).map(s => cStr(s, CUSTOM_LIMITS.tip)).filter(Boolean);
  const servings = Math.round(customNum(raw.servings, 1, 24) || 4);
  const kcal = customNum(raw.kcal, 1, 5000);
  let low = null;
  if (raw.low && typeof raw.low === "object") {
    const text = cStr(raw.low.text, CUSTOM_LIMITS.low);
    if (text) { const lk = customNum(raw.low.kcal, 1, 5000); low = { text, kcal: lk == null ? null : Math.round(lk) }; }
  }
  const created = Number(raw.created) || Date.now();
  return {
    id, name, servings, kcal: kcal == null ? null : Math.round(kcal), ingredients: ings, steps, tips, low,
    nature: CUSTOM_NATURES.includes(raw.nature) ? raw.nature : "",
    created, updated: Number(raw.updated) || created
  };
}
function customLoadClean(list) {
  return (Array.isArray(list) ? list : []).map(customClean).filter(Boolean).slice(0, CUSTOM_MAX);
}

/* ---------- words that sound like health claims (warn only) ---------- */
// Same list as pipeline/tcm_rules.py (BANNED_ZH, BANNED_EN_RE).
const CUSTOM_BANNED_ZH = ["治疗", "治療", "医治", "醫治", "防治", "疗效", "療效", "功效", "主治",
  "药效", "藥效", "降压", "降壓", "降糖", "降脂", "抗癌", "防癌", "排毒",
  "壮阳", "壯陽", "补肾", "補腎", "补血", "補血", "温补", "溫補", "滋补", "滋補",
  "大补", "大補", "增强免疫", "增強免疫", "调理", "調理"];
const CUSTOM_BANNED_EN = /\b(cure|cures|cured|treat|treats|treated|treatment|heal|heals|healed|prevent|prevents|prevention|remedy|detox|tonic|boost(?:s|ing)? immunity|medicinal benefit|good for)\b|nourishing and warming|warming and nourishing/i;
let CUSTOM_BANNED_CHAR = null;
try { CUSTOM_BANNED_CHAR = new RegExp("(?<![三])治(?![疗療])|(?<![医醫])疗|(?<![医醫])療"); }
catch (e) { CUSTOM_BANNED_CHAR = /[治疗療]/; }
function customClaimHits(rec) {
  const texts = [rec.name, rec.low && rec.low.text].concat(rec.steps, rec.tips);
  for (const i of rec.ingredients) texts.push(i.name, i.groupOwn);
  const hits = [];
  for (const s of texts) {
    if (!s) continue;
    for (const w of CUSTOM_BANNED_ZH) if (s.includes(w) && !hits.includes(w)) hits.push(w);
    const m2 = CUSTOM_BANNED_CHAR.exec(s);
    if (m2 && !s.includes("三明治") && !hits.includes(m2[0]) && !CUSTOM_BANNED_ZH.some(w => w.includes(m2[0]) && hits.includes(w))) hits.push(m2[0]);
    const m = CUSTOM_BANNED_EN.exec(s);
    if (m && !hits.includes(m[0].toLowerCase())) hits.push(m[0].toLowerCase());
  }
  return hits;
}

/* ---------- storage ---------- */
function customById(id) { return STATE.custom.find(r => r.id === id); }
async function customPersist() { await kvSet(CUSTOM_KEY, STATE.custom); }

function customUnitLabel(unit, shown) {
  const u = CUSTOM_UNITS.find(x => x.k === unit);
  if (!u) return unit;
  const l = u.l[lang()] || u.l.en;
  if (lang() === "en" && CUSTOM_PLURAL_EN[unit] && customParseAmount(String(shown)) > 1) return CUSTOM_PLURAL_EN[unit];
  return l;
}
function customGroupName(key) {
  const g = CUSTOM_GROUPS.find(x => x.k === key);
  return g ? g.n : null;
}

// The shape the library renderers expect.
function customToView(rec) {
  const rows = rec.ingredients.map(i => ({
    id: "cx-" + (String(i.name).toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "item"),
    name: i.name,
    quantity: i.quantity,
    unit: i.unit,
    note: null,
    custom: true,
    group: i.groupKey === "own" ? i.groupOwn : (customGroupName(i.groupKey) || undefined),
    _gk: i.groupKey === "own" ? "own:" + i.groupOwn.toLowerCase() : i.groupKey
  }));
  // Ungrouped rows first, then each group in the order it first appears,
  // so a group heading never swallows an ungrouped row.
  const order = [];
  for (const r of rows) if (!order.includes(r._gk)) order.push(r._gk);
  order.sort((a, b) => (a === "" ? -1 : 0) - (b === "" ? -1 : 0));
  const sorted = [];
  for (const k of order) for (const r of rows) if (r._gk === k) sorted.push(r);
  return {
    id: rec.id,
    custom: true,
    name: rec.name,
    servings: rec.servings,
    ingredients: sorted,
    steps: rec.steps,
    tips: rec.tips,
    lowCalorie: rec.low ? { text: rec.low.text, perServing: rec.low.kcal, none: false } : null,
    calories: { perServing: rec.kcal, estimate: false },
    tcm: { nature: rec.nature || null, mixed: rec.nature === "mixed" },
    safety: []
  };
}

/* ---------- pages ---------- */
function customCardHtml(rec) {
  const r = customToView(rec);
  const seal = rec.nature ? sealBadge(r) : "";
  return '<a class="card custom-card" href="#/custom/' + escapeAttr(rec.id) + '">' + seal +
    "<h3>" + escapeAttr(rec.name) + "</h3>" +
    '<div class="meta">' + rec.servings + " " + tr("servings") + "</div>" +
    '<span class="curated-tag custom-tag">' + escapeAttr(tr("custom.badge")) + "</span>" +
    (rec.kcal != null ? '<span class="kcal">' + rec.kcal + " " + tr("kcal") + "</span>" : "") + "</a>";
}
function filteredCustom() {
  if (!STATE.custom.length) return [];
  const only = STATE.libCustomOnly;
  if (!only && (STATE.libCuisine || STATE.libType)) return [];
  const q = STATE.libQ.trim().toLowerCase();
  return STATE.custom.filter(rec => {
    if (STATE.libNature && rec.nature !== STATE.libNature) return false;
    if (STATE.libMaxKcal && !(rec.kcal != null && rec.kcal <= Number(STATE.libMaxKcal))) return false;
    if (!q) return true;
    return (rec.name + " " + rec.ingredients.map(i => i.name).join(" ")).toLowerCase().includes(q);
  }).sort((a, b) => b.updated - a.updated);
}
function customResultsHtml() {
  const list = filteredCustom();
  if (!list.length) return "";
  return '<div class="grid custom-hits">' + list.map(customCardHtml).join("") + "</div>";
}
function customEmptyHtml() {
  return '<div class="empty"><img class="empty-fox" src="./img/fox-empty@2x.png" alt=""><p>' + escapeAttr(STATE.custom.length ? tr("emptyLibrary") : tr("custom.emptyOnly")) + "</p></div>";
}
function customToolbarHtml() {
  const msg = STATE.customMsg ? '<p class="muted custom-msg" role="status" id="customMsg">' + escapeAttr(STATE.customMsg) + "</p>" : "";
  return '<div class="toolbar custom-toolbar">' +
    '<a class="btn primary" id="customAdd" href="#/custom/new">' + escapeAttr(tr("custom.add")) + "</a>" +
    '<button type="button" class="chip ' + (STATE.libCustomOnly ? "active" : "") + '" id="customChip" aria-pressed="' + (STATE.libCustomOnly ? "true" : "false") + '">' +
    escapeAttr(tr("custom.badge")) + " (" + STATE.custom.length + ")</button>" +
    '<button type="button" class="btn" id="customExport">' + escapeAttr(tr("custom.export")) + "</button>" +
    '<label class="btn" for="customImport">' + escapeAttr(tr("custom.import")) + "</label>" +
    '<input type="file" id="customImport" accept="application/json,.json" hidden />' +
    "</div>" + msg;
}

function renderCustomPage(r) {
  if (r.id === "new") {
    if (STATE.custom.length >= CUSTOM_MAX) return '<div class="panel"><p><a class="btn" href="#/library">← ' + escapeAttr(tr("backToLibrary")) + "</a></p><p>" + escapeAttr(tr("custom.errLimit")) + "</p></div>";
    return renderCustomEditor("new");
  }
  const rec = customById(r.id);
  if (!rec) return '<div class="panel"><p><a class="btn" href="#/library">← ' + escapeAttr(tr("backToLibrary")) + '</a></p><div class="empty"><img class="empty-fox" src="./img/fox-empty@2x.png" alt=""><p>' + escapeAttr(tr("custom.notFound")) + "</p></div></div>";
  if (r.edit) return renderCustomEditor(r.id);
  return renderCustomView(rec);
}

function renderCustomView(rec) {
  const r = customToView(rec);
  const chosen = viewServingsFor(r.id, r);
  const scale = chosen / servingsOf(r);
  const ings = ingredientsHtml(r.ingredients, scale, () => "");
  const steps = r.steps.map((s, i) => '<li><span class="num">' + (i + 1) + "</span><div>" + escapeAttr(s) + "</div></li>").join("");
  const tips = tipsHtml(r.tips.map(x => x));
  const asking = STATE.customDeleting === rec.id;
  const del = asking
    ? '<div class="custom-confirm" role="alert"><strong>' + escapeAttr(tr("custom.deleteAsk")) + '</strong> <button type="button" class="btn danger" id="customDeleteYes">' + escapeAttr(tr("custom.deleteYes")) + '</button> <button type="button" class="btn" id="customDeleteNo">' + escapeAttr(tr("custom.cancel")) + "</button></div>"
    : "";
  const natureText = rec.nature ? natureShort(r) : "";
  const tcm = rec.nature
    ? '<div class="badge-row nature-row">' + natureBadge(r, natureText) + "</div>"
    : '<p class="muted">' + escapeAttr(tr("custom.tcmUnset")) + "</p>";
  return '<p><a class="btn" href="#/library">← ' + escapeAttr(tr("backToLibrary")) + "</a></p>" +
  '<div class="recipe-layout"><div class="panel slip"><div class="slip-inner">' +
    '<img class="red-chop" src="./img/shop-chop@2x.png" alt="' + escapeAttr(tr("shopName")) + '">' +
    '<h1 class="zh-title">' + escapeAttr(rec.name) + "</h1>" +
    '<div class="badge-row"><span class="badge custom-badge" id="customBadge">' + escapeAttr(tr("custom.badgeFull")) + "</span></div>" +
    servingsPickerHtml(r.id, r) +
    kcalLinesHtml(rec.kcal, chosen, false) +
    '<div class="toolbar">' +
      '<button class="btn primary" id="customAddPlan">' + escapeAttr(tr("addPlan")) + "</button>" +
      '<button class="btn" id="customAddList">' + escapeAttr(tr("addList")) + "</button>" +
      '<a class="btn" id="customEdit" href="#/custom/' + escapeAttr(rec.id) + '/edit">' + escapeAttr(tr("custom.edit")) + "</a>" +
      '<button type="button" class="btn" id="customDelete">' + escapeAttr(tr("custom.delete")) + "</button>" +
    "</div>" + del +
    "<h2>" + tr("ingredients") + '</h2><ul class="ing-list" id="ingList">' + ings + "</ul>" +
    "<h2>" + tr("steps") + '</h2><ol class="step-list">' + steps + "</ol>" +
    tips +
    lowCalHtml(r.lowCalorie, chosen, servingsOf(r)) +
    '<p class="source-line">' + escapeAttr(tr("custom.yours")) + "</p>" +
  "</div></div>" +
  '<aside class="tcm-panel"><h3>' + tr("tcmTitle") + "</h3>" + tcm +
    "<p>" + escapeAttr(tr("custom.tcmNote")) + "</p>" +
    '<div class="disclaimer">' + tr("disclaimer") + "</div>" +
    '<div class="disclaimer">' + tr("safetyNotice") + "</div></aside></div>";
}

/* ---------- editor ---------- */
function customBlankIng() { return { name: "", qty: "", unit: "g", groupKey: "", groupOwn: "" }; }
function customDraftFrom(key) {
  if (key === "new") {
    return { key, id: null, name: "", servings: "4", kcal: "", ings: [customBlankIng(), customBlankIng(), customBlankIng()],
      steps: [""], tips: [""], lowText: "", lowKcal: "", nature: "", errors: [], claimWarn: null, claimAck: "", created: null };
  }
  const rec = customById(key);
  return { key, id: rec.id, name: rec.name, servings: String(rec.servings), kcal: rec.kcal == null ? "" : String(rec.kcal),
    ings: rec.ingredients.map(i => ({ name: i.name, qty: i.quantity == null ? "" : String(Math.round(i.quantity * 1000) / 1000), unit: i.unit, groupKey: i.groupKey, groupOwn: i.groupOwn })),
    steps: rec.steps.slice(), tips: rec.tips.length ? rec.tips.slice() : [""],
    lowText: rec.low ? rec.low.text : "", lowKcal: rec.low && rec.low.kcal != null ? String(rec.low.kcal) : "",
    nature: rec.nature, errors: [], claimWarn: null, claimAck: "", created: rec.created };
}
// Pull what is typed in the form back into the draft (called before any redraw).
function customCapture() {
  const form = document.getElementById("customForm");
  const d = STATE.customDraft;
  if (!form || !d) return;
  const v = id => { const el = document.getElementById(id); return el ? el.value : ""; };
  d.name = v("cfName"); d.servings = v("cfServings"); d.kcal = v("cfKcal");
  d.lowText = v("cfLowText"); d.lowKcal = v("cfLowKcal");
  d.ings = Array.from(form.querySelectorAll("[data-ing]")).map(row => {
    const f = n => { const el = row.querySelector('[data-f="' + n + '"]'); return el ? el.value : ""; };
    return { name: f("name"), qty: f("qty"), unit: f("unit"), groupKey: f("groupKey"), groupOwn: f("groupOwn") };
  });
  d.steps = Array.from(form.querySelectorAll("[data-step]")).map(el => el.value);
  d.tips = Array.from(form.querySelectorAll("[data-tip]")).map(el => el.value);
}
// Called at the start of every render().
function customBeforeRender() {
  // After add/remove row the draft is already up to date; the old form is about to be replaced.
  if (customSkipCapture) { customSkipCapture = false; return; }
  customCapture();
}
let customSkipCapture = false;
function customAfterRoute(r) {
  const editing = r.name === "custom" && (r.id === "new" || r.edit);
  if (!editing) STATE.customDraft = null;
  if (!(r.name === "custom" && r.id !== "new" && !r.edit)) STATE.customDeleting = null;
  if (r.name !== "library") STATE.customMsg = "";
}

function customOpt(value, label, sel) {
  return '<option value="' + escapeAttr(value) + '"' + (sel ? " selected" : "") + ">" + escapeAttr(label) + "</option>";
}
function customIngRowHtml(x, i) {
  const units = CUSTOM_UNITS.map(u => customOpt(u.k, u.l[lang()] || u.l.en, x.unit === u.k)).join("") + customOpt("toTaste", tr("toTaste"), x.unit === "toTaste");
  const groups = customOpt("", tr("custom.noGroup"), !x.groupKey) +
    CUSTOM_GROUPS.map(g => customOpt(g.k, g.n[lang()] || g.n.en, x.groupKey === g.k)).join("") +
    customOpt("own", tr("custom.ownGroup"), x.groupKey === "own");
  const n = i + 1;
  return '<div class="cf-ing" data-ing="' + i + '">' +
    '<span class="num">' + n + "</span>" +
    '<input type="text" data-f="name" maxlength="' + CUSTOM_LIMITS.ing + '" placeholder="' + escapeAttr(tr("custom.ingName")) + '" aria-label="' + escapeAttr(tr("custom.ingName") + " " + n) + '" value="' + escapeAttr(x.name) + '" />' +
    '<input type="text" data-f="qty" inputmode="decimal" maxlength="12" placeholder="' + escapeAttr(tr("custom.amount")) + '" aria-label="' + escapeAttr(tr("custom.amount") + " " + n) + '" value="' + escapeAttr(x.qty) + '" />' +
    '<select data-f="unit" aria-label="' + escapeAttr(tr("custom.unit") + " " + n) + '">' + units + "</select>" +
    '<select data-f="groupKey" aria-label="' + escapeAttr(tr("custom.group") + " " + n) + '">' + groups + "</select>" +
    '<input type="text" data-f="groupOwn" maxlength="' + CUSTOM_LIMITS.own + '" placeholder="' + escapeAttr(tr("custom.ownGroupPh")) + '" aria-label="' + escapeAttr(tr("custom.ownGroupPh") + " " + n) + '" value="' + escapeAttr(x.groupOwn) + '"' + (x.groupKey === "own" ? "" : " hidden") + " />" +
    '<button type="button" class="btn cf-del" data-ing-del="' + i + '" aria-label="' + escapeAttr(tr("custom.remove") + " " + n) + '">×</button></div>';
}
function customLinesHtml(kind, items, ph, max) {
  return items.map((s, i) => '<div class="cf-line"><span class="num">' + (i + 1) + "</span>" +
    '<textarea rows="2" data-' + kind + '="' + i + '" maxlength="' + max + '" placeholder="' + escapeAttr(ph) + '" aria-label="' + escapeAttr(ph + " " + (i + 1)) + '">' + escapeAttr(s) + "</textarea>" +
    '<button type="button" class="btn cf-del" data-' + kind + '-del="' + i + '" aria-label="' + escapeAttr(tr("custom.remove") + " " + (i + 1)) + '">×</button></div>').join("");
}
function renderCustomEditor(key) {
  if (!STATE.customDraft || STATE.customDraft.key !== key) STATE.customDraft = customDraftFrom(key);
  const d = STATE.customDraft;
  const natures = [""].concat(CUSTOM_NATURES).map(n =>
    '<button type="button" class="drawer ' + (d.nature === n ? "active" : "") + '" data-cnature="' + n + '" aria-pressed="' + (d.nature === n ? "true" : "false") + '">' +
    escapeAttr(n ? tr("natures." + n) : tr("custom.natureNone")) + "</button>").join("");
  const errs = d.errors.length
    ? '<div class="cf-errors" role="alert"><strong>' + escapeAttr(tr("custom.fixThese")) + "</strong><ul>" + d.errors.map(e => "<li>" + escapeAttr(e.msg) + "</li>").join("") + "</ul></div>" : "";
  const warn = d.claimWarn
    ? '<div class="cf-warn" role="alert" id="cfWarn">' + escapeAttr(tr("custom.claimWarn").replace("{words}", d.claimWarn.join(", "))) + "</div>" : "";
  const cancelHref = d.id ? "#/custom/" + escapeAttr(d.id) : "#/library";
  return '<div class="panel custom-edit">' +
    '<p><a class="btn" href="' + cancelHref + '">← ' + escapeAttr(tr("custom.cancel")) + "</a></p>" +
    '<h2 class="section-title">' + escapeAttr(d.id ? tr("custom.editTitle") : tr("custom.newTitle")) + "</h2>" +
    '<p class="muted">' + escapeAttr(tr("custom.formIntro")) + "</p>" +
    errs +
    '<form id="customForm" novalidate autocomplete="off">' +
    '<label class="cf-label" for="cfName">' + escapeAttr(tr("custom.name")) + "</label>" +
    '<input type="text" id="cfName" maxlength="' + CUSTOM_LIMITS.name + '" value="' + escapeAttr(d.name) + '" />' +
    '<div class="cf-two"><div><label class="cf-label" for="cfServings">' + escapeAttr(tr("custom.makes")) + "</label>" +
    '<input type="number" id="cfServings" min="1" max="24" step="1" inputmode="numeric" value="' + escapeAttr(d.servings) + '" /></div>' +
    '<div><label class="cf-label" for="cfKcal">' + escapeAttr(tr("custom.kcal")) + "</label>" +
    '<input type="number" id="cfKcal" min="1" max="5000" step="1" inputmode="numeric" value="' + escapeAttr(d.kcal) + '" /></div></div>' +
    "<h3>" + tr("ingredients") + '</h3><p class="muted">' + escapeAttr(tr("custom.ingHelp")) + "</p>" +
    '<div id="cfIngs">' + d.ings.map(customIngRowHtml).join("") + "</div>" +
    '<button type="button" class="btn" id="cfAddIng">' + escapeAttr(tr("custom.addIng")) + "</button>" +
    "<h3>" + tr("steps") + '</h3><div id="cfSteps">' + customLinesHtml("step", d.steps, tr("custom.stepPh"), CUSTOM_LIMITS.step) + "</div>" +
    '<button type="button" class="btn" id="cfAddStep">' + escapeAttr(tr("custom.addStep")) + "</button>" +
    "<h3>" + tr("tipsOptions") + '</h3><div id="cfTips">' + customLinesHtml("tip", d.tips, tr("custom.tipPh"), CUSTOM_LIMITS.tip) + "</div>" +
    '<button type="button" class="btn" id="cfAddTip">' + escapeAttr(tr("custom.addTip")) + "</button>" +
    "<h3>" + tr("lowCalorieVersion") + "</h3>" +
    '<label class="cf-label" for="cfLowText">' + escapeAttr(tr("custom.lowText")) + "</label>" +
    '<textarea id="cfLowText" rows="3" maxlength="' + CUSTOM_LIMITS.low + '">' + escapeAttr(d.lowText) + "</textarea>" +
    '<label class="cf-label" for="cfLowKcal">' + escapeAttr(tr("custom.lowKcal")) + "</label>" +
    '<input type="number" id="cfLowKcal" min="1" max="5000" step="1" inputmode="numeric" value="' + escapeAttr(d.lowKcal) + '" />' +
    "<h3>" + escapeAttr(tr("custom.tcm")) + '</h3><p class="muted">' + escapeAttr(tr("custom.tcmHelp")) + '</p><div class="drawers" id="cfNature">' + natures + "</div>" +
    warn +
    '<div class="toolbar cf-actions"><button type="button" class="btn primary big" id="cfSave">' + escapeAttr(d.claimWarn ? tr("custom.saveAnyway") : tr("custom.save")) + "</button>" +
    '<a class="btn big" href="' + cancelHref + '">' + escapeAttr(tr("custom.cancel")) + "</a></div>" +
    "</form></div>";
}

// -> { errors:[{msg, sel}], rec }
function customValidate(d) {
  const E = [];
  const err = (key, sel, n) => E.push({ msg: tr("custom." + key).replace("{n}", n == null ? "" : n), sel });
  const name = cStr(d.name, CUSTOM_LIMITS.name);
  if (!name) err("errName", "#cfName");
  const sv = Number(d.servings);
  if (!(String(d.servings).trim() !== "" && Number.isInteger(sv) && sv >= 1 && sv <= 24)) err("errServings", "#cfServings");
  let kcal = null;
  if (String(d.kcal).trim() !== "") {
    kcal = customNum(String(d.kcal).trim(), 1, 5000);
    if (kcal == null) err("errKcal", "#cfKcal");
  }
  const ings = [];
  d.ings.forEach((x, i) => {
    const nm = cStr(x.name, CUSTOM_LIMITS.ing), q = String(x.qty).trim();
    if (!nm && !q) return;
    const sel = '[data-ing="' + i + '"] ';
    if (!nm) { err("errIngName", sel + '[data-f="name"]', i + 1); return; }
    let quantity = null;
    if (x.unit !== "toTaste") {
      quantity = customParseAmount(q);
      if (!(quantity > 0 && quantity <= 100000)) { err("errQty", sel + '[data-f="qty"]', i + 1); return; }
    }
    if (x.groupKey === "own" && !cStr(x.groupOwn, CUSTOM_LIMITS.own)) { err("errGroupOwn", sel + '[data-f="groupOwn"]', i + 1); return; }
    ings.push({ name: nm, quantity, unit: CUSTOM_UNIT_KEYS.includes(x.unit) ? x.unit : "g", groupKey: x.groupKey, groupOwn: x.groupKey === "own" ? cStr(x.groupOwn, CUSTOM_LIMITS.own) : "" });
  });
  if (!ings.length && !d.ings.some(x => cStr(x.name, 99) || String(x.qty).trim())) err("errIngNone", '[data-ing="0"] [data-f="name"]');
  const steps = d.steps.map(s => cStr(s, CUSTOM_LIMITS.step)).filter(Boolean);
  if (!steps.length) err("errStepNone", "[data-step]");
  const tips = d.tips.map(s => cStr(s, CUSTOM_LIMITS.tip)).filter(Boolean);
  const lowText = cStr(d.lowText, CUSTOM_LIMITS.low);
  let low = null;
  const lk = String(d.lowKcal).trim();
  if (lk !== "" && customNum(lk, 1, 5000) == null) err("errLowKcal", "#cfLowKcal");
  else if (lowText) low = { text: lowText, kcal: lk === "" ? null : Math.round(Number(lk)) };
  else if (lk !== "") err("errLowText", "#cfLowText");
  if (!d.id && STATE.custom.length >= CUSTOM_MAX) err("errLimit", "#cfName");
  if (E.length) return { errors: E, rec: null };
  const now = Date.now();
  const rec = customClean({ id: d.id || customNewId(), name, servings: sv, kcal, ingredients: ings, steps, tips, low,
    nature: d.nature, created: d.created || now, updated: now });
  return rec ? { errors: [], rec } : { errors: [{ msg: tr("custom.errName"), sel: "#cfName" }], rec: null };
}

async function customSave() {
  customCapture();
  const d = STATE.customDraft;
  if (!d) return;
  const res = customValidate(d);
  if (res.errors.length) {
    d.errors = res.errors; d.claimWarn = null;
    render();
    const el = document.querySelector(res.errors[0].sel);
    if (el) { el.classList.add("bad"); el.focus(); }
    return;
  }
  const hits = customClaimHits(res.rec);
  if (hits.length && d.claimAck !== hits.join("|")) {
    d.errors = []; d.claimAck = hits.join("|"); d.claimWarn = hits;
    render();
    const w = document.getElementById("cfWarn");
    if (w && w.scrollIntoView) w.scrollIntoView({ block: "center" });
    return;
  }
  const i = STATE.custom.findIndex(x => x.id === res.rec.id);
  if (i >= 0) STATE.custom[i] = res.rec; else STATE.custom.push(res.rec);
  await customPersist();
  STATE.customDraft = null;
  const target = "#/custom/" + res.rec.id;
  if (location.hash === target) render(); else location.hash = target;
}

async function customDelete(id) {
  STATE.custom = STATE.custom.filter(x => x.id !== id);
  await customPersist();
  const ref = "custom:" + id;
  for (const day of DAY_KEYS) for (const slot of SLOT_KEYS) {
    if (STATE.plan[day] && slotDishes(STATE.plan[day][slot]).includes(ref)) STATE.plan[day][slot] = slotDishes(STATE.plan[day][slot]).filter(x => x !== ref);
  }
  STATE.extraList = STATE.extraList.filter(x => x !== ref);
  delete STATE.listServings[ref];
  STATE.favorites = STATE.favorites.filter(x => x !== id && x !== ref);
  await kvSet("plan", STATE.plan); await kvSet("extraList", STATE.extraList);
  await kvSet("listServings", STATE.listServings); await kvSet("favorites", STATE.favorites);
  STATE.customDeleting = null;
  location.hash = "#/library";
}

/* ---------- export / import ---------- */
function customExportJson() {
  return JSON.stringify({ format: "apothecary-kittchen-custom-recipes", version: 1, exported: new Date().toISOString(), recipes: STATE.custom }, null, 2);
}
async function customImportText(text) {
  let data;
  try { data = JSON.parse(text); } catch (e) { return { ok: false, added: 0, skipped: 0 }; }
  if (!data || data.format !== "apothecary-kittchen-custom-recipes" || !Array.isArray(data.recipes)) return { ok: false, added: 0, skipped: 0 };
  let added = 0, skipped = 0;
  for (const raw of data.recipes.slice(0, 1000)) {
    const rec = customClean(raw);
    if (!rec || customById(rec.id) || STATE.custom.length >= CUSTOM_MAX) { skipped++; continue; }
    STATE.custom.push(rec); added++;
  }
  if (added) await customPersist();
  return { ok: true, added, skipped };
}
function customDownload() {
  const blob = new Blob([customExportJson()], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "my-recipes-" + new Date().toISOString().slice(0, 10) + ".json";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/* ---------- wiring (called at the end of bind()) ---------- */
function bindCustom() {
  const chip = document.getElementById("customChip");
  if (chip) chip.onclick = () => { STATE.libCustomOnly = !STATE.libCustomOnly; STATE.libLimit = 120; render(); };
  const exp = document.getElementById("customExport");
  if (exp) exp.onclick = () => {
    if (!STATE.custom.length) { STATE.customMsg = tr("custom.exportNone"); render(); return; }
    customDownload();
  };
  const imp = document.getElementById("customImport");
  if (imp) imp.onchange = async ev => {
    const f = ev.target.files && ev.target.files[0];
    if (!f) return;
    if (f.size > 2000000) { STATE.customMsg = tr("custom.importBad"); render(); return; }
    const res = await customImportText(await f.text());
    STATE.customMsg = res.ok ? tr("custom.importDone").replace("{n}", res.added).replace("{m}", res.skipped) : tr("custom.importBad");
    render();
  };
  const addPlan = document.getElementById("customAddPlan");
  if (addPlan) addPlan.onclick = () => openPicker("custom:" + route().id);
  const addList = document.getElementById("customAddList");
  if (addList) addList.onclick = async () => {
    const id = route().id, v = "custom:" + id;
    const rec = customById(id);
    if (!rec) return;
    if (!STATE.extraList.includes(v)) STATE.extraList.push(v);
    STATE.listServings[v] = viewServingsFor(id, customToView(rec));
    await kvSet("listServings", STATE.listServings);
    await kvSet("extraList", STATE.extraList);
    location.hash = "#/list";
  };
  const del = document.getElementById("customDelete");
  if (del) del.onclick = () => { STATE.customDeleting = route().id; render(); };
  const no = document.getElementById("customDeleteNo");
  if (no) no.onclick = () => { STATE.customDeleting = null; render(); };
  const yes = document.getElementById("customDeleteYes");
  if (yes) yes.onclick = () => customDelete(route().id);

  const form = document.getElementById("customForm");
  if (!form) return;
  form.onsubmit = ev => ev.preventDefault();
  const redraw = () => { customSkipCapture = true; render(); };
  const d = STATE.customDraft;
  const add = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = () => { customCapture(); fn(); d.errors = []; redraw(); }; };
  add("cfAddIng", () => { if (d.ings.length < CUSTOM_LIMITS.ings) d.ings.push(customBlankIng()); });
  add("cfAddStep", () => { if (d.steps.length < CUSTOM_LIMITS.steps) d.steps.push(""); });
  add("cfAddTip", () => { if (d.tips.length < CUSTOM_LIMITS.tips) d.tips.push(""); });
  const dels = (attr, list, min) => form.querySelectorAll("[" + attr + "]").forEach(b => b.onclick = () => {
    customCapture();
    list().splice(Number(b.getAttribute(attr)), 1);
    if (list().length < min) list().push(min === 1 && list() === d.ings ? customBlankIng() : "");
    d.errors = []; redraw();
  });
  dels("data-ing-del", () => d.ings, 1);
  dels("data-step-del", () => d.steps, 1);
  dels("data-tip-del", () => d.tips, 1);
  form.querySelectorAll('select[data-f="groupKey"]').forEach(sel => sel.onchange = () => {
    const own = sel.parentElement.querySelector('[data-f="groupOwn"]');
    if (own) { own.hidden = sel.value !== "own"; if (!own.hidden) own.focus(); }
  });
  form.querySelectorAll("[data-cnature]").forEach(b => b.onclick = () => {
    d.nature = b.dataset.cnature;
    form.querySelectorAll("[data-cnature]").forEach(x => { const on = x === b; x.classList.toggle("active", on); x.setAttribute("aria-pressed", on ? "true" : "false"); });
  });
  const save = document.getElementById("cfSave");
  if (save) save.onclick = () => customSave();
}
