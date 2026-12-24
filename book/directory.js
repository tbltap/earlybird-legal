// Reuse the app's language negotiation. Only fetch the selected help catalog.
import { chooseLanguage } from "./locale.js?v=global04";
const settings = ["en","es","fr","de","it","pt","ar","hi","ja","ko","zh-Hans","zh-Hant","id","tr","vi","th","ru","nl","pl","ms","sv","da","nb","fi","cs","ro","hu","el","he","uk","bg","hr","sk","sl","sr","lt","lv","et","ca","fil","bn","ur","ta","te","mr","sw","fa","kn","ml","gu","pa"];
const pages = {"legal.html":[[4,"Legal · Early Bird","",[]],[0,"Legal","",["legal.html"]],[1,"Support","",["support.html"]],[0,"Legal","",[]],[5,"Everything that applies when you use Early Bird, in one place.","",[]],[6,"For diners","",[]],[7,"{{1}}Terms of Service{{/1}}: booking, the booking fee, the deal rules, cancelling, reviews, and how disputes are handled.","",["terms.html"]],[8,"{{1}}Privacy Policy{{/1}}: what we collect, why, who sees it and your choices.","",["privacy.html"]],[9,"{{1}}Consumer Health Data Privacy Policy{{/1}}: the diets and allergies you choose to tell us.","",["consumer-health-data.html"]],[10,"{{1}}Early Bird Credit Terms{{/1}}: how credit is earned, used and when it expires.","",["credit-terms.html"]],[11,"{{1}}Delete your account{{/1}}","",["account-deletion.html"]],[12,"For restaurants","",[]],[13,"{{1}}Restaurant Terms{{/1}}: listing a deal on Early Bird.","",["restaurant-terms.html"]],[14,"Help","",[]],[15,"{{1}}Support and common questions{{/1}}","",["support.html"]],[16,"Open-source software","",[]],[17,"Early Bird checks guest photos and videos on your phone using the following open-source models, converted to Core ML by Early Bird. They are used under the licences below.","",[]],[2,"{{1}}Legal{{/1}} · {{2}}Privacy{{/2}} · {{3}}Support{{/3}}","",["legal.html","privacy.html","support.html"]],[3,"© 2026 NGASSA Holdings, LLC. Early Bird is a trade name of NGASSA Holdings, LLC.","",[]]],"consumer-health-data.html":[[0,"Legal","",["legal.html"]],[1,"Support","",["support.html"]],[2,"{{1}}Legal{{/1}} · {{2}}Privacy{{/2}} · {{3}}Support{{/3}}","",["legal.html","privacy.html","support.html"]],[3,"© 2026 NGASSA Holdings, LLC. Early Bird is a trade name of NGASSA Holdings, LLC.","",[]]],"credit-terms.html":[[0,"Legal","",["legal.html"]],[1,"Support","",["support.html"]],[2,"{{1}}Legal{{/1}} · {{2}}Privacy{{/2}} · {{3}}Support{{/3}}","",["legal.html","privacy.html","support.html"]],[3,"© 2026 NGASSA Holdings, LLC. Early Bird is a trade name of NGASSA Holdings, LLC.","",[]]],"privacy.html":[[0,"Legal","",["legal.html"]],[1,"Support","",["support.html"]],[2,"{{1}}Legal{{/1}} · {{2}}Privacy{{/2}} · {{3}}Support{{/3}}","",["legal.html","privacy.html","support.html"]],[3,"© 2026 NGASSA Holdings, LLC. Early Bird is a trade name of NGASSA Holdings, LLC.","",[]]],"restaurant-terms.html":[[0,"Legal","",["legal.html"]],[1,"Support","",["support.html"]],[2,"{{1}}Legal{{/1}} · {{2}}Privacy{{/2}} · {{3}}Support{{/3}}","",["legal.html","privacy.html","support.html"]],[3,"© 2026 NGASSA Holdings, LLC. Early Bird is a trade name of NGASSA Holdings, LLC.","",[]]],"terms.html":[[0,"Legal","",["legal.html"]],[1,"Support","",["support.html"]],[2,"{{1}}Legal{{/1}} · {{2}}Privacy{{/2}} · {{3}}Support{{/3}}","",["legal.html","privacy.html","support.html"]],[3,"© 2026 NGASSA Holdings, LLC. Early Bird is a trade name of NGASSA Holdings, LLC.","",[]]]};
const clean = value => value.replace(/\s+/gu, " ").trim();
const tokens = value => value.match(/\{\{\/?\d+\}\}/g) || [];
const pair = /\{\{(\d+)\}\}([^{}]+)\{\{\/\1\}\}/g;

// Refuse a stale page or an incomplete translation as a whole. Keep the original
// elements and destinations. No translation string is ever interpreted as HTML.
export function localize(doc, lang, plan, copy) {
  if (!settings.includes(lang) || lang === "en" || !plan || !Array.isArray(copy)) return false;
  const elements = doc.querySelectorAll("[data-eb-help]");
  if (elements.length !== plan.length) return false;
  const changes = [];
  for (const [id, [key, en, attr, links]] of plan.entries()) {
    const node = elements[id], value = copy[key];
    if (!node || node.dataset.ebHelp !== String(id) || typeof value !== "string" || !value.trim() ||
        /[<>\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(value) ||
        tokens(en).join() !== tokens(value).join() || /[{}]/.test(value.replace(pair, ""))) return false;
    const anchors = node.matches("a") ? [node] : Array.from(node.querySelectorAll("a"));
    if (links.length !== anchors.length || anchors.some((a, i) => a.getAttribute("href") !== links[i])) return false;
    if (attr) {
      if (!(node.matches("img") && attr === "alt" || node.matches("meta[name=description]") && attr === "content") ||
          clean(node.getAttribute(attr) || "") !== en) return false;
      changes.push(() => node.setAttribute(attr, value));
      continue;
    }
    const children = Array.from(node.children);
    if (children.some(c => c.children.length || !c.matches("strong, b, a"))) return false;
    let n = 0;
    const original = Array.from(node.childNodes, c =>
      c.nodeType === 3 ? c.data : "{{" + (++n) + "}}" + c.textContent + "{{/" + n + "}}").join("");
    if (clean(original) !== en || n !== children.length) return false;
    const parts = Array.from(value.matchAll(pair));
    if (parts.length !== n || parts.some((m, i) => Number(m[1]) !== i + 1 || !m[2].trim())) return false;
    changes.push(() => {
      const segments = [];
      let start = 0;
      for (const m of parts) {
        const child = children[Number(m[1]) - 1];
        child.textContent = m[2];
        segments.push(value.slice(start, m.index), child);
        start = m.index + m[0].length;
      }
      segments.push(value.slice(start));
      node.replaceChildren(...segments);
    });
  }
  for (const apply of changes) apply();
  doc.documentElement.lang = lang;
  doc.documentElement.dir = ["ar","fa","he","ur"].includes(lang) ? "rtl" : "ltr";
  return true;
}

async function applyHelp() {
  const key = document.querySelector("script[data-eb-help-route]")?.dataset.ebHelpRoute;
  if (!Object.hasOwn(pages, key)) return;
  const tag = chooseLanguage(navigator.languages?.length ? navigator.languages : [navigator.language], settings);
  if (tag === "en") return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const url = new URL("./locales/directory/" + tag + ".json?v=b09a8833a69d1d50", import.meta.url);
    const res = await fetch(url, {signal:controller.signal, credentials:"omit", referrerPolicy:"no-referrer"});
    if (res.ok) {
      const bundle = await res.json();
      if (bundle?.language === tag && bundle.version === "b09a8833a69d1d50") localize(document, tag, pages[key], bundle.text);
    }
  } catch { /* The approved English page remains available offline. */ }
  finally { clearTimeout(timer); }
}
await applyHelp();
