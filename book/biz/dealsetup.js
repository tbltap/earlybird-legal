import { menuContext, menuPrice, editablePrice } from "../locale.js?v=global21";
import { typedMenu, reviewSections, reviewedItem } from "../menuImport.js?v=global21";
import i18n from "../language.js?v=global21";
// Early Bird for restaurants on the web: the guided "set your deal" (/book/#/biz/deal/<venue id>).
// Owner, 22 Nov 2026: one question per screen, no thought needed. The same steps and backend as the app
// (EarlyBird/Features/Admin/DealSetupFlow.swift; backend/API.md "Restaurant: deal setup, guided (0210)"):
//   0 what Early Bird is · 1 days open · 2 quiet times (same / per day / POS report) · 3 menu · 4 food cost ·
//   5 staff on shift → the tables that cover them (0211) · 6 our recommendation (3 options, an estimate) ·
//   7 review → quick_deal (as the old editor does).
// Answers are saved as they go (save_deal_setup). The booking fee is never shown or set here.
import { termsGate, withTerms, firstSetup } from "./onboarding.js?v=global21";
import { errNote, BACK_SVG } from "./biz.js?v=global21";   // first-incentive-web-02 · like-app-02: BACK_SVG
const EB = window.EB;
const { CFG, Auth, rpc, esc, toast, navigate, setTitle, time12 } = EB;

const DAYS = i18n.weekdays("long");
const SHORT = i18n.weekdays("short");
const STEPS = 8;
// H-B-web-8: phones say "Tap", as the app does; a mouse says "Click".
const TAP = (() => { try { return window.matchMedia("(pointer: coarse)").matches ? i18n.phrase("Tap", false) : i18n.phrase("Click", false); } catch { return i18n.phrase("Tap", false); } })();
// H-B-web-10: one plain line for a menu read that fails (network, server error); server refusals keep aiErr's words.
const READ_FAIL = i18n.phrase("We couldn't read that. You can type your menu instead.", false);
// H-B-web-11: one typical guest, the same model as the app's pitch (ListingPitchSheet.swift, PitchNumbers). reverse-happy-hour:
// new tables are food only, so the example is 50% off food with the drink at full price. Food $28 at 32% cost, the required
// drink $13 at 20% (full price), desserts (1 in 5, $11, 25% cost) and starters (15%, $14, 30% cost) at half price.
const PITCH = (() => {
  const food = 28, fc = 0.32, req = 13, rc = 0.20, dS = 0.20, dP = 11, dC = 0.25, sS = 0.15, sP = 14, sC = 0.30;
  const pays = food * 0.5 + req * 0.5 + dS * dP * 0.5 + sS * sP * 0.5;                    // 22.65 (food-and-drink-web-01: the drink is at the incentive too)
  const ingredients = food * fc + req * rc + dS * dP * dC + sS * sP * sC;                   // 12.74
  return { pays, keep: pays - ingredients };                                                // keep 9.91 (7.91 after the $2 fee)
})();
// offer-min-10 (owner 19 Dec 2026: "lets allow deals as low at 10 percent for owners please"): 10-50, as iOS.
// reverse-happy-hour (owner, 3 Dec 2026): one percent picker for every-week and one-day tables (25-50, the server's
// listing_status.offer_discounts), and the scope choice: food only (drinks stay full price; new tables start here) or the
// whole bill. listing_status.scope (0616) says the current one.
const pctChoices = (ls) => (Array.isArray(ls?.offer_discounts) && ls.offer_discounts.length ? ls.offer_discounts : [10, 15, 20, 25, 30, 35, 40, 45, 50]).filter((n) => n >= 10 && n <= 50);
const pctSelect = (id, val, choices, first = "", label = i18n.phrase("Percent off", false)) => ("<label class=\"field\">" + `${label ? `<span>${label}</span>` : ""}` + "<select id=\"" + `${id}` + "\" aria-label=\"" + i18n.phrase("Percent off", true) + "\">" + `${first}` + `${choices.map((n) => ("<option value=\"" + `${n}` + "\" " + `${n === val ? "selected" : ""}` + ">" + i18n.phrase("%@% off", true, `${n}`) + "</option>")).join("")}` + "</select></label>");
const scopeSelect = (id, val, label = i18n.phrase("What it comes off", false)) => ("<label class=\"field\">" + `${label ? `<span>${label}</span>` : ""}` + "<select id=\"" + `${id}` + "\" aria-label=\"" + i18n.phrase("What it comes off", true) + "\" style=\"min-width:8.5em\"><option value=\"food\" " + `${val !== "bill" ? "selected" : ""}` + ">" + i18n.phrase("Food only", true) + "</option><option value=\"bill\" " + `${val === "bill" ? "selected" : ""}` + ">" + i18n.phrase("Whole bill", true) + "</option></select></label>");
// food-and-drink-web-01 (owner, 8 Dec 2026): every incentive is on food and drink; no Food only / whole bill choice.
const scopeWords = () => i18n.phrase("instant savings on food and drink", false);
const scopeHint = () => i18n.phrase("Guests get it as instant savings on food and drink.", false);
// a live listing changes its scope the way the "What does the percent come off?" card does (save_deal_coverage, no new
// promise needed); a listing that isn't live yet sends it in the setup (quick_deal "scope")
async function saveScope(venueId, scope) {
  const vd = await rpc("venue_deal", { p_venue: venueId });
  const t = (vd?.off_types || []).filter((x) => x !== "drinks");
  if (scope === "food") t.push("drinks");
  return rpc("save_deal_coverage", { p_venue: venueId, p_off_types: t.sort(), p_off_items: vd?.off_items || [] });
}
const rulesToMeals = (rules) => { const g = new Map();   // owner-web-offer-simple-02: the running times, grouped
  for (const r of rules || []) { if (r == null || !(r.weekday >= 0 && r.weekday <= 6)) continue; const m = { meal: r.meal || "dinner", start: String(r.start || "").slice(0, 5), end: String(r.end || "").slice(0, 5), tables: r.tables_per_slot || 1 };
    const k = [m.meal, m.start, m.end, m.tables].join("|"); if (!g.has(k)) g.set(k, { ...m, weekdays: [] }); g.get(k).weekdays.push(+r.weekday); }
  return [...g.values()].map((m) => ({ ...m, weekdays: [...new Set(m.weekdays)].sort() })); };
const CONDITIONS = ["Arrive in your booked time and check in.", "Can't be combined with other deals."];
// offer-grid-04 (owner 24 Dec: "where u select the hours you are looking to fill in the about the about is the flow i like most"):
// the fit flow's hours grid (/restaurants/fit/, #qg). One cell is one hour; g[weekday] is a bit mask (weekday 0 = Sunday,
// bit h = the h:00 hour). A running time fills the hours from its start's hour to the hour holding its last bookable minute
// (end 14:00 → the 1 pm cell; end 18:30 → the 6 pm cell).
const ogMealAt = (m) => (m < 630 ? "breakfast" : m < 870 ? "lunch" : "dinner");
const ogCover = (w) => { const a = Math.floor(mins(w.start) / 60); return [a, Math.max(a, Math.ceil(mins(w.end) / 60) - 1) + 1]; };
const ogRows = (ms, hours) => {
  const hs = hours && Object.keys(hours).length ? hours : null, span = {}, g = [0, 0, 0, 0, 0, 0, 0];
  let lo = hs ? 24 : 11, hi = hs ? 0 : 21;
  if (hs) for (const [d, x] of Object.entries(hs)) { const o = mins(x[0]); let c = mins(x[1]); if (c <= o) c = 1440; span[d] = [Math.floor(o / 60), Math.min(24, Math.ceil(c / 60))]; lo = Math.min(lo, span[d][0]); hi = Math.max(hi, span[d][1]); }
  for (const w of ms) { const [a, b] = ogCover(w); lo = Math.min(lo, a); hi = Math.max(hi, b); for (const d of w.weekdays) for (let h = a; h < b; h++) g[d] |= 1 << h; }
  if (lo >= hi) { lo = 11; hi = 21; }
  const run = g.slice(), open = (d, h) => !hs || !!(run[d] >> h & 1) || (!!span[d] && h >= span[d][0] && h < span[d][1]);
  return { g, lo, hi, open };
};
// offer-grid-04: the running times with each one's own % (venue_deal rules[].discount), so times with different % stay apart
const ogLiveOf = (rules) => { const g = new Map();
  for (const r of rules || []) { if (r == null || !(r.weekday >= 0 && r.weekday <= 6)) continue; const m = { meal: r.meal || "dinner", start: String(r.start || "").slice(0, 5), end: String(r.end || "").slice(0, 5), tables: r.tables_per_slot || 1, run: Number.isInteger(r.discount) ? r.discount : null };
    const k = [m.meal, m.start, m.end, m.tables, m.run].join("|"); if (!g.has(k)) g.set(k, { ...m, weekdays: [] }); g.get(k).weekdays.push(+r.weekday); }
  return [...g.values()].map((m) => ({ ...m, weekdays: [...new Set(m.weekdays)].sort() })); };
// offer-grid-04: the times the grid makes, per day. (a) A running time whose cells are all still picked is kept exactly (minutes,
// meal, tables, its own %) and its cells are taken out. (b) A running time with any cell unpicked is dropped. (c) The picked cells
// left form runs, cut before 11:00 and 15:00; a run h1..h2 is h1:00 to h2:30, named by its start (before 10:30 breakfast, before
// 14:30 lunch, else dinner), with the most tables any running time has (else 10) and no % yet (run null). (d) The same window
// with the same % on several days is one time with those days.
const ogWins = (g, ms) => {
  const by = new Map(), most = ms.reduce((n, w) => Math.max(n, w.tables || 0), 0) || 10;
  const add = (d, w) => { const k = [w.meal, w.start, w.end, w.tables, w.run].join("|"); if (!by.has(k)) by.set(k, { ...w, weekdays: [] }); by.get(k).weekdays.push(d); };
  const bits = ([a, b]) => { let m = 0; for (let h = a; h < b; h++) m |= 1 << h; return m; };
  for (let d = 0; d < 7; d++) {
    let left = g[d];
    for (const w of ms) {
      if (!w.weekdays.includes(d)) continue;
      const m = bits(ogCover(w));
      if ((g[d] & m) === m) { add(d, { meal: w.meal, start: w.start, end: w.end, tables: w.tables, run: w.run ?? null }); left &= ~m; }
    }
    for (let h = 0; h < 24; h++) {
      if (!(left >> h & 1) || (h > 0 && left >> (h - 1) & 1)) continue;
      let t = h; while (t < 24 && left >> t & 1) t++;
      const cuts = [h, ...[11, 15].filter((c) => c > h && c < t), t];
      for (let i = 0; i + 1 < cuts.length; i++) add(d, { meal: ogMealAt(cuts[i] * 60), start: hhmm(cuts[i] * 60), end: hhmm((cuts[i + 1] - 1) * 60 + 30), tables: most, run: null });
    }
  }
  return [...by.values()].sort((x, y) => mins(x.start) - mins(y.start) || mins(x.end) - mins(y.end) || x.weekdays[0] - y.weekdays[0]);
};
// offer-grid-04: the meals quick_deal gets: every time with its % (pctOf(time)); the run marker is not sent
const ogMeals = (wins, pctOf) => wins.map((w) => ({ meal: w.meal, start: w.start, end: w.end, tables: w.tables, weekdays: w.weekdays, discount: pctOf(w) }));
// offer-grid-04: the fit flow's look (restaurants/fit/index.html at phone width), kept to these questions; closed hours dashed;
// .oc = a grid of smaller option buttons (a time's %, how many tables, the rest's %), as the fit flow's .sc
// offer-grid-04 (owner 24 Dec: "i want to make sure it is all in the same style as the other fields please"; LOCAL check run 13, D):
// the question 28px as the fit flow's phone .qh h1 (:is(h1,#_lk) lifts it over look.css's 36px h1); the page #FDFDFB as the fit
// flow's (over setup mode's white) while a question shows; .oc rows never leave one button alone (6 in a row, 7-8 in fours,
// 9-10 in fives, else fives); Back above Next, centred on the phone and at the left from 880px, as the fit flow's bar
// offer-grid-05 (run 14, picture f4): book.css's round close button `.x{width:42px}` reached the dashed closed-hour cells, so a day
// column with a closed hour could not shrink below 42px (uneven columns, a phone overflows). Day columns are minmax(0,1fr) and the
// dashed cells width:auto, as the set-up offer steps fix (02) did under the set-up bar only; now everywhere the grid shows. Same look otherwise.
const OG_CSS = ".dsw .ogq{font:17px/1.5 -apple-system,BlinkMacSystemFont,\"SF Pro Text\",\"Helvetica Neue\",Arial,sans-serif;color:#111;padding-top:8px}"
  + "body:has(.dsw .ogq),body:has(.dsw .ogq) :is(main#app,main>.col,.owner-shell,.pt-app){background:#FDFDFB!important}"
  + ".dsw .ogq h1{font-family:-apple-system,BlinkMacSystemFont,'SF Pro Display',sans-serif;font-stretch:75%;font-weight:800;text-transform:uppercase;font-size:28px;line-height:1;letter-spacing:-.01em;margin:16px 0 6px;color:#111}.dsw .ogq h1:is(h1,#_lk){font-size:28px!important;line-height:1!important}"
  + ".dsw .ogq .s{color:#6b6b6b;font-size:15px;line-height:1.35;font-weight:400;letter-spacing:-.012em;margin:0}"
  + ".dsw .ogq .qg{display:grid;grid-template-columns:44px repeat(7,minmax(0,1fr));gap:3px;margin-top:14px;touch-action:none;user-select:none;-webkit-user-select:none}"
  + ".dsw .ogq .qg b{font-size:12px;font-weight:600;text-align:center;color:#6b6b6b;padding:2px 0}"
  + ".dsw .ogq .qg i{font-style:normal;font-size:11.5px;color:#6b6b6b;text-align:right;padding-right:6px;line-height:24px;white-space:nowrap}"
  + ".dsw .ogq .qg button{height:24px;border:0;border-radius:6px;background:#efefef;padding:0;margin:0;cursor:pointer}"
  + ".dsw .ogq .qg button[aria-pressed=true]{background:#111}"
  + ".dsw .ogq .qg .x{width:auto;min-width:0;display:block;height:24px;border-radius:6px;box-sizing:border-box;border:1px dashed #cfcfcf;background:transparent}"
  + ".dsw .ogq .qx{font-size:14.5px;color:#6b6b6b;margin:8px 0 0}"
  + ".dsw .ogq .o{display:block;width:100%;box-sizing:border-box;text-align:left;font:inherit;font-weight:600;background:#fff;color:#111;border:1px solid #111;border-radius:8px;padding:16px 20px;margin-top:12px;cursor:pointer;transition:transform .16s cubic-bezier(.22,1,.36,1),box-shadow .16s}"
  + ".dsw .ogq .o:hover{box-shadow:0 2px 0 #111}.dsw .ogq .o:active{transform:scale(.98)}"
  + ".dsw .ogq .o.m[aria-pressed=true]{background:#111;color:#fff}"
  + ".dsw .ogq .o.m[disabled]{opacity:.4;cursor:default;box-shadow:none;transform:none}"
  + ".dsw .ogq .ow{margin-top:22px}.dsw .ogq .ow>b{display:block;font-weight:600}"
  + ".dsw .ogq .oc{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin-top:12px}.dsw .ogq .oc .o{margin:0;padding:14px 0;text-align:center}"
  + ".dsw .ogq .oc:has(>.o:nth-child(6):last-child){grid-template-columns:repeat(6,minmax(0,1fr))}"
  + ".dsw .ogq .oc:has(>.o:nth-child(7):last-child),.dsw .ogq .oc:has(>.o:nth-child(8):last-child){grid-template-columns:repeat(4,minmax(0,1fr))}"
  + ".dsw .ogq .ql{margin-top:20px}"
  + ".dsw .ogq .o.qnx{text-align:center;background:#111;color:#fff;border:0;letter-spacing:.01em;box-shadow:0 1px 2px rgba(0,0,0,.2)}"
  + ".dsw .ogq .o.qnx:hover{background:#2a2a2a}.dsw .ogq .o.qnx[disabled]{opacity:.4!important;cursor:default}"
  + ".dsw .ogq .k{font:inherit;color:#111;background:none;border:0;text-decoration:underline;cursor:pointer;display:block;padding:6px 12px;margin:16px auto 6px}"
  + ".dsw .ogq .k+.o.qnx{margin-top:0}"
  + "@keyframes oglift{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}"
  + ".dsw .ogq .qh>*,.dsw .ogq .qa>*{animation:oglift .34s cubic-bezier(.22,1,.36,1) both}.dsw .ogq .qh>*{animation-delay:.2s}.dsw .ogq .qh>*:nth-child(2){animation-delay:.24s}"
  + "@media(prefers-reduced-motion:reduce){.dsw .ogq .qh>*,.dsw .ogq .qa>*{animation:none}}"
  + "@media(min-width:880px){.dsw .ogq .k{margin:16px 0 8px;padding:6px 0}}"
  + "@media(min-width:900px){.dsw .ogq .qg{gap:4px}.dsw .ogq .qg button,.dsw .ogq .qg .x{height:28px}.dsw .ogq .qg i{line-height:28px}}";
// The quiet times to tap, as quick_deal windows (first and last booking). One per meal per day.
const CHIPS = [
  { id: "breakfast", title: i18n.phrase("Breakfast", false), meal: "breakfast", start: "08:00", end: "10:00" },
  { id: "early-lunch", title: i18n.phrase("Early lunch", false), meal: "lunch", start: "11:30", end: "12:00" },
  { id: "afternoon", title: i18n.phrase("Mid-afternoon", false), meal: "lunch", start: "14:30", end: "15:30" },
  { id: "early-dinner", title: i18n.phrase("Early dinner", false), meal: "dinner", start: "17:00", end: "18:30" },
  { id: "late", title: i18n.phrase("Late", false), meal: "dinner", start: "21:00", end: "22:00" },
];
// first-incentive-web-02 (owner 7 Dec 2026): "When do you usually have empty tables?" days null = every day the place is open.
const PRESETS = [
  { id: "wk-lunch", title: i18n.phrase("Weekday lunch", false), meal: "lunch", start: "11:30", end: "13:30", days: [1, 2, 3, 4, 5] },
  { id: "wk-aft", title: i18n.phrase("Weekday afternoon", false), meal: "lunch", start: "14:30", end: "16:30", days: [1, 2, 3, 4, 5] },
  { id: "early-eve", title: i18n.phrase("Early evening", false), meal: "dinner", start: "17:00", end: "18:30", days: null },
  { id: "late-eve", title: i18n.phrase("Late evening", false), meal: "dinner", start: "21:00", end: "22:00", days: null },
];
const mealAt = (start) => (mins(start) < 660 ? "breakfast" : mins(start) < 960 ? "lunch" : "dinner");
// the server takes two times of one meal on a day when they don't overlap or touch (0249)
const meet = (a, b) => a.meal === b.meal && mins(a.start) <= mins(b.end) && mins(b.start) <= mins(a.end);
const SVG = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  same: SVG('<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  per_day: SVG('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'),
  pos: SVG('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  upload: SVG('<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>'),
  clock: SVG('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  link: SVG('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
  photo: SVG('<rect x="3.5" y="5" width="17" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m20.5 15-4.5-4.5L7 19.5"/>'),
  type: SVG('<path d="M5 6h14M12 6v13M9 19h6"/>'),
  back: SVG('<path d="M15 5 8 12l7 7"/>'),
  close: SVG('<path d="M6 6l12 12M18 6 6 18"/>'),
  plus: SVG('<path d="M12 5v14M5 12h14"/>'),   // first-incentive-web-02
  tick: SVG('<path d="m5 12.5 4.5 4.5L19 7.5" stroke-width="2.4"/>'),
};
const POS_HELP = [["Toast", i18n.phrase("Reports › Sales › Sales by time of day, or Orders › Export", false)], ["Square", i18n.phrase("Reports › Sales trends › by hour, or Transactions › Export", false)],
  ["Clover", i18n.phrase("Reports › Sales › Hourly sales", false)], ["Lightspeed", i18n.phrase("Reports › Sales by hour", false)]];
const REQ = { drink: { label: "Drink", per_person: 1, counts_as: ["Soft drinks", "Juice", "Beer", "Wine", "Cocktails", "Coffee & tea"], excludes: ["Tap water"] },
  side: { label: "Side", per_person: 1, counts_as: ["Sides"], excludes: [] },
  starter: { label: "Starter", per_person: 1, counts_as: [], excludes: [] }, dessert: { label: "Dessert", per_person: 1, counts_as: [], excludes: [] } };

// resto-preview-25: a POS export (CSV) read in the page: the order-time column (or a date and a time column) and, if there is
// one, the sales column, into sales per weekday (0 = Sunday) and hour, averaged over the days seen. null when it can't tell.
function csvRows(text) {
  const first = text.slice(0, text.indexOf("\n") >>> 0 || 2000), sep = [",", ";", "\t"].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; continue; }
    if (ch === '"') q = true; else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const ampm = (h, s) => { const p = String(s || "").toLowerCase().replace(/\./g, ""); return p === "pm" && h < 12 ? h + 12 : p === "am" && h === 12 ? 0 : h; };
const yr = (y) => (+y < 100 ? 2000 + +y : +y);
function csvDate(v) {
  const s = String(v || "").trim(); let m;
  if ((m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/))) return { y: +m[1], m: +m[2], d: +m[3], rest: s.slice(m.index + m[0].length) };
  if ((m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/))) return { y: yr(m[3]), m: +m[1], d: +m[2], rest: s.slice(m.index + m[0].length) };
  if ((m = s.match(/([A-Za-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})/)) && MON[m[1].toLowerCase()]) return { y: +m[3], m: MON[m[1].toLowerCase()], d: +m[2], rest: s.slice(m.index + m[0].length) };
  return null;
}
function csvTime(v) {
  const m = String(v || "").match(/(?:^|[\sT,]|at )(\d{1,2}):(\d{2})(?::\d{2})?(?:\.\d+)?\s*([ap]\.?m\.?)?/i);
  if (!m) return null;
  const h = ampm(+m[1], m[3]);
  return h >= 0 && h < 24 ? h : null;
}
const csvNum = (v) => { const n = parseFloat(String(v || "").replace(/[$,\s]/g, "").replace(/^\((.*)\)$/, "-$1")); return Number.isFinite(n) ? n : null; };
function csvHourly(text) {
  const rows = csvRows(String(text || "").replace(/^\uFEFF/, "")).filter((r) => r.some((c) => c.trim()));
  if (rows.length < 6) return null;
  let hi = rows.slice(0, 15).findIndex((r) => r.some((c) => /date|time|opened|created|closed|placed/i.test(c)));
  if (hi < 0) hi = 0;
  const head = rows[hi].map((c) => c.trim().toLowerCase()), body = rows.slice(hi + 1), sample = body.slice(0, 300);
  const share = (j, f) => sample.filter((r) => f(r[j])).length / Math.max(1, sample.length);
  const both = (v) => { const d = csvDate(v); return d && csvTime(" " + d.rest) != null; };
  let dt = head.findIndex((_, j) => share(j, both) > 0.6), dc = -1, tc = -1;
  if (dt < 0) {
    dc = head.findIndex((_, j) => share(j, (v) => !!csvDate(v)) > 0.6);
    tc = head.findIndex((h, j) => j !== dc && share(j, (v) => csvTime(" " + v) != null && !csvDate(v)) > 0.6);
    if (dc < 0 || tc < 0) return null;
  }
  const amt = head.findIndex((h, j) => /net sales|gross sales|total|amount|sales/.test(h) && share(j, (v) => csvNum(v) != null) > 0.6);
  const sum = Array.from({ length: 7 }, () => new Array(24).fill(0)), days = Array.from({ length: 7 }, () => new Set()), all = new Set();
  let n = 0;
  for (const r of body) {
    const d = csvDate(dt >= 0 ? r[dt] : r[dc]), h = d ? csvTime(" " + (dt >= 0 ? d.rest : r[tc])) : null;
    if (!d || h == null) continue;
    const wd = new Date(d.y, d.m - 1, d.d).getDay(), key = `${d.y}-${d.m}-${d.d}`;
    if (!Number.isFinite(wd)) continue;
    sum[wd][h] += amt >= 0 ? Math.max(0, csvNum(r[amt]) || 0) : 1; days[wd].add(key); all.add(key); n++;
  }
  if (n < 20) return null;
  return { hourly: sum.map((row, i) => row.map((v) => v / Math.max(1, days[i].size))), n, days: all.size };
}
const mins = (t) => { const [h, m] = String(t).split(":").map(Number); return h * 60 + (m || 0); };
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const winLabel = (w) => `${time12(w.start)}–${time12(w.end)}`;
const usd = (n, cents) => i18n.money(cents ? Math.round(n*100) : Math.round(n)*100, "USD", !cents);
function dayList(days) {
  if (!days.length) return i18n.phrase("No days yet", false);
  if (days.length === 7) return i18n.phrase("Every day", false);
  const m = days.map((d) => (d === 0 ? 7 : d)).sort((a, b) => a - b);
  if (m.length >= 3 && m[m.length - 1] - m[0] === m.length - 1) return `${SHORT[m[0] % 7]}–${SHORT[m[m.length - 1] % 7]}`;
  return m.map((d) => SHORT[d % 7]).join(", ");
}

// od170-web-tick-02 (owner 7 Dec 2026, od-170; server 0743): the same tick as the Incentive tab (od170-web-tick-01), on the
// review step. Shown only when venue_deal has the deal's own booking link AND the tables_held key.
const dsHeldShown = (vd) => !!(vd && String(vd.reservation_url || "").trim() && "tables_held" in vd);
const dsHeldHtml = (on) => ("<div class=\"crd\" id=\"ds-th-card\"><label class=\"check\" for=\"ds-th-on\"><input type=\"checkbox\" id=\"ds-th-on\" " + `${on ? "checked" : ""}` + "><span><b>" + i18n.phrase("I keep my Early Bird tables free", true) + "</b></span></label>\n    " + `${on ? "" : ("<p class=\"small\"><span class=\"warn\">" + i18n.phrase("Guests can't book you in Early Bird until this is on.", true) + "</span></p>")}` + "\n    <p class=\"sub small\">" + i18n.phrase("Guests book with Early Bird. Keep your Early Bird tables free on your own booking site.", true) + "</p>" + `${on ? "" : ("<div class=\"pills\"><button type=\"button\" class=\"btn sm\" id=\"ds-th-turn\" style=\"width:auto\">" + i18n.phrase("Turn it on", true) + "</button></div>")}` + "<div id=\"ds-th-msg\"></div></div>");   // first-incentive-web-02: Turn it on

const CSS_HREF = "/assets/css/listing.css?v=20261220bls1";

export default async function dealSetup(venueId, q, h) {
  const { upload, note, errText, back } = h;
  if (!document.getElementById("css-listing")) { const l = document.createElement("link"); l.id = "css-listing"; l.rel = "stylesheet"; l.href = CSS_HREF; document.head.appendChild(l); }
  setTitle(i18n.phrase("Set your offer", false));
  const show = (inner) => EB.showPage(`<div class="biz"><div class="dsw">${inner}</div></div>`, { wash: false, size: "bizwide ds-owner" });
  show(`<p class="busy">${i18n.ui("Loading…")}</p>`);
  let data, ls;
  let thVd = null;   // od170-web-tick-02: venue_deal for the tick; a failed call = no tick
  let prof = null;   // first-incentive-web-02: venue_profile for the guest card's photo; a failed call = the initial
  let cfgNow = null;   // biz-card-rule-01: the server's config; the arrive line shows only while its arrival switch is on
  try { [data, ls, thVd, prof, cfgNow] = await Promise.all([rpc("deal_setup", { p_venue: venueId }), rpc("listing_status", { p_venue: venueId }), rpc("venue_deal", { p_venue: venueId }).catch(() => null), rpc("venue_profile", { p_venue: venueId }).catch(() => null), (window.EB_EARLY?.config || rpc("config")).catch(() => null)]); }
  catch (e) { return show(`${back(`#/biz/v/${venueId}`, i18n.phrase("Your listing", false))}${note(errText(e))}`); }
  if (!document.querySelector('link[href^="/assets/css/find.css?v=20261220bls1"]')) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/assets/css/find.css?v=20261220bls1"; l.dataset.ensure = l.getAttribute("href"); document.head.appendChild(l); }   // first-incentive-web-02: the guest card

  const displayDish = it => {
    const p = menuPrice(it, menuContext(data));
    return p ? i18n.money(p.minor,p.currency) : i18n.ui("No price found");
  };
  const reviewRow = (it, si, ii) => {
    const ctx = menuContext(data);
    const value = it.correction ?? editablePrice(it, ctx);
    const raw = it.price_raw ? `<small><bdi>${esc(it.price_raw)}</bdi></small>` : "";
    return `<div class="dish">
      <input type="checkbox" class="mi" id="mi-${si}-${ii}" data-s="${si}" data-i="${ii}" ${it.selected !== false ? "checked" : ""}>
      <label class="nm" for="mi-${si}-${ii}"><bdi>${esc(it.name)}</bdi> ${raw}</label>
      ${ctx.currency ? `<label><bdi>${esc(ctx.currency)}</bdi>
        <input class="mi-price" data-s="${si}" data-i="${ii}" dir="ltr" inputmode="decimal" style="width:8em;max-width:32vw"
          aria-label="${i18n.ui("Price")} · ${esc(it.name)}" placeholder="${i18n.ui("Check the price")}" value="${esc(value)}"></label>`
        : `<span>${i18n.ui("Check the price")}</span>`}
    </div>`;
  };
  const S = { plan: { ...(data.plan || {}) }, rec: null, step: Math.min(Math.max(q?.step != null && q.step !== "" && !isNaN(+q.step) ? +q.step : data.plan?.step || 0, 0), STEPS - 1), sub: null, menu: null, msg: "", busy: "" };
  const approved = ls.status === "approved";
  // like-app-05: the web sign-up's first offer (?first=1): only the offer on "Check your offer" (no quiet times, no hours
  // edit); Save and Skip go on to "Confirm it's you"
  const first = q?.first === "1";
  // owner-web-offer-simple-02 (owner 23 Dec: one offer screen for every restaurant): a live restaurant changes one of its
  // times (?edit=N) or adds one (?add=1) on "Check your offer"; the save keeps its other times. The times are the running ones.
  const liveMeals = (rulesToMeals(thVd?.rules).length ? rulesToMeals(thVd?.rules) : ls.setup?.meals || []).map((m) => ({ meal: m.meal || "dinner", start: String(m.start || "17:00").slice(0, 5), end: String(m.end || "18:30").slice(0, 5), weekdays: [...(m.weekdays || [])].sort(), tables: m.tables || 2 }));
  const editIdx = approved && q?.edit != null && q.edit !== "" && liveMeals[+q.edit] ? +q.edit : null, oneEdit = approved && (editIdx != null || q?.add === "1" || q?.edit != null);
  // offer-grid-04 (owner 24 Dec): a live restaurant's Add a time / Change open the fit flow's hours grid, then its offer
  // questions; Change your offer (?offer=1) the offer questions alone. Not approved = as before.
  const pctEdit = approved && !oneEdit && q?.offer === "1";
  if (!(q?.wait === "1" && S.step === 3) && S.step >= 3 && S.step <= 6) S.step =   /* review-steps-01: ?step=3&wait=1 keeps the menu import */ (S.plan.windows || []).length ? 7 : 2;   // incentive-simple-01: old screens are gone
  const hoursKnown = Object.keys(data.hours || {}).length > 0;   // first-incentive-web-02: the question first; days only with no hours
  if (S.step < 2) S.step = hoursKnown ? 2 : 1;
  if (!approved && !(S.plan.windows || []).length && !Array.isArray(S.plan.required_items)) S.plan.required_items = [];   // nothing extra to order to start, as on iPhone
  // reverse-happy-hour: the percent and what it comes off (saved in the plan; the server's own values first)
  const pct = () => S.plan.discount ?? (pctChoices(ls).includes(ls.discount) ? ls.discount : 50);
  const scope = () => "bill";   // food-and-drink-web-01: always food and drink
  const hoursOf = (d) => { const x = (S.plan.hours || {})[d] || data.hours[d]; if (!x) return [660, 1320]; const o = mins(x[0]); let c = mins(x[1]); if (c <= o) c = 1439; return [o, c]; };
  // hours-web-01 (owner 17 Dec): no hours saved yet, but Google Maps had them when the restaurant was added (onboarding.js):
  // "Which days are you open?" starts on them; Next saves them as the opening hours (od-137, as a change made here does).
  const gHours = (() => { try { return JSON.parse(sessionStorage.getItem(`eb.gh.${venueId}`) || "null"); } catch { return null; } })();
  // resto-preview-26 (owner 18 Dec: "Please fix the hours"): one list of opening hours for "Your hours" and the quiet grid. Day by
  // day: a time changed here by hand, else the saved hours with a break (owner_hours, editors only), else Google's hours (both
  // spans), else the listing's one span (deal_setup merges a break into one span and cuts a close after midnight to 23:59).
  const gPairs = {};
  if (Array.isArray(gHours)) gHours.forEach((x) => { if (x && x.d >= 0 && x.d <= 6 && /^\d\d:\d\d$/.test(x.o || "") && /^\d\d:\d\d$/.test(x.c || "") && x.o !== x.c && (gPairs[x.d] ||= []).length < 2) gPairs[x.d].push([x.o, x.c]); });
  // venue-setup-more-02: the quiet-times grid starts with the hours saved before, so saving again never wipes them
  rpc("onboarding_state", { p_venue: venueId }).then((st) => { const cells = st?.sections?.quiet?.data?.cells; if (!Array.isArray(cells) || S.qg?.size) return;
    S.qg = new Set(cells.filter((x) => x && x.kind === "quiet" && +x.d >= 1 && +x.d <= 7 && +x.h >= 0 && +x.h < 24).map((x) => +x.d * 24 + +x.h));
    if (!S.quietSaved) { const q = st?.sections?.quiet?.data, n = S.qg.size;   // and Check your offer says they are saved, not "Optional"
      S.quietSaved = q?.source === "varies" ? i18n.phrase("Changes week to week", false) : n ? i18n.phrase("%@ quiet hour%@ saved", false, `${n}`, `${n === 1 ? "" : "s"}`) : ""; }
    // setup-offer-steps-02: they fill the empty grid before approval (naQuiet)
    if (naQuiet()) return;
    if (!S.busy && (S.step === QUIET || S.step === CHECK)) draw(); }).catch(() => {});
  // setup-offer-steps-02: the hours grid before approval redraws with them too (its closed hours)
  rpc("owner_hours", { p_venue: venueId }).then((r) => { if (r?.hours && Object.keys(r.hours).length) { S.ownerPairs = r.hours; if (!S.busy && (S.step === CHECK || S.step === QUIET || (S.og?.na && S.step === "og-grid"))) draw(); } }).catch(() => { /* not an editor yet (a claim), or an older server */ });
  if (!hoursKnown && !S.plan.hours && !S.plan.open_days && Array.isArray(gHours) && gHours.length) {
    const h = {};
    gHours.forEach((x) => { if (x && x.d >= 0 && x.d <= 6 && /^\d\d:\d\d$/.test(x.o || "") && /^\d\d:\d\d$/.test(x.c || "") && !h[x.d]) h[x.d] = [x.o, x.c]; });
    if (Object.keys(h).length) {
      S.plan.hours = h; S.plan.open_days = Object.keys(h).map(Number).sort((a, b) => a - b);
      S.hoursDirty = true; S.hoursDays = new Set(S.plan.open_days); S.fromGoogle = true;
    }
  }
  if (!S.plan.open_days) S.plan.open_days = Object.keys(data.hours || {}).length ? Object.keys(data.hours).map(Number).sort() : [0, 1, 2, 3, 4, 5, 6];
  const open = () => [...S.plan.open_days].sort((a, b) => a - b);
  const windows = () => (S.plan.windows || []).map((w) => ({ ...w, weekdays: w.weekdays.filter((d) => open().includes(d)) })).filter((w) => w.weekdays.length);
  const dealDishes = () => (data.dishes || []).filter((d) => d.kind === "main" || d.kind === "starter");
  const option = () => S.rec?.options.find((o) => o.key === (S.plan.option || "balanced"));
  // the older single required_item takes drink | starter | dessert | none; a side counts as a starter there (as 0275 does)
  const legacyItem = (k) => (!k ? "none" : k === "side" ? "starter" : k);
  const items2 = () => Array.isArray(S.plan.required_items) ? S.plan.required_items
    : S.plan.required_item === "none" ? [] : [S.plan.required_item || "drink"];   // older plans had one required_item
  const items = () => [];   // offer-only (0265): no deal menu, the 50% covers the food menu
  const tables = () => Math.min(5, S.plan.tables ?? option()?.tables ?? 4);   // up to 5 a time (0265)
  // staff (0211): count and wage, sent to the server
  const staffN = () => S.plan.staff_count ?? S.rec?.staff?.count ?? 3;
  const wage = () => S.plan.staff_wage ?? S.rec?.staff?.wage ?? 20;
  // 0504 (coordinator, 30 Nov): "Don't show a break-even or staff-cost warning to the owner at all" (step 6, step 7 and the
  // review); the server keeps break_even_tables as a number only.
  const signed = (v) => `<span class="nw">${v < 0 ? "−" : "+"}${usd(Math.abs(v))}</span>`;
  const fits = (c, d) => { const [o, cl] = hoursOf(d); return mins(c.start) >= o && mins(c.end) <= cl - 30; };

  // od-137 (0694): hours changed on "Which days are you open?" also become the restaurant's opening hours (the guest page).
  // Only the days whose times the owner changed here are rewritten; the others keep their saved hours (a break included). Older server: the setup keeps its own hours, as before.
  const saveHours = async () => {
    if (!S.hoursDirty) return;
    try {
      const cur = (await rpc("owner_hours", { p_venue: venueId }))?.hours || {}, out = {};
      open().forEach((d) => { const mine = S.hoursDays?.has(+d) ? (S.plan.hours || {})[d] : null; out[d] = mine ? (gPairs[d]?.length === 2 && gPairs[d][0][0] === mine[0] && gPairs[d][0][1] === mine[1] ? gPairs[d] : [[mine[0], mine[1]]]) : cur[d]?.length ? cur[d] : data.hours?.[d] ? [[data.hours[d][0], data.hours[d][1]]] : [["11:00", "22:00"]]; });
      if (Object.keys(out).length) { const r = await rpc("owner_set_hours", { p_venue: venueId, p_hours: out }); if (r?.hours) S.ownerPairs = r.hours; }   // resto-preview-26
      S.hoursDirty = false;
      try { sessionStorage.removeItem(`eb.gh.${venueId}`); } catch { /* private browser */ }   // hours-web-01
    } catch (e) { /* older server */ }
  };
  const save = async () => { S.plan.step = S.step; try { data = await rpc("save_deal_setup", { p_venue: venueId, p_plan: clean(S.plan) }); } catch (e) { S.msg = errText(e); } await saveHours(); };
  // deal_items is sent only as an array: a null ("no list, the 50% covers the whole menu") is refused by save_deal_setup (bad_plan: deal_items), so it is left out.
  const clean = ({ deal_items, ...p }) => ({ ...p, ...(Array.isArray(deal_items) ? { deal_items } : {}), windows: p.windows?.map(({ share, ...w }) => w) });
  const loadRec = async () => {
    try { S.rec = await rpc("deal_recommendation", { p_venue: venueId, p_overrides: clean({ windows: windows().length ? windows() : undefined, open_days: open(), food_cost_pct: S.plan.food_cost_pct, required_item: legacyItem(items2()[0]), required_items: items2(), staff_count: S.plan.staff_count, staff_wage: S.plan.staff_wage }) }); }
    catch (e) { S.msg = errText(e); }
  };
  const next = async () => { S.msg = ""; await save(); S.step = Math.min(STEPS - 1, S.step + 1); S.sub = null; if (S.step >= 5) await loadRec(); draw(); };
  const fn = async (body) => {
    const token = await Auth.token();
    const res = await fetch(`${CFG.functionsUrl || CFG.url + "/functions/v1"}/deal-setup`, { method: "POST", headers: { apikey: CFG.key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new EB.ApiError(j.error || "server_error", j.error || i18n.phrase("That didn't work. Try again.", false), res.status);
    return j;
  };
  const addFile = async (file, kind) => {
    // Recheck when the picker returns. A stale input must not start an upload.
    if (["menu", "costs", "invoice"].includes(kind) && S.aiOk !== true) {
      throw new Error(aiErr({ reason: "ai_consent_required" }, READ_FAIL));
    }
    if (file.size > 15 * 1024 * 1024) throw new Error(i18n.phrase("That file is over 15 MB.", false));
    const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5);
    const path = `venues/${venueId}/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const type = file.type || (ext === "pdf" ? "application/pdf" : ext === "csv" ? "text/csv" : ext === "xlsx" ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "application/octet-stream");
    await upload("deal-setup", path, new Blob([file], { type }));
    return (await rpc("add_setup_file", { p_venue: venueId, p_kind: kind, p_path: path, p_file_name: file.name.slice(0, 120), p_mime: type })).id;
  };
  const busy = async (text, work) => { S.busy = text; draw(); try { await work(); } catch (e) { S.msg = e instanceof EB.ApiError ? errText(e) : e.message; S.err = e instanceof EB.ApiError ? e : null; } S.busy = ""; draw(); };   // first-incentive-web-02: S.err for the step button
  // H-B-web-10: a menu read (photo or link). Any failure leaves a plain line and a "Type it instead" button; a network or
  // server failure ("Failed to fetch", a 5xx, an upload that didn't go) becomes READ_FAIL, never the raw browser text.
  // The server's own refusals (aiErr, "not a menu"…) and the 15 MB check keep their words.
  const readMenu = (work) => busy(i18n.phrase("Reading your menu…", false), async () => {
    S.readFail = false;
    try { await work(); }
    catch (e) { S.readFail = true; throw e instanceof EB.ApiError || e instanceof TypeError || !e?.message ? new Error(READ_FAIL) : e; }
  });
  const failBox = () => (S.readFail && S.msg ? ("<div class=\"msg info\" role=\"alert\">" + `${esc(S.msg)}` + "<div class=\"pills\"><button type=\"button\" class=\"pill\" id=\"ds-typeit\">" + i18n.phrase("Type it instead", true) + "</button></div></div>") : "");

  function preview() {
    if (S.step === 0) return "";
    // hours-web-01 (owner 17 Dec, after Skip: "it says 50% off food and drink every day. I don't think that that's correct"):
    // the line says only what was chosen. The percent once picked (or on the review, where it's picked); the days once
    // their hours are known or they set them. Nothing chosen yet = no line.
    const pctOn = S.plan.discount != null || S.step >= 7, daysOn = hoursKnown || S.fromGoogle || S.hoursDirty || S.step >= 2;
    const bits = daysOn ? [dayList(open())] : [], ws = windows();
    if (ws.length) bits.push(ws.slice(0, 2).map(winLabel).join(" & ") + (ws.length > 2 ? ` +${ws.length - 2}` : ""));
    if (S.step >= 6) bits.push(i18n.phrase("%@ tables", false, `${tables()}`));
    if (!pctOn && !bits.length) return "";
    return `<p class="prev">${pctOn ? `<b>${pct()}% ${esc(scopeWords(scope()))}</b>` : ""}${esc(bits.join(" · "))}</p>`;
  }
  // ai-menu-read-01 = B (owner, 30 Nov 2026): a menu, menu page or cost file is read by AI only with the restaurant's
  // permission, given on this screen before anything is sent (S.aiOk; the server refuses without ai_ok: true).
  // If they don't allow it, they do it themselves (owner, 30 Nov: "if they say no they need to do it themselves"): a plain
  // line and the way to type the menu / enter costs right there, no dead end.
  const aiLine = (what) => ("<label class=\"aiok\"><input type=\"checkbox\" id=\"ds-aiok\" aria-label=\"" + i18n.phrase("Allow: read it with AI", true) + "\" " + `${S.aiOk ? "checked" : ""}` + "><span><b>" + i18n.phrase("Allow: read it with AI.", true) + "</b> " + i18n.phrase("We send %@ to Anthropic, our AI provider, to read %@. You check everything before it's used.", true, `${i18n.ui(what)}`, `${what === "your cost sheet or invoices" ? i18n.phrase("dish costs", true) : i18n.phrase("the dishes and prices", true)}`) + "</span></label>");
  const aiErr = (r, fallback) => r.reason === "ai_consent_required" ? i18n.phrase("Tick “Allow” first, so we can read it with AI.", false) : r.reason === "human_or_on_device_only" ? i18n.phrase("Reading files and links isn't available right now. Type your menu here, or use the Early Bird app.", false) : fallback;
  const big = (id, icon, title, detail, on) => `<button type="button" class="big" data-a="${id}" aria-label="${esc(title)}${detail ? `. ${esc(detail)}` : ""}" ${on !== undefined ? `aria-pressed="${!!on}"` : ""}><span class="ic">${IC[icon] || icon}</span><span><b>${esc(title)}</b>${detail ? `<small>${esc(detail)}</small>` : ""}</span>${on !== undefined ? `<span class="dtk">${IC.tick}</span>` : ""}</button>`;
  const foot = (primary, later, enabled = true) => `<div class="foot">${preview()}${S.msg && !S.readFail ? (S.err && S.msg === errText(S.err) ? errNote(S.err, venueId) : note(S.msg)) : ""}
    ${primary ? `<button class="btn" type="button" id="ds-go" ${enabled ? "" : "disabled"}>${esc(primary)}</button>` : ""}${later ? `<button class="later" type="button" id="ds-later">${esc(later)}</button>` : ""}</div>`;

  function body() {
    if (S.busy) return `<p class="busy">${esc(S.busy)}</p>`;
    switch (S.step) {
      case CHECK: return checkBody();   // like-app-01
      case QUIET: return quietGridBody();   // quiet01
      case 0: return pickBody();   // incentive-simple-01
      case 1: return ("<h1 class=\"q\">" + i18n.phrase("Which days are you open?", true) + "</h1><p class=\"sub\">" + i18n.phrase("%@ a day to turn it on or off. %@", true, `${TAP}`, `${Object.keys(data.hours || {}).length ? i18n.phrase("Hours are from your listing. Change them here if they're wrong. Guests see these hours too.", true) : S.fromGoogle ? i18n.phrase("Hours are from Google Maps. Change them here if they're wrong. Guests see these hours too.", true) : i18n.phrase("We don't have your hours yet. Pick when you open and close each day below.", true)}`) + "</p>\n        <div class=\"days\" role=\"group\" aria-label=\"" + i18n.phrase("Open days", true) + "\">" + `${SHORT.map((d, k) => `<button type="button" class="dchip" data-day="${k}" aria-pressed="${open().includes(k)}" aria-label="${DAYS[k]}">${d[0]}</button>`).join("")}` + "</div>\n        <div class=\"crd hrs\">" + `${DAYS.map((d, k) => { const on = open().includes(k), [o, c] = hoursOf(k); return `<div class="kv"><span>${d}</span><span>${on ? ("<select class=\"hr\" data-day=\"" + `${k}` + "\" data-w=\"0\" aria-label=\"" + i18n.phrase("%@ opens", true, `${d}`) + "\">" + `${opts(o, 300, 840)}` + "</select>–<select class=\"hr\" data-day=\"" + `${k}` + "\" data-w=\"1\" aria-label=\"" + i18n.phrase("%@ closes", true, `${d}`) + "\">" + `${opts(c, o + 60, 1410)}` + "</select>") : `<span class="closed">${i18n.ui("Closed")}</span>`}</span></div>`; }).join("")}` + "</div>\n        " + `${S.ret === CHECK ? foot(i18n.phrase("Use these hours", false), i18n.phrase("Back", false), open().length > 0) : foot(i18n.phrase("Next", false), i18n.phrase("Skip for now", false), open().length > 0)}`);
      case 2: return quietBody();
      case 3: return menuBody();
      case 4: return costBody();
      case 5: return staffBody();
      case 6: return recBody();
      default: return reviewBody();
    }
  }
  const opts = (sel, lo, hi) => { let s = ""; for (let m = lo; m <= hi; m += 30) s += `<option value="${m}" ${m === sel ? "selected" : ""}>${time12(hhmm(m))}</option>`; return s; };

  // offer-grid-04: the running offer's % and guests per table, as "Check your offer" opened them for a live restaurant
  const d0 = thVd?.discount ?? ls.setup?.discount ?? ls.discount, live0 = { pct: pctChoices(ls).includes(d0) ? d0 : 40, party: ls.setup?.max_party || 8 };
  // offer-grid-04 (coordinator 24 Dec, LOCAL check): a live offer is saved with its own conditions and requirements, or the server
  // asks for the fair-offer promise again (pledge_required) though nothing changed. Conditions: the deal's own (venue_deal.conditions,
  // what the server compares), else the kept setup's (listing_status.setup), else the standard ones. Requirements: the kept setup's.
  const liveWords = () => ({ requirements: ls.setup?.requirements || [], conditions: Array.isArray(thVd?.conditions) && thVd.conditions.length ? thVd.conditions
    : Array.isArray(ls.setup?.conditions) && ls.setup.conditions.length ? ls.setup.conditions : CONDITIONS });
  // offer-grid-04: the whole list of times goes to quick_deal (moved here from wireCheck)
  // offer-grid-04: the live offer's own words (liveWords) and the first-tables tier (c.more) go with the times
  const saveTimes = async (meals, c) => {
    const used = new Set(meals.flatMap((m) => m.weekdays));
    const setup = { meals, closed_days: [0, 1, 2, 3, 4, 5, 6].filter((d) => !used.has(d)), ...liveWords(), discount: c.pct, max_party: c.party, ...(c.more || {}) };
    await withTerms(venueId, async () => {
      try { return await rpc("quick_deal", { p_venue: venueId, p_setup: setup }); }
      catch (e) { if (!/not_allowed|max_party/.test(String(e?.message || e?.code || e))) throw e; const { max_party, ...rest } = setup; return rpc("quick_deal", { p_venue: venueId, p_setup: rest }); }
    });
    toast(i18n.phrase("Offer saved.", false));
    navigate(`#/biz/v/${venueId}?tab=deals`);
  };
  // offer-grid-04 (owner 24 Dec): Add a time / Change open the fit flow's hours grid, then "Same offer for all your times?" (skipped
  // with one time), then one offer or an offer for each time, then "First tables get more?", then Save: one quick_deal with the
  // times, each time's %, the highest % on top and the first-tables tier. Change your offer (?offer=1) starts at the same/different
  // question with the running times. Cancel saves nothing.
  const GRID = "og-grid", MODEQ = "og-mode", OFFQ = "og-offer", WINQ = "og-wins", TIERQ = "og-tier", OG_STEPS = [GRID, MODEQ, OFFQ, WINQ, TIERQ];
  // setup-offer-steps-02: not approved yet = the offer saved in the set-up (naLive), not the deal row's
  const OG_COLS = [1, 2, 3, 4, 5, 6, 0], ogLive = !approved ? naLive() : ogLiveOf(thVd?.rules).length ? ogLiveOf(thVd?.rules) : liveMeals.map((m) => ({ ...m, run: null })), og0 = ogRows(ogLive, data.hours);
  const ogRuns = [...new Set(ogLive.map((w) => w.run).filter(Number.isInteger))], ogChoices = pctChoices(ls);
  // setup-offer-steps-02: naNew = the tables of new times before anything was saved
  const ogWinsNow = () => (S.og.alone ? ogLive.map((w) => ({ ...w })) : naNew(ogWins(S.og.g, ogLive)));
  const ogKey = (w) => [w.meal, w.start, w.end, w.tables, w.weekdays.join(","), w.run].join("|");
  const ogPctOf = (w) => S.og.wp[ogKey(w)] ?? (ogChoices.includes(w.run) ? w.run : S.yes?.at(w)?.off ?? S.og.pct);   // web-planchat16: the offer they said yes to for that time
  const ogTop = () => (S.og.mode === "same" ? S.og.pct : Math.max(...ogWinsNow().map(ogPctOf)));
  // owner-conflicts-03 (was: below the highest %, else max(30, highest - 20)): the rest's % is below every time's first % (the lowest),
  // so later tables never get more than a first table. It starts on the saved one, else the app's rule: max(10, lowest - 20),
  // at least 5 under. With a 10% time nothing is lower, so Yes is off (TIERQ's can).
  const ogLow = () => (S.og.mode === "same" ? S.og.pct : Math.min(...ogWinsNow().map(ogPctOf)));
  // owner-conflicts-03 (run 15, case H): until the owner changes the tier or the % of the times, the saved rest is kept as it is, even when it
  // is not below the lowest (a 30% time with a saved rest of 30%): it is one of the choices and picked, and an untouched Save sends
  // it unchanged. low0 = the lowest % when the steps first showed (ogWire); a time added lower than that also ends the keep.
  const ogKeep = () => !S.og.changed && Number.isInteger(S.og.later) && ogLow() >= S.og.low0;
  const ogLaters = () => { const ls2 = ogChoices.filter((p) => p < ogLow()); return ogKeep() && !ls2.includes(S.og.later) ? [...ls2, S.og.later].sort((a, b) => a - b) : ls2; };
  const ogLater = () => { const ls2 = ogLaters(); if (ls2.includes(S.og.later)) return S.og.later; const t = ogLow(), d = Math.min(Math.max(10, t - 20), t - 5); return ls2.filter((p) => p <= d).pop() ?? ls2[ls2.length - 1] ?? null; };
  const ogRestOpts = () => ogLaters().map((n) => ogOpt("data-og-l", n, ogLater() === n, `${n}%`)).join("");
  // first_tables 1-10 (the server's bounds) when tiered, else 0; later_percent only when tiered. Sent once the saved tier is known
  // (deal_first_tables_get, or the kept setup) or the owner answered the question; else nothing, so the server keeps its own.
  const ogTierKeys = () => (!(S.og.tierKnown || S.og.tierTouched) ? {} : S.og.tier && ogLaters().length ? { first_tables: Math.min(10, Math.max(1, S.og.first)), later_percent: ogLater() } : { first_tables: 0 });
  // one time: no same/different question; its one offer starts on that time's %
  const ogOne = () => { const ws = ogWinsNow(); if (ws.length !== 1) return; if (!S.og.pctSet) S.og.pct = ogPctOf(ws[0]); S.og.mode = "same"; };
  const editInit = () => {
    const ft = ls.setup?.first_tables;
    S.og = { g: og0.g.slice(), alone: pctEdit, mode: ogRuns.length > 1 ? "diff" : "same", pct: ogRuns.length === 1 && ogChoices.includes(ogRuns[0]) ? ogRuns[0] : live0.pct, wp: {},
      tier: Number.isInteger(ft) && ft > 0, first: Number.isInteger(ft) && ft > 0 ? ft : 3, later: Number.isInteger(ls.setup?.later_percent) ? ls.setup.later_percent : null, tierKnown: Number.isInteger(ft), tierTouched: false };
    if (pctEdit) ogOne();
    S.step = pctEdit ? (ogWinsNow().length > 1 ? MODEQ : OFFQ) : GRID;
    rpc("deal_first_tables_get", { p_venue: venueId }).then((r) => {
      if (!r || !Number.isInteger(r.first_tables) || S.og.tierTouched) return;
      Object.assign(S.og, { tier: r.first_tables > 0, first: r.first_tables > 0 ? r.first_tables : S.og.first, later: r.later_percent ?? r.later_effective ?? S.og.later, tierKnown: true });
      if (S.step === TIERQ && !S.busy) draw();
    }).catch(() => { /* an older server: the kept setup's, or nothing sent */ });
    if (!document.getElementById("og-css")) { const st = document.createElement("style"); st.id = "og-css"; st.textContent = OG_CSS; document.head.appendChild(st); }
  };
  const ogH = (h) => (i18n.language === "en" ? `${h % 12 || 12}${h < 12 || h === 24 ? " am" : " pm"}` : time12(hhmm((h % 24) * 60)));
  // owner-conflicts-03 (owner 24 Dec: "...there isnt conflicting ui please"): the offer grids' rows, one rule: the opening hours when known
  // (as before), else the fit check's rows, 7 am to 10 pm (/restaurants/fit/, h 7-22), plus any hour already picked
  const ogSpan = (lo, hi) => ((approved ? data.hours && Object.keys(data.hours).length : hoursShown() && hoursList().length) ? [lo, hi] : [Math.min(lo, 7), Math.max(hi, 23)]);
  const ogCount = () => S.og.g.reduce((n, m) => { for (let h = 0; h < 24; h++) n += m >> h & 1; return n; }, 0);
  const ogCountText = (n) => (n ? (n === 1 ? i18n.phrase("One quiet hour a week", false) : i18n.phrase("%@ quiet hours a week", false, `${n}`)) : i18n.phrase("Pick at least one hour.", false));
  const ogMsg = () => (S.msg ? (S.err && S.msg === errText(S.err) ? errNote(S.err, venueId) : note(S.msg)) : "");
  // where Next and Back go; null = leave (Cancel)
  const ogNext = (st) => (st === GRID ? (ogWinsNow().length > 1 ? MODEQ : OFFQ) : st === MODEQ ? (S.og.mode === "same" ? OFFQ : WINQ) : TIERQ);
  const ogPrev = (st) => (st === TIERQ ? (S.og.mode === "same" ? OFFQ : WINQ) : (st === OFFQ || st === WINQ) && ogWinsNow().length > 1 ? MODEQ : S.og.alone ? null : st === GRID ? null : GRID);
  const ogHead = (t, s) => `<section class="ogq"><div class="qh"><h1 tabindex="-1">${t}</h1><p class="s">${s}</p></div><div class="qa">`;
  const ogOpt = (attr, val, on, label, cls = "o m", off = false) => `<button class="${cls}" type="button" ${attr}="${val}" aria-pressed="${on}"${off ? " disabled" : ""}>${label}</button>`;
  // offer-grid-04: Back (or Cancel) above Next, as the fit flow's bar
  // setup-offer-steps-02: before approval, Skip for now under Next and Save (naSkipBtn)
  const ogFoot = (id, label) => `${ogMsg()}<button class="k" type="button" id="og-back">${ogPrev(S.step) ? esc(i18n.ui("Back")) : i18n.phrase("Cancel", true)}</button><button class="o qnx" type="button" id="${id}">${label}</button>${naSkipBtn()}</div></section>`;
  const ogWinLabel = (w) => `${dayList(w.weekdays)} · ${range(mins(w.start), mins(w.end))}`;
  function ogBody() {
    if (S.busy) return `<p class="busy">${esc(S.busy)}</p>`;
    const nx = i18n.phrase("Next", true);
    if (S.step === MODEQ) return ogHead(i18n.phrase("Same offer for all your times?", true), i18n.phrase("One offer for every time, or a different one for each.", true))
      + ogOpt("data-og-mode", "same", S.og.mode === "same", i18n.phrase("Same offer for all times", true)) + ogOpt("data-og-mode", "diff", S.og.mode === "diff", i18n.phrase("Different offers for different times", true)) + ogFoot("og-next", nx);
    if (S.step === OFFQ) return ogHead(i18n.phrase("What offer would get someone to try you for the first time?", true), S.og.alone ? i18n.phrase("Instant savings on food and drink.", true) : i18n.phrase("Instant savings on food and drink, at the hours you picked.", true))
      + ogChoices.map((n) => ogOpt("data-og-p", n, S.og.pct === n, `${n}%`)).join("") + ogFoot("og-next", nx);
    if (S.step === WINQ) return ogHead(i18n.phrase("What offer would get someone to try you for the first time?", true), i18n.phrase("Instant savings on food and drink. Pick one for each time.", true))
      + ogWinsNow().map((w, i) => `<div class="ow"><b>${esc(ogWinLabel(w))}</b><div class="oc" role="group" aria-label="${esc(ogWinLabel(w))}">${ogChoices.map((n) => ogOpt("data-og-wp", `${i}:${n}`, ogPctOf(w) === n, `${n}%`)).join("")}</div></div>`).join("") + ogFoot("og-next", nx);
    if (S.step === TIERQ) {
      const can = ogLaters().length > 0, on = S.og.tier && can;
      return ogHead(i18n.phrase("First tables get more?", true), i18n.phrase("The first few tables booked get your offer. The rest get a lower one.", true))
        + ogOpt("data-og-tier", "1", on, i18n.phrase("Yes", true), "o m", !can) + ogOpt("data-og-tier", "0", !on, i18n.phrase("No", true))
        + `<div id="og-more"${on ? "" : " hidden"}><div class="ow"><b>${i18n.phrase("How many tables get it?", true)}</b><div class="oc" role="group">${Array.from({ length: 10 }, (_, i) => ogOpt("data-og-f", i + 1, S.og.first === i + 1, `${i + 1}`)).join("")}</div></div>`
        + `<div class="ow"><b>${i18n.phrase("Then the rest get", true)}</b><div class="oc" role="group" id="og-rest">${ogRestOpts()}</div></div></div>`
        + `<p class="s ql">${i18n.phrase("You can add or pause an offer on the day if things change. We stop advertising it.", true)}</p>` + ogFoot("og-save", esc(i18n.ui("Save")));
    }
    // setup-offer-steps-02: before approval the rows and closed hours come from the opening hours (naRows)
    const n = ogCount(), { lo, hi, open } = approved ? og0 : naRows();
    let cells = "<i></i>" + OG_COLS.map((d) => `<b>${esc(SHORT[d])}</b>`).join("");
    // owner-conflicts-03: rows from ogSpan (the fit check's 7 am-10 pm when the opening hours aren't known)
    const [glo, ghi] = ogSpan(lo, hi);
    for (let h = glo; h < ghi; h++) {
      cells += `<i>${esc(ogH(h))}</i>`;
      for (const d of OG_COLS) cells += open(d, h) ? `<button type="button" data-c="${d},${h}" aria-pressed="${!!(S.og.g[d] >> h & 1)}" aria-label="${esc(`${DAYS[d]} ${ogH(h)}–${ogH(h + 1)}`)}"></button>` : "<span class=\"x\" aria-hidden=\"true\"></span>";
    }
    return ("<section class=\"ogq\"><div class=\"qh\"><h1 tabindex=\"-1\">" + i18n.phrase("When do you want more guests coming in?", true) + "</h1><p class=\"s\">" + i18n.phrase("Tap or drag over your slow times, when tables sit empty and the staff are already working. Each day can be different. Your offers run then.", true) + "</p>" + (S.yes && !ogLive.length ? `<p class="s" id="og-yes"><b>${i18n.phrase("Already filled in from your plan", true)}</b>${S.yes.orders ? `<br>${i18n.phrase("Up to %@ extra orders an hour", true, S.yes.orders)}` : ""}</p>` : "") + "</div><div class=\"qa\">"
      // owner-conflicts-03: the label names the rows shown
      + `<div class="qg" id="og-g" role="group" aria-label="${esc(i18n.phrase("Quiet hours, Monday to Sunday, %@ to %@", false, ogH(glo), ogH(ghi)))}">${cells}</div><p class="qx" id="og-t" aria-live="polite">${esc(ogCountText(n))}</p>`
      // setup-offer-steps-02: before approval no Cancel on the grid; Skip for now under Next
      + `${ogMsg()}${approved ? `<button class="k" type="button" id="og-cancel">${i18n.phrase("Cancel", true)}</button>` : ""}<button class="o qnx" type="button" id="og-next" ${n ? "" : "disabled"}>${i18n.phrase("Next", true)}</button>${naSkipBtn()}</div></section>`);
  }
  function ogWire() {
    // owner-conflicts-03: the lowest % when the steps first show (for ogKeep)
    if (S.og && S.og.low0 == null) S.og.low0 = ogLow();
    const $ = (id) => document.getElementById(id), back = () => navigate(`#/biz/v/${venueId}?tab=deals`), saving = i18n.phrase("Saving your offer…", false);
    // a tap presses one option of its group (no redraw, so nothing moves)
    const group = (attr, key, f) => { const bs = document.querySelectorAll(`[${attr}]`); bs.forEach((b) => (b.onclick = () => { if (b.disabled) return; f(b.dataset[key]); bs.forEach((x) => { if (key !== "ogWp" || x.dataset.ogWp.split(":")[0] === b.dataset.ogWp.split(":")[0]) x.setAttribute("aria-pressed", String(x === b)); }); })); };
    const go = (st) => { S.msg = ""; if (!st) return back(); S.step = st; draw(); };
    // setup-offer-steps-02: Skip for now
    if ($("og-skip")) $("og-skip").onclick = naSkip;
    if (S.step !== GRID) {
      $("og-back").onclick = () => go(ogPrev(S.step));
      // owner-conflicts-03: a change here changes the % of the times (ogKeep)
      if (S.step === MODEQ) group("data-og-mode", "ogMode", (v) => { if (v !== S.og.mode) S.og.changed = true; S.og.mode = v; });
      if (S.step === OFFQ) group("data-og-p", "ogP", (v) => { if (+v !== S.og.pct) S.og.changed = true; S.og.pct = +v; S.og.pctSet = true; });
      if (S.step === WINQ) { const ws = ogWinsNow(); group("data-og-wp", "ogWp", (v) => { const [i, p] = v.split(":").map(Number); if (p !== ogPctOf(ws[i])) S.og.changed = true; S.og.wp[ogKey(ws[i])] = p; }); }
      if (S.step === TIERQ) {
        // owner-conflicts-03: a change to Yes/No, the tables or the rest ends the saved rest's keep (ogKeep); "Then the rest get" then redraws
        // with the lower choices only, the default picked. Tapping what is already picked changes nothing.
        const chg = (f) => { const k = ogKeep(); f(); if (k && !ogKeep()) { const r = $("og-rest"); if (r) { r.innerHTML = ogRestOpts(); group("data-og-l", "ogL", rest); } } };
        const rest = (v) => chg(() => { if (+v !== ogLater()) S.og.changed = true; S.og.later = +v; S.og.tierTouched = true; });
        group("data-og-tier", "ogTier", (v) => chg(() => { if ((v === "1") !== S.og.tier) S.og.changed = true; S.og.tier = v === "1"; S.og.tierTouched = true; const m = $("og-more"); if (m) m.hidden = !S.og.tier; }));
        group("data-og-f", "ogF", (v) => chg(() => { if (+v !== S.og.first) S.og.changed = true; S.og.first = +v; S.og.tierTouched = true; }));
        group("data-og-l", "ogL", rest);
        // setup-offer-steps-02: before approval Save writes what "Check your offer" wrote (naSave)
        $("og-save").onclick = () => busy(saving, () => (approved ? saveTimes(ogMeals(ogWinsNow(), S.og.mode === "same" ? () => S.og.pct : ogPctOf), { ...live0, pct: ogTop(), more: ogTierKeys() }) : naSave()));
        return;
      }
      $("og-next").onclick = () => go(ogNext(S.step));
      return;
    }
    // the fit flow's tap and drag: the first cell sets on or off, dragging paints the same over the others (closed hours are not cells)
    const G = $("og-g"), at = (c) => (c && c.dataset && c.dataset.c && G.contains(c) ? c.dataset.c.split(",").map(Number) : null);
    const sync = () => { const n = ogCount(); $("og-t").textContent = ogCountText(n); $("og-next").disabled = !n; };
    const flip = (c, p) => { S.og.g[p[0]] ^= 1 << p[1]; c.setAttribute("aria-pressed", String(!!(S.og.g[p[0]] >> p[1] & 1))); sync(); };
    let mode = null;
    const paint = (c) => { const p = at(c); if (p && !!(S.og.g[p[0]] >> p[1] & 1) !== mode) flip(c, p); };
    G.addEventListener("pointerdown", (e) => { const c = e.target.closest("[data-c]"), p = at(c); if (!p) return; e.preventDefault(); mode = !(S.og.g[p[0]] >> p[1] & 1); paint(c); try { G.setPointerCapture(e.pointerId); } catch (z) { /* fine */ } });
    G.addEventListener("pointermove", (e) => { if (mode !== null) paint(document.elementFromPoint(e.clientX, e.clientY)); });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach((t) => G.addEventListener(t, () => { mode = null; }));
    G.addEventListener("click", (e) => { const c = e.target.closest("[data-c]"), p = at(c); if (p && !e.detail) flip(c, p); });
    $("og-next").onclick = () => { ogOne(); go(ogNext(GRID)); };
    // setup-offer-steps-02: no Cancel before approval
    if ($("og-cancel")) $("og-cancel").onclick = back;
  }
  // setup-offer-steps-02 (owner 24 Dec, on "Check your offer" before approval: "this looks complex i thought we had a simplified veriion?"):
  // a restaurant not approved yet sets its offer on offer-grid-04's steps (hours grid, same or different, %, first tables, Save) under
  // the set-up's bar, in place of "Check your offer". Save writes what that screen wrote: save_deal_setup's plan (times, %, tables,
  // step 7), the opening hours (saveHours), then quick_deal behind the Terms, or for the sign-up (?first=1) this tab's copy and
  // "Confirm it's you". Skip for now as it did. Times and % as offer-grid-04 makes them; one % for all = no % on each time (as before).
  // The grid starts on the offer saved before (this tab's copy, else the saved draft, else the plan's times), else the saved quiet
  // times, else the restaurant check's hours grid, else empty. Hours the restaurant is closed (the hours "Your hours" listed) are dashed.
  // setup-offer-steps-02: the hours grid fits any width before approval (see naInit)
  const NA_CSS = ".dsw:has(.ebs-bar) .ogq .qg{grid-template-columns:44px repeat(7,minmax(0,1fr))}.dsw:has(.ebs-bar) .ogq .qg .x{width:auto;min-width:0;display:block}";
  function naDraft() { return ls.setup_source === "saved" && Array.isArray(ls.setup?.meals) ? ls.setup : null; }
  function naLive() {
    const k = keptSetup(), d = naDraft(), ms = (k?.meals || []).length ? k.meals : (d?.meals || []).length ? d.meals : S.plan.windows || [];
    return ms.filter((m) => m && (m.weekdays || []).length).map((m) => ({ meal: m.meal || "dinner", start: String(m.start || "17:00").slice(0, 5), end: String(m.end || "18:30").slice(0, 5),
      weekdays: [...new Set(m.weekdays.map(Number))].sort(), tables: m.tables || S.plan.tables || 10, run: Number.isInteger(m.discount) ? m.discount : null }));
  }
  // saved quiet cells (d 1–7, Monday = 1) and the check's grid (Monday first, bit h = the h:00 hour) as the grid's (weekday 0 = Sunday)
  const naQG = () => { if (!S.qg?.size) return null; const g = [0, 0, 0, 0, 0, 0, 0]; for (const k of S.qg) g[Math.floor(k / 24) % 7] |= 1 << (k % 24); return g; };
  const naFitGrid = (r) => { const a = r?.answers?.quiet_grid; if (!Array.isArray(a) || a.length !== 7 || !a.every((x) => Number.isInteger(x) && x >= 0)) return null;
    const g = [0, 0, 0, 0, 0, 0, 0]; a.forEach((m, i) => { g[(i + 1) % 7] = m & 0xFFFFFF; }); return g.some(Boolean) ? g : null; };
  function naQuiet() {   // quiet times that come in after the grid opened fill it, while nothing is saved or picked
    if (!S.og?.na || ogLive.length || S.og.g.some(Boolean)) return false;
    const g = naQG(); if (!g) return false;
    S.og.g = g; S.og.g0 = g.slice(); if (S.step === GRID && !S.busy) draw(); return true;
  }
  function naInit() {
    const k = keptSetup(), d = naDraft(), runs = [...new Set(ogLive.map((w) => w.run).filter(Number.isInteger))];
    const p0 = [S.plan.discount, k?.discount, d?.discount, S.yes?.pct, S.fit?.pct].find((p) => ogChoices.includes(p)) ?? 40;
    const ft = [k?.first_tables, d?.first_tables].find(Number.isInteger), lt = [k?.later_percent, d?.later_percent].find(Number.isInteger), fit = ft == null && S.fit ? S.fit : null;
    const g = ogLive.length ? ogRows(ogLive, null).g : naQG() || S.yes?.g || S.fitQ || [0, 0, 0, 0, 0, 0, 0];
    S.og = { na: true, g, g0: g.slice(), alone: false, mode: runs.length > 1 ? "diff" : "same", pct: runs.length === 1 && ogChoices.includes(runs[0]) ? runs[0] : p0, wp: {},
      tier: ft != null ? ft > 0 : !!fit && fit.first > 0, first: ft > 0 ? ft : fit?.first > 0 ? fit.first : 3, later: lt ?? fit?.later ?? null, tierKnown: ft != null || !!fit, tierTouched: false };
    // web-planchat16: they said yes to one offer for each time: no lower offer for later tables unless they pick it here
    if (S.yes && !ogLive.length) { if (new Set(ogWinsNow().map(ogPctOf)).size > 1) S.og.mode = "diff"; if (ft == null) Object.assign(S.og, { tier: false, tierKnown: true }); }
    S.step = GRID;
    if (!document.getElementById("og-css")) { const st = document.createElement("style"); st.id = "og-css"; st.textContent = OG_CSS; document.head.appendChild(st); }
    // setup-offer-steps-02: the grid fits the set-up's column (331px on a 375 phone). book.css's .x (a 42px close button) made the
    // dashed closed hours 42px wide, so a day with a closed hour could not shrink: 44 + 7 x 42 = 381px. Before approval only (under
    // the set-up's top bar, .ebs-bar): the dashed cells take the column's width and the day columns can shrink (minmax(0,1fr)).
    if (!document.getElementById("na-css")) { const st = document.createElement("style"); st.id = "na-css"; st.textContent = NA_CSS; document.head.appendChild(st); }
  }
  // the grid's rows and open hours from the opening hours "Check your offer" listed (hoursList: saved, Google Maps' or the listing's)
  const naRows = () => {
    const hl = hoursShown() ? hoursList() : [], g = S.og.g, g0 = S.og.g0;
    let lo = hl.length ? 24 : 11, hi = hl.length ? 0 : 21;
    for (const x of hl) { lo = Math.min(lo, Math.floor(x.o / 60)); hi = Math.max(hi, Math.min(24, Math.ceil(x.c / 60))); }
    for (let d = 0; d < 7; d++) for (let h = 0; h < 24; h++) if ((g[d] | g0[d]) >> h & 1) { lo = Math.min(lo, h); hi = Math.max(hi, h + 1); }
    if (lo >= hi) { lo = 11; hi = 21; }
    return { lo, hi, open: (d, h) => !hl.length || !!(g0[d] >> h & 1) || hl.some((x) => x.d === d && x.o < (h + 1) * 60 && Math.min(x.c, 1440) > h * 60) };
  };
  // new times get the tables the screen started on (the check's, else 10) when nothing was saved before
  // fit-days-01 (owner 26 Dec 2026: "different days have different numbers of tables"): with the check's numbers, each day gets the tables
  // picked for it on the plan page (this browser only, 30 days); a time whose days differ becomes one time per number of tables.
  const byDay = (() => { try { const r = JSON.parse(localStorage.getItem("eb.biz.tables-by-day") || "null"), age = Date.now() - Date.parse(r?.at);
    return r?.v === 1 && age > -2 * 864e5 && age <= 30 * 864e5 && Array.isArray(r.days) && r.days.length === 7 && r.days.every((n) => Number.isInteger(n) && n >= 0 && n <= 20) ? r.days : null; } catch { return null; } })();
  const naNew = (ws) => (approved || ogLive.length ? ws : ws.flatMap((w) => { const t0 = S.fit?.tables || 10; if (S.yes) return S.yes.split(w, t0);   // web-planchat16
    if (!S.fit || !byDay) return [{ ...w, tables: t0 }];
    const by = new Map(); for (const d of w.weekdays) { const n = byDay[(d + 6) % 7] || t0; if (!by.has(n)) by.set(n, []); by.get(n).push(d); }
    return [...by].map(([tables, weekdays]) => ({ ...w, tables, weekdays })); }));
  const naBar = () => ("<div class=\"ebs-bar\"><a class=\"ebs-back\" href=\"#/biz/v/" + `${esc(venueId)}` + "\" aria-label=\"" + i18n.phrase("Back to your listing", true) + "\">" + `${BACK_SVG}` + "</a><p class=\"ebs-title\">" + i18n.phrase("Set your offer", true) + "</p></div>");
  const naSkipBtn = () => (approved ? "" : `<button class="k" type="button" id="og-skip">${i18n.phrase("Skip for now", true)}</button>`);
  const naSkip = async () => { S.msg = ""; S.plan.step = 7; await rpc("save_deal_setup", { p_venue: venueId, p_plan: clean(S.plan) }).catch(() => null); navigate(first ? `#/biz/confirm/${venueId}` : `#/biz/v/${venueId}`); };   // nothing saved as an offer or as hours
  const naSave = async () => {
    const ws = ogWinsNow(), top = ogTop(), more = ogTierKeys(), later = more.first_tables > 0 ? more.later_percent : null;
    const meals = S.og.mode === "same" ? ws.map((w) => ({ meal: w.meal, start: w.start, end: w.end, weekdays: w.weekdays, tables: w.tables })) : ogMeals(ws, ogPctOf);
    const used = new Set(meals.flatMap((m) => m.weekdays));
    const setup = { meals, closed_days: [0, 1, 2, 3, 4, 5, 6].filter((d) => !used.has(d)), requirements: [], conditions: CONDITIONS,
      discount: top, scope: scope(), max_party: keptSetup()?.max_party || 8, ...more };
    S.plan.windows = ws.map((w) => ({ meal: w.meal, start: w.start, end: w.end, weekdays: w.weekdays })); S.plan.discount = top; S.plan.tables = Math.max(...ws.map((w) => w.tables));
    S.plan.step = 7; await rpc("save_deal_setup", { p_venue: venueId, p_plan: clean(S.plan) }).catch(() => null);
    await saveHours();
    if (first) {
      const line = (m) => { const p = m.discount ?? top, dl = [1, 2, 3, 4, 5, 6, 0].filter((d) => m.weekdays.includes(d)).map((d) => SHORT[d]).join(", ");
        return `${p}% off${later != null && later < p && m.tables > more.first_tables ? `, then ${later}% off` : ""} food and drink · ${dl} · ${range(mins(m.start), mins(m.end))} · ${m.tables} table${m.tables === 1 ? "" : "s"}`; };
      try {
        sessionStorage.setItem(`eb.firstdeal.${venueId}`, meals.map(line).join(" / "));
        sessionStorage.setItem(`eb.firstsetup.${venueId}`, JSON.stringify(setup)); sessionStorage.setItem(`eb.setupby.${venueId}`, Auth.session()?.user?.id || "");
      } catch { /* private browser */ }
      return navigate(`#/biz/confirm/${venueId}`);
    }
    await withTerms(venueId, async () => {
      try { return await rpc("quick_deal", { p_venue: venueId, p_setup: setup }); }
      catch (e) { if (!/not_allowed|max_party/.test(String(e?.message || e?.code || e))) throw e; const { max_party, ...rest } = setup; return rpc("quick_deal", { p_venue: venueId, p_setup: rest }); }
    });
    toast(i18n.phrase("Offer saved.", false));
    navigate(`#/biz/v/${venueId}?saved=1`);
  };
  // incentive-simple-01 (owner 7 Dec 2026: "CAN WE SIMPLIFY IT"): start with the incentive itself, no explainer screen.
  function pickBody() {
    return ("<h1 class=\"q\">" + i18n.phrase("How much do guests save?", true) + "</h1><p class=\"sub\">" + i18n.phrase("Guests get this much off at the times you pick. You can change it any time.", true) + "</p>\n      <div class=\"pills\" role=\"group\" aria-label=\"" + i18n.phrase("Percent off", true) + "\">" + `${pctChoices(ls).map((n) => ("<button type=\"button\" class=\"pill pk\" data-p=\"" + `${n}` + "\" aria-pressed=\"" + `${pct() === n}` + "\">" + i18n.phrase("%@% off", true, `${n}`) + "</button>")).join("")}` + "</div>\n      <p class=\"sub small\" style=\"margin-top:14px\">" + `${esc(scopeHint())}` + "</p>\n      " + `${foot(i18n.phrase("Next", false), i18n.phrase("Skip for now", false))}`);
  }
  // first-incentive-web-02: the question first; the incentive is filled in from the answer on the next screen.
  const fitDays = (c) => (c.days || open()).filter((d) => open().includes(d) && fits(c, d));
  const same = (w, c) => w.meal === c.meal && w.start === c.start && w.end === c.end;
  const presetOn = (c) => { const ds = fitDays(c); return ds.length > 0 && (S.plan.windows || []).some((w) => same(w, c) && ds.every((d) => w.weekdays.includes(d))); };
  const clash = (w, ws) => ws.some((x) => meet(x, w) && x.weekdays.some((d) => w.weekdays.includes(d)));
  // "The first tables of each shift": the first 45 minutes after opening, plus 5:00-5:45 PM for dinner when it opens before 3 PM
  const shiftDay = (d) => { const [o, c] = hoursOf(d), out = [], add = (s) => { if (s + 45 <= c - 30) out.push({ meal: mealAt(hhmm(s)), start: hhmm(s), end: hhmm(s + 45) }); }; add(o); if (o < 900) add(1020); return out; };
  const dayRanges = (id, d) => { if (id === "shift") return shiftDay(d); const c = PRESETS.find((x) => x.id === id); return c && fitDays(c).includes(d) ? [{ meal: c.meal, start: c.start, end: c.end }] : []; };
  const group = (per) => { const g = new Map(); open().forEach((d) => (per[d] || []).forEach((r) => { const k = `${r.meal}|${r.start}|${r.end}`; if (!g.has(k)) g.set(k, { ...r, weekdays: [] }); g.get(k).weekdays.push(d); })); return [...g.values()]; };
  const shiftWs = () => group(Object.fromEntries(open().map((d) => [d, shiftDay(d)])));
  // picked rows -> windows: per day, times of one meal that overlap or touch join into one (0249 takes the rest)
  const rebuild = () => {
    const per = {};
    open().forEach((d) => { const m = []; S.picks.flatMap((id) => dayRanges(id, d)).sort((a, b) => mins(a.start) - mins(b.start)).forEach((r) => { const x = m.find((o) => meet(o, r)); if (x) { x.start = hhmm(Math.min(mins(x.start), mins(r.start))); x.end = hhmm(Math.max(mins(x.end), mins(r.end))); } else m.push({ ...r }); }); per[d] = m; });
    const ws = group(per);
    S.plan.windows = [...ws, ...S.own.filter((w) => !clash(w, ws))];
  };
  const initPicks = () => {
    if (S.picks) return;
    const ws = S.plan.windows || [], sw = shiftWs(), has = (c) => ws.some((w) => same(w, c) && c.weekdays.every((d) => w.weekdays.includes(d)));
    const shiftIn = sw.length > 0 && sw.every(has);
    S.picks = [...(shiftIn ? ["shift"] : []), ...PRESETS.filter((c) => presetOn(c)).map((c) => c.id)];
    S.own = ws.filter((w) => !PRESETS.some((c) => same(w, c)) && !(shiftIn && sw.some((c) => same(w, c))));
    if (!ws.length && !approved && sw.length) { S.picks = ["shift"]; rebuild(); }   // a new incentive starts on the suggested row
  };
  const togglePick = (id) => { S.picks = S.picks.includes(id) ? S.picks.filter((x) => x !== id) : [...S.picks, id]; S.msg = ""; rebuild(); };
  function askBody() {
    initPicks();
    const oc = S.other || (S.other = { days: [], start: 900, end: 1020 });
    const shown = PRESETS.filter((c) => fitDays(c).length), mine = S.own, sw = shiftWs();
    const when = (c) => (c.days || fitDays(c).length < open().length ? dayList(fitDays(c)) : i18n.phrase("Every day you're open", false));
    const shOn = S.picks.includes("shift"), shWhen = [...new Set([...sw].sort((a, b) => mins(a.start) - mins(b.start)).map((w) => w.weekdays.join()))].map((k) => { const g = sw.filter((w) => w.weekdays.join() === k), ds = g[0].weekdays; return `${ds.length === open().length ? i18n.phrase("Every day you're open", true) : dayList(ds)}, ${g.map(winLabel).join(" and ")}`; }).join(" · ");
    const shiftRow = sw.length ? ("<button type=\"button\" class=\"big fi-shift\" data-a=\"pick:shift\" aria-pressed=\"" + `${shOn}` + "\" aria-label=\"" + i18n.phrase("The first tables of each shift. Suggested. %@", true, `${esc(shWhen)}`) + "\" style=\"flex-wrap:wrap;overflow:hidden\">\n        <span class=\"ic\">" + `${IC.clock}` + "</span><span><span class=\"fi-sug\" style=\"display:inline-block;background:var(--ink);color:var(--paper);border-radius:999px;font-size:11.5px;font-weight:700;padding:2px 8px;margin-bottom:4px\">" + i18n.phrase("Suggested", true) + "</span><b>" + i18n.phrase("The first tables of each shift", true) + "</b><small>" + i18n.phrase("%@. From your hours.", true, `${esc(shWhen)}`) + "</small><small style=\"color:var(--ink);margin-top:6px\">" + i18n.phrase("Seat your first guests by the window. A full window draws people in.", true) + "</small></span><span class=\"dtk\">" + `${IC.tick}` + "</span>\n        <img data-fi=\"first-incentive-web-04\" src=\"/assets/img/generated/first-tables-street.jpg?v=20261220bls1\" alt=\"\" width=\"960\" height=\"540\" style=\"order:-1;flex:0 0 calc(100% + 32px);width:calc(100% + 32px);max-width:none;height:200px;object-fit:cover;object-position:50% 30%;margin:-16px -16px 2px;display:block\"></button>") : "";
    return ("<h1 class=\"q\">" + i18n.phrase("When do you usually have empty tables?", true) + "</h1><p class=\"sub\">" + i18n.phrase("Pick all that fit. Your first offer runs at these times. You can change it any time.%@", true, `${cfgNow?.arrive_by_window === true ? (" " + i18n.phrase("Guests can arrive any time until the offer ends.", true)) : ""}`) + "</p>\n      " + `${shiftRow}` + "\n      " + `${shown.map((c) => big("pick:" + c.id, "clock", c.title, `${when(c)}, ${winLabel(c)}`, S.picks.includes(c.id))).join("")}` + "\n      " + `${S.otherOpen ? ("<div class=\"crd fi-other\" style=\"padding:16px 20px\"><b>" + i18n.phrase("Other times", true) + "</b>\n        <div class=\"days\" role=\"group\" aria-label=\"" + `${i18n.ui("Days")}` + "\" style=\"margin:10px 0\">" + `${SHORT.map((d, k) => (open().includes(k) ? `<button type="button" class="dchip fo" data-day="${k}" aria-pressed="${oc.days.includes(k)}" aria-label="${DAYS[k]}">${d[0]}</button>` : "")).join("")}` + "</div>\n        <div style=\"display:flex;gap:10px;flex-wrap:wrap;align-items:end\"><label class=\"field\"><span>" + `${i18n.ui("From")}` + "</span><select id=\"fi-start\" aria-label=\"" + `${i18n.ui("From")}` + "\">" + `${opts(oc.start, 300, 1380)}` + "</select></label><label class=\"field\"><span>" + `${i18n.ui("To")}` + "</span><select id=\"fi-end\" aria-label=\"" + `${i18n.ui("To")}` + "\">" + `${opts(oc.end, 330, 1410)}` + "</select></label><button type=\"button\" class=\"btn sm\" id=\"fi-add\" style=\"width:auto\">" + i18n.phrase("Add these times", true) + "</button></div>\n        " + `${mine.map((w, i) => `<div class="kv"><span>${dayList(w.weekdays)}, ${winLabel(w)}</span><button type="button" class="later fi-rm" data-i="${i}" style="width:auto">${i18n.ui("Remove")}</button></div>`).join("")}` + "</div>")
        : big("other", "plus", i18n.phrase("Other times", false), mine.length ? mine.map((w) => `${dayList(w.weekdays)}, ${winLabel(w)}`).join(" · ") : i18n.phrase("Pick your own days and times", false), mine.length > 0)}` + "\n      " + `${foot(i18n.phrase("Next", false), i18n.phrase("Skip for now", false), windows().length > 0)}`);
  }
  function quietBody() {
    const mode = S.plan.busy_mode || "same";   // incentive-simple-01: straight to the times
    if (mode === "same") return askBody();   // first-incentive-web-02
    if (!mode) return ("<h1 class=\"q\">" + i18n.phrase("Are the times you want to fill the same every day?", true) + "</h1><p class=\"sub\">" + i18n.phrase("Your offer only runs when you'd have empty tables anyway.", true) + "</p>\n      " + `${big("same", "same", i18n.phrase("Yes, about the same", false), i18n.phrase("Pick them once", false))}` + `${big("per_day", "per_day", i18n.phrase("No, it changes by day", false), i18n.phrase("Pick them for each day", false))}` + "\n      " + `${big("pos", "pos", i18n.phrase("Work it out from my sales", false), i18n.phrase("Upload a report from Toast, Square, Clover, Lightspeed…", false))}` + `${foot(null, i18n.phrase("I'm not sure: suggest something", false))}`);
    if (mode === "pos") {
      const sp = data.sales_profile;
      if (!sp) return ("<h1 class=\"q\">" + i18n.phrase("Upload a sales report", true) + "</h1><p class=\"sub\">" + i18n.phrase("Any export with sales by hour or by order time: CSV or Excel. Four weeks or more is best.", true) + "</p>\n        <div class=\"crd\"><b>" + i18n.phrase("Where to find it", true) + "</b>" + `${POS_HELP.map(([k, v]) => `<div class="kv"><span>${k}</span><span>${v}</span></div>`).join("")}` + "</div>\n        <label class=\"big\"><span class=\"ic\">" + `${IC.upload}` + "</span><span><b>" + `${i18n.ui("Choose a file")}` + "</b><small>" + i18n.phrase("CSV, Excel (.xlsx) or PDF", true) + "</small></span><input type=\"file\" id=\"ds-pos\" accept=\".csv,.xlsx,.xls,.pdf,image/*\" hidden></label>\n        <p class=\"sub small\">" + i18n.phrase("We only use it to find when your tables sit empty. It stays private to your restaurant.", true) + "</p>" + `${foot(null, i18n.phrase("Pick times myself instead", false))}`);
      const sug = S.rec?.windows_source === "sales" ? S.rec.windows : [];
      return ("<h1 class=\"q\">" + i18n.phrase("Here's when your tables sit empty", true) + "</h1><p class=\"sub\">" + i18n.phrase("From %@your sales. Outlined: good times for your offer.", true, `${sp.weeks ? (i18n.phrase("%@ week%@ of", true, `${sp.weeks}`, `${sp.weeks === 1 ? "" : "s"}`) + " ") : ""}`) + "</p>\n        " + `${heat(sp.hourly)}` + "\n        <div class=\"crd\"><b>" + i18n.phrase("Suggested times", true) + "</b>" + `${sug.length ? sug.map((w, i) => `<label class="dish"><input type="checkbox" class="sugw" data-i="${i}" ${windows().some((x) => x.meal === w.meal && x.start === w.start && x.end === w.end) ? "checked" : ""}><span class="nm">${winLabel(w)}<small>${dayList(w.weekdays)}</small></span></label>`).join("")
          : ("<p class=\"sub\">" + i18n.phrase("We couldn't find 2 hours or more with empty tables. Pick times yourself instead.", true) + "</p>")}` + "</div>\n        <p class=\"sub small\">" + i18n.phrase("Your busy hours stay full price.", true) + "</p>" + `${foot(i18n.phrase("Use these times", false), i18n.phrase("Pick times myself", false), windows().length > 0)}`);
    }
    const perDay = mode === "per_day", day = S.sub ?? open()[0];
    const days = perDay ? [day] : open();
    return ("<h1 class=\"q\">" + i18n.phrase("Which times do you want to fill?", true) + "</h1><p class=\"sub\">" + `${perDay ? i18n.phrase("Pick a day, then %@ the times you want to fill.", true, `${TAP.toLowerCase()}`) : i18n.phrase("%@ all that apply, for every day you're open.", true, `${TAP}`)}` + "</p>\n      " + `${perDay ? `<div class="days">${open().map((d) => `<button type="button" class="dchip pd" data-day="${d}" aria-pressed="${d === day}">${SHORT[d]}</button>`).join("")}</div>` : ""}` + "\n      " + `${CHIPS.filter((c) => days.some((d) => fits(c, d))).map((c) => big("chip:" + c.id, "clock", `${c.title}, ${time12(c.start)}–${time12(c.end)}`, i18n.phrase("First booking %@, last %@", false, `${time12(c.start)}`, `${time12(c.end)}`), chipOn(c, days))).join("")}` + "\n      " + `${perDay ? `<div class="crd">${open().map((d) => { const ws = windows().filter((w) => w.weekdays.includes(d)).map(winLabel); return `<div class="kv"><span>${DAYS[d]}</span><span>${ws.length ? ws.join(", ") : i18n.phrase("None yet", true)}</span></div>`; }).join("")}</div>` : ""}` + "\n      " + `${foot(i18n.phrase("Next", false), null, windows().length > 0)}`);
  }
  const chipOn = (c, days) => windows().some((w) => w.meal === c.meal && w.start === c.start && w.end === c.end && w.weekdays.some((d) => days.includes(d)));
  function setChip(c, on, days) {
    const fit = days.filter((d) => fits(c, d));
    let ws = (S.plan.windows || []).map((w) => (w.meal === c.meal ? { ...w, weekdays: w.weekdays.filter((d) => !fit.includes(d)) } : w)).filter((w) => w.weekdays.length);
    if (on) { const i = ws.findIndex((w) => w.meal === c.meal && w.start === c.start && w.end === c.end); if (i >= 0) ws[i].weekdays = [...new Set([...ws[i].weekdays, ...fit])].sort(); else ws.push({ meal: c.meal, start: c.start, end: c.end, weekdays: fit }); }
    S.plan.windows = ws;
  }
  function heat(hourly) {
    const lo = Math.max(5, Math.min(...open().map((d) => Math.floor(hoursOf(d)[0] / 60)))), hi = Math.min(24, Math.max(...open().map((d) => Math.ceil(hoursOf(d)[1] / 60))));
    const hrs = []; for (let x = lo; x < hi; x++) hrs.push(x);
    let g = `<div class="heat" style="grid-template-columns:30px repeat(${hrs.length},minmax(14px,1fr))"><span class="h"></span>${hrs.map((x) => `<span class="h">${x % 2 ? "" : x % 12 || 12}</span>`).join("")}`;
    for (const d of [1, 2, 3, 4, 5, 6, 0]) {
      const peak = Math.max(1, ...(hourly[d] || [])), [o, c] = hoursOf(d);
      g += `<span class="d">${SHORT[d].slice(0, 2)}</span>`;
      for (const x of hrs) {
        const isOpen = open().includes(d) && x * 60 >= o - 30 && x * 60 < c;
        const inW = windows().some((w) => w.weekdays.includes(d) && x * 60 >= mins(w.start) - 30 && x * 60 <= mins(w.end));
        const v = (hourly[d] || [])[x] || 0;
        g += isOpen ? `<span class="${inW ? "w" : ""}" style="background:color-mix(in srgb,var(--deal) ${Math.round(10 + 90 * Math.min(1, v / peak))}%,transparent)" title="${DAYS[d]} ${time12(hhmm(x * 60))}"></span>` : `<span class="x"></span>`;
      }
    }
    return ("<div class=\"crd\">" + `${g}` + "</div></div><p class=\"sub small\" style=\"margin-top:-4px\">" + i18n.phrase("Darker = busier. Outlined = offer time. Striped = closed.", true) + "</p>");
  }

  function menuBody() {
    if (S.sub === "confirm" && S.menu) {
      const m = S.menu, n = m.sections.reduce((a, s) => a + s.items.length, 0);
      return ("<h1 class=\"q\">" + i18n.phrase("Is this your menu?", true) + "</h1><p class=\"sub\">" + i18n.phrase("%@ dishes. Uncheck anything that's wrong; you can fix prices later on your page.", true, `${n}`) + "</p>\n        " + `${m.name_matches === false && m.name_seen ? note(i18n.phrase("This menu is for “%@”. Check it's your restaurant.", false, `${m.name_seen}`)) : ""}` + "\n        " + `${m.sections.map((s, si) => `<div class="crd"><b>${esc(s.name)}</b>${s.items.map((it, ii) => reviewRow(it, si, ii)).join("")}</div>`).join("")}` + "\n        " + `${(data.dishes || []).length ? ("<p class=\"sub small\">" + i18n.phrase("This replaces the %@ dishes on your Early Bird page.", true, `${data.dishes.length}`) + "</p>") : ""}` + `${foot(i18n.phrase("Looks right", false), i18n.phrase("Start again", false))}`);
    }
    if (S.sub === "link") return ("<h1 class=\"q\">" + i18n.phrase("Paste your menu link", true) + "</h1><p class=\"sub\">" + i18n.phrase("The menu page of your website, or your restaurant on Toast, Square or another ordering site. We read that one page.", true) + "</p>\n      <input type=\"url\" id=\"ds-link\" placeholder=\"https://\" aria-label=\"" + i18n.phrase("Menu link", true) + "\" value=\"" + `${esc(S.plan.menu_source?.url || "")}` + "\">\n      <p class=\"sub small\">" + i18n.phrase("DoorDash and Uber Eats don't let websites read their pages. For those, use the Early Bird app (it opens your store for you), or upload screenshots or a PDF here.", true) + "</p>" + `${failBox()}` + `${foot(i18n.phrase("Get my menu", false), i18n.phrase("Back", false))}`);
    if (S.sub === "type") return ("<h1 class=\"q\">" + i18n.phrase("Type your menu", true) + "</h1><p class=\"sub\">" + i18n.phrase("One dish per line with its price, like “Margherita pizza 19”. A line without a price starts a new section.", true) + "</p>\n      <textarea id=\"ds-typed\" rows=\"10\" aria-label=\"" + i18n.phrase("Your menu", true) + "\"></textarea>" + `${foot(i18n.phrase("Check it", false), i18n.phrase("Back", false))}`);
    if ((data.dishes || []).length && S.sub !== "replace") return ("<h1 class=\"q\">" + i18n.phrase("We have your menu", true) + "</h1><p class=\"sub\">" + i18n.phrase("%@ dishes are on your Early Bird page. We'll use them to suggest your offer.", true, `${data.dishes.length}`) + "</p>\n      <div class=\"crd\">" + `${data.dishes.slice(0, 6).map((d) => `<div class="kv"><span>${esc(d.name)}</span><span>${displayDish(d)}</span></div>`).join("")}` + `${data.dishes.length > 6 ? ("<p class=\"sub small\">" + i18n.phrase("and %@ more", true, `${data.dishes.length - 6}`) + "</p>") : ""}` + "</div>" + `${foot(i18n.phrase("Use this menu", false), i18n.phrase("Replace it with my latest menu", false))}`);
    return ("<h1 class=\"q\">" + i18n.phrase("Add your menu", true) + "</h1><p class=\"sub\">" + i18n.phrase("We need your current menu and prices so we can price the listing properly and suggest your offer.", true) + "</p>\n      " + `${aiLine("your menu file or menu page")}` + "\n      " + `${failBox()}` + "\n      <div class=\"" + `${S.aiOk ? "" : "ai-off"}` + "\">" + `${big("link", "link", i18n.tr("Import it from your website"), i18n.tr("Your website's menu page, Toast, Square…")).replace("<button ", S.aiOk ? "<button " : "<button disabled ")}` + "\n      <label class=\"big\"><span class=\"ic\">" + `${IC.photo}` + "</span><span><b>" + i18n.phrase("Upload a photo, screenshot or PDF", true) + "</b><small>" + i18n.phrase("A paper menu, your DoorDash page as a screenshot, or a PDF", true) + "</small></span><input type=\"file\" id=\"ds-menu\" accept=\"image/*,.pdf\" hidden " + `${S.aiOk ? "" : "disabled"}` + "></label></div>\n      " + `${big("type", "type", i18n.phrase("Type it", false), i18n.phrase("One dish per line, with its price", false))}` + "\n      <p class=\"sub small\">" + i18n.phrase("%@Your listing cannot go live until a menu with prices is saved.", true, `${S.aiOk ? "" : (i18n.phrase("Without “Allow”, type your menu yourself.", true) + " ")}`) + "</p>");
  }
  function costBody() {
    const mode = S.plan.cost_mode || "overall", pct = S.plan.food_cost_pct ?? 30;
    const pill = (k, l, dis) => `<button type="button" class="pill cm" data-k="${k}" aria-pressed="${mode === k}" ${dis ? "disabled" : ""}>${l}</button>`;
    let inner;
    if (mode === "per_dish") inner = `<div class="crd">${dealDishes().map((d) => ("<div class=\"kv\"><span>" + `${esc(d.name)}` + "<br><small>" + `${displayDish(d)}` + `${d.cost_source === "invoice_estimate" ? (" " + i18n.phrase("· from your invoices", true)) : ""}` + "</small></span><span><label class=\"field\"><input type=\"number\" class=\"dc\" data-id=\"" + `${esc(d.id)}` + "\" min=\"5\" max=\"80\" value=\"" + `${Math.round(d.cost_pct)}` + "\" aria-label=\"" + i18n.phrase("%@ food cost %", true, `${esc(d.name)}`) + "\"><i>%</i></label></span></div>")).join("")}</div>`;
    else if (mode === "upload") inner = (`${aiLine("your cost sheet or invoices")}` + "<div class=\"" + `${S.aiOk ? "" : "ai-off"}` + "\"><label class=\"big\"><span class=\"ic\">" + `${IC.upload}` + "</span><span><b>" + `${i18n.ui("Choose a file")}` + "</b><small>" + i18n.phrase("A cost sheet (dish and cost) or supplier invoices (Sysco, US Foods…). We work out each dish's cost.", true) + "</small></span><input type=\"file\" id=\"ds-cost\" accept=\".csv,.xlsx,.xls,.pdf,image/*\" hidden " + `${S.aiOk ? "" : "disabled"}` + "></label></div>\n      <div class=\"pills\"><button type=\"button\" class=\"pill cm\" data-k=\"" + `${dealDishes().length ? "per_dish" : "overall"}` + "\">" + i18n.phrase("Enter costs myself", true) + "</button></div>\n      <p class=\"sub small\">" + i18n.phrase("%@Invoices give an estimate per dish, marked as one. You can change any of them in Per dish.", true, `${S.aiOk ? "" : (i18n.phrase("Without “Allow”, enter your costs yourself.", true) + " ")}`) + "</p>");
    else inner = ("<div class=\"crd\"><b>" + i18n.phrase("Food cost", true) + "</b><div class=\"stat\"><span class=\"big-n\" id=\"ds-pct\">" + `${pct}` + "%</span><span>" + i18n.phrase("of the menu price", true) + "</span></div>\n      <input type=\"range\" id=\"ds-fc\" min=\"15\" max=\"45\" step=\"1\" value=\"" + `${pct}` + "\" aria-label=\"" + i18n.phrase("Food cost percent", true) + "\"><p class=\"sub small\">" + i18n.phrase("Not sure? Leave it at 30%.", true) + "</p></div>");
    return ("<h1 class=\"q\">" + i18n.phrase("What does your food cost you?", true) + "</h1><p class=\"sub\">" + i18n.phrase("Ingredients as a share of the menu price. Most restaurants are 28–32%.", true) + "</p>\n      <div class=\"pills\">" + `${pill("overall", i18n.phrase("One number", false))}` + `${pill("per_dish", i18n.phrase("Per dish", false), !dealDishes().length)}` + `${pill("upload", i18n.phrase("Upload", false))}` + "</div>" + `${inner}` + `${foot(i18n.phrase("Next", false), i18n.phrase("Skip: use 30%", false))}`);
  }

  function staffBody() {
    const n = staffN();
    return ("<h1 class=\"q\">" + i18n.phrase("Who is on shift at those times?", true) + "</h1><p class=\"sub\">" + i18n.phrase("The people on shift while your offer runs.", true) + "</p>\n      <div class=\"crd\"><div class=\"kv\"><span><b>" + i18n.phrase("People on shift", true) + "</b><br><small>" + i18n.phrase("A cook, a server and a dishwasher is typical", true) + "</small></span><span><label class=\"field\"><input type=\"number\" id=\"ds-staff\" min=\"1\" max=\"30\" value=\"" + `${n}` + "\" inputmode=\"numeric\" aria-label=\"" + i18n.phrase("People on shift", true) + "\"></label></span></div>\n        <div class=\"kv\"><span><b>" + i18n.phrase("Pay an hour, each", true) + "</b><br><small>" + i18n.phrase("Average pay, with payroll taxes if you like", true) + "</small></span><span><label class=\"field\"><i>$</i><input type=\"number\" id=\"ds-wage\" min=\"10\" max=\"80\" step=\"1\" value=\"" + `${wage()}` + "\" inputmode=\"numeric\" aria-label=\"" + i18n.phrase("Pay an hour", true) + "\"></label></span></div></div>\n      " + `${foot(i18n.phrase("Next", false), i18n.phrase("Skip: use 3 people at $20", false))}`);
  }
  function recBody() {
    // rec-plain-01 (owner 30 Nov: "this screen on the thing makes it feel like that is our cost please 8thgrade level on
    // this please simplify what things look like"): the money is what THEY could earn, said in words; no fill %, party
    // size or ranges of guests; the "Based on" lines and our sums sit behind "How we got this".
    const r = S.rec;
    if (!r) return ("<h1 class=\"q\">" + i18n.phrase("Here's what we'd do", true) + "</h1>" + `${foot(i18n.phrase("Try again", false))}`);
    const o = option();
    // H3-3: the server can suggest more tables than the 5 a restaurant can pick; show 5, and scale its money to 5
    // (its estimate is tables x windows x fill x party, so linear in tables)
    const cap = (x) => (x.tables > 5 ? 5 / x.tables : 1);
    const capLine = (x) => (x.tables > 5 ? String(x.line).replace(new RegExp(`\\b${x.tables} tables\\b`, "g"), "5 tables") : x.line);
    const low = (x) => cap(x) * (x.estimate ? x.estimate.kept_per_month.low : x.kept_per_month_half_full);
    const high = (x) => cap(x) * (x.estimate ? x.estimate.kept_per_month.likely : x.kept_per_month);
    const earn = (x) => i18n.phrase("Extra money for you: about %@–%@ a month", false, `${usd(low(x))}`, `${usd(high(x))}`);
    // rec-plain-02 (coordinator): the pick claims its range first, so it always shows its own money; a matching non-pick
    // says "About the same as <pick>". Labels are worked out once (they're used twice: the visible line and aria-label).
    const key = (x) => `${Math.round(low(x))}|${Math.round(high(x))}`;
    const seen = new Map(), pick = r.options.find((x) => x.recommended);
    if (pick) seen.set(key(pick), pick.title);
    const label = new Map(r.options.map((x) => { const k = key(x);
      if (x === pick) return [x, earn(x)];
      if (seen.has(k)) return [x, i18n.phrase("About the same as %@", false, `${esc(seen.get(k))}`)];
      seen.set(k, x.title); return [x, earn(x)]; }));
    const money = (x) => label.get(x) || earn(x);
    const est = o?.estimate;
    // Never a negative "you make": a gain after staff shows as one plain row.
    const netHi = o ? (o.staff_cost_per_month != null ? high(o) - o.staff_cost_per_month : (est ? est.net_per_month.likely : o.net_per_month)) : null;
    const list = r.dishes.filter((d) => d.kind === "main" || d.kind === "starter");
    const whole = o?.whole_menu && S.plan.deal_items == null, chosen = new Set(items());
    const back = o ? cap(o) * (est ? est.come_back_per_month : o.come_back_per_month) : null;
    // 0491/0492 (eb-copy): the server's required-item line, shown as sent; ours only when it sends none
    // Only 0492's exact wording (0491: "…at your deal price, like the rest of the bill." / "Drinks are full price at this deal." /
    // "Guests don't have to order anything extra."):
    // an older server's "…at full price" line would contradict the whole-bill rule, so then the web's own sentence shows.
    const reqLine = (r.assumptions?.lines || []).find((l) => /^Each guest orders one |^Guests don't have to order anything/.test(l) && (/at your (?:deal|incentive) price, like the rest of the bill|have to order anything extra/.test(l)));
    // rec-plain-01 r2 (eb-deal-editor): "How we worked this out" shows based_on, then only the assumption lines it doesn't
    // already say (party size and fill are in both). Gap 3 (coordinator): no red staff line on this screen at all.
    // Party size and fill can come in both lists (and in 0504's plain words): keep the first line of each kind.
    const kind = (l) => /party size|guests a table on average|tables of about .* people/i.test(l) ? "party" : /fill|of the tables you offer book|tables you offer get booked/i.test(l) ? "fill" : null;
    const kinds = new Set(), how = [...(r.based_on || []), ...(r.assumptions?.lines || [])].filter((l, n, all) => {
      if (all.indexOf(l) !== n) return false; const k = kind(l); if (!k) return true; if (kinds.has(k)) return false; kinds.add(k); return true; });
    return ("<h1 class=\"q\">" + i18n.phrase("Here's what we'd do", true) + "</h1><p class=\"sub\">" + i18n.phrase("Pick one. You can change anything after.", true) + "</p>\n      " + `${r.options.map((x) => `<button type="button" class="opt" data-o="${x.key}" aria-label="${esc(x.title)}${x.recommended ? i18n.phrase(", our pick", true) : ""}: ${esc(money(x))}" aria-pressed="${(S.plan.option || "balanced") === x.key}"><div class="t"><b>${esc(x.title)}${x.recommended ? ("<span class=\"tag\">" + i18n.phrase("Our pick", true) + "</span>") : ""}</b></div><p><b>${money(x)}</b></p><p>${esc(capLine(x))}</p></button>`).join("")}` + "\n      " + `${o ? ("<div class=\"crd\"><b>" + `${esc(o.title)}` + "</b>\n        <div class=\"kv\"><span>" + i18n.phrase("When", true) + "</span><span>" + `${(windows().length ? windows() : o.windows).map(winLabel).join(", ") || "5:00–6:30PM"}` + "</span></div>\n        <div class=\"kv\"><span>" + i18n.phrase("Tables each time", true) + "</span><span>" + `${tables()}` + "</span></div>\n        <div class=\"kv\"><span>" + i18n.phrase("What you make per guest, after paying for the food", true) + "</span><span>" + `${usd(o.guest.keep, true)}` + "</span></div>\n        " + `${back ? ("<div class=\"kv\"><span>" + i18n.phrase("Guests who come back and pay full price", true) + "</span><span>" + i18n.phrase("about %@ a month", true, `${usd(back)}`) + "</span></div>") : ""}` + "\n        <div class=\"kv tot\"><b>" + i18n.phrase("Extra money for you", true) + "</b><b>" + i18n.phrase("about %@–%@ a month", true, `${usd(low(o))}`, `${usd(high(o))}`) + "</b></div>\n        " + `${netHi != null && netHi > 0 && o.staff_cost_per_month != null ? ("<div class=\"kv\"><span>" + i18n.phrase("Left after paying your staff", true) + "</span><span>" + i18n.phrase("about %@ a month", true, `${usd(netHi)}`) + "</span></div>") : ""}` + "\n                <p class=\"sub small\">" + i18n.phrase("This is a guess, not a promise. It depends on how many guests book.", true) + " " + i18n.phrase("Results vary, subject to local consumer traffic.", true) + "</p></div>") : ""}` + "\n      <div class=\"crd\"><b>" + i18n.phrase("Each guest also orders", true) + "</b><p class=\"sub small\">" + i18n.phrase("Up to two: a drink, and a side, starter or dessert. %@ Only at 50% off: under 50%, guests don't have to order anything extra.", true, `${reqLine ? esc(reqLine) : i18n.phrase("They get the same % off too.", true)}`) + "</p><div class=\"pills\">" + `${[["drink", i18n.phrase("A drink", false)], ["side", i18n.phrase("A side", false)], ["starter", i18n.phrase("A starter", false)], ["dessert", i18n.phrase("A dessert", false)]].map(([k, l]) => `<button type="button" class="pill ri" data-k="${k}" aria-pressed="${items2().includes(k)}">${l}</button>`).join("")}` + "</div>\n        <p class=\"sub small\">" + `${items2().length === 2 ? i18n.phrase("Two items: you make more per guest, but fewer may book.", true) : items2().length ? i18n.phrase("Most places pick a drink.", true) : i18n.phrase("Nothing extra: you make less per guest. Most places pick a drink.", true)}` + "</p></div>\n      <!-- offer-only (0265, owner 23 Nov 2026): no deal menu -->\n      <details><summary>" + i18n.phrase("How we worked this out", true) + "</summary><ul>" + `${how.map((l) => `<li>${esc(l)}</li>`).join("")}` + "<li>" + i18n.phrase("The same averages as", true) + " <a href=\"../restaurants/\">" + i18n.phrase("our restaurants page", true) + "</a>.</li></ul></details>\n      " + `${foot(i18n.phrase("Use %@", false, `${(o?.title || "this").toLowerCase()}`), null, !(S.check && !S.check.ok))}`);
  }


  const reqs = () => (pct() < 50 ? [] : items2().map((k) => REQ[k]).filter(Boolean));   // the server keeps them only at 50%
  const uncovered = () => open().filter((d) => !(S.leave || []).includes(d) && !windows().some((w) => w.weekdays.includes(d)));
  const wordingChanged = () => approved && JSON.stringify((ls.setup?.requirements || []).map((r) => r.label)) !== JSON.stringify(reqs().map((r) => r.label));
  // od170-web-tick-02: the tick saves at once (save_tables_held), apart from "Save my incentive"
  const wireDsHeld = () => {
    const box = document.getElementById("ds-th-on"); if (!box || !thVd) return;
    const turn = document.getElementById("ds-th-turn"); if (turn) turn.onclick = () => { box.checked = true; box.onchange(); };   // first-incentive-web-02
    box.onchange = async () => {
      const on = box.checked; box.disabled = true;
      try { const r = await rpc("save_tables_held", { p_venue: venueId, p_on: on }); thVd.tables_held = r && "tables_held" in r ? !!r.tables_held : on;
        document.getElementById("ds-th-card").outerHTML = dsHeldHtml(thVd.tables_held); wireDsHeld(); }
      catch (e) { box.checked = !on; box.disabled = false; document.getElementById("ds-th-msg").innerHTML = note(errText(e)); }
    };
  };
  // first-incentive-web-02: "Your first incentive", filled in from the answer; one tap for each choice; what guests see.
  function guestCard() {
    const w = windows()[0], name = ls.venue_name || prof?.name || "";
    const photo = (prof?.photos || []).map((x) => (typeof x === "string" ? x : x?.url)).find(Boolean) || "";
    return ("<div class=\"fi-card\" style=\"max-width:320px;margin:0 0 14px\"><div class=\"card fcard\" aria-label=\"" + i18n.phrase("What guests see", true) + "\">\n      <div class=\"ph\">" + `${photo ? `<img src="${esc(photo)}" alt="" onerror="this.remove()">` : `<span class="initial">${esc(name.charAt(0) || "?")}</span>`}` + "</div>\n      <div class=\"row\" style=\"flex-wrap:wrap\"><div class=\"name\">" + `${esc(name)}` + "</div><span class=\"deal\" style=\"max-width:100%;white-space:normal\">" + i18n.phrase("%@% instant savings on food and drink", true, `${pct()}`) + "</span></div>\n      " + `${w ? ("<div class=\"next\">" + `${SHORT[w.weekdays[0]]}` + " " + `${time12(w.start)}` + " · <span class=\"left\">" + i18n.phrase("%@ table%@ left", true, `${tables()}`, `${tables() === 1 ? "" : "s"}`) + "</span></div>") : ""}` + "</div></div>");
  }
  function reviewBody() {
    const pl = ls.pledge || {}, first = !approved;
    const pill = (cls, k, v, on, l) => `<button type="button" class="pill ${cls}" data-${k}="${v}" aria-pressed="${on}">${l}</button>`;
    return ("<h1 class=\"q\">" + `${first ? i18n.phrase("Your first offer", true) : i18n.ui("Your offer")}` + "</h1><p class=\"sub\">" + `${first ? i18n.phrase("We filled this in from your answer. Tap anything to change it.", true) : i18n.phrase("This is what diners will see.", true)}` + "</p>\n      <div class=\"crd\"><div class=\"kv\"><span>" + i18n.phrase("When", true) + "</span><span style=\"text-align:right\">" + `${windows().map((w) => `${dayList(w.weekdays)} ${winLabel(w)}`).join("<br>") || "—"}` + "<br><button type=\"button\" class=\"later\" id=\"fi-times\" style=\"width:auto;padding:4px 0\">" + i18n.phrase("Change times", true) + "</button></span></div>\n        <div class=\"kv\"><span>" + i18n.phrase("Percent off", true) + "</span><span class=\"pills\" role=\"group\" aria-label=\"" + i18n.phrase("Percent off", true) + "\" style=\"justify-content:flex-end\">" + `${pctChoices(ls).map((n) => pill("pk", "p", n, pct() === n, `${n}%`)).join("")}` + "</span></div>\n        <div class=\"kv\"><span>" + i18n.phrase("Tables each time", true) + "<small class=\"sub small\" style=\"display:block\">" + i18n.phrase("Up to 5", true) + "</small></span><span class=\"pills\" role=\"group\" aria-label=\"" + i18n.phrase("Tables each time", true) + "\" style=\"align-items:center\"><button type=\"button\" class=\"pill fi-t\" data-d=\"-1\" aria-label=\"" + i18n.phrase("One table less", true) + "\" " + `${tables() <= 1 ? "disabled" : ""}` + ">−</button><b id=\"ds-tables\" style=\"min-width:2em;text-align:center\">" + `${tables()}` + "</b><button type=\"button\" class=\"pill fi-t\" data-d=\"1\" aria-label=\"" + i18n.phrase("One table more", true) + "\" " + `${tables() >= 5 ? "disabled" : ""}` + ">+</button></span></div>\n        <div class=\"kv\"><span>" + i18n.phrase("What it comes off", true) + "</span><span>" + i18n.phrase("Food and drink", true) + "</span></div>\n        <div class=\"kv\"><span>" + i18n.phrase("Each guest also orders", true) + "</span><span>" + `${reqs().length ? reqs().map((r) => `1 ${r.label.toLowerCase()}`).join(" and ") : pct() < 50 && items2().length ? i18n.phrase("Nothing (extras are only for 50% off)", true) : i18n.phrase("Nothing", true)}` + "</span></div></div>\n      <p class=\"sub small\" style=\"margin:14px 0 6px\"><b>" + i18n.phrase("What guests see", true) + "</b></p>" + `${guestCard()}` + "\n      " + `${approved && dsHeldShown(thVd) ? dsHeldHtml(!!thVd.tables_held) : ""}` + "\n      " + `${uncovered().map((d) => ("<div class=\"msg info\"><b>" + i18n.phrase("%@ has no offer tables.", true, `${DAYS[d]}`) + "</b> " + i18n.phrase("Early Bird needs at least one table each day you list.", true) + "<div class=\"pills\"><button type=\"button\" class=\"pill fix\" data-day=\"" + `${d}` + "\">" + i18n.phrase("Add 1 table, 5:00–6:30PM", true) + "</button><button type=\"button\" class=\"pill leave\" data-day=\"" + `${d}` + "\">" + i18n.phrase("Leave %@ out", true, `${SHORT[d]}`) + "</button></div></div>")).join("")}` + "\n      " + `${wordingChanged() && pl.version ? ("<div class=\"pledge\"><div class=\"title\">" + `${esc(pl.title || i18n.phrase("Our fair-offer promise", false))}` + "</div><ul>" + `${(pl.statements || []).map((s) => `<li>${esc(s)}</li>`).join("")}` + "</ul><label class=\"check\"><input type=\"checkbox\" id=\"ds-pl\"><span>" + i18n.phrase("You changed what each guest orders, so check the box again: %@", true, `${esc((pl.checkbox || "We agree to all three, for <restaurant name>.").replace(/<restaurant name>/i, ls.venue_name || "our restaurant"))}`) + "</span></label></div>") : ""}` + "\n      <p class=\"sub small\">" + `${approved ? i18n.phrase("Saving changes your live offer at once.", true) : i18n.phrase("Nothing goes to guests yet. Next you'll agree to honor it and send it, from your listing page.", true)}` + "</p>\n      " + `${foot(approved ? i18n.phrase("Save: diners see it now", false) : i18n.phrase("Save my offer", false), null, windows().length > 0)}`);
  }
  function meals() {
    const used = new Set(), out = [], days = open().filter((d) => !(S.leave || []).includes(d));
    for (const w of [...windows()].sort((a, b) => (a.share ?? 1) - (b.share ?? 1))) {
      const wd = w.weekdays.filter((d) => days.includes(d) && !out.some((o) => o.weekdays.includes(d) && meet(o, w)));   // first-incentive-web-02
      if (!wd.length) continue;
      out.push({ meal: w.meal, start: w.start, end: w.end, weekdays: wd.sort(), tables: tables() });
    }
    return out;
  }

  // ── like-app-01 (owner 17 Dec: "the set up on the website i want to be the same as how it looks in the app"): a first offer
  // is the app's one screen, "Check your offer" (RestoFlowOffer.swift + IncentiveForm): the % off (25–50, 40 to start, as the
  // app), When (11 am–12 pm, 2–5 pm, 5–6 pm, Pick a time), Days, Tables at this price, Guests per table, Save, Skip for now.
  // Their opening hours (saved, or Google Maps' from "Confirm your restaurant") set the days it starts on and show above it.
  // Saves as the review step does (save_deal_setup, then quick_deal behind the Terms). An offer already saved, or a live
  // restaurant, keeps the old steps.
  const CHECK = 8;
  const PRESET_TIMES = [[660, 720], [840, 1020], [1020, 1080]];
  // global12b: outside English, the language's own clock (time12 = i18n.time), e.g. fr "17:00–18:30"
  const hm24 = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const range = (s, e) => i18n.language !== "en" ? `${hm24(s)}–${hm24(e)}` : rangeEn(s, e);   // offer-hours-words-02: 24-hour outside English (no "12 a.m.")
  const rangeEn = (s, e) => { const t = (m) => { const h = Math.floor(m / 60) % 24, mm = m % 60, h12 = h % 12 || 12; return `${h12}${mm ? `:${String(mm).padStart(2, "0")}` : ""}`; }, ap = (m) => (Math.floor(m / 60) % 24 < 12 ? "am" : "pm"); const w = (m) => (m % 1440 === 0 ? "midnight" : m % 1440 === 720 ? "noon" : ""), one = (m) => w(m) || `${t(m)} ${ap(m)}`;   // offer-hours-words-02
    if (w(s) || w(e) || Math.floor(s / 720) !== Math.floor(e / 720)) return `${one(s)}–${one(e)}`;
    return ap(s) === ap(e) ? `${t(s)}–${t(e)} ${ap(e)}` : `${t(s)} ${ap(s)}–${t(e)} ${ap(e)}`; };
  const hoursList = () => {   // resto-preview-26: [{ d, o, c, late }], up to two spans a day, c past 1440 = after midnight
    const out = [], same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];
    for (const d of open()) {
      const mine = (S.plan.hours || {})[d], g = gPairs[d], own = S.ownerPairs?.[d], lst = (data.hours || {})[d];
      let pairs = null;
      if (mine && !(g && same(mine, g[0])) && !(own && own.length === 1 && same(mine, own[0])) && !same(mine, lst)) pairs = [mine];
      else if (own?.length) pairs = own;
      else if (g?.length && (!lst || lst[0] === g[0][0])) pairs = g;
      else if (mine || lst) pairs = [mine || lst];
      (pairs || []).forEach((x) => { const o = mins(x[0]); let c = mins(x[1]); const late = !own && !g && x[1] === "23:59"; if (late) c = 1440; else if (c <= o) c += 1440; out.push({ d, o, c, late }); });
    }
    return out;
  };
  const hoursShown = () => hoursKnown || S.fromGoogle || !!(S.ownerPairs && Object.keys(S.ownerPairs).length);
  const hourLines = () => {
    // like-app-03: one time format, the app's (IncentiveDraft.range: "11:30 am–9 pm", "2–5 pm")
    const h = hoursList(), order = [1, 2, 3, 4, 5, 6, 0], hm = (m) => { if (i18n.language !== "en") return time12(`${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`); const h = Math.floor(m / 60) % 24, mm = m % 60; return `${h % 12 || 12}${mm ? `:${String(mm).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`; }, text = (d) => { const xs = h.filter((y) => y.d === d); return xs.length ? xs.map((x) => (x.late ? i18n.phrase("%@–after midnight", false, `${hm(x.o)}`) : range(x.o % 1440, x.c % 1440 || 1440))).join(", ") : i18n.phrase("Closed", false); };
    const out = []; let i = 0;
    while (i < 7) { let j = i; while (j + 1 < 7 && text(order[j + 1]) === text(order[i])) j++; out.push(`${i === j ? SHORT[order[i]] : `${SHORT[order[i]]}–${SHORT[order[j]]}`}: ${text(order[i])}`); i = j + 1; }
    return out;
  };
  // fit-save-web-01: the first tables at the offer's percent, the ones after that lower (0813, 1265). c.first: undefined = not asked
  // here (nothing is sent), 0 = off. The lower percent: at least 5 points less, never under 10%.
  function keptSetup() { return firstSetup(venueId); }   // web-ending09
  // owner-conflicts-03: the old screen's default for the rest, the app's rule max(10, % - 20) (was max(30, % - 20)); still at least 5 under
  const laterOf = (c) => Math.max(10, Math.min(c.later ?? Math.max(10, c.pct - 20), c.pct - 5));
  const drops = (c) => c.first > 0 && laterOf(c) < c.pct && c.tables > c.first;
  const firstKeys = (c) => (c.first == null ? {} : c.first > 0 && c.pct > 10 ? { first_tables: Math.min(c.first, 10), later_percent: laterOf(c) } : { first_tables: 0 });
  const firstCard = (c, stepper) => {
    if (c.first == null || c.pct <= 10) return "";
    const on = c.first > 0, n = Math.min(c.first, c.tables), many = (k) => i18n.phrase("%@ table%@", false, `${k}`, `${k === 1 ? "" : "s"}`);
    const words = !on ? i18n.phrase("Every table gets %@% off.", false, `${c.pct}`) : !drops(c) ? (c.tables === 1 ? i18n.phrase("Your table gets %@% off.", false, `${c.pct}`) : i18n.phrase("All %@ get %@% off.", false, `${many(c.tables)}`, `${c.pct}`))
      : i18n.phrase("%@ %@% off. After that, %@% off.", false, `${n === 1 ? i18n.phrase("The first table booked each time gets", true) : i18n.phrase("The first %@ booked each time get", true, `${many(n)}`)}`, `${c.pct}`, `${laterOf(c)}`);
    return ("<div class=\"eck-ft\"><label class=\"eck-sw\"><span><b>" + i18n.phrase("More off for your first tables", true) + "</b><small aria-live=\"polite\">" + `${words}` + `${drops(c) ? ("<br>" + i18n.phrase("Guests who come right now get %@%.", true, `${c.pct}`)) : ""}` + "</small></span><input type=\"checkbox\" role=\"switch\" id=\"ck-ft\" " + `${on ? "checked" : ""}` + "></label>\n      " + `${on ? ("<div class=\"eck-line\"><p class=\"eck-lab\">" + i18n.phrase("FIRST TABLES", true) + "</p>" + `${stepper("first", n, 1, Math.min(10, c.tables))}` + "</div>") : ""}` + "\n      " + `${on && drops(c) ? ("<div class=\"eck-line\"><label class=\"eck-lab\" for=\"ck-later\">" + i18n.phrase("AFTER THAT", true) + "</label><select id=\"ck-later\">" + `${Array.from({ length: (c.pct - 10) / 5 }, (_, i) => c.pct - 5 - i * 5).map((p) => ("<option value=\"" + `${p}` + "\" " + `${p === laterOf(c) ? "selected" : ""}` + ">" + i18n.phrase("%@% off", true, `${p}`) + "</option>")).join("")}` + "</select></div>") : ""}` + "</div>");
  };
  const ckInit = () => {
    if (S.ck) return;
    if (oneEdit) {   // owner-web-offer-simple-02: the time being changed, or a new one on the days with no time yet
      const m = editIdx != null ? liveMeals[editIdx] : null, d0 = thVd?.discount ?? ls.setup?.discount ?? ls.discount;
      // draft-pct-03: not approved yet = the editor opens on the % the owner saved, not the stale deal row's
      const d0d = ls?.status !== "approved" && Number.isInteger(ls?.discount) ? ls.discount : d0;
      const free = [0, 1, 2, 3, 4, 5, 6].filter((d) => !liveMeals.some((x) => x.weekdays.includes(d)));
      const s = m ? mins(m.start) : 1020, e = m ? mins(m.end) : 1080;
      S.ck = { pct: pctChoices(ls).includes(d0d) ? d0d : 40, s, e, days: m ? [...m.weekdays] : free.length ? free : [0, 1, 2, 3, 4, 5, 6], tables: m ? m.tables : 10,
        party: ls.setup?.max_party || 8, custom: !PRESET_TIMES.some(([a, b]) => a === s && b === e) };
      return;
    }
    // resto-preview-23: coming back to change it, the saved offer is filled in (time, days, percent, tables, guests per table)
    const w0 = (S.plan.windows || [])[0];
    if (w0 && !approved) {
      const kept = keptSetup();   // web-ending09
      const s0 = mins(w0.start), e0 = mins(w0.end), km = kept?.meals?.[0];
      S.ck = { picked: true, pct: S.plan.discount ?? kept?.discount ?? 40, s: s0, e: e0, days: [...(w0.weekdays || [])].sort(), tables: S.plan.tables || km?.tables || 10,
        ...(Number.isInteger(kept?.first_tables) ? { first: kept.first_tables, later: kept.later_percent } : {}),
        party: kept?.max_party || 8, custom: !PRESET_TIMES.some(([a, b]) => a === s0 && b === e0) };
      return;
    }
    let s = 840, e = 1020, days = [0, 1, 2, 3, 4, 5, 6];
    if (hoursShown()) {
      const h = hoursList(), fits = (d, a, b) => h.some((x) => x.d === d && x.o <= a && x.c >= b), od = [...new Set(h.map((x) => x.d))];
      let ds = od.filter((d) => fits(d, s, e));
      if (!ds.length && h.length) { const f = [...h].sort((a, b) => a.d - b.d || a.o - b.o)[0], s2 = Math.ceil(f.o / 30) * 30, e2 = Math.min(s2 + 120, Math.floor(Math.min(f.c, 1410) / 30) * 30); if (e2 > s2) { s = s2; e = e2; ds = od.filter((d) => fits(d, s, e)); } }
      days = ds.length ? ds : od.length ? od : days;
    }
    S.ck = { pct: S.plan.discount ?? 40, s, e, days: days.sort(), tables: 10, party: 8, custom: false, ...(S.fit || {}), fromCheck: !!S.fit };   // fit-save-web-01: S.fit first · resto-preview-27 (owner 18 Dec: "Default to 8 guests and 10 offers for the quantity"; was 3 tables, up to 6 guests)
  };
  function checkBody() {
    ckInit();
    // like-app-08 (owner 17 Dec ~7:35 PM): the first offer asks "When are your slow days or times?": set them now (the quiet
    // grid, then back here) or set it later (a reminder 2 weeks before launch). Placeholder words until the app's come.
    const slowAsk = () => ("<div class=\"eck-slow\"><p class=\"eck-slow-q\">" + i18n.phrase("When are your slow days or times?", true) + "</p>\n      " + `${S.quietSaved ? `<p class="eck-slow-s">${esc(S.quietSaved)} <button type="button" class="eck-link" id="ck-slow-now">${i18n.ui("Change")}</button></p>`
        : ("<div class=\"eck-row eck-slow-pick\"><button type=\"button\" class=\"eck-pill\" id=\"ck-slow-now\" aria-pressed=\"false\">" + i18n.phrase("Set them now", true) + "</button><button type=\"button\" class=\"eck-pill\" id=\"ck-slow-later\" aria-pressed=\"" + `${S.slowLater ? "true" : "false"}` + "\">" + i18n.phrase("Set it later", true) + "</button></div>\n        " + `${S.slowLater ? ("<p class=\"eck-slow-s\">" + i18n.phrase("You can set them later from your checklist.", true) + "</p>") : ""}`)}` + "</div>");
    const c = S.ck, isPreset = PRESET_TIMES.some(([a, b]) => a === c.s && b === c.e) && !c.custom;
    const dot = (cls, attr, on, label, aria) => `<button type="button" class="eck-dot ${cls}" ${attr} aria-pressed="${on}" ${aria ? `aria-label="${aria}"` : ""}>${label}</button>`;
    const stepper = (id, val, lo, hi, prefix = "") => ("<span class=\"eck-step\"><button type=\"button\" class=\"eck-pm\" data-s=\"" + `${id}` + "\" data-d=\"-1\" aria-label=\"" + i18n.phrase("One less", true) + "\" " + `${val <= lo ? "disabled" : ""}` + ">−</button><b>" + `${prefix ? `<small>${prefix}</small>` : ""}` + "<i>" + `${val}` + "</i></b><button type=\"button\" class=\"eck-pm\" data-s=\"" + `${id}` + "\" data-d=\"1\" aria-label=\"" + i18n.phrase("One more", true) + "\" " + `${val >= hi ? "disabled" : ""}` + ">+</button></span>");
    const bad = c.e <= c.s;
    return ("<div class=\"eck\">\n      " + `${hoursShown() ? ("<div class=\"eck-hours\"><p class=\"eck-lab\">" + i18n.phrase("YOUR HOURS · %@", true, `${hoursKnown ? i18n.phrase("FROM YOUR LISTING", true) : i18n.phrase("FROM GOOGLE MAPS", true)}`) + "</p>" + `${hourLines().map((l) => `<p class="eck-hl">${esc(l)}</p>`).join("")}` + "<p class=\"eck-note\">" + i18n.phrase("Check the days and time for your offer below.%@", true, `${first ? "" : (" <button type=\"button\" class=\"eck-link\" id=\"ck-hours\">" + i18n.phrase("Change hours", true) + "</button>")}`) + "</p></div>") : ""}` + "\n      " + `${first ? slowAsk() : ""}` + `${first ? "" : ("<div class=\"eck-quiet\"><span><b class=\"eck-lab\">" + i18n.phrase("QUIET TIMES", true) + "</b><small>" + `${S.quietSaved ? esc(S.quietSaved) : i18n.phrase("Optional. When do tables sit empty?", true)}` + "</small></span><button type=\"button\" class=\"eck-pill\" id=\"ck-quiet\">" + `${S.quietSaved ? i18n.ui("Change") : i18n.phrase("Set them", true)}` + "</button></div>")}` + "\n      " + `${c.fromCheck ? ("<p class=\"eck-fit\">" + i18n.phrase("From the check you did. You can change everything.", true) + "</p>") : ""}` + "\n      <p class=\"eck-lab eck-c\">" + i18n.phrase("INSTANT SAVINGS ON FOOD AND DRINK", true) + "</p>\n      <div class=\"eck-big\" aria-live=\"polite\">" + `${c.pct}` + "%</div>\n      <div class=\"eck-row eck-c\" role=\"group\" aria-label=\"" + i18n.phrase("Percent off", true) + "\">" + `${pctChoices(ls).map((n) => dot("eck-p", `data-p="${n}"`, c.pct === n, n, i18n.phrase("%@% off", false, `${n}`))).join("")}` + "</div>\n      <p class=\"eck-lab\">" + i18n.phrase("WHEN", true) + "</p>\n      <div class=\"eck-row eck-when\" role=\"group\" aria-label=\"" + i18n.phrase("When", true) + "\">" + `${PRESET_TIMES.map(([a, b]) => `<button type="button" class="eck-pill eck-t" data-a="${a}" data-b="${b}" aria-pressed="${isPreset && c.s === a && c.e === b}">${range(a, b)}</button>`).join("")}` + "<button type=\"button\" class=\"eck-pill\" id=\"ck-own\" aria-pressed=\"" + `${!isPreset}` + "\">" + `${isPreset ? i18n.phrase("Pick a time", true) : range(c.s, c.e)}` + "</button></div>\n      " + `${!isPreset ? `<div class="eck-row" style="gap:10px;align-items:end"><label class="field"><span>${i18n.ui("From")}</span><select id="ck-from" aria-label="${i18n.ui("From")}">${opts(c.s, 300, 1380)}</select></label><label class="field"><span>${i18n.ui("To")}</span><select id="ck-to" aria-label="${i18n.ui("To")}">${opts(c.e, 330, 1410)}</select></label></div>` : ""}` + "\n      " + `${cfgNow?.arrive_by_window === true ? ("<p class=\"eck-note\">" + i18n.phrase("Guests can arrive any time until the offer ends.", true) + "</p>") : ""}` + "\n      <p class=\"eck-lab\">" + i18n.phrase("DAYS", true) + "</p>\n      <div class=\"eck-row eck-days\" role=\"group\" aria-label=\"" + `${i18n.ui("Days")}` + "\">" + `${[1, 2, 3, 4, 5, 6, 0].map((k) => dot("eck-d", `data-d="${k}"`, c.days.includes(k), SHORT[k], DAYS[k])).join("")}` + "</div>\n      <div class=\"eck-line\"><p class=\"eck-lab\">" + `${c.first == null ? i18n.phrase("TABLES AT THIS PRICE", true) : i18n.phrase("TABLES EACH TIME", true)}` + "</p>" + `${stepper("tables", c.tables, 1, 50)}` + "</div>\n      " + `${firstCard(c, stepper)}` + "\n      <div class=\"eck-line\"><p class=\"eck-lab\">" + i18n.phrase("GUESTS PER TABLE", true) + "</p>" + `${stepper("party", c.party, 1, 12, i18n.phrase("Up to", false))}` + "</div>\n      " + `${bad ? ("<div class=\"msg\">" + i18n.phrase("That time ends before it starts. Pick an end after %@.", true, `${esc(time12(hhmm(c.s)))}`) + "</div>") : ""}` + "\n      " + `${S.msg ? note(S.msg) : ""}` + "\n      <div class=\"eck-foot\"><button class=\"eck-save\" type=\"button\" id=\"ck-save\" " + `${bad || !c.days.length ? "disabled" : ""}` + ">" + `${i18n.ui("Save")}` + "</button><button type=\"button\" class=\"eck-link eck-skip\" id=\"ck-skip\">" + (oneEdit ? i18n.phrase("Cancel", true) : i18n.phrase("Skip for now", true)) + "</button>" + (editIdx != null && liveMeals.length > 1 ? "<button type=\"button\" class=\"eck-link eck-skip\" id=\"ck-rm\">" + i18n.phrase("Remove this time", true) + "</button>" : "") + "</div></div>");
  }
  function wireCheck($, all) {
    const c = S.ck;
    const changed = (f) => (...a) => { c.fromCheck = false; f(...a); };   // fit-save-web-01: the line about the check goes after a change
    const ft = $("ck-ft"), lt = $("ck-later");
    if (ft) ft.onchange = changed(() => { c.first = ft.checked ? Math.min(3, c.tables) : 0; draw(); $("ck-ft")?.focus({ preventScroll: true }); });
    if (lt) lt.onchange = changed(() => { c.later = +lt.value; draw(); $("ck-later")?.focus({ preventScroll: true }); });
    all(".eck-p").forEach((b) => (b.onclick = () => { c.fromCheck = false; c.pct = +b.dataset.p; S.plan.discount = c.pct; draw(); }));
    all(".eck-t").forEach((b) => (b.onclick = () => { c.fromCheck = false; c.picked = true; c.s = +b.dataset.a; c.e = +b.dataset.b; c.custom = false; S.msg = ""; draw(); }));
    const own = $("ck-own"); if (own) own.onclick = () => { c.fromCheck = false; c.picked = true; c.custom = true; draw(); };
    const f = $("ck-from"), t = $("ck-to");
    if (f) f.onchange = () => { c.picked = true; c.s = +f.value; if (c.e <= c.s) c.e = Math.min(c.s + 60, 1410); draw(); };
    if (t) t.onchange = () => { c.picked = true; c.e = +t.value; draw(); };
    all(".eck-d").forEach((b) => (b.onclick = () => { c.fromCheck = false; c.picked = true; const d = +b.dataset.d; c.days = c.days.includes(d) ? c.days.filter((x) => x !== d) : [...c.days, d].sort(); draw(); }));
    all(".eck-pm").forEach((b) => (b.onclick = () => { c.fromCheck = false; const k = b.dataset.s, lim = k === "tables" ? [1, 50] : k === "first" ? [1, Math.min(10, c.tables)] : [1, 12]; c[k] = Math.min(lim[1], Math.max(lim[0], (k === "first" ? Math.min(c.first, c.tables) : c[k]) + +b.dataset.d)); draw(); }));
    const h = $("ck-hours"); if (h) h.onclick = () => { S.ret = CHECK; S.step = 1; S.msg = ""; draw(); };
    if ($("ck-slow-now")) $("ck-slow-now").onclick = () => { S.msg = ""; S.slowLater = false; S.step = QUIET; draw(); window.scrollTo(0, 0); };
    if ($("ck-slow-later")) $("ck-slow-later").onclick = () => { S.slowLater = !S.slowLater; draw(); };
    if ($("ck-quiet")) $("ck-quiet").onclick = () => { S.msg = ""; S.step = QUIET; draw(); window.scrollTo(0, 0); };
    // owner-web-offer-simple-02: the whole list of times goes to quick_deal (as the old form did), this one changed, added or taken out
    // offer-grid-04: saveTimes is now above pickBody (the hours grid and the offer questions save with it too)
    if ($("ck-rm")) $("ck-rm").onclick = () => busy(i18n.phrase("Saving your offer…", false), () => saveTimes(liveMeals.filter((_, i) => i !== editIdx), c));
    $("ck-skip").onclick = async () => { if (oneEdit) return navigate(`#/biz/v/${venueId}?tab=deals`); S.msg = ""; S.plan.step = 7; await rpc("save_deal_setup", { p_venue: venueId, p_plan: clean(S.plan) }).catch(() => null); navigate(first ? `#/biz/confirm/${venueId}` : `#/biz/v/${venueId}`); };   // nothing saved as an offer or as hours
    $("ck-save").onclick = () => busy(i18n.phrase("Saving your offer…", false), async () => {
      const meal = c.s < 660 ? "breakfast" : c.s < 960 ? "lunch" : "dinner";
      if (oneEdit) { const w = { meal, start: hhmm(c.s), end: hhmm(c.e), weekdays: [...c.days].sort(), tables: c.tables }, ms = liveMeals.slice(); if (editIdx != null) ms[editIdx] = w; else ms.push(w); return saveTimes(ms, c); }
      const win = { meal, start: hhmm(c.s), end: hhmm(c.e), weekdays: [...c.days].sort(), tables: c.tables };
      // offer-grid-04: a live restaurant keeps its own conditions and requirements (liveWords)
      const setup = { meals: [win], closed_days: [0, 1, 2, 3, 4, 5, 6].filter((d) => !c.days.includes(d)), ...(approved ? liveWords() : { requirements: [], conditions: CONDITIONS }),
        discount: c.pct, ...(approved ? {} : { scope: scope() }), max_party: c.party, ...firstKeys(c) };   // fit-save-web-01: firstKeys
      S.plan.windows = [{ meal, start: win.start, end: win.end, weekdays: win.weekdays }]; S.plan.discount = c.pct; S.plan.tables = c.tables;
      S.plan.step = 7; await rpc("save_deal_setup", { p_venue: venueId, p_plan: clean(S.plan) }).catch(() => null);
      await saveHours();   // the hours shown above (Google Maps') become their opening hours, as "Which days are you open?" does
      if (first) {
        // like-app-06 (owner 17 Dec, app s581): the Terms and sending the offer are "Your commitment", the last step
        // (api.go_live_when_ready, as the app's "I commit"). Here the offer is only kept: this tab, plus the plan above.
        const dl = [1, 2, 3, 4, 5, 6, 0].filter((d) => c.days.includes(d)).map((d) => SHORT[d]).join(", ");
        try {
          sessionStorage.setItem(`eb.firstdeal.${venueId}`, `${c.pct}% off${drops(c) ? `, then ${laterOf(c)}% off` : ""} food and drink · ${dl} · ${range(c.s, c.e)} · ${c.tables} table${c.tables === 1 ? "" : "s"}`);
          sessionStorage.setItem(`eb.firstsetup.${venueId}`, JSON.stringify(setup)); sessionStorage.setItem(`eb.setupby.${venueId}`, Auth.session()?.user?.id || "");
        } catch { /* private browser */ }
        return navigate(`#/biz/confirm/${venueId}`);
      }
      await withTerms(venueId, async () => {
        try { return await rpc("quick_deal", { p_venue: venueId, p_setup: setup }); }
        catch (e) { if (!/not_allowed|max_party/.test(String(e?.message || e?.code || e))) throw e; const { max_party, ...rest } = setup; return rpc("quick_deal", { p_venue: venueId, p_setup: rest }); }   // a manager can't set guests per table
      });
      toast(i18n.phrase("Offer saved.", false));
      navigate(`#/biz/v/${venueId}?saved=1`);
    });
  }
  const CK_CSS = `.eck{max-width:460px;margin:0 auto;padding-bottom:8px}.eck-lab{font-size:12px;font-weight:700;letter-spacing:.06em;color:#5f6673;margin:14px 0 7px}
.eck-c{text-align:center;justify-content:center}.eck-big{margin:2px auto 10px;width:max-content;padding:2px 16px;border-radius:14px;background:#EDC457;color:#1e1b19;font-weight:800;font-size:46px;letter-spacing:-1.2px;line-height:1.1}
.eck-row{display:flex;gap:8px;flex-wrap:wrap}.eck-dot{width:40px;height:40px;border-radius:50%;border:0;background:#f0f1f4;color:#14171f;font-weight:600;font-size:15px;cursor:pointer}
.eck-dot[aria-pressed=true]{background:#14171f;color:#fff}.eck-pill{height:42px;padding:0 16px;border-radius:999px;border:1px solid #e3e5ea;background:#fff;color:#14171f;font-weight:600;font-size:15px;cursor:pointer}
.eck-pill[aria-pressed=true]{background:#14171f;color:#fff;border-color:#14171f}.eck-line{display:flex;align-items:center;justify-content:space-between;margin-top:14px}.eck-line .eck-lab{margin:0}
.eck-step{display:flex;align-items:center;gap:10px}.eck-step b{display:flex;align-items:baseline;justify-content:center;gap:4px;width:76px;font-weight:800}.eck-step b i{font-style:normal;font-size:26px;line-height:1}.eck-step small{font-size:14px;font-weight:600;color:#5f6673}
.eck-when{flex-wrap:nowrap;gap:6px}html:not([lang|=en]) .eck-when{flex-wrap:wrap}.eck-when .eck-pill{flex:1 1 auto;min-width:0;padding:0 8px;font-size:14px;height:40px;white-space:nowrap}
.eck-days{flex-wrap:nowrap;justify-content:space-between;gap:4px}.eck-days .eck-dot{width:46px;height:40px;border-radius:20px;font-size:13px;font-weight:700}
.eck-pm{width:40px;height:40px;border-radius:50%;border:1px solid #e3e5ea;background:#fff;font-size:22px;line-height:1;cursor:pointer}.eck-pm:disabled{opacity:.35}
.eck-hours{border:1px solid #e3e5ea;border-radius:14px;padding:10px 12px;margin-top:4px}.eck-hours .eck-lab{margin:0 0 6px;font-size:11px}.eck-hl{margin:0;font-weight:600;font-size:14px;color:#14171f}
.eck-note{margin:6px 0 0;font-size:12px;color:#5f6673}.eck-link{background:none;border:0;padding:0;color:#14171f;font-weight:600;text-decoration:underline;cursor:pointer;font-size:inherit}
.eck-foot{position:sticky;bottom:0;background:rgba(255,255,255,.97);box-shadow:0 -1px 0 #eceef2;padding:10px 0 4px;margin-top:16px;display:flex;flex-direction:column;align-items:center;gap:6px}
.eck-save{width:100%;height:52px;border-radius:999px;border:0;background:#FFE450;color:#14171f;font-weight:700;font-size:17px;cursor:pointer}.eck-save:disabled{opacity:.45}
.eck-skip{font-size:14px;min-height:44px}
.eck-fit{margin:12px 0 0;padding:12px;border-radius:14px;background:#f2f2f7;font-size:14px;font-weight:600;color:#14171f;text-align:center}
.eck-ft{background:#f2f2f7;border-radius:16px;padding:14px;margin-top:14px}.eck-sw{display:flex;align-items:center;gap:14px;cursor:pointer}.eck-sw span{flex:1;min-width:0}.eck-sw b{display:block;font-size:16px;font-weight:600;color:#14171f}.eck-sw small{display:block;margin-top:3px;font-size:14px;line-height:1.35;color:#5f6673}
.eck-sw input{appearance:none;-webkit-appearance:none;flex:none;width:51px;height:31px;margin:0;border-radius:16px;background:#e3e3e8;position:relative;cursor:pointer;transition:background .2s}.eck-sw input::after{content:"";position:absolute;left:2px;top:2px;width:27px;height:27px;border-radius:50%;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.2);transition:transform .2s}.eck-sw input:checked{background:#34c759}.eck-sw input:checked::after{transform:translateX(20px)}.eck-sw input:focus-visible{outline:2px solid #14171f;outline-offset:2px}
.eck-ft .eck-lab{white-space:nowrap}.eck-ft select{width:auto;min-width:112px;height:40px;border:0;border-radius:10px;background:#fff;color:#14171f;font-size:16px;font-weight:600;font-family:inherit;padding:0 10px}@media(prefers-reduced-motion:reduce){.eck-sw input,.eck-sw input::after{transition:none}}
.eck-slow{border:1px solid #e3e5ea;border-radius:14px;padding:12px;margin:10px 0 4px}.eck-slow-q{margin:0 0 10px;font-size:17px;font-weight:700;color:#14171f}
.eck-slow-pick .eck-pill{flex:1}.eck-pill[aria-pressed=true]{background:#14171f;color:#fff;border-color:#14171f}.eck-slow-s{margin:10px 0 0;font-size:14px;color:#5f6673}
.eck-quiet{display:flex;align-items:center;justify-content:space-between;gap:12px;border:1px solid #e3e5ea;border-radius:14px;padding:10px 12px;margin-top:10px}.eck-quiet span{display:flex;flex-direction:column}.eck-quiet b.eck-lab{margin:0 0 2px;font-size:11px}.eck-quiet small{font-size:12px;color:#5f6673}.eck-quiet .eck-pill{height:36px;font-size:14px}
.eq-t{font-size:28px;font-weight:800;letter-spacing:-.8px;color:#14171f;margin:6px 0 0;line-height:1.15}.eq-sub{font-size:15px;color:#5f6673;margin:6px 0 0}
.eq-grid{display:grid;grid-template-columns:46px repeat(7,1fr);gap:4px;margin-top:14px;touch-action:none;user-select:none;-webkit-user-select:none}
.eq-day{text-align:center;font-size:11px;font-weight:600;color:#14171f;display:flex;flex-direction:column;justify-content:flex-end;min-height:26px}.eq-day small{font-size:8.5px;font-weight:500;color:#9aa0aa}.eq-shut{color:#9aa0aa}
.eq-h{font-size:11px;font-weight:600;color:#5f6673;display:flex;align-items:center;height:30px;white-space:nowrap}
.eq-c{height:30px;border-radius:6px;background:#fff;border:1.5px solid #cfd3da;box-sizing:border-box;cursor:pointer}.eq-c.eq-on{background:#14171f;border-color:#14171f}
.eq-c.eq-x{border:0;cursor:default;background:repeating-linear-gradient(135deg,#eef0f3 0 4px,#f7f8fa 4px 8px)}
.eq-key{display:flex;gap:16px;margin:12px 0 0 50px;font-size:12px;color:#5f6673}.eq-key span{display:flex;align-items:center;gap:6px}.eq-key .eq-c{display:inline-block;width:18px;height:14px;border-radius:4px}
/* resto-preview-25: the whole day, 24 rows; hours they're closed are grey but can still be picked. Swipe the hour labels to
   scroll the page (the grid itself paints). The upload card fills it in from a sales report. */
.eq-c{height:20px;border-radius:5px}.eq-h{height:20px;font-size:10px;touch-action:pan-y}
.eq-h{align-items:flex-start;line-height:1}.eq-h>i{font-style:normal;transform:translateY(-6px)}.eq-h.eq-end{height:0}.eq-day,.eq-corner{padding-bottom:9px!important}.eq-grid{gap:3px}
.eq-win{max-height:min(50vh,400px);overflow-y:auto;-webkit-overflow-scrolling:touch;margin-top:12px;border-top:1px solid #eef0f3;border-bottom:1px solid #eef0f3}.eq-win .eq-grid{margin-top:0}
.eq-day,.eq-corner{position:sticky;top:0;z-index:2;background:#fff;padding:6px 0 4px}
.eq-c.eq-off{background:#eceef2;border-color:#e3e5ea}.eq-c.eq-off.eq-on{background:#14171f;border-color:#14171f}
.eq-up{display:flex;gap:12px;align-items:center;margin:14px 0 0;padding:12px 14px;border:1px solid #e3e5ea;border-radius:14px;background:#fff;cursor:pointer}
.eq-up .ui{flex:none;width:40px;height:40px;border-radius:12px;background:#14171f;color:#fff;display:grid;place-items:center}
.eq-up b{display:block;font-size:15px;color:#14171f}.eq-up small{display:block;font-size:12.5px;color:#5f6673;margin-top:1px}
.eq-filled{margin:12px 0 0;padding:10px 12px;border-radius:12px;background:#eef6ee;color:#1f4d2b;font-size:13.5px;line-height:1.35}`;
  // quiet01 (owner 17 Dec 2026, "When are you quiet?": "the days of the week at the top … fill by just clicking and then
  // dragging your finger over … the days are the x-axis, the time of day is the y-axis. And then have a button for 'it
  // changes'"): the app's grid (RestoFlowQuiet.swift). Mon–Sun across, hours down with am/pm, only the hours they're open
  // (11 am–10 pm when none are known), closed days grey. Tap toggles; press and drag paints (from an empty hour fills, from a
  // filled one clears), pointer events so a finger and a mouse both work. Saves save_quiet_hours (d 1–7 Mon = 1, h, quiet);
  // "It changes week to week" saves source "varies" (1109; a server without it refuses, and it just goes back).
  const QUIET = 9;
  const QD = [[1, i18n.phrase("Mon", false)], [2, i18n.phrase("Tue", false)], [3, i18n.phrase("Wed", false)], [4, i18n.phrase("Thu", false)], [5, i18n.phrase("Fri", false)], [6, i18n.phrase("Sat", false)], [7, i18n.phrase("Sun", false)]];
  const qLabel = (h) => (h === 0 ? i18n.phrase("12 am", false) : h < 12 ? i18n.phrase("%@ am", false, `${h}`) : h === 12 ? i18n.phrase("12 pm", false) : i18n.phrase("%@ pm", false, `${h - 12}`));
  // resto-preview-25 (owner 18 Dec: "And the times of low business? Do we have a full day clock? With an option to upload?"):
  // every hour of the day, 12 am to 11 pm; their open hours stand out, the rest stay pickable
  const qHours = () => Array.from({ length: 24 }, (_, i) => i);
  const qHoursOld = () => { const h = hoursShown() ? hoursList() : []; if (!h.length) return [11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21]; const a = Math.max(0, Math.floor(Math.min(...h.map((x) => x.o)) / 60)), b = Math.min(23, Math.floor((Math.max(...h.map((x) => x.c)) - 1) / 60)); return Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i); };
  const qOpen = (d, hr) => { const h = hoursShown() ? hoursList() : []; if (!h.length) return true; const wd = d % 7, s0 = hr * 60, e0 = s0 + 60; return h.some((x) => (x.d === wd && x.o < e0 && x.c > s0) || (x.d === (wd + 6) % 7 && x.c > 1440 && x.c - 1440 > s0)); };
  // resto-preview-25: sales by weekday (0 = Sunday) and hour -> quiet cells. Same rule as api.suggested_quiet_hours: in the
  // hours they're open (or, with no hours known, the hours with sales), an hour under half that day's average is quiet.
  const QFAIL = i18n.phrase("We couldn't find order times in that file. Try an export of sales by order time, or mark the hours by hand.", false);
  const quietFrom = (hourly) => {
    const out = new Set(), known = hoursShown() && hoursList().length > 0;
    for (let d = 0; d < 7; d++) {
      const gd = d === 0 ? 7 : d, row = hourly[d] || [];
      const open = Array.from({ length: 24 }, (_, h) => h).filter((h) => (known ? qOpen(gd, h) : +row[h] > 0));
      if (!open.length) continue;
      const avg = open.reduce((a, h) => a + (+row[h] || 0), 0) / open.length;
      if (avg > 0) open.forEach((h) => { if ((+row[h] || 0) < avg / 2) out.add(gd * 24 + h); });
    }
    return out;
  };
  function quietGridBody() {
    S.qg ||= new Set();
    const rows = qHours(), dayOpen = (d) => rows.some((h) => qOpen(d, h));
    return ("<div class=\"eck eq\"><h1 class=\"eq-t\">" + i18n.phrase("When are you quiet?", true) + "</h1><p class=\"eq-sub\">" + i18n.phrase("Drag your finger over the hours that are usually quiet. Tap one to change it.", true) + "</p>\n      <label class=\"eq-up\" for=\"eq-file\"><span class=\"ui\" aria-hidden=\"true\"><svg width=\"20\" height=\"20\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 16V4M6 10l6-6 6 6M4 20h16\"/></svg></span>\n        <span><b>" + i18n.phrase("Fill it from a sales report", true) + "</b><small>" + i18n.phrase("A CSV or Excel export from Square, Toast, Clover… We mark the slow hours. You check them.", true) + "</small></span>\n        <input type=\"file\" id=\"eq-file\" accept=\".csv,text/csv,.xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel\" hidden></label>\n      " + `${S.qFilled ? `<p class="eq-filled" role="status">${esc(S.qFilled)}</p>` : ""}` + "\n      " + `${S.msg ? note(S.msg) : ""}` + "\n      " + `${hoursShown() ? ("<p class=\"eck-note\">" + i18n.phrase("The whole day. White: the hours you're open, as in Your hours. Grey: closed, but you can still mark them.", true) + "</p>") : ("<p class=\"eck-note\">" + i18n.phrase("We don't have your opening hours, so the whole day is open to mark.", true) + "</p>")}` + "\n      <div class=\"eq-win\" id=\"eq-win\"><div class=\"eq-grid\" id=\"eq-grid\" role=\"grid\" aria-label=\"" + i18n.phrase("Quiet hours, days across, times down", true) + "\">\n        <span class=\"eq-corner\"></span>" + `${QD.map(([d, n]) => `<span class="eq-day${dayOpen(d) ? "" : " eq-shut"}">${n}${dayOpen(d) ? "" : `<small>${i18n.ui("Closed")}</small>`}</span>`).join("")}` + "\n        " + `${rows.map((h) => `<span class="eq-h"><i>${qLabel(h)}</i></span>${QD.map(([d, n]) => { const k = d * 24 + h, on = qOpen(d, h); return `<span class="eq-c${on ? "" : " eq-off"}${S.qg.has(k) ? " eq-on" : ""}" data-k="${k}" role="gridcell" aria-label="${n} ${qLabel(h)}${on ? "" : i18n.phrase(", closed", true)}" aria-selected="${S.qg.has(k)}"></span>`; }).join("")}`).join("")}` + "<span class=\"eq-h eq-end\" aria-hidden=\"true\"><i>" + i18n.phrase("12 am", true) + "</i></span>\n      </div></div>\n      <div class=\"eq-key\" aria-hidden=\"true\"><span><i class=\"eq-c eq-on\"></i>" + i18n.phrase("Quiet", true) + "</span><span><i class=\"eq-c\"></i>" + `${i18n.ui("Open")}` + "</span>" + `${hoursShown() ? `<span><i class="eq-c eq-off"></i>${i18n.ui("Closed")}</span>` : ""}` + "</div>\n      <div class=\"eck-foot\"><button class=\"eck-save\" type=\"button\" id=\"eq-save\" " + `${S.qg.size ? "" : "disabled"}` + ">" + i18n.phrase("Save my quiet times", true) + "</button><button type=\"button\" class=\"eck-link eck-skip\" id=\"eq-varies\">" + i18n.phrase("It changes week to week", true) + "</button></div></div>");
  }
  function wireQuiet($) {
    const g = $("eq-grid"), save = $("eq-save");
    let mode = null;
    const cellAt = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY); return el && el.classList.contains("eq-c") && el.dataset.k ? el : null; };
    // resto-preview-25: the sales report fills the grid (CSV read here; Excel, or a CSV we can't read, goes to deal-setup read_pos)
    // resto-preview-25: the 24 hours sit in a window that opens at the hour before they open (or the first quiet hour)
    // and keeps its place across redraws; the day names stay at the top
    const win = $("eq-win");
    if (win) {
      const labels = win.querySelectorAll(".eq-h"), head = win.querySelector(".eq-corner")?.offsetHeight || 0;
      if (S.qTop == null) {
        const quiet = [...S.qg].map((k) => k % 24), known = hoursShown() && hoursList().length > 0;
        const firstOpen = known ? Array.from({ length: 24 }, (_, h) => h).find((h) => QD.some(([d]) => qOpen(d, h))) : 11;
        const h0 = Math.max(0, (quiet.length ? Math.min(...quiet) : firstOpen ?? 11) - 1);
        S.qTop = Math.max(0, (labels[h0]?.offsetTop || 0) - head - 2);
      }
      win.scrollTop = S.qTop;
      win.addEventListener("scroll", () => { S.qTop = win.scrollTop; }, { passive: true });
    }
    const up = $("eq-file");
    if (up) up.onchange = () => { const f = up.files?.[0]; up.value = ""; if (!f) return; S.msg = ""; S.qFilled = ""; busy(i18n.phrase("Reading your report…", false), async () => {
      let hourly = null, info = "";
      if (/\.csv$/i.test(f.name) || f.type === "text/csv") { const r = csvHourly(await f.text()); if (r) { hourly = r.hourly; info = i18n.phrase("%@ sales over %@ day%@", false, `${r.n}`, `${r.days}`, `${r.days === 1 ? "" : "s"}`); } }
      if (!hourly) {
        if (!/\.(csv|xlsx|xls)$/i.test(f.name)) throw new Error(i18n.phrase("That isn't a CSV or Excel file. Export your sales as CSV or Excel and try again.", false));
        const id = await addFile(f, "pos"), r = await fn({ action: "read_pos", file_id: id });
        if (!r.ok) throw new Error(r.reason === "ai_off" ? i18n.phrase("We don't know that report's layout yet. Try an export of sales by order time, or mark the hours by hand.", false) : QFAIL);
        data = await rpc("deal_setup", { p_venue: venueId }).catch(() => data);
        hourly = data?.sales_profile?.hourly || null; info = r.weeks ? i18n.phrase("%@ week%@ of sales", false, `${r.weeks}`, `${r.weeks === 1 ? "" : "s"}`) : i18n.phrase("your sales", false);
      }
      if (!hourly) throw new Error(QFAIL);
      const cells = quietFrom(hourly);
      if (!cells.size) throw new Error(i18n.phrase("No hour in that report is under half the day's usual sales. Mark your quiet hours by hand.", false));
      S.qg = cells; S.qSrc = "pos"; S.qTop = null;
      S.qFilled = i18n.phrase("Filled in from %@: the hours under half that day's usual sales. Check them, change any, then save.", false, `${info}`);
    }); };
    const paint = (el) => { const k = +el.dataset.k; if (mode === "fill") S.qg.add(k); else S.qg.delete(k); el.classList.toggle("eq-on", mode === "fill"); el.setAttribute("aria-selected", String(mode === "fill")); save.disabled = !S.qg.size; };
    g.addEventListener("pointerdown", (e) => { const el = cellAt(e); if (!el) return; e.preventDefault(); mode = S.qg.has(+el.dataset.k) ? "clear" : "fill"; try { g.setPointerCapture(e.pointerId); } catch (_) {} paint(el); });
    g.addEventListener("pointermove", (e) => { if (!mode) return; const el = cellAt(e); if (el) paint(el); });
    const end = () => { mode = null; };
    g.addEventListener("pointerup", end); g.addEventListener("pointercancel", end);
    const back = () => { if (fromReady) return navigate(`#/biz/ready/${venueId}`); S.msg = ""; S.step = CHECK; draw(); window.scrollTo(0, 0); };
    // resto-preview-29 (sim run 18 Dec: Mon–Fri afternoons marked, the offer still said 2–5 pm every day): the offer below takes
    // the days that have a quiet hour (grid d 1–7, Mon = 1; the offer's days are 0 = Sunday) and runs from the first quiet hour
    // to the end of the last. Only while setting up; they can still change it on "Check your offer".
    const quietToOffer = () => {
      const qc = [...S.qg]; if (!qc.length || approved || fromReady) return;
      ckInit(); if (S.ck.picked) return;   // venue-setup-fixes-01: never replace a time or days the owner chose
      const hs = qc.map((k) => k % 24), s = Math.min(...hs) * 60, e = Math.min(24 * 60 - 1, (Math.max(...hs) + 1) * 60);
      S.ck = { ...S.ck, fromCheck: false, s, e, days: [...new Set(qc.map((k) => Math.floor(k / 24) % 7))].sort((a, b) => a - b), custom: !PRESET_TIMES.some(([a, b]) => a === s && b === e) };
    };
    const tb = $("eq-top-back"); if (tb) tb.onclick = back;
    save.onclick = () => busy(i18n.phrase("Saving your quiet times…", false), async () => {
      const cells = [...S.qg].sort((a, b) => a - b).map((k) => ({ d: Math.floor(k / 24), h: k % 24, kind: "quiet" }));
      await rpc("save_quiet_hours", { p_venue: venueId, p_cells: cells, p_source: S.qSrc === "pos" ? "pos" : "tapped" });   // resto-preview-25
      S.quietSaved = i18n.phrase("%@ quiet hour%@ saved", false, `${S.qg.size}`, `${S.qg.size === 1 ? "" : "s"}`); toast(i18n.phrase("Quiet times saved.", false)); quietToOffer(); back();
    });
    $("eq-varies").onclick = () => busy(i18n.phrase("Saving…", false), async () => {
      try { await rpc("save_quiet_hours", { p_venue: venueId, p_cells: [], p_source: "varies" }); S.quietSaved = i18n.phrase("Changes week to week", false); }
      catch (e) { if (!/bad_source|no_quiet_hours/.test(String(e?.code || e?.message || e))) throw e; }
      back();
    });
  }
  if (!document.getElementById("css-ck")) { const st = document.createElement("style"); st.id = "css-ck"; st.textContent = CK_CSS; document.head.appendChild(st); }
  // resto-preview-23 (owner 18 Dec: "when you click back to change it u get different ui then it conflicts and u get stuck"):
  // a restaurant still setting up always comes back to "Check your offer", filled in with what it saved, not the older screens
  if (!approved && (q?.step == null || q.step === "")) S.step = CHECK;
  // offer-grid-04: Add a time / Change open the hours grid, Change your offer the offer questions (were Check your offer)
  if (oneEdit || pctEdit) editInit();
  // like-app-07: "Quiet times" on the restaurant page opens the grid here; Back and Save go back to that page
  const fromReady = q?.open === "quiet";
  if (fromReady) S.step = QUIET;

  // fit-save-web-01: a first offer with nothing saved yet starts from the restaurant check's suggestion (api.my_restaurant_fit_check).
  // The app's rules (fitoffer02, RFFitCheck.fill). No answer in 3 seconds, or anything missing, old, strange or for another
  // restaurant: the screen starts as before.
  const fitFill = (r) => {
    const int = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi, days = (Date.now() - Date.parse(r?.saved_at)) / 864e5;
    if (!r || typeof r !== "object" || !int(r.suggested_offer, 10, 50) || !int(r.suggested_tables, 1, 20) || !(days > -2 && days <= 90)) return null;
    if (r.venue_id != null && String(r.venue_id).toLowerCase() !== String(venueId).toLowerCase()) return null;
    const pct = Math.floor(r.suggested_offer / 5) * 5, f = { pct, first: Math.min(r.suggested_tables, 10), tables: r.suggested_tables, later: Math.max(10, pct - 20) };
    if (r.suggested_next_offer != null || r.suggested_next_tables != null) {
      if (!int(r.suggested_next_offer, 10, r.suggested_offer - 1) || !int(r.suggested_next_tables, 1, 20)) return null;
      f.later = Math.floor(r.suggested_next_offer / 5) * 5; f.tables += r.suggested_next_tables;
    }
    return pctChoices(ls).includes(pct) ? f : null;
  };
  // web-planchat16: the times they said yes to on /restaurants/fit/. g = the grid (0 = Sunday); at(w) = their time that covers this one;
  // split = one time per number of tables: 5 at first, for every kind of place (owner, 29 Dec 2026: "we advertise five, to keep the offers limited"), fewer when they gave fewer. They can change it.
  // Anything missing, old or strange: the screen starts as before.
  const yesFill = (r) => {
    const int = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi, days = (Date.now() - Date.parse(r?.said_at || r?.at)) / 864e5, ws = r?.windows;
    if (!Array.isArray(ws) || !ws.length || !(days > -2 && days <= 90) || !ws.every((w) => w && Array.isArray(w.days) && w.days.length && w.days.every((d) => int(d, 0, 6)) && int(w.from, 0, 22) && int(w.to, w.from + 1, 23) && ogChoices.includes(w.off) && (int(w.tables, 1, 20) || int(w.orders_an_hour, 1, 200)))) return null;
    const g = [0, 0, 0, 0, 0, 0, 0]; for (const w of ws) for (const d of w.days) for (let h = w.from; h < w.to; h++) g[(d + 1) % 7] |= 1 << h;
    const on = (d, h) => ws.find((w) => w.days.includes((d + 6) % 7) && w.from <= h && h < w.to), hr = (w) => Math.floor(mins(w.start) / 60);
    const os = [...new Set(ws.map((w) => w.orders_an_hour).filter(Boolean))].sort((a, b) => a - b);
    return { g, pct: ws.reduce((b, w) => (w.days.length > b.days.length ? w : b)).off, orders: os.length ? `${os[os.length - 1]}` : "", at: (w) => on(w.weekdays[0], hr(w)),
      split: (w, t0) => { const by = new Map(); for (const d of w.weekdays) { const y = on(d, hr(w)), k = `${Math.min(5, y?.tables || 5)}|${y?.off || ""}`; if (!by.has(k)) by.set(k, []); by.get(k).push(d); } return [...by].map(([k, weekdays]) => ({ ...w, tables: parseInt(k, 10), weekdays })); } };
  };
  if (!approved && !(S.plan.windows || []).length && S.plan.discount == null && !keptSetup()) {
    const yes = Promise.race([import("./survey.js" + new URL(import.meta.url).search).then((m) => m.listingYes?.(venueId)), new Promise((ok) => setTimeout(ok, 3000, null))]).catch(() => null);
    const r = await Promise.race([import("./survey.js" + new URL(import.meta.url).search).then((m) => m.saveFitCheck?.()).then(() => rpc("my_restaurant_fit_check", { p_venue: venueId })), new Promise((ok) => setTimeout(ok, 3000, null))]).catch(() => null);
    S.fit = fitFill(r);
    // setup-offer-steps-02: the check's hours grid, if its numbers are used
    S.fitQ = S.fit ? naFitGrid(r) : null;
    S.yes = yesFill(await yes);
  }
  // setup-offer-steps-02: not approved yet = the steps, not "Check your offer"
  if (!approved && S.step === CHECK) naInit();
  const total = () => (hoursKnown ? 2 : 3);   // first-incentive-web-02: the question, then the incentive (days first with no hours)
  const part = () => (S.step >= 3 ? total() : S.step === 2 ? total() - 1 : 1);
  function draw() {
    // review-steps-01: opened from the review steps' Menu (?step=3&wait=1): once the menu step is left (saved, kept or skipped), back there
    if (q?.wait === "1" && S.step !== 3) return navigate(`#/biz/wait/${encodeURIComponent(venueId)}?at=menu`);
    // offer-grid-04: the fit flow's questions, nothing else on the page
    // setup-offer-steps-02: before approval under the set-up's top bar (its progress bar and "About N min to go" go under it)
    if (OG_STEPS.includes(S.step)) { show((approved ? "" : naBar()) + ogBody()); if (!S.busy) ogWire(); return; }
    if (S.step === CHECK || S.step === QUIET) {   // like-app-02: the app's top bar (back chevron + title), no logo, no ✕
      show(`<div class="ebs-bar">${S.step === QUIET ? ("<button type=\"button\" class=\"ebs-back\" id=\"eq-top-back\" aria-label=\"" + i18n.phrase("Back to your offer", true) + "\">" + `${BACK_SVG}` + "</button>") : ("<a class=\"ebs-back\" href=\"#/biz/v/" + `${esc(venueId)}` + "\" aria-label=\"" + i18n.phrase("Back to your listing", true) + "\">" + `${BACK_SVG}` + "</a>")}<p class="ebs-title">${S.step === QUIET ? i18n.phrase("Your quiet times", true) : i18n.phrase("Check your offer", true)}</p></div>${body()}`);
      if (!S.busy) wire();
      return;
    }
    show(("<div class=\"dshead\"><button type=\"button\" class=\"dsb\" id=\"ds-back\" aria-label=\"" + `${i18n.ui("Back")}` + "\" " + `${S.step === 7 || S.sub || (S.step === 2 && !hoursKnown) ? "" : "hidden"}` + ">" + `${IC.back}` + "</button>\n        <div class=\"dsmid\"><span class=\"dsbrand\">" + `${S.step === CHECK ? i18n.phrase("Check your offer", true) : S.step === QUIET ? i18n.phrase("Your quiet times", true) : i18n.phrase("Set your offer", true)}` + "</span></div>\n        <a class=\"dsx\" href=\"#/biz/v/" + `${esc(venueId)}` + "\" aria-label=\"" + i18n.phrase("Close and go back to your listing", true) + "\">" + `${IC.close}` + "</a></div>\n      " + `${S.step === CHECK || S.step === QUIET ? "" : ("<div class=\"dsbar\" role=\"progressbar\" aria-valuemin=\"1\" aria-valuemax=\"" + `${total()}` + "\" aria-valuenow=\"" + `${part()}` + "\" aria-label=\"" + i18n.phrase("Your offer, part %@ of %@", true, `${part()}`, `${total()}`) + "\">" + `${Array.from({ length: total() }, (_, k) => `<i class="${k < part() ? "on" : ""}"></i>`).join("")}` + "</div>\n      <div class=\"dsstep\">" + i18n.phrase("Your offer · %@ of %@", true, `${part()}`, `${total()}`) + "</div>")}` + "\n      " + `${body()}`));
    if (!S.busy) wire();            // while busy only the "Working…" line is on screen: nothing to wire
  }

  function wire() {
    const $ = (id) => document.getElementById(id), all = (sel) => document.querySelectorAll(sel);
    const on = (id, f) => { const el = $(id); if (el) el.onclick = f; };
    on("ds-back", () => { S.msg = ""; S.readFail = false; if (S.sub) { S.sub = null; } else if (S.step === 2 && S.plan.busy_mode && S.plan.busy_mode !== "same") { S.plan.busy_mode = null; } else S.step = S.step === 7 ? 2 : S.step - 1; draw(); });
    const go = $("ds-go"), later = $("ds-later");
    // hours-web-01 (owner 17 Dec: "there should be a way to like skip"): leave for the listing with no offer saved; the
    // answers so far stay in the setup (save_deal_setup), nothing goes to quick_deal
    const skip = async () => { S.msg = ""; S.hoursDirty = false; await save(); navigate(`#/biz/v/${venueId}`); };   // skipped hours aren't saved as opening hours
    if (later && (S.step === 0 || S.step === 1 || (S.step === 2 && (S.plan.busy_mode || "same") === "same"))) later.onclick = skip;
    if (S.step === CHECK) return wireCheck($, all);   // like-app-01
    if (S.step === QUIET) return wireQuiet($);   // quiet01
    if (S.step === 0) {   // incentive-simple-01
      all(".pk").forEach((b) => (b.onclick = () => { S.plan.discount = +b.dataset.p; draw(); }));
      all(".sk").forEach((b) => (b.onclick = () => { S.plan.scope = b.dataset.s; draw(); }));
      go.onclick = next;
    }
    if (S.step === 1) {
      all(".dchip").forEach((b) => (b.onclick = () => { const d = +b.dataset.day, s = new Set(open()); s.has(d) ? s.delete(d) : s.add(d); S.plan.open_days = [...s].sort(); S.hoursDirty = true; draw(); }));
      all(".hr").forEach((sel) => (sel.onchange = () => { const d = sel.dataset.day, [o, c] = hoursOf(+d), v = +sel.value; S.plan.hours = { ...(S.plan.hours || data.hours || {}), [d]: sel.dataset.w === "0" ? [hhmm(v), hhmm(Math.max(c, v + 60))] : [hhmm(o), hhmm(v)] }; S.hoursDirty = true; (S.hoursDays ||= new Set()).add(+d); draw(); }));
      go.onclick = next;
    }
    if (S.step === 1 && S.ret === CHECK) { go.onclick = async () => { await saveHours(); S.ret = null; S.step = CHECK; S.ck = null; draw(); }; if (later) later.onclick = () => { S.ret = null; S.step = CHECK; draw(); }; }   // like-app-01: back to Check your offer
    if (S.step === 2) {
      all(".big[data-a]").forEach((b) => (b.onclick = () => {
        const a = b.dataset.a;
        if (a.startsWith("pick:")) { togglePick(a.slice(5)); return draw(); }   // first-incentive-web-02
        if (a === "other") { S.otherOpen = true; S.msg = ""; return draw(); }
        if (a.startsWith("chip:")) { const c = CHIPS.find((x) => x.id === a.slice(5)), days = S.plan.busy_mode === "per_day" ? [S.sub ?? open()[0]] : open(); setChip(c, !chipOn(c, days), days); }
        else { S.plan.busy_mode = a; if (a === "pos" && data.sales_profile) loadRec().then(draw); }
        draw();
      }));
      all(".pd").forEach((b) => (b.onclick = () => { S.sub = +b.dataset.day; draw(); }));
      // first-incentive-web-02: Other times (days, from, to, Add; Remove)
      all(".fo").forEach((b) => (b.onclick = () => { const d = +b.dataset.day, s = new Set(S.other.days); s.has(d) ? s.delete(d) : s.add(d); S.other.days = [...s].sort(); draw(); }));
      const fs = $("fi-start"), fe = $("fi-end");
      if (fs) fs.onchange = () => { S.other.start = +fs.value; draw(); };
      if (fe) fe.onchange = () => { S.other.end = +fe.value; draw(); };
      on("fi-add", () => {
        const oc = S.other;
        if (!oc.days.length) { S.msg = i18n.phrase("Tap the days first.", false); return draw(); }
        if (oc.end <= oc.start) { S.msg = i18n.phrase("Pick an end time after the start time.", false); return draw(); }
        const w = { meal: mealAt(hhmm(oc.start)), start: hhmm(oc.start), end: hhmm(oc.end), weekdays: [...oc.days].sort() };
        // resto-preview-23: a new time that overlaps one of their own times replaces it (no dead end); one of the rows ticked
        // above still has to be unticked, and the words say where
        if (clash(w, S.plan.windows || [])) {
          const gone = S.own.filter((x) => clash(w, [x]));
          S.own = S.own.filter((x) => !clash(w, [x])); rebuild();
          if (clash(w, S.plan.windows || [])) { S.msg = i18n.phrase("That overlaps a time you ticked above. Untick it, then add this one.", false); return draw(); }
          if (gone.length) toast(i18n.phrase("Replaced %@.", false, `${gone.map((x) => `${dayList(x.weekdays)}, ${winLabel(x)}`).join(" and ")}`));
        }
        S.own = [...S.own, w]; rebuild(); S.other = { days: [], start: oc.start, end: oc.end }; S.msg = ""; draw();
      });
      all(".fi-rm").forEach((b) => (b.onclick = () => { S.own = S.own.filter((_, i) => i !== +b.dataset.i); rebuild(); S.msg = ""; draw(); }));
      all(".sugw").forEach((b) => (b.onchange = () => { const w = S.rec.windows[+b.dataset.i]; let ws = (S.plan.windows || []).filter((x) => !(x.meal === w.meal && x.start === w.start && x.end === w.end)); if (b.checked) ws.push(w); S.plan.windows = ws; draw(); }));
      const pf = $("ds-pos");
      if (pf) pf.onchange = () => { const f = pf.files?.[0]; if (!f) return; busy(i18n.phrase("Reading your report…", false), async () => {
        const id = await addFile(f, "pos"), r = await fn({ action: "read_pos", file_id: id });
        if (!r.ok) throw new Error(r.reason === "not_a_sales_report" ? i18n.phrase("That doesn't look like a sales report. Try an export of sales by hour or by order time.", false) : i18n.phrase("We couldn't read that file. Try a CSV or Excel export.", false));
        data = r.setup; S.rec = r.recommendation; S.plan.busy_mode = "pos"; if (r.recommendation?.windows_source === "sales") S.plan.windows = r.recommendation.windows; S.msg = "";
      }); };
      if (later && S.plan.busy_mode && S.plan.busy_mode !== "same") later.onclick = () => {   // hours-web-01: "same" = Skip for now
        if (!S.plan.busy_mode) { S.plan.busy_mode = "same"; if (!windows().length) setChip(CHIPS[3], true, open()); }
        else S.plan.busy_mode = S.plan.busy_mode === "pos" ? "same" : "pos";
        if (S.plan.busy_mode === "pos" && data.sales_profile) loadRec().then(draw);
        draw();
      };
      if (go) go.onclick = async () => { S.msg = ""; await save(); S.step = 7; S.sub = null; draw(); };   // incentive-simple-01: times → review
    }
    const ok = $("ds-aiok"); if (ok) ok.onchange = () => { S.aiOk = ok.checked; draw(); };
    if (S.step === 3) {
      all(".big[data-a]").forEach((b) => (b.onclick = () => { S.sub = b.dataset.a; S.msg = ""; S.readFail = false; draw(); }));
      on("ds-typeit", () => { S.sub = "type"; S.msg = ""; S.readFail = false; draw(); });   // H-B-web-10
      const mf = $("ds-menu");
      if (mf) mf.onchange = () => { const f = mf.files?.[0]; if (!f) return; S.plan.menu_source = { kind: "photo" }; readMenu(async () => {
        const id = await addFile(f, "menu"), r = await fn({ action: "read_menu_file", file_id: id, ai_ok: S.aiOk === true, ai_consent_version: "web-2026-11-30" });
        if (!r.ok) throw new Error(aiErr(r, r.reason === "not_a_menu" ? i18n.phrase("We couldn't find a menu in that. Try a clearer photo or a PDF.", false) : READ_FAIL));
        S.menu = { ...r.menu, sections: reviewSections(r.menu), name_seen: r.name_seen, name_matches: r.name_matches }; S.sub = "confirm";
      }); };
      if (S.sub === "link") {
        go.onclick = () => { let u = $("ds-link").value.trim(); if (!u) return; if (!/^https?:/i.test(u)) u = "https://" + u;
          S.plan.menu_source = { kind: /doordash|order\.online/i.test(u) ? "doordash" : /ubereats/i.test(u) ? "ubereats" : "website", url: u };
          readMenu(async () => {
            const r = await fn({ action: "read_menu_url", venue_id: venueId, url: u, ai_ok: S.aiOk === true, ai_consent_version: "web-2026-11-30" });
            if (!r.ok) throw new Error(aiErr(r, r.open_in_app ? i18n.phrase("That page doesn't open for us. Upload screenshots or a PDF of your menu instead, or use the Early Bird app.", false) : r.reason === "not_a_menu" ? i18n.phrase("We couldn't find a menu there. Try the page that lists your dishes and prices.", false) : i18n.phrase("We couldn't open that page. Check the link.", false)));
            S.menu = { ...r.menu, sections: reviewSections(r.menu), name_seen: r.name_seen, name_matches: r.name_matches }; S.sub = "confirm";
          }); };
        later.onclick = () => { S.sub = null; S.msg = ""; S.readFail = false; draw(); };
      } else if (S.sub === "type") {
        go.onclick = () => { const secs = typedMenu($("ds-typed").value, menuContext(data)); if (!secs.length) { S.msg = i18n.phrase("Add at least one dish with a price.", false); return draw(); } S.menu = { sections: secs }; S.plan.menu_source = { kind: "typed" }; S.sub = "confirm"; S.msg = ""; draw(); };
        later.onclick = () => { S.sub = null; draw(); };
      } else if (S.sub === "confirm") {
        go.onclick = () => {
          // Preserve edits and exclusions through a redraw. A missing row cannot be saved.
          for (const [si, section] of S.menu.sections.entries()) {
            for (const [ii, it] of section.items.entries()) {
              const selector = `[data-s="${si}"][data-i="${ii}"]`;
              it.selected = document.querySelector(".mi"+selector)?.checked === true;
              it.correction = document.querySelector(".mi-price"+selector)?.value ?? "";
            }
          }
          const keep = S.menu.sections.map(s => ({ name: s.name, items: s.items
            .filter(i => i.selected).map(i => reviewedItem(i,menuContext(data))) })).filter(s => s.items.length);
          if (!keep.length) { S.msg = i18n.phrase("Keep at least one dish, or go back.", false); return draw(); }
          if (keep.some((s) => s.items.some((i) => !(i.price_minor > 0)))) { S.msg = i18n.phrase("Every dish you keep needs a price. Uncheck items without prices, or go back and add them.", false); return draw(); }
          busy(i18n.phrase("Saving your menu…", false), async () => {
          await rpc("save_menu", { p_venue: venueId, p_sections: keep });
          data = await rpc("deal_setup", { p_venue: venueId }); S.plan.deal_items = null; S.menu = null; S.sub = null;
          await save(); S.step = 4;
        }); };
        later.onclick = () => { S.sub = null; S.menu = null; draw(); };
      } else {
        if (go) go.onclick = next;
        if (later) later.onclick = () => { if ((data.dishes || []).length && S.sub !== "replace") { S.sub = "replace"; draw(); } else { S.plan.menu_source = { kind: "later" }; next(); } };
      }
    }
    if (S.step === 4) {
      all(".cm").forEach((b) => (b.onclick = () => { S.plan.cost_mode = b.dataset.k; draw(); }));
      const r = $("ds-fc"); if (r) r.oninput = () => { S.plan.food_cost_pct = +r.value; $("ds-pct").textContent = r.value + "%"; };
      const cf = $("ds-cost");
      if (cf) cf.onchange = () => { const f = cf.files?.[0]; if (!f) return; busy(i18n.phrase("Working out your costs…", false), async () => {
        const id = await addFile(f, /\.(csv|xlsx?)$/i.test(f.name) ? "costs" : "invoice"), res = await fn({ action: "read_costs", file_id: id, ai_ok: S.aiOk === true, ai_consent_version: "web-2026-11-30" });
        if (!res.ok) throw new Error(aiErr(res, res.reason === "no_menu_yet" ? i18n.phrase("Add your menu first, so we know which dishes to cost.", false) : i18n.phrase("We couldn't find dish costs in that file.", false)));
        data = res.setup; S.plan.cost_mode = "per_dish"; toast(i18n.phrase("%@ dish%@ costed%@.", false, `${res.matched}`, `${res.matched === 1 ? "" : "es"}`, `${res.estimated ? (" " + i18n.phrase("from your invoices (estimates)", true)) : ""}`));
      }); };
      go.onclick = () => {
        const mode = S.plan.cost_mode || "overall";
        const costs = [...all(".dc")].map((i) => ({ item_id: i.dataset.id, cost_pct: Math.min(80, Math.max(5, +i.value || 30)) }));   // before "Saving…" replaces them
        busy(i18n.phrase("Saving…", false), async () => {
          if (mode === "overall") data = await rpc("save_dish_costs", { p_venue: venueId, p_costs: [], p_overall: S.plan.food_cost_pct ?? 30 });
          if (mode === "per_dish" && costs.length) data = await rpc("save_dish_costs", { p_venue: venueId, p_costs: costs });
          await save(); S.step = 5; await loadRec();   // → staff
        });
      };
      later.onclick = () => { S.plan.food_cost_pct = S.plan.food_cost_pct ?? 30; next(); };
    }
    if (S.step === 5) {
      // 0504 (coordinator): step 6 asks staff count and wage only; the cost is in "How we worked this out"
      $("ds-staff").oninput = (e) => { S.plan.staff_count = Math.min(30, Math.max(1, Math.round(+e.target.value || 1))); };
      $("ds-wage").oninput = (e) => { S.plan.staff_wage = Math.min(80, Math.max(10, +e.target.value || 20)); };
      go.onclick = () => { S.plan.staff_count = staffN(); S.plan.staff_wage = wage(); next(); };
      later.onclick = () => { S.plan.staff_count = 3; S.plan.staff_wage = 20; next(); };
    }
    if (S.step === 6) {
      if (!S.rec) { go.onclick = () => busy(i18n.phrase("Working it out…", false), loadRec); return; }
      all(".opt").forEach((b) => (b.onclick = () => { const o = S.rec.options.find((x) => x.key === b.dataset.o); S.plan.option = o.key; S.plan.deal_items = null; S.plan.tables = null; S.check = null; if (o.key === "margin" || !windows().length) S.plan.windows = o.windows; draw(); }));
      // a drink and/or one of side, starter or dessert (0275): tapping an extra replaces the other extra
      all(".ri").forEach((b) => (b.onclick = () => {
        const k = b.dataset.k, cur = items2();
        let next = cur.includes(k) ? cur.filter((x) => x !== k) : k === "drink" ? ["drink", ...cur] : [...cur.filter((x) => x === "drink"), k];
        S.plan.required_items = next; S.plan.required_item = legacyItem(next[0]); busy(i18n.phrase("Working it out…", false), loadRec);
      }));
      go.onclick = () => { const o = option(); if (o) { S.plan.option = o.key; S.plan.deal_items = null; S.plan.tables ??= Math.min(5, o.tables || 5); if (!windows().length) S.plan.windows = o.windows; } next(); };
    }
    if (S.step === 7) {
      // came back straight to the review without times: use the recommendation's
      if (!windows().length && (option()?.windows?.length || S.rec?.windows?.length)) { S.plan.windows = option()?.windows?.length ? option().windows : S.rec.windows; return draw(); }
      const t = $("ds-tables"); if (t) t.oninput = () => { S.plan.tables = Math.min(5, Math.max(1, +t.value || 1)); };
      const pe = $("ds-pct"); if (pe) pe.onchange = () => { S.plan.discount = +pe.value; draw(); };
      const se = $("ds-scope"); if (se) se.onchange = () => { S.plan.scope = se.value; draw(); };
      wireDsHeld();   // od170-web-tick-02
      all(".pk").forEach((b) => (b.onclick = () => { S.plan.discount = +b.dataset.p; draw(); }));   // first-incentive-web-02
      all(".sk").forEach((b) => (b.onclick = () => { S.plan.scope = b.dataset.s; draw(); }));
      all(".fi-t").forEach((b) => (b.onclick = () => { S.plan.tables = Math.min(5, Math.max(1, tables() + +b.dataset.d)); draw(); }));
      on("fi-times", () => { S.step = 2; S.msg = ""; draw(); });
      all(".fix").forEach((b) => (b.onclick = () => { S.plan.windows = [...(S.plan.windows || []), { meal: "dinner", start: "17:00", end: "18:30", weekdays: [+b.dataset.day] }]; draw(); }));
      all(".leave").forEach((b) => (b.onclick = () => { S.leave = [...(S.leave || []), +b.dataset.day]; draw(); }));
      go.onclick = () => {
        if (uncovered().length) { S.msg = i18n.phrase("Add a table on %@, or leave %@ out.", false, `${new Intl.ListFormat(i18n.locale).format(uncovered().map((d) => DAYS[d]))}`, `${uncovered().length > 1 ? i18n.phrase("those days", false) : i18n.phrase("that day", false)}`); return draw(); }
        if (wordingChanged() && !$("ds-pl")?.checked) { S.msg = i18n.phrase("Check the fair-offer promise first.", false); return draw(); }
        busy(i18n.phrase("Saving your offer…", false), async () => {
          const days = open().filter((d) => !(S.leave || []).includes(d));
          const setup = { meals: meals(), closed_days: [0, 1, 2, 3, 4, 5, 6].filter((d) => !days.includes(d)), requirements: reqs(),
            // offer-grid-04: a live restaurant keeps its own conditions (liveWords); the guest orders stay as picked here
            conditions: approved ? liveWords().conditions : CONDITIONS,   // offer-only (0265): the standard three, as the iOS setup
            discount: pct(), ...(approved ? {} : { scope: scope() }),   // reverse-happy-hour
            ...(wordingChanged() ? { pledge: ls.pledge?.version } : {}) };
          S.plan.discount = pct(); S.plan.scope = scope();
          S.plan.step = 6; await rpc("save_deal_setup", { p_venue: venueId, p_plan: clean(S.plan) });
          await withTerms(venueId, () => rpc("quick_deal", { p_venue: venueId, p_setup: setup }));
          if (approved && ls.scope && scope() !== ls.scope) await saveScope(venueId, scope());
          toast(approved ? i18n.phrase("Saved. Diners see it now.", false) : i18n.phrase("Offer saved.", false));
          navigate(`#/biz/v/${venueId}${approved ? "" : "?saved=1"}`);   // first-incentive-web-02
        });
      };
    }
  }

  // web-planchat28: straight from the form, where they said yes to these times and offers: saved as they are, on to the paper. Anything missing = the screens as before.
  if (first && q?.auto === "1" && window.EB_FEATURES?.guided && !approved && S.og?.na && S.yes && !ogLive.length && S.og.g.some(Boolean)) { try { return await naSave(); } catch { /* they save it themselves */ } }
  if (S.step >= 5 && S.step !== CHECK && S.step !== QUIET) await loadRec();
  if (S.step === 2 && S.plan.busy_mode === "pos" && data.sales_profile) await loadRec();
  draw();
  // terms-at-deal-01: making a deal is when the restaurant agrees to the current Terms, with the price shown. Closing the
  // box leaves them free to build the deal; saving it asks again (withTerms).
  termsGate(venueId);
}
