/* Parametric apothecary emblems and looping cooking-action illustrations.
   One compact SVG kit covers 50k+ recipes: category, cuisine tint, TCM nature. */

const EMBLEM_TINTS = {
  chinese: ["#c4843c", "#b33a2b"],
  japanese: ["#8aa78c", "#5f9084"],
  korean: ["#b33a2b", "#c6a45a"],
  thai: ["#c6a45a", "#8aa78c"],
  vietnamese: ["#8aa78c", "#c4843c"],
  mexican: ["#c4843c", "#9c4034"],
  western: ["#8f6d2e", "#7a5338"],
  european: ["#7a5338", "#c6a45a"],
  drinks: ["#5b7c9a", "#8aa78c"],
  bakery: ["#c6a45a", "#c4843c"],
  international: ["#8f6d2e", "#8aa78c"]
};

const NATURE_TINT = {
  cold: "#5b7c9a",
  cool: "#5f9084",
  neutral: "#8a7e62",
  warm: "#c4843c",
  hot: "#b03c2c",
  mixed: "#8f6d2e"
};

function emblemHash(s) {
  let h = 2166136261;
  const str = String(s || "");
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

function emblemTint(cuisine, nature) {
  const pair = EMBLEM_TINTS[cuisine] || ["#c6a45a", "#7a5338"];
  return { a: pair[0], b: pair[1], n: NATURE_TINT[nature] || pair[0] };
}

function dishShape(type) {
  if (type === "soup") return "bowl";
  if (type === "drink") return "cup";
  if (type === "bread") return "loaf";
  if (type === "dessert") return "sweet";
  if (type === "salad") return "leaf";
  if (type === "sauce") return "jar";
  if (type === "breakfast") return "egg";
  if (type === "snack") return "steam";
  if (type === "side") return "plate";
  return "wok";
}

function legacyEmblemSvg(opts) {
  const o = opts || {};
  const type = o.type || "main";
  const cuisine = o.cuisine || "chinese";
  const nature = o.nature || "neutral";
  const seed = emblemHash(o.id || o.title || type);
  const t = emblemTint(cuisine, nature);
  const shape = dishShape(type);
  const rot = (seed % 17) - 8;
  const leaf = 18 + (seed % 10);
  const steam = shape === "soup" || shape === "wok" || shape === "steam" || shape === "cup";
  const dish = dishMarkup(shape, t, seed);
  return `<svg class="emblem-svg" viewBox="0 0 200 200" role="img" aria-hidden="true">
    <defs>
      <radialGradient id="eg-${seed}" cx="50%" cy="38%" r="70%">
        <stop offset="0%" stop-color="#fff8ea"/>
        <stop offset="100%" stop-color="#f3e6c8"/>
      </radialGradient>
    </defs>
    <circle cx="100" cy="100" r="86" fill="url(#eg-${seed})" stroke="#e6d3ab" stroke-width="3"/>
    <circle cx="100" cy="100" r="78" fill="none" stroke="${t.n}" stroke-width="1.4" opacity="0.45"/>
    <g transform="rotate(${rot} 100 100)">${dish}</g>
    <g class="emblem-herb" transform="translate(${28 + (seed % 8)} ${leaf})">
      <path d="M8 28c8-16 22-18 28-8-10 2-16 10-18 22-8-2-12-8-10-14z" fill="${t.b}" opacity="0.85"/>
      <path d="M18 8c6 8 4 18-2 24" fill="none" stroke="#5a3b28" stroke-width="1.4"/>
    </g>
    ${steam ? `<g class="emblem-steam" fill="none" stroke="${t.n}" stroke-width="2" stroke-linecap="round" opacity="0.55">
      <path d="M86 46c0-8 8-8 8-16"/><path d="M100 42c0-8 8-8 8-16"/><path d="M114 46c0-8 8-8 8-16"/>
    </g>` : ""}
  </svg>`;
}

function dishMarkup(shape, t, seed) {
  const ink = "#5a3b28";
  if (shape === "bowl") {
    return `<ellipse cx="100" cy="128" rx="52" ry="12" fill="${t.b}" opacity="0.25"/>
      <path d="M52 92h96c0 34-20 52-48 52s-48-18-48-52z" fill="${t.a}" stroke="${ink}" stroke-width="3"/>
      <ellipse cx="100" cy="92" rx="48" ry="12" fill="#fbf4e4" stroke="${ink}" stroke-width="3"/>
      <ellipse cx="100" cy="94" rx="34" ry="7" fill="${t.n}" opacity="0.35"/>`;
  }
  if (shape === "cup") {
    return `<path d="M70 70h52v58c0 16-10 26-26 26s-26-10-26-26z" fill="#fbf4e4" stroke="${ink}" stroke-width="3"/>
      <path d="M122 86h16c10 0 16 8 16 18s-6 18-16 18h-16" fill="none" stroke="${ink}" stroke-width="3"/>
      <rect x="76" y="78" width="40" height="28" rx="4" fill="${t.a}" opacity="0.7"/>`;
  }
  if (shape === "loaf") {
    return `<ellipse cx="100" cy="128" rx="54" ry="10" fill="${t.b}" opacity="0.2"/>
      <path d="M48 118c4-36 28-54 52-54s48 18 52 54c-8 16-28 24-52 24s-44-8-52-24z" fill="${t.a}" stroke="${ink}" stroke-width="3"/>
      <path d="M70 86c10 8 20 8 30 0 10 8 20 8 30 0" fill="none" stroke="#fbf4e4" stroke-width="3"/>`;
  }
  if (shape === "sweet") {
    return `<ellipse cx="100" cy="132" rx="46" ry="10" fill="${t.b}" opacity="0.2"/>
      <circle cx="100" cy="104" r="36" fill="${t.a}" stroke="${ink}" stroke-width="3"/>
      <circle cx="100" cy="104" r="18" fill="#fbf4e4"/>
      <circle cx="${88 + (seed % 8)}" cy="96" r="4" fill="${t.n}"/>`;
  }
  if (shape === "leaf") {
    return `<ellipse cx="100" cy="130" rx="50" ry="10" fill="${t.b}" opacity="0.2"/>
      <path d="M58 118c8-40 36-58 42-58s34 18 42 58c-16 14-68 14-84 0z" fill="${t.a}" stroke="${ink}" stroke-width="3"/>
      <path d="M100 64v62" stroke="#fbf4e4" stroke-width="2"/>`;
  }
  if (shape === "jar") {
    return `<rect x="68" y="78" width="64" height="70" rx="10" fill="${t.a}" stroke="${ink}" stroke-width="3"/>
      <rect x="62" y="64" width="76" height="18" rx="4" fill="#c6a45a" stroke="${ink}" stroke-width="3"/>
      <rect x="80" y="96" width="40" height="28" rx="4" fill="#fbf4e4" opacity="0.7"/>`;
  }
  if (shape === "egg") {
    return `<ellipse cx="100" cy="130" rx="48" ry="10" fill="${t.b}" opacity="0.2"/>
      <ellipse cx="100" cy="108" rx="40" ry="30" fill="#fbf4e4" stroke="${ink}" stroke-width="3"/>
      <circle cx="100" cy="108" r="14" fill="${t.a}"/>`;
  }
  if (shape === "steam") {
    return `<rect x="62" y="88" width="76" height="52" rx="8" fill="${t.a}" stroke="${ink}" stroke-width="3"/>
      <rect x="70" y="78" width="60" height="14" rx="4" fill="#c6a45a" stroke="${ink}" stroke-width="2"/>
      <circle cx="86" cy="114" r="6" fill="#fbf4e4"/><circle cx="114" cy="114" r="6" fill="#fbf4e4"/>`;
  }
  if (shape === "plate") {
    return `<ellipse cx="100" cy="112" rx="58" ry="28" fill="#fbf4e4" stroke="${ink}" stroke-width="3"/>
      <ellipse cx="100" cy="112" rx="34" ry="16" fill="${t.a}" opacity="0.75"/>`;
  }
  return `<ellipse cx="100" cy="132" rx="56" ry="10" fill="${t.b}" opacity="0.22"/>
    <path d="M46 108c8-8 28-14 54-14s46 6 54 14c-4 22-24 36-54 36s-50-14-54-36z" fill="${t.a}" stroke="${ink}" stroke-width="3"/>
    <path d="M148 100c18-4 28 6 26 16" fill="none" stroke="${ink}" stroke-width="3"/>
    <ellipse cx="100" cy="104" rx="40" ry="10" fill="#fbf4e4" opacity="0.55"/>`;
}

// One reusable watercolor atlas (4×4) covers the ten existing dish types and
// several common main-dish families. These are representative illustrations,
// not photos of the exact finished recipe.
const FOOD_ART_LAYOUT = {
  main: 0, soup: 1, bread: 2, dessert: 3,
  drink: 4, breakfast: 5, side: 6, salad: 7,
  sauce: 8, snack: 9, noodle: 10, rice: 11,
  dumpling: 12, meat: 13, fish: 14, vegetable: 15
};

function foodArtKind(opts) {
  const o = opts || {};
  const type = String(o.type || "").toLowerCase();
  const name = [o.title, o.nameEn, o.nameZh, o.nameHant].filter(Boolean).join(" ").toLowerCase();
  // Explicit categories take precedence over incidental ingredients.
  if (["bread", "dessert", "drink", "breakfast", "salad", "sauce"].includes(type)) return type;
  if (/\b(noodles?|ramen|udon|soba|spaghetti|pasta|linguine|vermicelli|tagliatelle|fettuccine|pho|phở|laksa)\b|面条|麵條|炒面|炒麵|拌面|拌麵|拉面|拉麵|米粉|河粉|粉丝|粉絲|意面|意麵|乌冬|烏冬|汤面|湯麵/.test(name)) return "noodle";
  if (type === "soup") return "soup";
  if (/\b(dumplings?|gyoza|pierogi|momo|wontons?|baozi|jiaozi|mantou|ravioli)\b|饺|餃|包子|馄饨|餛飩|烧卖|燒賣|小笼包|小籠包/.test(name)) return "dumpling";
  if (type === "snack") return "snack";
  if (type === "side") return "side";
  if (/\b(rice|risotto|paella|pilaf|biryani|congee|jambalaya)\b|炒饭|炒飯|盖饭|蓋飯|米饭|米飯|粥|焖饭|燜飯/.test(name)) return "rice";
  if (/\b(salmon|trout|cod|fish|tilapia|tuna|sardine|mackerel|bass|seafood|prawn|shrimp|lobster|crab)\b|鱼|魚|虾|蝦|蟹|海鲜|海鮮/.test(name)) return "fish";
  if (/\b(chicken|turkey|duck|poultry)\b|鸡|雞|鸭|鴨/.test(name)) return "main";
  if (/\b(beef|pork|steak|lamb|mutton|venison|veal|ribs|brisket|bacon|sausage|meat)\b|牛肉|猪肉|豬肉|羊肉|排骨|肉排|红烧肉|紅燒肉/.test(name)) return "meat";
  if (/\b(tofu|vegetable|vegetarian|vegan|eggplant|aubergine|cabbage|broccoli|cauliflower|mushroom|carrot|beans?|lentil|potato|spinach)\b|豆腐|蔬菜|茄子|青菜|西兰花|西蘭花|白菜|土豆|蘑菇/.test(name)) return "vegetable";
  return Object.prototype.hasOwnProperty.call(FOOD_ART_LAYOUT, type) ? type : "main";
}

function emblemSvg(opts) {
  const kind = foodArtKind(opts);
  const tile = FOOD_ART_LAYOUT[kind];
  const x = (tile % 4) * 100 / 3;
  const y = Math.floor(tile / 4) * 100 / 3;
  return `<span class="emblem-svg food-illustration" data-art-kind="${kind}" aria-hidden="true" style="--food-x:${x}%;--food-y:${y}%"></span>`;
}

function cardBackSvg() {
  return `<svg class="card-back-svg" viewBox="0 0 240 340" aria-hidden="true">
    <rect x="8" y="8" width="224" height="324" rx="18" fill="#3a271b"/>
    <rect x="18" y="18" width="204" height="304" rx="14" fill="none" stroke="#c6a45a" stroke-width="2"/>
    <rect x="28" y="28" width="184" height="284" rx="10" fill="none" stroke="#8f6d2e" stroke-width="1" opacity="0.7"/>
    <g fill="none" stroke="#c6a45a" stroke-width="1.2" opacity="0.55">
      <path d="M40 60h160M40 280h160"/>
      <circle cx="120" cy="170" r="46"/>
      <circle cx="120" cy="170" r="34"/>
    </g>
    <image href="./img/apothecary-duo.png" x="78" y="128" width="84" height="84" preserveAspectRatio="xMidYMid meet"/>
    <text x="120" y="248" text-anchor="middle" fill="#e9d7ae" font-size="11" letter-spacing="2">APOTHECARY</text>
  </svg>`;
}

const COOK_ACTIONS = ["chop", "pour", "mix", "fry", "simmer", "steam", "bake", "season", "plate"];

const COOK_KEYWORDS = {
  chop: ["chop", "slice", "dice", "mince", "julienne", "cut ", "peel", "trim", "shred", "grate", "crush", "pound", "wash", "rinse", "prep", "marinate", "soak", "切", "剁", "片", "削", "刨", "洗", "腌", "醃", "泡", "拍", "撕", "剥", "剝", "斩", "斬"],
  pour: ["pour", "drizzle", "add the", "add ", "stir in", "combine", "deglaze", "倒", "加入", "淋", "放入", "下入", "添"],
  mix: ["mix", "stir", "whisk", "toss", "fold", "knead", "beat", "blend", "combine", "拌", "搅", "攪", "揉", "和面", "和麵", "混合", "翻匀", "翻勻"],
  fry: ["fry", "sear", "sauté", "saute", "stir-fry", "stir fry", "wok", "pan-fry", "brown", "crisp", "炒", "煎", "炸", "爆", "煸", "烙"],
  simmer: ["simmer", "boil", "stew", "braise", "poach", "reduce", "cook until", "bring to", "煮", "炖", "燉", "煲", "焖", "燜", "汆", "焯", "卤", "滷", "烧", "燒"],
  steam: ["steam", "蒸"],
  bake: ["bake", "roast", "oven", "grill", "broil", "toast", "烤", "焗", "烘", "焙"],
  season: ["season", "salt", "pepper", "garnish", "sprinkle", "taste", "adjust", "调味", "調味", "撒", "点缀", "點綴", "放盐", "放鹽"],
  plate: ["serve", "plate", "ladle", "dish up", "transfer", "rest", "cool", "chill", "refrigerate", "装盘", "裝盤", "上桌", "盛", "出锅", "出鍋", "冷却", "冷卻", "冷藏"]
};

function matchCookAction(text) {
  const s = String(text || "").toLowerCase();
  let best = "mix";
  let bestScore = 0;
  for (const action of COOK_ACTIONS) {
    let score = 0;
    for (const kw of COOK_KEYWORDS[action]) {
      if (s.includes(kw.toLowerCase())) score += kw.length > 2 ? 2 : 1;
    }
    if (score > bestScore) { bestScore = score; best = action; }
  }
  return best;
}

function cookActionSvg(action) {
  const a = COOK_ACTIONS.includes(action) ? action : "mix";
  return `<div class="cook-anim cook-${a}" aria-hidden="true">${COOK_SVG[a]}</div>`;
}

const COOK_SVG = {
  chop: `<svg viewBox="0 0 200 160">
    <rect x="28" y="108" width="144" height="18" rx="4" fill="#c6a45a"/>
    <g class="anim-knife"><path d="M70 40l70 48-10 12-70-48z" fill="#8a7e62" stroke="#3a271b" stroke-width="2"/><rect x="128" y="92" width="28" height="10" rx="2" fill="#5a3b28"/></g>
    <g class="anim-bits"><circle cx="78" cy="100" r="6" fill="#8aa78c"/><circle cx="96" cy="98" r="5" fill="#c4843c"/><circle cx="114" cy="101" r="6" fill="#b33a2b"/></g>
  </svg>`,
  pour: `<svg viewBox="0 0 200 160">
    <path d="M70 118h60c0 16-12 26-30 26s-30-10-30-26z" fill="#c4843c" stroke="#3a271b" stroke-width="2"/>
    <g class="anim-pour"><path d="M118 28h28l-8 36h-20z" fill="#fbf4e4" stroke="#3a271b" stroke-width="2"/><path class="anim-stream" d="M124 64c0 18-8 28-8 40" fill="none" stroke="#5b7c9a" stroke-width="4" stroke-linecap="round"/></g>
  </svg>`,
  mix: `<svg viewBox="0 0 200 160">
    <ellipse cx="100" cy="118" rx="54" ry="16" fill="#c6a45a"/>
    <path d="M52 78h96c0 28-20 44-48 44s-48-16-48-44z" fill="#f3e6c8" stroke="#3a271b" stroke-width="2"/>
    <g class="anim-spoon"><rect x="96" y="28" width="8" height="70" rx="3" fill="#7a5338"/><ellipse cx="100" cy="100" rx="14" ry="8" fill="#8f6d2e"/></g>
  </svg>`,
  fry: `<svg viewBox="0 0 200 160">
    <ellipse cx="96" cy="108" rx="58" ry="18" fill="#5a3b28"/>
    <path d="M42 96c8-10 28-16 54-16s46 6 54 16" fill="none" stroke="#3a271b" stroke-width="3"/>
    <path d="M148 92h28" stroke="#3a271b" stroke-width="4"/>
    <g class="anim-sizzle"><circle cx="80" cy="92" r="5" fill="#c4843c"/><circle cx="104" cy="88" r="6" fill="#b33a2b"/><circle cx="122" cy="94" r="4" fill="#c6a45a"/></g>
    <g class="anim-steam-w"><path d="M78 70c0-10 8-10 8-18" fill="none" stroke="#8a7e62" stroke-width="2"/><path d="M108 66c0-10 8-10 8-18" fill="none" stroke="#8a7e62" stroke-width="2"/></g>
  </svg>`,
  simmer: `<svg viewBox="0 0 200 160">
    <rect x="58" y="70" width="84" height="58" rx="8" fill="#7a5338" stroke="#3a271b" stroke-width="2"/>
    <rect x="50" y="62" width="100" height="14" rx="4" fill="#c6a45a" stroke="#3a271b" stroke-width="2"/>
    <g class="anim-bubbles"><circle cx="84" cy="100" r="4" fill="#fbf4e4"/><circle cx="104" cy="108" r="5" fill="#fbf4e4"/><circle cx="120" cy="96" r="3" fill="#fbf4e4"/></g>
    <g class="anim-steam-w"><path d="M86 52c0-10 8-10 8-18" fill="none" stroke="#8a7e62" stroke-width="2"/><path d="M110 50c0-10 8-10 8-18" fill="none" stroke="#8a7e62" stroke-width="2"/></g>
  </svg>`,
  steam: `<svg viewBox="0 0 200 160">
    <rect x="54" y="78" width="92" height="52" rx="6" fill="#c6a45a" stroke="#3a271b" stroke-width="2"/>
    <rect x="62" y="70" width="76" height="12" rx="3" fill="#8f6d2e"/>
    <g class="anim-steam-w"><path d="M80 58c0-12 10-12 10-22" fill="none" stroke="#8aa78c" stroke-width="2.4"/><path d="M100 54c0-12 10-12 10-22" fill="none" stroke="#8aa78c" stroke-width="2.4"/><path d="M120 58c0-12 10-12 10-22" fill="none" stroke="#8aa78c" stroke-width="2.4"/></g>
  </svg>`,
  bake: `<svg viewBox="0 0 200 160">
    <rect x="46" y="48" width="108" height="84" rx="8" fill="#5a3b28" stroke="#3a271b" stroke-width="2"/>
    <rect x="58" y="62" width="84" height="52" rx="4" fill="#c4843c" class="anim-glow"/>
    <circle cx="100" cy="88" r="10" fill="#f3e6c8"/>
    <rect x="86" y="36" width="28" height="12" rx="2" fill="#8f6d2e"/>
  </svg>`,
  season: `<svg viewBox="0 0 200 160">
    <ellipse cx="100" cy="120" rx="50" ry="14" fill="#f3e6c8" stroke="#3a271b" stroke-width="2"/>
    <g class="anim-shake"><rect x="86" y="36" width="28" height="40" rx="6" fill="#8aa78c" stroke="#3a271b" stroke-width="2"/><rect x="90" y="28" width="20" height="10" rx="2" fill="#5a3b28"/></g>
    <g class="anim-grains"><circle cx="92" cy="88" r="2" fill="#c6a45a"/><circle cx="104" cy="94" r="2" fill="#c4843c"/><circle cx="112" cy="86" r="2" fill="#8f6d2e"/></g>
  </svg>`,
  plate: `<svg viewBox="0 0 200 160">
    <ellipse cx="100" cy="108" rx="62" ry="24" fill="#fbf4e4" stroke="#3a271b" stroke-width="2"/>
    <ellipse cx="100" cy="108" rx="36" ry="14" fill="#c4843c" class="anim-glow"/>
    <g class="anim-herb"><path d="M118 92c8-10 18-8 20 0-8 2-12 8-12 14-6-2-8-8-8-14z" fill="#8aa78c"/></g>
  </svg>`
};

function finishedDishSvg(opts) {
  return `<div class="finish-art">${emblemSvg(opts)}</div>`;
}
