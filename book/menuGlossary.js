// Only public menu section labels and generic dish labels are eligible.
// Keep the source beside any translation. No ingredient or dietary claims,
// review text, restaurant names, prices or saved labels enter the glossary.
const allowed = new Set([
  "Starters", "Main courses", "Desserts", "Drinks", "Sides", "Soups", "Salads",
  "Sandwiches", "Seafood", "Specials", "Children’s menu", "Hot drinks", "Cold drinks",
  "Soft drinks", "Wines", "Beers", "Cocktails", "Breakfast", "Lunch", "Dinner",
  "House specials", "Snacks", "Bread", "Pasta", "Rice", "Noodles",
  "Fish", "Chicken", "Beef", "Soup", "Tomato soup", "Onion soup", "Chicken soup",
  "Green salad", "Bean salad", "Grilled fish", "Baked trout", "Fried potatoes",
  "Mashed potatoes", "Cheesecake", "Ice cream", "Chocolate cake", "Fruit salad",
  "Coffee", "Tea", "Water", "Sparkling water", "Orange juice", "Apple juice",
]);
const fold = value => value.trim().toLowerCase().normalize("NFC");
const valid = value => typeof value === "string" && value.trim() &&
  value.length <= 100 && !/[<>\p{Cc}\p{Sc}\p{Nd}\u202A-\u202E\u2066-\u2069]/u.test(value);

export function menuTranslator(data, language) {
  if (!Array.isArray(data?.terms) || !Number.isSafeInteger(data.sectionCount) ||
      data.sectionCount < 0 || data.sectionCount > data.terms.length) return source => source;
  const lookup = new Map();
  data.terms.forEach((row, index) => {
    if (!row || typeof row !== "object" || Array.isArray(row)) return;
    // Index even excluded entries as collisions. A term that can mean two
    // different things must stay in the source language.
    const words = new Set();
    for (const [lang, value] of Object.entries(row)) {
      if (!valid(value)) continue;
      words.add(fold(value));
      try {
        // Printed menus frequently use uppercase, including dotted Turkish İ.
        words.add(fold(value.toLocaleLowerCase(lang)));
        words.add(fold(value.toLocaleUpperCase(lang)));
      } catch { /* Ignore a malformed source tag. */ }
    }
    const target = Object.prototype.hasOwnProperty.call(row, language) ? row[language] : null;
    const match = allowed.has(row.en) && valid(target)
      ? { kind: index < data.sectionCount ? "section" : "dish", target: target.trim() } : null;
    for (const key of words) lookup.set(key, lookup.has(key) ? null : match);
  });
  return (source, kind) => {
    if (!valid(source)) return source;
    const key = fold(source);
    const hit = lookup.get(key);
    return hit && hit.kind === kind && fold(hit.target) !== key ? hit.target : source;
  };
}

// Fetch only after a venue has rendered a menu. Nodes are updated in place
// so an in-progress tab selection or a price switch survives the response.
let pending;
const translators = new Map();
export function loadMenuGlossary(language, fetcher = fetch) {
  if (!pending) {
    pending = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const url = new URL("./locales/menu.json?v=global04",import.meta.url);
        const response = await fetcher(url,{signal:controller.signal,credentials:"omit",referrerPolicy:"no-referrer"});
        return response.ok ? await response.json() : null;
      } catch { return null; }
      finally { clearTimeout(timer); }
    })();
  }
  return pending.then(data => {
    if (!data) {
      pending = undefined;
      return source => source;
    }
    if (!translators.has(language)) translators.set(language, menuTranslator(data,language));
    return translators.get(language);
  });
}

export function menuDisplay(source, kind, translate) {
  if (!translate) return source;
  const label = translate(source, kind);
  return label === source ? source : source + " · \u2068" + label + "\u2069";
}

