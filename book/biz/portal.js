import i18n from "../language.js?v=global25";
// errfirst-web-01: errors that need another step first say which, with a button to it (biz.js errNote)
// Early Bird for restaurants: the owner portal after going live.
// Split verbatim out of biz.js (29 Nov 2026, W6), then re-skinned by W7 to the approved portal mock-ups
// (review/2026-11-29-web-mockups: portal-today, -billing, -guests, -offers, -loading, the -empty pages), which follow
// Portal frame: left menu with a restaurant switcher and the groups Insights / Deals / Settings, a title row,
// four number tiles, one gold chart card and a dark list card. Layout: /assets/css/portal.css.
// Logic, server calls, their inputs and order, the error texts and every money / billing / check-in line are unchanged;
// only the markup around them is new. The new screens (results, what guests like, one guest, reviews, QR codes,
// statement) live in portal-more.js.
// portalShell(venue, active, title, body, opts) is exported for listing.js (W8) so every owner screen shares one frame.
import { errText, note, billingCall, confirmInline, myClaims, busyForm, errNote } from "./biz.js?v=global25";
import { showRaw } from "../app.js?v=global25";
import { termsGate, withTerms, TERMS_VERSION } from "./onboarding.js?v=global25";
import { stripeReady } from "../core.js?v=global25";
const EB = window.EB;
const { CFG, Auth, rpc, esc, ic, showPage, toast, go, navigate, setTitle, friendly, viewSignIn, time12 } = EB;

const addDays = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dayName = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString(i18n.locale, { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
// bookings-look-02: the offer pill, and what comes with it. A table with no offer (no_deal, or no percent sent) is full price.
const offPct = (b) => (b.no_deal ? 0 : b.option === "nodrink" ? 20 : b.discount || 0);
const reqText = (b) => (!offPct(b) ? "" : b.option === "nodrink" ? i18n.phrase("nothing extra to order", false) : (b.requirements || []).map((r) => i18n.phrase("%@ %@ per person", false, `${r.per_person || 1}`, `${String(r.label || "").toLowerCase()}`)).join(", "));

/* ───────────────────────────── the frame ───────────────────────────── */
export const ensureCss = () => {
  if (document.getElementById("css-portal")) return;
  const l = document.createElement("link"); l.id = "css-portal"; l.rel = "stylesheet"; l.href = "/assets/css/portal.css?v=bklook02"; document.head.appendChild(l);
};
ensureCss();

const I = {
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', up: '<path d="M4 17l5-5 4 4 7-8"/>',
  pct: '<path d="M19 5L5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>', pause: '<path d="M9 5v14M15 5v14"/>',
  tag: '<path d="M3 12l9-9h8v8l-9 9z"/><circle cx="16" cy="8" r="1"/>',
  star: '<path d="M12 3l2.8 6 6.2.8-4.5 4.2 1.3 6.5-5.8-3.2-5.8 3.2 1.3-6.5L3 9.8 9.2 9z"/>',
  dish: '<path d="M7 3v8M5 3v5a2 2 0 004 0V3M7 11v10M17 3c-2 2-3 5-3 8h3v10"/>', chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  card: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18"/>', bars: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5M16 5a3 3 0 010 6M18 15c2 .7 3 2.3 3 5"/>',
  reply: '<path d="M9 14L4 9l5-5M4 9h10a6 6 0 016 6v3"/>', back: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>',
  out: '<path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9"/>', plus: '<path d="M12 5v14M5 12h14"/>',
  page: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  puck: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>', down: '<path d="M6 9l6 6 6-6"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>', link: '<path d="M10 14a4 4 0 006 0l3-3a4 4 0 00-6-6l-1 1M14 10a4 4 0 00-6 0l-3 3a4 4 0 006 6l1-1"/>',
  store: '<path d="M4 10v10h16V10M3 10l2-6h14l2 6zM9 20v-6h6v6"/>', check: '<path d="M5 12l5 5 9-10"/>',
};
export const pic = (n, cls = "") => `<svg class="pt-ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n] || I.page}</svg>`;

// The left menu. Keys are the ?tab= values (listing.js keeps "setup", its own page at #/biz/v/<id>).
// opts.links lets another file add its own items: { Deals: [[key, icon, label, href]], Settings: [...] }.
export function portalMenu(vid, links = {}) {
  const t = (k) => `#/biz/v/${vid}?tab=${k}`;
  // simp-web-biz-01 (simp-05, 07, 21, 22, 41): one short menu, no group titles. Results, Your guests, Message your guests,
  // What guests like, Schedule, Offers to guests and Reviews are off it; their pages still open by link. "Your listing"
  // (the setup checklist) shows until the place is live (portalShell leaves it out once live).
  const items = [["bookings", "clock", i18n.phrase("Today", false), t("bookings")], ["setup", "page", i18n.phrase("Your listing", false), `#/biz/v/${vid}`], ["deals", "pct", i18n.phrase("Offer", false), t("deals")],
    ["page", "page", i18n.phrase("Your page", false), t("page")], ["menu", "dish", i18n.phrase("Menu", false), t("menu")], ["codes", "puck", i18n.phrase("Check-in puck", false), t("codes")],
    // owner-conflicts-03: Results, Your guests, What guests like, Reviews and Statement on the menu, by their own names (were link-only)
    ["results", "up", i18n.phrase("Results", false), t("results")], ["guests", "users", i18n.phrase("Your guests", false), t("guests")],
    ["likes", "tag", i18n.phrase("What guests like", false), t("likes")], ["reviews", "chat", i18n.phrase("Reviews", false), t("reviews")],
    ...(window.EB_FEATURES?.retention ? [["retention", "users", "EB Perks", t("perks")]] : []),
    ...(window.EB_FEATURES?.billing ? [["billing", "card", i18n.phrase("Billing", false), t("billing")], ["statement", "bars", i18n.phrase("Statement", false), t("statement")]] : [])];
  return [["", items.concat(...Object.values(links || {}))]];
}

// Restaurant name, cover photo and the owner's other restaurants (for the switcher). Cached so the loading frame shows the name.
const VC = new Map();
let CL = null, CLU = null;
const claims = () => {
  const u = Auth.session()?.user?.id;
  if (!CL || CLU !== u) { CLU = u; CL = myClaims().catch(() => { CL = null; return []; }); }
  return CL;
};
export const cachedVenue = (vid) => VC.get(vid) || { id: vid, name: "", others: [] };
export async function venueInfo(vid) {
  const [prof, cl, vd] = await Promise.all([rpc("venue_profile", { p_venue: vid }).catch(() => null), claims(), rpc("venue_deal", { p_venue: vid }).catch(() => null)]);   // live-bookable-01: vd for the tick
  const mine = (cl || []).filter((c) => c.venue_id && c.status === "approved" && c.venue_status !== "closed"); // canonical-places
  const here = mine.find((c) => c.venue_id === vid);
  const photo = (prof?.photos || []).find((p) => p.is_cover) || (prof?.photos || [])[0];
  const v = { id: vid, name: prof?.name || here?.venue_name || i18n.phrase("Your restaurant", false), photo: photo?.url || "",
    live: prof ? prof.status === "live" : here?.venue_status === "live" && here?.listing_status === "approved", // canonical-places: never "Live" when closed
    paused: here?.listing_status === "approved" && here?.venue_status !== "live",   // live-web-01: same rule as "Your restaurants"
    others: mine.filter((c) => c.venue_id !== vid).map((c) => ({ id: c.venue_id, name: c.venue_name || i18n.phrase("Your restaurant", false) })) };
  v.bookable = !(vd && String(vd.reservation_url || "").trim() && "tables_held" in vd && !vd.tables_held);   // live-bookable-01: guests can book only with "I keep my Early Bird tables free" on (od170)
  VC.set(vid, v);
  return v;
}

const LOGO = `<img src="/img/logo-boxes.svg?v=20261220bls1" alt="Early Bird" style="width:76px;height:auto;display:block">`;
export function portalShell(venue, active, title, body, opts = {}) {
  const vid = venue.id;
  // simp-web-biz-01 (simp-05, simp-06): no group titles, no "Set your incentive" button here; "Your listing" until live
  const groups = portalMenu(vid, opts.links).map(([g, items]) => `<div class="pt-grp">${g ? `<div class="pt-gh">${g}</div>` : ""}
    ${items.filter(([k]) => !(k === "setup" && venue.live)).map(([k, i, l, h]) => `<a href="${h}"${k === active ? ' class="on" aria-current="page"' : ""}>${pic(i)}<span>${esc(l)}</span></a>`).join("")}</div>`).join("");
  const others = venue.others || [];
  const vcard = `<div class="pt-vimg">${venue.photo ? `<img src="${esc(venue.photo)}" alt="" onerror="this.remove()">` : ""}</div><b>${esc(venue.name || "")}</b>${venue.live && (venue.bookable ?? VC.get(vid)?.bookable) !== false ? `<em>${i18n.ui("Live")}</em>` : ""}`;   // live-web-01; owner-web-fixes-03 (19): no badge when not live, as the app's sidebar
  const switcher = others.length
    ? ("<details class=\"pt-venue\"><summary>" + `${vcard}` + `${pic("down")}` + "</summary><div class=\"pt-vlist\"><span class=\"small muted\">" + i18n.phrase("Switch restaurant", true) + "</span>" + `${others.map((o) => `<a href="#/biz/v/${esc(o.id)}?tab=${esc(active === "setup" ? "bookings" : active)}">${esc(o.name)}</a>`).join("")}` + "<a href=\"#/biz\">" + i18n.phrase("All your restaurants", true) + "</a></div></details>")
    : `<div class="pt-venue">${vcard}</div>`;
  return ("<div class=\"pt-mtop\"><a class=\"logo\" href=\"#/biz\">" + `${LOGO}` + "</a><button class=\"pt-burger\" type=\"button\" aria-label=\"" + `${i18n.ui("Menu")}` + "\" aria-expanded=\"false\" aria-controls=\"pt-side\"><span></span></button></div>\n<div class=\"pt-app\" data-vid=\"" + `${esc(venue.id || "")}` + "\">\n  <aside class=\"pt-side\" id=\"pt-side\">\n    <a class=\"logo pt-logo\" href=\"#/biz\">" + `${LOGO}` + "</a>\n    " + `${switcher}` + "\n    <nav aria-label=\"" + `${i18n.ui("Your restaurant")}` + "\">" + `${groups}` + "\n      <div class=\"pt-grp pt-foot\"><a href=\"#/biz\">" + `${pic("store")}` + "<span>" + `${i18n.ui("Your restaurants")}` + "</span></a><a href=\"/\">" + `${pic("back")}` + "<span>" + i18n.phrase("Guest website", true) + "</span></a></div>\n    </nav>\n  </aside>\n  <div class=\"pt-scrim\" hidden></div>\n  <main class=\"pt-main\">\n    <div class=\"pt-title\">" + `${opts.back ? `<a class="pt-backbtn" href="${opts.back[0]}" aria-label="${esc(opts.back[1])}">${pic("back")}</a>` : ""}` + "<h1>" + `${esc(title)}` + "</h1>" + `${opts.toggle || ""}` + "<div class=\"pt-right\">" + `${opts.extra || ""}` + "</div></div>\n    " + `${body}` + "\n  </main>\n</div>");
}
// Owner, 30 Nov 2026 ("it full reloads and feels super un smooth"): moving between screens of the same restaurant swaps
// only the main area in place. The sidebar, its photo and its scroll stay; the menu and restaurant card change only when
// their markup differs. A different restaurant (or no portal on screen) draws the whole frame.
const portalOnScreen = (vid) => { const cur = document.querySelector("#app > .pt-app"); return cur && cur.dataset.vid === String(vid || "") ? cur : null; };
export function showPortal(venue, active, title, body, opts) {
  ensureCss();
  const html = portalShell(venue, active, title, body, opts), cur = portalOnScreen(venue.id);
  if (cur) {
    const t = document.createElement("div"); t.innerHTML = html;
    const next = t.querySelector(".pt-app");
    for (const sel of [".pt-side .pt-venue", ".pt-side nav"]) { const a = cur.querySelector(sel), b = next.querySelector(sel); if (a && b && a.outerHTML !== b.outerHTML) a.replaceWith(b); }
    cur.querySelector(".pt-main").replaceWith(next.querySelector(".pt-main"));
  } else showRaw(html);
  // live-bookable-01: a screen that drew the badge without knowing the tick (listing.js venueOf) checks it here; held off = no Live badge
  if (venue.live && venue.bookable === undefined && VC.get(venue.id)?.bookable === undefined) rpc("venue_deal", { p_venue: venue.id }).then((vd) => {
    if ((vd && String(vd.reservation_url || "").trim() && "tables_held" in vd && !vd.tables_held)) document.querySelectorAll(".pt-venue em").forEach((e) => e.remove()); }, () => {});
  const side = document.getElementById("pt-side"), burger = document.querySelector(".pt-burger"), scrim = document.querySelector(".pt-scrim");
  const set = (open) => { side.classList.toggle("open", open); scrim.hidden = !open; burger.setAttribute("aria-expanded", String(open)); };
  burger.onclick = () => set(!side.classList.contains("open"));
  scrim.onclick = () => set(false);
  side.onclick = (e) => { if (e.target.closest("nav a, .pt-vlist a")) set(false); };
}
// Called by the router (app.js) the moment a portal link is followed: the tapped item is marked and the main area shows
// the loading skeleton under that item's name, so the tap answers at once while the calls run. False = not handled here.
window.EB_PORTAL_PENDING = (path) => {
  const m = /^\/biz\/v\/([^/?]+)$/.exec(path), cur = m && portalOnScreen(m[1]);
  if (!cur) return false;
  let label = "";
  cur.querySelectorAll(".pt-side nav a").forEach((a) => { const on = a.getAttribute("href") === location.hash; a.classList.toggle("on", on); if (on) { a.setAttribute("aria-current", "page"); label = a.textContent.trim(); } else a.removeAttribute("aria-current"); });
  const main = cur.querySelector(".pt-main"), h = main.querySelector(".pt-title h1");
  main.innerHTML = `<div class="pt-title"><h1>${esc(label || h?.textContent || "")}</h1></div>${skeleton()}`;
  return true;
};

/* ───────────────────────────── parts: tiles, chart card, dark list, loading ───────────────────────────── */
// items: [label, icon, value (html), change (html), note (html), direction "up" | "down" | "upbad" | "downgood" | ""] (arrow, then green or red)
export const tiles = (items) => `<div class="pt-tiles">${items.map(([k, i, v, d, was, dir], n) => `<div class="pt-tile"><div class="pt-k"><span class="pt-ico c${n % 4}">${pic(i)}</span><span>${esc(k)}</span></div><div class="pt-v">${v}</div><div class="pt-d">${d !== undefined && d !== "" ? `<b class="${/^(up|downgood)$/.test(dir) ? "up" : /^(down|upbad)$/.test(dir) ? "down" : ""}">${/^up/.test(dir || "") ? "↑ " : /^down/.test(dir || "") ? "↓ " : ""}${d}</b>` : ""}${was ? `<span>${was}</span>` : ""}</div></div>`).join("")}</div>`;
export const num = (n) => Number(n || 0).toLocaleString(i18n.locale);
// counts-only-web-01: a guest count shows from 5 (the server sends 0 under it, 0893)
export const cnt = (n) => (Number(n || 0) >= 5 ? num(n) : i18n.phrase("Fewer than 5", false));

// The gold chart card: a line with dots and value labels, the highest point picked with a tooltip.
export function lineChart({ title, vals, labels, fmt = num, pick, right = "", foot = "", btn = "", empty = "" }) {
  const n = vals.length, top = Math.max(0, ...vals);
  const cf = foot || btn ? `<div class="pt-cf"><span>${foot}</span>${btn}</div>` : "";
  if (!n || !top) return `<section class="pt-chart"><div class="pt-ch"><h2>${esc(title)}</h2>${right}</div><p class="pt-empty">${esc(empty)}</p>${cf}</section>`;
  const pts = vals.map((v, i) => [(i + 0.5) / n * 100, 100 - (v / top) * 80]);
  pick = pick ?? vals.indexOf(top);
  const line = pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");
  const area = `${pts[0][0].toFixed(2)},100 ${line} ${pts[n - 1][0].toFixed(2)},100`;
  const dots = pts.map(([x, y], i) => `<span class="pt-dot${i === pick ? " hi" : ""}" style="left:${x.toFixed(2)}%;bottom:${(100 - y).toFixed(2)}%"><em>${esc(fmt(vals[i]))}</em></span>`).join("");
  const tip = `<div class="pt-tip" style="left:${pts[pick][0].toFixed(2)}%;bottom:${(100 - pts[pick][1] + 6).toFixed(2)}%"><small>${esc(labels[pick])}</small><b>${esc(fmt(vals[pick]))}</b></div>`;
  return `<section class="pt-chart"><div class="pt-ch"><h2>${esc(title)}</h2>${right}</div>
    <div class="pt-plot" data-n="${n}"><i class="pt-yl" style="bottom:80%">${esc(fmt(top))}</i><i class="pt-yl" style="bottom:40%">${esc(fmt(Math.round(top / 2)))}</i>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon class="pt-area" points="${area}"/><polyline class="pt-line" points="${line}" vector-effect="non-scaling-stroke"/></svg>${dots}${tip}</div>
    <div class="pt-xs${n > 6 ? " many" : ""}">${labels.map((l, i) => `<span${i === pick ? ' class="on"' : ""}>${esc(l)}</span>`).join("")}</div>${cf}</section>`;
}
export const darkCard = (title, rows, { right = "", foot = "", id = "", cls = "" } = {}) => `<section class="pt-dark ${cls}"${id ? ` id="${id}"` : ""}><div class="pt-dh"><h2>${esc(title)}</h2>${right}</div>${rows}${foot ? `<p class="pt-note">${foot}</p>` : ""}</section>`;
export const skeleton = () => `<div class="pt-sk" aria-busy="true" aria-label="${i18n.ui("Loading")}"><div class="pt-skt">${'<div class="pt-skc"><i class="a"></i><i class="b"></i><i class="c"></i></div>'.repeat(4)}</div>
  <div class="pt-skc"><i class="a w"></i><i class="plot"></i></div><div class="pt-skc"><i class="a"></i>${'<div class="pt-skr"><i></i><i></i><i></i><i></i></div>'.repeat(5)}</div></div>`;
// Draw the frame with the loading skeleton while the calls run.
export const loadingFrame = (vid, active, title, opts) => showPortal(cachedVenue(vid), active, title, skeleton(), opts);
export const failFrame = (vid, active, title, e) => showPortal(cachedVenue(vid), active, title, `${errNote(e)}<p><a class="btn line sm" href="#/biz">${i18n.ui("Your restaurants")}</a></p>`);

/* ── "Add photos" card (owner 30 Nov 2026; the app's OwnerPhotosCard): top of Today and the page/photos screen, only while
   it applies. (A) no place photos, (B) place photos but some dishes without one. Words: eb-copy (final, 30 Nov), all here. ── */
export const PHOTO_WORDS = {
  noneTitle: i18n.phrase("Add photos so guests can find you", false),
  noneText: i18n.phrase("Guests can't see your restaurant until it has photos. Dishes need photos to show up in search. Phone photos are fine, as long as they're real.", false),
  dishesTitle: (n) => (n === 1 ? i18n.phrase("1 dish has no photo", false) : i18n.phrase("%@ dishes have no photo", false, `${n}`)),
  dishesText: i18n.phrase("Add a photo so guests can find them in search. Phone photos are fine.", false),
  button: i18n.phrase("Add photos", false),
};
// The counts come from the server: api.owner_suite's top-level place_photos (public, non-logo photos) and
// dishes_without_photos (active dishes with no photo), 0522. owner_suite fails, or only one of the two: no card.
// A server without 0522 (neither field): the same rule counted here from venue_profile + venue_menu (countPhotos).
export async function photoState(vid) {
  let o;
  try { o = await rpc("owner_suite", { p_venue: vid, p_days: 1 }); } catch { return null; }
  if (!o || typeof o !== "object") return null;
  const n = (k) => (typeof o[k] === "number" ? o[k] : null), place = n("place_photos"), without = n("dishes_without_photos");
  if (place != null && without != null) return { placePhotos: place, dishesWithout: without };
  if ("place_photos" in o || "dishes_without_photos" in o) return null;
  try {
    const [p, m] = await Promise.all([rpc("venue_profile", { p_venue: vid }), rpc("venue_menu", { p_venue: vid })]);
    return p && m ? countPhotos(p, m) : null;
  } catch { return null; }
}
// Fallback rule (eb-search, 30 Nov). Place photos: venue_profile.photos that are public and not a logo when those fields
// exist (today they don't, so the app's filter: website not "showing"). Dishes: active items (inactive/hidden skipped when
// marked); one has a photo when photo_url (the menu editor's field) or media_id is set.
export function countPhotos(profile, menu) {
  const place = (profile.photos || []).filter((x) => x.website !== "showing" && x.is_logo !== true && x.is_public !== false);
  const items = (menu.sections || []).flatMap((s) => s.items || []).filter((it) => it.active !== false && it.is_active !== false && it.hidden !== true);
  return { placePhotos: place.length, dishesWithout: items.filter((it) => !String(it.photo_url || "").trim() && !it.media_id).length };
}
const PHOTO_IC = '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 8"/>';
// hrefs: { place, dishes } where each button goes (a link), or null for a button the screen wires itself (data-photos).
export function photosCardHtml(s, hrefs = {}) {
  if (!s) return "";
  const strong = s.placePhotos === 0;
  if (!strong && !(s.dishesWithout > 0)) return "";
  const W = PHOTO_WORDS, kind = strong ? "place" : "dishes", href = hrefs[kind];
  const btn = href ? `<a class="btn sm" href="${esc(href)}" data-photos="${kind}">${pic("plus")}${esc(W.button)}</a>` : `<button class="btn sm" type="button" data-photos="${kind}">${pic("plus")}${esc(W.button)}</button>`;
  return `<section class="pt-photos${strong ? " strong" : ""}" aria-label="${esc(strong ? W.noneTitle : W.dishesTitle(s.dishesWithout))}">
    <span class="pt-photos-ic" aria-hidden="true"><svg class="pt-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${PHOTO_IC}</svg></span>
    <div><h3>${esc(strong ? W.noneTitle : W.dishesTitle(s.dishesWithout))}</h3><p>${esc(strong ? W.noneText : W.dishesText)}</p></div>
    <div class="pt-photos-act">${btn}</div></section>`;
}

/* ───────────────────────────── Fill tables now (0625) ───────────────────────────── */
// Owner 3 Dec 2026: "the web portal should be able to do now deals". The app's "Now" deal (api.deal_now) from the Today
// page in a few taps: how much off (10-50, the server's list; offer-min-10, owner 19 Dec), how many tables (1-5), for how long (30 / 60 / 90 min).
// api.fill_tables_now works out the end in the restaurant's own time (never this computer's clock), calls deal_now
// (deal_now_merge, where the server has it, when a weekly time is running now: these run instead until they end) and queues
// the same pushes as the app (people who saved the place or follow its area, with the usual limits). Times are half-hours. The percent comes off what the deal covers: food only unless it is a whole-bill deal.
const FN = { mins: [[30, i18n.phrase("30 min", false)], [60, i18n.phrase("1 hour", false)], [90, i18n.phrase("1½ hours", false)]] };
const fnSeg = (name, items, on) => `<div class="pt-seg fn-seg" role="group" data-name="${name}" style="flex-wrap:wrap;max-width:100%">${items.map(([v, label]) => `<button type="button" data-v="${v}" class="${String(v) === String(on) ? "on" : ""}" aria-pressed="${String(v) === String(on)}">${esc(label)}</button>`).join("")}</div>`;
const fnRow = (label, html) => `<div style="margin:14px 0 0"><div class="small" style="font-weight:600;margin-bottom:6px">${esc(label)}</div>${html}</div>`;
// simp-web-biz-01 (simp-54): no promise line; (simp-21) Schedule is off the menu, so these lines say Incentive
const fillNowHtml = (venue) => ("<section class=\"pt-card\" id=\"fn-card\" style=\"margin-bottom:16px;border:2px solid var(--gold,#e9c46a)\">\n    <h3 style=\"margin-bottom:4px\">" + i18n.phrase("Fill tables now", true) + "</h3>\n    <p class=\"small muted\" style=\"margin:0\">" + i18n.phrase("Tables empty right now? Add a time that starts now.", true) + "</p>\n    <div id=\"fn-body\"><p class=\"small muted\">" + `${i18n.ui("Loading…")}` + "</p></div></section>");
// biz-card-rule-01 (21 Dec 2026): the card words follow the server's card rule (restaurant_pricing.card_needed), not the checklist row alone.
export const cardRule = (vid) => rpc("restaurant_pricing", { p_venue: vid }).then((r) => r?.card_needed === true).catch(() => false);
async function wireFillNow(vid, venue) {
  const body = document.getElementById("fn-body");
  if (!body) return;
  const [ls, vd, nt, needCard] = await Promise.all([rpc("listing_status", { p_venue: vid }).catch(() => null), rpc("venue_deal", { p_venue: vid }).catch(() => null),
    rpc("now_tables", { p_venue: vid }).catch(() => null), cardRule(vid)]);
  if (!body.isConnected) return;   // the page moved on while these loaded
  if (!vd || nt?.deal === false) { body.innerHTML = ("<p class=\"small\">" + i18n.phrase("Set up your offer first.", true) + " <a href=\"#/biz/v/" + `${esc(vid)}` + "\">" + i18n.phrase("Go to your listing", true) + "</a></p>"); return; }
  const pcts = (Array.isArray(ls?.offer_discounts) && ls.offer_discounts.length ? ls.offer_discounts : [10, 15, 20, 25, 30, 35, 40, 45, 50]).filter((n) => n >= 10 && n <= 50).sort((a, b) => a - b);
  const food = (vd.off_types || []).map((t) => String(t).toLowerCase()).includes("drinks");
  const usual = nt?.usual || null;   // a weekly time running now: going live runs these instead until they end (deal_now_merge)
  const canMerge = nt?.can_merge === true;   // 0631 live: "Add more tables now"; before it the weekly time just shows (showUsual)
  const adding = !!usual && canMerge;
  // w-biz-15: no card on file = guests can't book (booking.bookable_needs_card); the listing's 'card' row says so
  const noCard = needCard && (!!venue.noCard || (ls?.checklist || []).some((c) => c.key === "card" && !c.done));
  const st = { pct: pcts.includes(vd.discount) ? vd.discount : (pcts.includes(30) ? 30 : pcts[0]),
    tables: adding ? Math.min(5, (+usual.tables || 1) + 1) : 2, mins: 60 };
  const msg = (m, k = "err") => { const el = body.querySelector("#fn-msg"); if (el) el.innerHTML = note(m, k); };
  const draw = () => {
    body.innerHTML = (`${fnRow(i18n.phrase("How much do guests save?", false), fnSeg("pct", pcts.map((n) => [n, `${n}%`]), st.pct))}` + "\n      <p class=\"small muted\" style=\"margin:6px 0 0\">" + i18n.phrase("Instant savings on food and drink.", true) + "</p>\n      " + `${fnRow(i18n.phrase("How many tables?", false), fnSeg("tables", [1, 2, 3, 4, 5].map((n) => [n, String(n)]), st.tables))}` + "\n      " + `${fnRow(i18n.phrase("For how long?", false), fnSeg("mins", FN.mins, st.mins))}` + "\n      " + `${adding ? ("<p class=\"small muted\" style=\"margin:12px 0 0\">" + i18n.phrase("Your usual %@ offer table%@ run until %@. Add more now: the tables you pick here run instead, until they end. Then your usual tables come back.", true, `${+usual.tables || ""}`, `${+usual.tables === 1 ? "" : "s"}`, `${esc(time12(usual.end))}`) + "</p>") : ""}` + "\n      <div id=\"fn-msg\" style=\"margin-top:12px\"></div>\n      " + `${noCard ? ("<p class=\"small\" style=\"margin-top:12px\">" + i18n.phrase("Guests can't book until you add a card.", true) + " <a href=\"#/biz/v/" + `${esc(vid)}` + "?tab=billing\">" + `${i18n.ui("Add a card")}` + "</a></p>") : ""}` + "\n      <div class=\"pt-btns\" style=\"margin-top:14px\"><button class=\"btn\" type=\"button\" id=\"fn-go\" " + `${noCard ? "disabled" : ""}` + ">" + `${adding ? i18n.phrase("Add more tables now", true) : i18n.phrase("Go live now", true)}` + "</button></div>");
    body.querySelectorAll(".fn-seg").forEach((g) => g.querySelectorAll("button").forEach((b) => { b.onclick = () => { st[g.dataset.name] = +b.dataset.v; draw(); }; }));
    body.querySelector("#fn-go").onclick = (e) => goLive(e.target);
  };
  // Live now: what is running, with Stop (removes today's one-day window; bookings already made stay)
  const showLive = (w, date) => {
    body.innerHTML = ("<div class=\"msg ok\" role=\"status\">" + i18n.phrase("Live now until %@: %@ table%@ at %@% off%@. Guests near you can book and come in.", true, `${esc(time12(w.end))}`, `${w.tables}`, `${w.tables === 1 ? "" : "s"}`, `${w.discount}`, `${food ? " food" : ""}`) + "</div>\n      <div class=\"pt-btns\" style=\"margin-top:12px\"><button class=\"btn line\" type=\"button\" id=\"fn-stop\">" + i18n.phrase("Stop now", true) + "</button></div><div id=\"fn-msg\"></div>");
    body.querySelector("#fn-stop").onclick = async (ev) => {
      ev.target.disabled = true;
      try { await rpc("deal_one_day", { p_venue: vid, p_date: date, p_action: "remove", p_start: w.start }); toast(i18n.phrase("Stopped.", false)); draw(); }
      catch (err) { msg(errText(err)); ev.target.disabled = false; }
    };
  };
  const ERR = { overlap: i18n.phrase("You already have offer tables running now. To change them, open Offer.", false), too_late_today: i18n.phrase("It's too late to start tables today. Try again tomorrow.", false),
    past_time: i18n.phrase("It's too late to start tables today. Try again tomorrow.", false), deal_not_found: i18n.phrase("Set up your offer first.", false),
    bad_discount: i18n.phrase("Pick one of the percents shown.", false), bad_tables: i18n.phrase("Pick 1 to 5 tables.", false), bad_minutes: i18n.phrase("Pick how long.", false) };
  const goLive = async (btn) => {
    btn.disabled = true;
    try {
      const r = await withTerms(vid, () => rpc("fill_tables_now", { p_venue: vid, p_minutes: st.mins, p_tables: st.tables, p_discount: st.pct, p_merge: adding }));
      showLive({ start: r.now_start, end: r.now_end, tables: st.tables, discount: st.pct }, r.date);
      toast(adding ? i18n.phrase("More tables are live.", false) : i18n.phrase("Your tables are live.", false));
    } catch (err) {
      const raw = `${err?.code || ""} ${err?.message || ""}`, k = Object.keys(ERR).find((c) => raw.includes(c));
      msg(k ? ERR[k] : errText(err));
      btn.disabled = false;
    }
  };
  // A weekly time is running and the server can't run these over it: say so, nothing to turn on
  const showUsual = () => {
    body.innerHTML = ("<div class=\"msg ok\" role=\"status\">" + i18n.phrase("Your usual offer tables are on now until %@. Guests near you can already book and come in.", true, `${esc(time12(usual.end))}`) + "</div>\n      <p class=\"small muted\" style=\"margin:10px 0 0\">" + i18n.phrase("You can start more tables here after that. To change these, open Offer.", true) + "</p>");
  };
  if (nt?.now) showLive(nt.now, nt.date); else if (usual && !canMerge) showUsual(); else draw();
}

// od170-web-tick-02 (owner 7 Dec 2026, od-170; server 0743): a deal with its own booking link and the tick off can't take
// Early Bird bookings. Today says so, with a button to the tick on the Incentive tab. No link, no tables_held key (older
// server), the tick on, or a failed venue_deal call: no notice.
const heldOffNotice = (vid, vd) => (vd && String(vd.reservation_url || "").trim() && "tables_held" in vd && !vd.tables_held
  ? ("<div class=\"msg info pt-notlive\" role=\"status\" id=\"th-home\"><div><b>" + i18n.phrase("Guests can't book you in Early Bird yet", true) + "</b><br>" + i18n.phrase("Tick \"I keep my Early Bird tables free\" to start taking bookings.", true) + "\n    <div class=\"pt-btns\" style=\"margin-top:10px\"><a class=\"btn sm\" href=\"#/biz/v/" + `${esc(vid)}` + "?tab=deals&tick=1\">" + i18n.phrase("Go to the tick", true) + "</a></div></div></div>") : "");

/* ───────────────────────────── Today: bookings and check-in ───────────────────────────── */
// weekcard01 (owner 28 Dec, "Yes, that's it"; drawing review/2026-12-27-mock-weekly-card-returning/card-details-choice.png, screen 1): "Last week" at the top of Today.
// Off unless EB_FEATURES.weekCard (links.js). From api.owner_quiet_week (1511; the restaurant's owner only; the last full Monday to Sunday in its own time).
// Hidden on no answer, an error, no guests, or when new + came back is not the total.
export function weekCardHtml(vid, w) {
  const n = (x) => (Number.isInteger(x) && x >= 0 ? x : NaN), g = n(w?.guests), nw = n(w?.new_guests), back = n(w?.returning_guests);
  if (!(g > 0) || nw + back !== g) return "";
  const who = g === 1 ? i18n.phrase("1 guest", false) : i18n.phrase("%@ guests", false, num(g));
  const tile = (v, label, look) => `<div style="flex:1;min-width:0;border-radius:14px;padding:12px 14px;font-size:15px;${look}"><b style="display:block;font-size:40px;line-height:1;font-weight:800">${esc(num(v))}</b>${esc(label)}</div>`;
  const row = "display:flex;justify-content:space-between;align-items:center;width:100%;box-sizing:border-box;border:0;border-top:1px solid var(--line);border-radius:0;background:none;padding:14px 0;margin:0;min-height:48px;font:inherit;font-weight:600;color:var(--ink);text-align:start;text-decoration:none;cursor:pointer";
  const box = "border:1px solid var(--line);margin-bottom:12px";
  return `<div id="pt-week"><section class="pt-card pt-week" aria-label="${esc(i18n.phrase("Last week", false))}" style="${box};padding-bottom:4px">
    <h3 style="margin-bottom:4px">${esc(i18n.phrase("Last week", false))}</h3><p style="margin:0;font-size:17px">${i18n.phrase("Early Bird brought you %@ at your quiet times.", true, `<b>${esc(who)}</b>`)}</p>
    <div style="display:flex;gap:10px;margin:14px 0 12px">${tile(nw, i18n.phrase("new", false), "background:var(--deal);color:var(--deal-ink)")}${tile(back, i18n.phrase("came back", false), "background:var(--well);color:var(--ink)")}</div>
    <p class="small muted" style="margin:0 0 14px">${i18n.phrase("New means their first visit through Early Bird.", true)}</p>
    <button type="button" id="pt-week-back" aria-expanded="false" aria-controls="pt-week-early" style="${row}">${i18n.phrase("Returning guests", true)}<span aria-hidden="true">›</span></button>
    <a href="#/biz/v/${esc(vid)}?tab=results" style="${row}">${i18n.phrase("See your results", true)}<span aria-hidden="true">›</span></a></section>
    <section class="pt-card" id="pt-week-early" style="${box}" hidden><h3 style="margin-bottom:4px">${i18n.phrase("Too early to tell", true)}</h3>
    <p class="small muted" style="margin:0">${i18n.phrase("We mostly see visits at your quiet times, so we can't tell yet who is a regular. No guesses until we can.", true)}</p></section></div>`;
}
function fillWeekCard(vid) {
  const slot = () => document.getElementById("pt-week-slot");
  rpc("owner_quiet_week", { p_venue: vid }).then((w) => {
    const el = slot(), html = weekCardHtml(vid, w); if (!el) return; if (!html) return el.remove();
    el.outerHTML = html;
    const b = document.getElementById("pt-week-back"), more = document.getElementById("pt-week-early");
    b.onclick = () => { more.hidden = !more.hidden; b.setAttribute("aria-expanded", String(!more.hidden)); };
  }).catch(() => slot()?.remove());
}

export async function viewBookingsTab(vid, q) {
  setTitle(i18n.tr("Bookings"));
  const T = q.date ? i18n.phrase("Bookings", false) : i18n.phrase("Today", false);
  loadingFrame(vid, "bookings", T);
  const weekOn = !q.date && window.EB_FEATURES?.weekCard === true;   // weekcard01
  const photosP = photoState(vid);
  let r, venue, codes;
  try { [r, venue, codes] = await Promise.all([rpc("venue_bookings", { p_venue: vid, p_date: /^\d{4}-\d{2}-\d{2}$/.test(q.date || "") ? q.date : null }), venueInfo(vid),
    rpc("venue_codes", { p_venue: vid }).catch(() => null)]); }
  catch (e) { return failFrame(vid, "bookings", T, e); }
  // H2-7: not live yet: one line with the next step (listing_status, as the setup page) and a link to the setup page.
  const notLive = venue.live ? "" : await nextStepLine(vid);
  const nowCard = !q.date && venue.live ? fillNowHtml(venue) : "";   // fill-tables-now (0625)
  // The puck line only once the restaurant has a code that checks guests in (venue_codes: a puck or an Early Bird menu
  // sticker). No answer (null): keep the line as before.
  const canScan = !Array.isArray(codes) || codes.some((c) => c.kind === "puck" || c.kind === "menu");
  const d = r.date, list = r.bookings || [];
  const url = (date) => `#/biz/v/${vid}?tab=bookings&date=${date}`;
  const diners = list.filter((b) => b.status !== "no_show").reduce((a, b) => a + (b.diners || 0), 0);
  const inn = list.filter((b) => b.status === "redeemed");
  const seated = inn.reduce((a, b) => a + (b.seated_diners || b.diners || 0), 0);
  const late = list.filter((b) => b.status === "no_show" || (b.status === "confirmed" && (b.phase === "running_late" || b.phase === "missed"))).length;
  const toCome = list.filter((b) => b.status === "confirmed" && (b.phase === "upcoming" || b.phase === "check_in_open")).length;
  const pl = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const ppl = (n) => (n === 1 ? i18n.phrase("%@ person", false, `${n}`) : i18n.phrase("%@ people", false, `${n}`));
  // Diners booked at each time (from venue_bookings; no-shows left out).
  const times = [...new Set(list.map((b) => b.time))].sort();
  const byTime = times.map((t) => list.filter((b) => b.time === t && b.status !== "no_show").reduce((a, b) => a + (b.diners || 0), 0));
  const dayNav = ("<div class=\"pt-daynav\"><a class=\"pt-round\" href=\"" + `${url(addDays(d, -1))}` + "\" aria-label=\"" + i18n.phrase("Day before", true) + "\">" + `${pic("back")}` + "</a><b>" + `${esc(dayName(d))}` + "</b><a class=\"pt-round\" href=\"" + `${url(addDays(d, 1))}` + "\" aria-label=\"" + i18n.phrase("Next day", true) + "\">" + `${pic("next")}` + "</a></div>");
  const toggle = q.date ? `<div class="pt-seg"><a href="#/biz/v/${vid}?tab=bookings">${i18n.ui("Today")}</a><span class="on">${esc(dayName(d).split(",")[0])}</span></div>` : "";
  // bookings-look-02 (owner 26 Dec 2026, "Yes, build it"): light rows with a letter, icons and the offer; buttons that say what happens.
  // A button shows only when the server would take it. A guest who checked in can't be marked as not there (owner, 30 Nov 2026);
  // the server refuses it too ("checked_in: …"). Times are in the restaurant's own time: the server's label (checked_in_label) or
  // the venue's timezone; never this computer's clock.
  const inTime = (b) => { const at = b.checked_in_at || b.redeemed_at, tz = b.timezone || venue?.timezone; if (b.checked_in_label) return b.checked_in_label;
    try { return at && tz ? new Date(at).toLocaleTimeString(i18n.locale, { hour: "numeric", minute: "2-digit", timeZone: tz }) : ""; } catch { return ""; } };
  const over = (b) => b.phase === "running_late" || b.phase === "missed";
  // A set time: "Didn't come" from the booking time. Come now, Free now and whole-window bookings: only once that window is over.
  const setTime = (b) => !b.come_now && !b.free_now && b.on_time_until === b.late_from;
  const canGone = (b) => b.can_mark_no_show || (b.status === "confirmed" && (setTime(b) ? b.late_minutes != null : over(b)));
  const isLate = (b) => over(b) || (setTime(b) && b.late_minutes > 0);
  const chip = (b) => { const [c, i, w] = b.status === "redeemed" ? ["here", "check", !inTime(b) ? i18n.phrase("Here", false) : b.phase === "done" ? i18n.phrase("Came at %@", false, inTime(b)) : i18n.phrase("Here since %@", false, inTime(b))]
      : b.status === "no_show" ? ["gone", "x", i18n.phrase("Didn’t come", false)]
      : isLate(b) ? ["late", "clock", setTime(b) && b.late_minutes ? i18n.phrase("%@ min late", false, `${b.late_minutes}`) : i18n.phrase("Late", false)]
      : ["", "", b.can_check_in ? i18n.phrase("Expected", false) : i18n.phrase("Expected at %@", false, time12(b.time))];
    return `<span class="tb-s ${c}">${i ? pic(i) : ""}${esc(w)}</span>`; };
  // Also on the restaurant's OpenTable, Resy or other site: outside_booked {site, guest_says, not_found_at}, sent only when the
  // server's switch is on.
  const oSite = (o) => ({ opentable: "OpenTable", resy: "Resy" })[o.site];
  const TOLD = `<b>${i18n.phrase("We’ll look into it. The booking still counts.", true)}</b>`;
  const oLine = (b) => { const o = b.outside_booked; if (!o) return ""; const s = oSite(o) || i18n.phrase("your other booking site", true);
    return `<div class="tb-x">${pic("link")}<span>${o.guest_says ? i18n.phrase("The guest says they also booked on %@.", true, s) : i18n.phrase("Should also be on %@. The guest hasn’t said they booked it.", true, s)} ${o.not_found_at ? TOLD
      : b.status === "confirmed" ? `<button type="button" class="tb-l bk-nf" data-id="${esc(b.id)}">${i18n.phrase("Not in your %@? Tell us", true, oSite(o) || i18n.phrase("other booking site", true))}</button>` : ""}</span></div>`; };
  const rowBtns = (b) => { const a = b.status === "confirmed" && b.can_check_in, n = canGone(b);
    return a || n ? `<div class="tb-b tb-main">${a ? `<button class="btn sm bk-in" type="button">${pic("check")}${i18n.phrase("They’re here", true)}</button>` : ""}${n ? `<button class="btn sm line bk-ns" type="button">${i18n.phrase("Didn’t come", true)}</button>` : ""}</div>` : ""; };
  // The server sends guest_last_initial and guest_photo (a file in the private "avatars" bucket) only when this restaurant may see
  // them. Without them: the first name, and its letter in the circle.
  const photoPath = (b) => (/^[0-9a-f-]{36}\/[\w./-]+$/i.test(b.guest_photo || "") ? b.guest_photo : "");
  const rows = list.map((b) => { const first = String(b.guest || i18n.phrase("Guest", false)), name = b.guest_last_initial ? `${first} ${b.guest_last_initial}.` : first, off = offPct(b), req = reqText(b);
    return `<div class="tb-r ${b.status === "no_show" ? "off" : ""}" data-id="${esc(b.id)}" role="group" aria-label="${esc(name)}">
        <div class="tb-a" aria-hidden="true">${esc([...first][0].toUpperCase())}</div>
        <div class="tb-w"><div class="tb-n"><b>${esc(name)}</b>${b.first_visit ? `<span class="tb-f">${esc(b.visit_label || i18n.phrase("First visit", false))}</span>` : ""}</div>
          <div class="tb-ms"><span class="tb-m">${pic("clock")}${esc(time12(b.time))}</span><span class="tb-m">${pic("users")}${esc(ppl(b.diners))}</span>${off ? `<span class="tb-o">${pic("tag")}${i18n.phrase("%@% off", true, `${off}`)}</span>` : `<span class="tb-m">${pic("tag")}${i18n.phrase("Full price", true)}</span>`}${req ? `<span class="tb-q">${esc(req)}</span>` : ""}</div>
          ${b.special_request ? `<div class="tb-x">${pic("chat")}<span>“${esc(b.special_request)}”</span></div>` : ""}${oLine(b)}</div>
        <div class="tb-st">${chip(b)}</div>${rowBtns(b)}</div>`; }).join("");
  const listCard = `<section class="tb-card"><div class="tb-h"><h2>${esc(q.date ? i18n.phrase("Bookings", false) : i18n.phrase("Today's bookings", false))}</h2>${list.length ? `<span>${esc(`${pl(list.length, "booking")} · ${ppl(diners)}`)}</span>` : ""}</div>${rows
    || `<div class="tb-e">${pic("cal")}<b>${q.date ? i18n.phrase("No bookings on this day", true) : i18n.phrase("No bookings today", true)}</b>${q.date ? "" : `<span>${i18n.phrase("New bookings show up here.", true)}</span>`}</div>`}</section>`;
  showPortal(venue, "bookings", T, ((weekOn ? "<div id=\"pt-week-slot\"></div>" : "") + "<div id=\"th-home-slot\" hidden></div>" + `${nowCard}` + "<div id=\"pt-photos-slot\"></div>" + `${notLive}` + "\n    " + `${tiles([[q.date ? i18n.phrase("Booked", false) : i18n.phrase("Booked today", false), "cal", num(list.length), ppl(diners), "booked", ""],
      [i18n.phrase("Checked in", false), "users", num(inn.length), i18n.phrase("%@ seated", false, `${seated}`), i18n.phrase("so far", false), ""],
      [i18n.phrase("Late or missed", false), "pause", num(late), late ? pl(late, "booking") : "none", i18n.phrase("late or didn’t come", false), ""],
      [i18n.phrase("Still to come", false), "clock", num(toCome), toCome ? pl(toCome, "booking") : "none", i18n.phrase("not here yet", false), ""]])}` + "\n    " + `${lineChart({ title: i18n.phrase("Guests booked, by time", false), vals: byTime, labels: times.map((t) => time12(t)), right: `<span class="pt-period">${esc(dayName(d))}</span>`,
      foot: list.length ? i18n.phrase("%@ in %@", false, ppl(diners), `${pl(list.length, "booking")}`) : "", empty: i18n.phrase("No Early Bird bookings on this day.", false) })}` + "\n    " + `${listCard}` + "\n    <p class=\"fine\">" + `${canScan ? i18n.phrase("Most guests check in on their own phone. If a guest can’t, tap “They’re here”.", true) : i18n.phrase("When guests arrive, tap “They’re here”.", true)}` + "</p>"),
    { toggle, extra: dayNav });
  photosP.then((ps) => { const el = document.getElementById("pt-photos-slot"); if (el) el.outerHTML = photosCardHtml(ps, { place: `#/biz/v/${vid}?tab=page&photos=1`, dishes: `#/biz/v/${vid}?tab=menu` }); });
  if (nowCard) wireFillNow(vid, venue);   // fill-tables-now (0625)
  if (weekOn) fillWeekCard(vid);   // weekcard01
  rpc("venue_deal", { p_venue: vid }).then((vd) => { const el = document.getElementById("th-home-slot"); if (el) el.outerHTML = heldOffNotice(vid, vd); }).catch(() => {});   // od170-web-tick-02
  const redeem = async (code, seated, msgEl) => {
    const shown = () => msgEl.scrollIntoView({ behavior: "smooth", block: "nearest" });   // owner-web-fixes-01 (item 17); bookings-look-02: in the guest's row
    seated = Math.round(Number(seated));   // the booking's own party size; the server checks it (up to 12 today, so no limit of 8 here)
    try {
      let x;
      try { x = await rpc("redeem_booking_seated", { p_venue: vid, p_code: code, p_seated: seated }); }
      catch (e) {
        if (!/redeem_booking_seated|function.*not found|schema cache/i.test(`${e?.code || ""} ${e?.message || ""}`)) throw e;
        x = await rpc("redeem_booking", { p_venue: vid, p_code: code }); // safe during the backend rollout; no restaurant pricing is live yet
      }
      if (!x.ok) { msgEl.innerHTML = note(x.message || i18n.phrase("That code didn't work.", false)); shown(); return; }
      toast(x.created ? i18n.phrase("%@ checked in.", false, `${x.booking?.guest || i18n.phrase("Guest", true)}`) : i18n.phrase("Already checked in.", false));
      viewBookingsTab(vid, q);   // bookings-look-02: the same day, still "Today's bookings"
    } catch (e) { msgEl.innerHTML = errNote(e); shown(); }
  };
  // bookings-look-02: one short question in the guest's row before anything is saved (it can't be undone). One open at a time.
  // owner (fraud): restaurants never type a seated count; check-in counts the booking's party size
  const back = () => document.querySelectorAll(".tb-c").forEach((c) => { c.parentElement.classList.remove("ask"); c.remove(); });
  const ask = (btn, title, line, yes, run) => {
    back(); const row = btn.closest(".tb-r"); row.classList.add("ask");
    row.insertAdjacentHTML("beforeend", `<div class="tb-c" role="group" aria-label="${esc(title)}"><div><b>${esc(title)}</b><span>${esc(line)}</span></div><div class="tb-b"><button class="btn sm" type="button">${esc(yes)}</button><button class="btn sm line" type="button">${i18n.phrase("Go back", true)}</button></div><div class="tb-msg" role="alert"></div></div>`);
    const c = row.lastElementChild, [go1, no] = c.querySelectorAll("button"), lock = (on) => { go1.disabled = no.disabled = on; };
    no.onclick = () => { back(); btn.focus(); };
    go1.onclick = async () => { lock(true); try { await run(c.querySelector(".tb-msg")); } finally { lock(false); } };
    go1.focus({ preventScroll: true }); c.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };
  const of = (el) => list.find((x) => String(x.id) === el.closest(".tb-r").dataset.id);
  // "They're here" checks in at once: no question. The buttons go off until the server answers, so a double tap is one check-in.
  document.querySelectorAll(".bk-in").forEach((el) => { el.onclick = async () => { const b = of(el), row = el.closest(".tb-r"), all = row.querySelectorAll(".tb-main button");
    back(); row.querySelector(":scope > .tb-msg")?.remove(); row.insertAdjacentHTML("beforeend", `<div class="tb-msg" role="alert"></div>`);
    all.forEach((x) => { x.disabled = true; }); try { await redeem(b.code, b.diners, row.lastElementChild); } finally { all.forEach((x) => { x.disabled = false; }); } }; });
  // Photos: a link that lasts 10 minutes, asked for with this person's own sign-in. If storage says no, the letter stays.
  (async () => {
    const paths = [...new Set(list.map(photoPath).filter(Boolean))]; if (!paths.length) return;
    try {
      const res = await fetch(`${CFG.url}/storage/v1/object/sign/avatars`, { method: "POST", headers: { apikey: CFG.key, Authorization: `Bearer ${await Auth.token()}`, "Content-Type": "application/json" }, body: JSON.stringify({ expiresIn: 600, paths }) });
      const urls = new Map((res.ok ? await res.json() : []).filter((x) => x.signedURL).map((x) => [x.path, `${CFG.url}/storage/v1${x.signedURL}`]));
      list.forEach((b) => { const u = urls.get(photoPath(b)), a = u && document.querySelector(`.tb-r[data-id="${CSS.escape(String(b.id))}"] .tb-a`); if (!a) return;
        const im = new Image(); im.alt = ""; im.onload = () => a.replaceChildren(im); im.src = u; });
    } catch { /* the letters stay */ }
  })();
  // Tells Early Bird, once per booking. One tap, so the button goes off at once.
  document.querySelectorAll(".bk-nf").forEach((el) => { el.onclick = async () => {
    el.disabled = true;
    try { await rpc("venue_outside_not_found", { p_venue: vid, p_booking: el.dataset.id }); el.outerHTML = TOLD; }
    catch (e) { const gone = /not_found/.test(`${e?.code || ""} ${e?.message || ""}`); toast(gone ? i18n.phrase("This booking has changed. Here’s the latest list.", false) : errText(e));
      if (gone) viewBookingsTab(vid, q); else el.disabled = false; }
  }; });
  // web-cantseat01: "Can't seat this guest?", only where the server says this person can cancel this booking (1736)
  if (list.some((b) => b.status === "confirmed")) import("./cantseat.js" + new URL(import.meta.url).search).then((m) => m.cantSeat({ vid, list, date: d, onDay: !!q.date, dayName, back, reload: () => viewBookingsTab(vid, q) })).catch(() => {});
  document.querySelectorAll(".bk-ns").forEach((el) => { el.onclick = () => { const b = of(el);
    ask(el, i18n.phrase("%@ didn’t come?", false, b.guest), i18n.phrase("You can’t undo this. They don’t get their booking fee back.", false), i18n.phrase("Yes, didn’t come", false), async (msg) => {
    // restaurant-card (owner: bill-unchecked-48h-01): where it applies, this is a report Early Bird checks with the guest, within 48 hours
    const NS = { report_too_late: i18n.phrase("It's been more than 48 hours, so you can't report this one.", false), already_reported: i18n.phrase("You already reported this one.", false) };
    try { const r = await rpc("mark_no_show", { p_venue: vid, p_booking: b.id });
      toast(r?.already_reported ? NS.already_reported : r?.reported ? i18n.phrase("Thanks. We’ll check with the guest.", false) : i18n.phrase("Saved. %@ didn’t come.", false, b.guest)); viewBookingsTab(vid, q); }
    catch (e) { const all = `${e.code || ""} ${e.message || ""}`, ci = /checked_in: (.+)/.exec(e.message || ""), k = Object.keys(NS).find((x) => all.includes(x)), old = /not_confirmed|not_found/.test(all);
      if (ci || old) { toast(ci ? ci[1] : i18n.phrase("This booking has changed. Here’s the latest list.", false)); return viewBookingsTab(vid, q); }
      msg.innerHTML = note(k ? NS[k] : /too_early/.test(all) ? i18n.phrase("You can tap “Didn’t come” once the booking time has passed.", false) : errText(e)); }
  }); }; });
}

// "Your listing isn't live yet: <the next step>" for a restaurant that isn't live, from listing_status (the setup page's call).
const NEXT_STEP = { verified: i18n.phrase("add a photo of your ownership document", false), document: i18n.phrase("add a photo of your ownership document", false),
  deal: i18n.phrase("set your days, times and tables", false), page: i18n.phrase("add a photo and a short description to your page", false), pledge: i18n.phrase("agree to the fair-offer promise and send it", false),
  review: i18n.phrase("agree to the fair-offer promise and send it", false), card: i18n.phrase("add a card, so guests can book", false) };
async function nextStepLine(vid) {
  const [ls, needCard] = await Promise.all([rpc("listing_status", { p_venue: vid }).catch(() => null), cardRule(vid)]);
  if (!ls || ls.live) return "";
  if (!needCard) ls.checklist = (ls.checklist || []).filter((c) => c.key !== "card");   // biz-card-rule-01
  let step;
  if (ls.status === "submitted") step = ls.checking?.message || i18n.phrase("we're checking it", false);
  else {
    const todo = (ls.checklist || []).find((c) => !c.done && c.key !== "terms" && c.key !== "live");
    step = todo ? NEXT_STEP[todo.key] || todo.title : i18n.phrase("send it", false);
    if (todo && (todo.key === "verified" || todo.key === "document")) {
      const c = ((await claims()) || []).find((x) => x.venue_id === vid && x.status !== "withdrawn");
      if ((c?.documents || []).length) step = i18n.phrase("we're checking your document. A person checks it within a working day", false);
    }
  }
  step = String(step).replace(/\.$/, "");
  // H3-1: the card is still to do even while the wait line talks about ownership: say it, with its link.
  const card = (ls.checklist || []).some((c) => c.key === "card" && !c.done) && step !== NEXT_STEP.card && window.EB_FEATURES?.billing
    ? `${/\bcard\b/i.test(step) ? "" : (" " + i18n.phrase("You also need to add a card.", true))} <a class="link" href="#/biz/v/${esc(vid)}?tab=billing">${i18n.ui("Add a card")}</a>` : "";
  return ("<div class=\"msg info pt-notlive\" role=\"status\"><b>" + i18n.phrase("Your listing isn't live yet:", true) + "</b> " + `${esc(step.charAt(0).toLowerCase() + step.slice(1))}` + "." + `${card}` + " <a class=\"link\" href=\"#/biz/v/" + `${esc(vid)}` + "\">" + i18n.phrase("Finish setting up", true) + "</a></div>");
}

/* ───────────────────────────── Billing ───────────────────────────── */
// H2-10: Billing reads fresh every time it shows: tapping Billing while on it, coming back with the browser's Back from
// Stripe (a page from the back/forward cache), and after checkout (?checkout=done) until Stripe's answer has arrived.
let billingOff = null;
export async function viewBillingTab(vid, q) {
  billingOff?.(); billingOff = null;
  setTitle(i18n.phrase("Restaurant billing", false));
  loadingFrame(vid, "billing", i18n.phrase("Billing", false));
  let r, venue, card, plan = null;
  // H2-4: the card on file, from the billing function's own "card" answer ({ card: {brand,last4,exp_month,exp_year} | null },
  // owners only). Any error or no card: nothing is shown for it.
  try { [r, venue, card] = await Promise.all([rpc("restaurant_pricing", { p_venue: vid }), venueInfo(vid),
    billingCall({ action: "card", venue_id: vid }).then((x) => x?.card || null).catch(() => null)]); }
  catch (e) { return failFrame(vid, "billing", i18n.phrase("Billing", false), e); }
  if (!location.hash.includes("tab=billing")) return;   // left while it loaded
  // od-140: the $20 a month for incentivized tables (api.incentives_plan); nothing shown if the call fails
  plan = await rpc("incentives_plan", { p_venue: vid }).catch(() => null);
  const money = (c) => new Intl.NumberFormat(i18n.locale, { style: "currency", currency: "USD", maximumFractionDigits: c % 100 ? 2 : 0 }).format((c || 0) / 100);
  const date = (v) => v ? new Date(v).toLocaleDateString(i18n.locale, { month: "long", day: "numeric", year: "numeric" }) : "";
  // No "plan" / "subscription" words for restaurants (owner, 30 Nov 2026: "no language about a plan for restraunts
  // recurring"). A price is current only while it runs (G9, rest-billing 30 Nov 2026): after it ends (status "cancelled") the restaurant can
  // start again, so the card shows its Start button, not "Current plan". The server allows a new checkout then.
  const live = !r.status || r.status === "active" || r.status === "past_due";
  (r.plans || []).forEach((p) => { if (!live) p.current = false; });
  const current = (r.plans || []).find((p) => p.current);
  const month = r.month || {};
  const waiting = q.checkout === "done" && !current;
  const checkoutNote = q.checkout === "done" ? (waiting ? note(i18n.phrase("We're confirming your card with Stripe. This page updates by itself when it's done.", false), "ok") : note(i18n.phrase("Your card is on file.", false), "ok"))
    : q.checkout === "cancelled" ? note(i18n.phrase("You didn't finish checkout. Your price hasn't changed.", false), "info") : "";
  const planCard = (p) => {
    const payg = p.key === "per_seated_diner";
    const f = r.founding, fnd = payg && f && f.gets_founding;
    const day = (v) => v ? new Date(`${String(v).slice(0, 10)}T12:00:00`).toLocaleDateString(i18n.locale, { month: "long", day: "numeric", year: "numeric" }) : "";
    const price = fnd ? i18n.phrase("Free", false) : payg ? i18n.phrase("Free", false) : i18n.phrase("Free", false);   // leads with the yearly price, like the Terms box
    const detail = payg
      ? (fnd ? i18n.phrase("Listing is free. No setup fee, no per-guest fee, no monthly plan and no card on file. Guests pay Early Bird a small fee for the voucher. Guest retention is optional: $49 a month per restaurant, for perks that bring guests back.", false)
        : i18n.phrase("Listing is free. No setup fee, no per-guest fee, no monthly plan and no card on file. Guests pay Early Bird a small fee for the voucher. Guest retention is optional: $49 a month per restaurant, for perks that bring guests back.", false))
      : i18n.phrase("Listing is free. No setup fee, no per-guest fee, no monthly plan and no card on file. Guests pay Early Bird a small fee for the voucher. Guest retention is optional: $49 a month per restaurant, for perks that bring guests back.", false);
    const action = p.current ? `<span class="pt-st ok">${card ? i18n.phrase("Card on file", true) : i18n.phrase("Your price", true)}</span>`
      : `<button class="btn price-choose" type="button" data-plan="${esc(p.key)}" ${!r.can_manage || !p.available ? "disabled" : ""}>${payg ? i18n.phrase("Listing is free", true) : i18n.phrase("Listing is free", true)}</button>`;
    return `<article class="pt-card pt-plan ${p.current ? "current" : ""}"><div class="pt-fh"><div><span class="small muted">${fnd ? i18n.phrase("Listing is free", true) : payg ? i18n.phrase("Listing is free", true) : ""}</span><h3>${esc(p.name)}</h3></div>${action}</div>
      <div class="pt-price">${price}</div><p class="small">${detail}</p>${fnd && f.free_puck ? ("<p class=\"small\"><a class=\"link\" href=\"#/biz/v/" + `${vid}` + "?tab=codes\">" + i18n.phrase("Order your free check-in puck", true) + "</a>.</p>") : ""}${fnd && r.can_manage ? ("<label class=\"check small\" for=\"fshow\"><input type=\"checkbox\" id=\"fshow\" disabled><span>" + i18n.phrase("Show %@ by name on Early Bird's public list of partner restaurants", true, `${esc(venue?.name || i18n.phrase("my restaurant", false))}`) + "</span></label>") : ""}${!p.available ? ("<p class=\"small muted\">" + i18n.phrase("You can't choose this price yet. We're still setting it up.", true) + "</p>") : ""}</article>`;
  };
  // The summary as tiles: the same items the live page shows, under the same conditions.
  const items = [];   // free-partner-biz-01: no "Current price" tile
  const cardName = card ? `${String(card.brand || "Card").replace(/^./, (x) => x.toUpperCase()).replace(/^Amex$/, "American Express")} •••• ${card.last4 || ""}` : "";
  if (card) items.push([i18n.phrase("Card on file", false), "card", esc(cardName), card.exp_month && card.exp_year ? i18n.phrase("Expires %@/%@", false, `${String(card.exp_month).padStart(2, "0")}`, `${String(card.exp_year).slice(-2)}`) : "", "", ""]);
  if (r.renews_at) items.push([i18n.phrase("Renews", false), "cal", esc(date(r.renews_at)), "", "", ""]);
  if (r.ends_at) items.push([i18n.phrase("Ends", false), "cal", esc(date(r.ends_at)), "", "", ""]);
  if (plan && plan.status) {     // od-140
    const pday = (v) => v ? new Date(`${String(v).slice(0, 10)}T12:00:00`).toLocaleDateString(i18n.locale, { month: "long", day: "numeric", year: "numeric" }) : "";
    const pm = money(plan.cents || 2000);
    const t = plan.status === "free" ? [i18n.phrase("Listing is free", false), i18n.phrase("No fees, no card, no monthly plan.", false)]
      : plan.status === "waiting_first_live" ? (r.founding?.gets_founding ? [i18n.phrase("Listing is free", false), i18n.phrase("No fees, no card, no monthly plan.", false)]
        : [i18n.phrase("Listing is free", false), i18n.phrase("No fees, no card, no monthly plan.", false)])   // plan-wording-01: since 0722 also non-founding
      : plan.status === "on" ? [i18n.phrase("Listing is free", false), i18n.phrase("No fees, no card, no monthly plan.", false)]
      : plan.status === "ending" ? [i18n.phrase("Listing is free", false), i18n.phrase("No fees, no card, no monthly plan.", false)] : null;
    void t;   // free-partner-biz-01 (owner 11 Dec 2026): no monthly-plan tile
  }
  // owner-conflicts-03: no raw "cancelled" status tile; listing is free, so an ended plan owes nothing
  if (r.status && r.status !== "active" && !["cancelled", "canceled"].includes(r.status)) items.push([i18n.phrase("Status", false), "pause", esc(r.status.replaceAll("_", " ")), "", "", ""]);
  // card-check-01 (owner 6 Dec: "when they join get the payment method and authorize it for 5 dollars dont charge to make
  // sure itll work then make sure we always have a method on file"): the card is added and replaced here with Stripe's card
  // form (billing card_setup, confirmSetup, card_save), never Stripe Checkout, so billing v28 checks every new card with a
  // $5 hold it releases at once. A place whose card failed, expired or is missing gets a plain "Update card" prompt.
  const paygPlan = (r.plans || []).find((p) => p.key === "per_seated_diner");
  const showBox = (!!window.EB_FEATURES?.cardBox || r.card_needed === true) && r.can_manage && (card || current || paygPlan?.available);   // biz-offer-words-02: restaurants are free; EB_FEATURES.cardBox = true brings the card box back
  const goWords = card ? i18n.phrase("Replace card", false) : i18n.phrase("Add a card", false);
  const now = new Date();
  const expired = card?.exp_year && card?.exp_month && (card.exp_year < now.getFullYear() || (card.exp_year === now.getFullYear() && card.exp_month < now.getMonth() + 1));
  const fix = !r.can_manage ? "" : r.status === "past_due" ? i18n.phrase("Your last bill didn't go through. Update your card and we'll try again.", false)
    : expired ? i18n.phrase("Your card has expired. Update your card so we can send your monthly bill.", false)
    : current && !card ? "" : "";
  const fixBox = fix && window.EB_FEATURES?.cardBox ? `<div class="msg err" role="alert">${esc(fix)} <button class="btn" type="button" id="fix-card">${card ? i18n.phrase("Update card", true) : i18n.ui("Add a card")}</button></div>` : "";
  const consent = ("<p class=\"small pt-consent\">" + i18n.phrase("By adding a card, the restaurant accepts the current", true) + " <a class=\"link\" href=\"../restaurant-terms.html\" target=\"_blank\" rel=\"noopener\">" + i18n.phrase("Restaurant Terms", true) + "</a>.</p>");
  showPortal(venue, "billing", i18n.phrase("Billing", false), (`${checkoutNote}` + `${fixBox}` + "\n    " + `${items.length ? tiles(items) : ""}` + "\n    <div class=\"pt-two\"><div class=\"pt-card\"><h3>" + i18n.phrase("Listing is free", true) + "</h3><p class=\"small\">" + i18n.phrase("%@ Guests pay Early Bird a small fee for the voucher.", true, `${r.card_needed === true ? i18n.phrase("No fees and no monthly plan. Guests can book once there's a card on file.", true) : i18n.phrase("No fees, no card, no monthly plan.", true)}`) + "</p></div></div>\n    <div id=\"billing-msg\"></div>\n    " + `${showBox ? ("<div class=\"pt-card pt-replace\" id=\"card-replace\"><h3>" + `${card ? i18n.phrase("Your card", true) : i18n.ui("Add a card")}` + "</h3><p class=\"small\">" + `${card ? i18n.phrase("%@. Your new card replaces this one.", true, `${esc(cardName)}`) : i18n.phrase("Your card pays your monthly bill.", true)}` + "</p>\n      <p class=\"small muted\">" + i18n.phrase("We check a new card with a $5 hold and release it right away. You aren't charged.", true) + "</p>\n      " + `${!card ? consent : ""}` + "<div id=\"cr-msg\"></div><div id=\"cr-el\" class=\"cr-el\" hidden></div>\n      <div class=\"pt-btns\"><button class=\"btn\" type=\"button\" id=\"cr-go\">" + `${goWords}` + "</button><button class=\"btn line\" type=\"button\" id=\"cr-cancel\" hidden>" + `${card ? i18n.phrase("Keep this card", true) : i18n.ui("Not now")}` + "</button></div></div>") : ""}` + "\n    <div class=\"pt-btns\">" + `${current && r.can_manage ? ("<button class=\"btn navy\" type=\"button\" id=\"billing-manage\">" + i18n.phrase("See your bills", true) + "</button>") : ""}` + "<a class=\"btn line\" href=\"#/biz/v/" + `${vid}` + "?tab=statement\">" + i18n.phrase("Monthly statement", true) + "</a></div>"));
  const msg = document.getElementById("billing-msg");
  // No Remove anywhere: a place always keeps a card (billing card_remove answers card_required). Add or replace =
  // card_setup, Stripe's card form (confirmSetup), card_save. card_save checks the new card with a $5 hold (v28); if the
  // bank wants the owner to confirm (3-D Secure), Stripe shows its check here (confirmCardPayment on that hold) and the
  // save goes again with the hold's id. A first card accepts the Terms in the same step (the consent line above).
  const crGo = document.getElementById("cr-go");
  if (crGo) {
    const crEl = document.getElementById("cr-el"), crMsg = document.getElementById("cr-msg"), crCancel = document.getElementById("cr-cancel");
    let cr = null;   // { stripe, elements, setup_intent, el }
    const reset = () => { try { cr?.el?.destroy(); } catch { /* gone */ } cr = null; crEl.hidden = true; crCancel.hidden = true; crGo.disabled = false; crGo.textContent = goWords; };
    crCancel.onclick = () => { crMsg.innerHTML = ""; reset(); };
    const FAILED = i18n.phrase("This card didn't work. Try another card.", false);
    const save = async (extra = {}) => billingCall({ action: "card_save", venue_id: vid, setup_intent: cr.setup_intent,
      accept_terms: !current, terms_version: r.terms_version || TERMS_VERSION, can_confirm: true, ...extra });
    let keepMsg = false;
    crGo.onclick = async () => {
      if (!keepMsg) crMsg.innerHTML = ""; keepMsg = false; crGo.disabled = true;
      try {
        if (!cr) {
          crGo.textContent = i18n.phrase("Opening the card form…", false);
          const x = await billingCall({ action: "card_setup", venue_id: vid });
          if (x?.client_secret) await stripeReady();
          if (!x?.client_secret || !window.Stripe) throw new Error(i18n.phrase("We couldn't open the card form. Please try again.", false));
          const stripe = Stripe(x.publishable_key), elements = stripe.elements({ clientSecret: x.client_secret, appearance: { theme: "stripe", variables: { borderRadius: "12px" } } });
          cr = { stripe, elements, setup_intent: x.setup_intent || String(x.client_secret).split("_secret_")[0] };
          cr.el = elements.create("payment", { layout: "tabs" }); crEl.hidden = false; cr.el.mount(crEl);
          crCancel.hidden = false; crGo.disabled = false; crGo.textContent = i18n.phrase("Save card", false); return;
        }
        crGo.textContent = i18n.phrase("Checking your card…", false);
        const { error, setupIntent } = await cr.stripe.confirmSetup({ elements: cr.elements, redirect: "if_required", confirmParams: { return_url: location.href } });
        if (error) throw new Error(error.type === "validation_error" && error.message ? error.message : FAILED);
        cr.setup_intent = setupIntent?.id || cr.setup_intent;
        let out = await save();
        if (out?.card_check === "action" && out.check_client_secret) {
          const c = await cr.stripe.confirmCardPayment(out.check_client_secret, { payment_method: out.payment_method });
          if (c.error || c.paymentIntent?.status !== "requires_capture") throw new Error(FAILED);
          out = await save({ check_intent: out.check_intent });
        }
        toast(out?.started ? i18n.phrase("Card saved. Billing has started.", false) : card ? i18n.phrase("Card replaced.", false) : i18n.phrase("Card saved.", false)); reset(); viewBillingTab(vid, q);
      } catch (e) {
        // our own lines (plain Errors, no code) show as they are; server answers go through errText
        crMsg.innerHTML = note(!e?.code && e?.message ? e.message : errText(e));
        // a card that didn't work can't be used again: a fresh form for the next card, the message stays
        if (e?.code === "card_check_failed" || e?.message === FAILED) { reset(); keepMsg = true; crGo.click(); return; }
        crGo.disabled = false; crGo.textContent = cr ? i18n.phrase("Save card", false) : goWords;
      }
    };
    const fixBtn = document.getElementById("fix-card");
    if (fixBtn) fixBtn.onclick = () => { document.getElementById("card-replace")?.scrollIntoView({ behavior: "smooth", block: "center" }); if (!cr) crGo.click(); };
  }
  const openBilling = async (action, plan) => {
    // Choosing a price needs the CURRENT Restaurant Terms, with the price (terms-at-deal-01, billing-terms-01 option A)
    if (action === "restaurant_checkout" && !(await termsGate(vid))) { msg.innerHTML = note(i18n.phrase("Accept the Restaurant Terms to choose a price. Only the restaurant's owner can accept them.", false)); return; }
    msg.innerHTML = note(i18n.phrase("Opening the secure payment page…", false), "info");
    try {
      const x = await withTerms(vid, () => billingCall({ action, venue_id: vid, ...(plan ? { plan } : {}) }));
      if (!x.url || !/^https:\/\/[^/]*stripe\.com\//i.test(x.url)) throw new Error(i18n.phrase("We couldn't open the payment page. Please try again.", false));
      location.assign(x.url);
    } catch (e) { msg.innerHTML = errNote(e); }
  };
  // card-check-01: the $2 price starts from the card form above (billing v28 sends Checkout for it back as use_card_form)
  document.querySelectorAll(".price-choose").forEach((b) => { b.onclick = () => {
    if (b.dataset.plan === "per_seated_diner" && crGo) { document.getElementById("card-replace")?.scrollIntoView({ behavior: "smooth", block: "center" }); if (crGo.textContent === goWords) crGo.click(); return; }
    openBilling("restaurant_checkout", b.dataset.plan); }; });
  // waitlist set (0608): "Show my place" on the public founding list, off unless the owner turns it on
  const fshow = document.getElementById("fshow");
  if (fshow) {
    rpc("founding_show", { p_venue: vid }).then((x) => { fshow.checked = !!x?.show; fshow.disabled = false; }).catch(() => {});
    fshow.onchange = async () => {
      fshow.disabled = true;
      try {
        const x = await rpc("set_founding_show", { p_venue: vid, p_show: fshow.checked });
        fshow.checked = !!x?.show;
        toast(fshow.checked ? i18n.phrase("Your restaurant can show on the founding list.", false) : i18n.phrase("Your restaurant is off the founding list.", false));
      } catch (e) { fshow.checked = !fshow.checked; toast(errText(e)); }
      fshow.disabled = false;
    };
  }
  const manage = document.getElementById("billing-manage");
  if (manage) manage.onclick = () => openBilling("restaurant_portal");
  // H2-10: read again on a tap of the Billing link itself (same address, so the router doesn't run) and on Back from Stripe.
  const again = () => viewBillingTab(vid, q);
  const onClick = (e) => { const a = e.target.closest?.("a[href]"); if (a && a.getAttribute("href") === location.hash) { e.preventDefault(); again(); } };
  const onShow = (e) => { if (e.persisted) again(); };
  document.addEventListener("click", onClick); addEventListener("pageshow", onShow);
  // Back from checkout and Stripe hasn't told us yet: look again every 5 seconds for up to 2 minutes.
  let tries = 0, t = null;
  const poll = async () => {
    const r2 = await rpc("restaurant_pricing", { p_venue: vid }).catch(() => null);
    if (!billingOff) return;
    if (r2 && (r2.plans || []).some((p) => p.current) && (!r2.status || ["active", "past_due"].includes(r2.status))) return again();
    if (++tries < 24) t = setTimeout(poll, 5000);
  };
  if (waiting) t = setTimeout(poll, 5000);
  billingOff = () => { document.removeEventListener("click", onClick); removeEventListener("pageshow", onShow); clearTimeout(t); };
  EB.setCleanup(() => { billingOff?.(); billingOff = null; });
}

/* ───────────────────────────── Message your guests ───────────────────────────── */
// Restaurant messages (eb-messages hand-off, 30 Nov 2026; the same screen and words as the owner app, OwnerMessages.swift).
// Hidden unless the server has it: venue_message_audience missing (404 / PGRST202) = back to Your guests.
export async function viewMessagesTab(vid, q) {
  if (q.chat) return viewGuestChat(vid, q);
  setTitle(i18n.phrase("Message your guests", false));
  loadingFrame(vid, "messages", i18n.phrase("Message your guests", false));
  let aud, sent, venue;
  try { [aud, venue] = await Promise.all([rpc("venue_message_audience", { p_venue: vid }), venueInfo(vid)]); }
  catch (e) { if (e.status === 404 || /PGRST202/.test(e.code || "")) return go(`/biz/v/${vid}`, { tab: "guests" }); return failFrame(vid, "messages", i18n.phrase("Message your guests", false), e); }
  let chats;
  [sent, chats] = await Promise.all([rpc("venue_sent_messages", { p_venue: vid, p_limit: 30 }).catch(() => []), rpc("venue_chats", { p_venue: vid, p_limit: 50 }).catch(() => null)]);
  const max = aud.max_length || 300, left = aud.sends_left_today ?? 1, guests = aud.guests || 0;
  const sendTo = (n = guests, pre = i18n.phrase("Send to", false)) => `${pre} ${n >= 5 ? i18n.phrase("%@ guests", true, `${num(n)}`) : i18n.phrase("your guests", true)}`;   // counts-only-web-01
  const when = (t) => new Date(t).toLocaleString(i18n.locale, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const sentRows = (sent || []).map((m) => ("<div class=\"pt-row\"><div class=\"pt-mc\"><b>" + `${esc(m.body)}` + "</b><span>" + i18n.phrase("%@ · Sent to %@ · Read by %@", true, `${esc(when(m.sent_at))}`, `${m.guests || 0}`, `${m.read || 0}`) + "</span></div></div>")).join("");
  const chatRows = (chats || []).map((c) => `<a class="pt-row mg-chat" href="#/biz/v/${esc(vid)}?tab=messages&chat=${encodeURIComponent(c.guest_id)}"><div class="pt-mc"><b>${c.unread ? ("<i class=\"mg-dot\" aria-label=\"" + i18n.phrase("Unread", true) + "\"></i>") : ""}${esc(c.name || i18n.phrase("Guest", false))}</b><span>${c.last_from_guest ? "" : (i18n.phrase("You:", true) + " ")}${esc(c.last_body || "")}</span></div><div class="pt-c"><small>${c.last_at ? esc(when(c.last_at)) : ""}</small></div></a>`).join("");
  showPortal(venue, "messages", i18n.phrase("Message your guests", false), `
    ${chats ? darkCard(i18n.phrase("Guest chats", false), chatRows || ("<p class=\"pt-none\">" + i18n.phrase("When a guest answers one of your messages, the chat shows up here.", true) + "</p>"), { id: "chats" }) : ""}
    ${darkCard(i18n.phrase("Send a message", false), ("<p class=\"pt-sum\">" + i18n.phrase("%@ said yes to messages from you.", true, `${guests >= 5 ? i18n.phrase("%@ guests", true, `${num(guests)}`) : i18n.phrase("Fewer than 5 guests", true)}`) + "</p>\n      " + `${aud.on === false ? note(i18n.phrase("Messages are off for this restaurant.", false)) : ("\n      <label class=\"field\"><span>" + i18n.phrase("Your message", true) + "</span><textarea id=\"mg-body\" maxlength=\"" + `${max}` + "\" rows=\"4\" " + `${left > 0 ? "" : "disabled"}` + "></textarea></label>\n      <p class=\"small muted\"><span id=\"mg-n\">0</span> " + i18n.phrase("of %@ · %@", true, `${max}`, `${left > 0 ? i18n.phrase("You can send 1 message a day.", true) : i18n.phrase("You sent today's message. Try again tomorrow.", true)}`) + "</p>\n      <div class=\"mg-prev\"><span class=\"small muted\">" + i18n.phrase("How guests see it", true) + "</span><div class=\"mg-line them\"><span id=\"mg-pv\">" + i18n.phrase("Your message shows here.", true) + "</span></div></div>\n      <div id=\"mg-msg\"></div><button class=\"btn\" type=\"button\" id=\"mg-send\" " + `${left > 0 && guests > 0 ? "" : "disabled"}` + ">" + `${sendTo()}` + "</button>")}`), { id: "send" })}
    ${darkCard(i18n.phrase("Sent", false), sentRows || ("<p class=\"pt-none\">" + i18n.phrase("No messages sent yet.", true) + "</p>"), { id: "sent" })}
    ${"" /* counts-only-web-01: no texting list (no contact details for restaurants, server 0794) */}`);
  const ERRW = { messages_blocked: i18n.phrase("Early Bird paused messages for your restaurant. Contact us to talk about it.", false), daily_limit: i18n.phrase("You sent today's message. Try again tomorrow.", false), too_long: i18n.phrase("Keep it to %@ characters.", false, `${max}`), empty_message: i18n.phrase("Type a message first.", false), not_partner: i18n.phrase("Messages are for restaurants on Early Bird.", false), messages_off: i18n.phrase("Messages are off for this restaurant.", false), not_allowed: i18n.phrase("Only the restaurant's team can send messages.", false) };
  const body = document.getElementById("mg-body"), n = document.getElementById("mg-n"), pv = document.getElementById("mg-pv"), send = document.getElementById("mg-send"), mm = document.getElementById("mg-msg");
  if (body) body.oninput = () => { n.textContent = body.value.length; pv.textContent = body.value.trim() || i18n.phrase("Your message shows here.", false); };
  if (send) send.onclick = async () => {
    const text = (body?.value || "").trim();
    if (!text) { mm.innerHTML = note(ERRW.empty_message); return; }
    if (!send.dataset.armed) { send.dataset.armed = "1"; mm.innerHTML = note(i18n.phrase("It shows up in their Early Bird app right away. You can't take it back. Tap again to send.", false), "info"); send.textContent = sendTo(guests, i18n.phrase("Yes, send to", false)); return; }
    send.disabled = true;
    try { const r = await withTerms(vid, () => rpc("venue_send_message", { p_venue: vid, p_body: text })); toast(`${sendTo(r?.guests ?? guests, i18n.phrase("Sent to", false))}.`); go(`/biz/v/${vid}`, { tab: "messages" }); }
    catch (e) { send.disabled = false; delete send.dataset.armed; send.textContent = sendTo(); mm.innerHTML = note(ERRW[e.code] || errText(e)); }
  };
  const tx = document.getElementById("tx-get");
  if (tx) tx.onclick = async () => {
    tx.disabled = true;
    try {
      const x = await withTerms(vid, () => rpc("venue_texts_export", { p_venue: vid }));
      // formula-safe cells: a value starting with = + - @ gets a leading ' (phone numbers keep their +)
      const cell = (v, raw) => { let s = String(v ?? ""); if (!raw && /^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
      const day = new Date().toISOString().slice(0, 10), place = String(venue?.name || "restaurant").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const save = (name, text) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" })); a.download = name; a.click(); };
      save(`${place}-texting-${day}.csv`, ["first_name,last_name,phone,email,agreed_at,agreed_to"].concat((x.rows || []).map((r) => [cell(r.first_name), cell(r.last_name), cell(r.phone, true), cell(r.email), cell(r.agreed_at), cell(r.agreed_to)].join(","))).join("\n"));
      const st = x.stopped_since_last || [];
      if (st.length) save(`${place}-texting-${day}-stopped.csv`, ["phone"].concat(st.map((p) => cell(p, true))).join("\n"));
      document.getElementById("tx-msg").innerHTML = st.length ? note(i18n.phrase("%@ number%@ stopped since your last list. Remove them from your texting app.", false, `${st.length}`, `${st.length === 1 ? "" : "s"}`), "info") : "";
    } catch (e) { document.getElementById("tx-msg").innerHTML = note(e.code === "messages_blocked" ? ERRW.messages_blocked : errText(e)); }
    tx.disabled = false;
  };
}

// One guest's chat (the owner app's OwnerChatView): guest on the left, restaurant on the right, a time when an hour passes.
async function viewGuestChat(vid, q) {
  setTitle(i18n.phrase("Guest chat", false));
  loadingFrame(vid, "messages", i18n.phrase("Guest chat", false));
  let c, venue;
  try { [c, venue] = await Promise.all([rpc("venue_chat", { p_venue: vid, p_guest: q.chat }), venueInfo(vid)]); }
  catch (e) { if (e.status === 404 || /PGRST202/.test(e.code || "")) return go(`/biz/v/${vid}`, { tab: "messages" }); return failFrame(vid, "messages", i18n.phrase("Guest chat", false), e); }
  rpc("venue_chat_read", { p_venue: vid, p_guest: q.chat }).catch(() => {});
  const name = c.name || i18n.phrase("Guest", false);
  const when = (t) => new Date(t).toLocaleString(i18n.locale, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  let last = 0;
  const lines = (c.messages || []).map((m) => { const t = new Date(m.sent_at).getTime(); const stamp = t - last >= 3600e3 ? `<p class="mg-time">${esc(when(m.sent_at))}</p>` : ""; last = t;
    return `${stamp}<div class="mg-line ${m.from_guest ? "them" : "us"}"><span>${esc(m.body)}</span></div>`; }).join("");
  const ERRC = { no_chat: i18n.phrase("You can reply once the guest has written to you.", false), messages_stopped: i18n.phrase("%@ stopped your messages, so you can't reply.", false, `${name}`), daily_limit: i18n.phrase("That's 20 replies to this guest today. Try again tomorrow.", false),
    too_long: i18n.phrase("Keep it to 500 characters.", false), replies_off: i18n.phrase("Replies are off for now.", false), messages_blocked: i18n.phrase("Early Bird paused messages for your restaurant. Contact us to talk about it.", false), empty_message: i18n.phrase("Type a reply first.", false) };
  showPortal(venue, "messages", i18n.phrase("Guest chat", false), ("<p><a class=\"link\" href=\"#/biz/v/" + `${esc(vid)}` + "?tab=messages\">" + i18n.phrase("← All chats", true) + "</a></p>\n    " + `${darkCard(esc(name), ("<p class=\"small muted\">" + i18n.phrase("Only %@ sees your replies. Be kind and keep to your restaurant. Never ask for card numbers or passwords.", true, `${esc(name)}`) + "</p>\n      <div class=\"mg-thread\">" + `${lines || ("<p class=\"pt-none\">" + i18n.phrase("No messages yet.", true) + "</p>")}` + "</div>\n      " + `${c.can_reply === false ? note(i18n.phrase("%@ stopped your messages, so you can't reply.", false, `${name}`), "info")
        : ("<label class=\"field\"><span>" + i18n.phrase("Your reply", true) + "</span><textarea id=\"cr-body\" maxlength=\"500\" rows=\"3\"></textarea></label><div id=\"cr-msg\"></div><button class=\"btn\" type=\"button\" id=\"cr-send\">" + i18n.phrase("Send reply", true) + "</button>")}`), { id: "chat" })}`));
  const b = document.getElementById("cr-send"), box = document.getElementById("cr-body"), msg = document.getElementById("cr-msg");
  if (b) b.onclick = async () => {
    const text = (box.value || "").trim(); if (!text) { msg.innerHTML = note(ERRC.empty_message); return; }
    b.disabled = true;
    try { await withTerms(vid, () => rpc("venue_chat_reply", { p_venue: vid, p_guest: q.chat, p_body: text })); go(`/biz/v/${vid}`, { tab: "messages", chat: q.chat }); }
    catch (e) { b.disabled = false; msg.innerHTML = note(ERRC[e.code] || errText(e)); }
  };
}

/* ───────────────────────────── Your guests ───────────────────────────── */
export async function viewGuestsTab(vid, q) {
  setTitle(i18n.tr("Guests"));
  loadingFrame(vid, "guests", i18n.phrase("Your guests", false));
  let r, venue, sub, ins;
  try { [r, venue, sub, ins] = await Promise.all([rpc("customers", { p_venue: vid, p_query: q.q || null, p_limit: 200 }), venueInfo(vid), rpc("venue_subscription", { p_venue: vid }).catch(() => null), rpc("guest_insights", { p_venue: vid }).catch(() => null)]); }
  catch (e) { return failFrame(vid, "guests", i18n.phrase("Your guests", false), e); }
  const sm = r.summary || {}, list = r.customers || [];
  const when = (iso) => (iso ? new Date(iso).toLocaleDateString(i18n.locale, { month: "short", day: "numeric" }) : "");
  const lp = ins?.guests?.lapsed || {};
  const lapsed = [lp.d30_60 || 0, lp.d60_90 || 0, lp.d90_plus || 0], lapsedAll = lapsed.reduce((a, b) => a + b, 0);
  const rows = list.map((c) => ("<div class=\"pt-row pt-gr\">\n        <div class=\"pt-mc\"><b>" + `${esc([c.first_name, c.last_name].filter(Boolean).join(" "))}` + "</b>\n          <span>" + i18n.phrase("%@ · %@ diner%@ brought%@%@", true, `${c.visits ? i18n.phrase("%@ visit%@", true, `${c.visits}`, `${c.visits === 1 ? "" : "s"}`) : i18n.phrase("%@ booking%@", true, `${c.bookings}`, `${c.bookings === 1 ? "" : "s"}`)}`, `${c.covers}`, `${c.covers === 1 ? "" : "s"}`, `${c.last_visit || c.last_booking ? (" " + i18n.phrase("· last %@", true, `${esc(when(c.last_visit || c.last_booking))}`)) : ""}`, `${c.birthday_month ? (" " + i18n.phrase("· birthday in %@", true, `${new Date(2026, c.birthday_month - 1, 1).toLocaleString(i18n.locale, { month: "long" })}`)) : ""}`) + "</span></div>\n        <div class=\"pt-c pt-contact\">" + `${c.share_contact ? `${c.phone ? `<a href="tel:${esc(c.phone)}">${esc(c.phone)}</a>` : ""}${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ""}` : ("<span class=\"pt-dim\">" + i18n.phrase("Contact not shared", true) + "</span>")}` + "</div>\n        <div class=\"pt-c pt-badges\">" + `${c.share_contact ? ("<span class=\"pt-pill ok\">" + i18n.phrase("Shared contact", true) + "</span>") : ""}` + `${c.marketing ? ("<span class=\"pt-pill\">" + i18n.phrase("Hears about your rewards", true) + "</span>") : ""}` + `${c.favourite ? ("<span class=\"pt-pill\">" + i18n.phrase("♥ Favorite", true) + "</span>") : ""}` + "</div>\n        <div class=\"pt-act\"><a class=\"btn sm pt-ghost\" href=\"#/biz/v/" + `${vid}` + "?tab=guest&g=" + `${esc(c.id)}` + "\">" + `${i18n.ui("Open")}` + "</a></div></div>")).join("");
  showPortal(venue, "guests", i18n.phrase("Your guests", false), `
    ${tiles([[i18n.phrase("Early Bird diners", false), "users", cnt(sm.diners), ins?.guests?.new_30d >= 5 ? i18n.phrase("%@ new", false, `${num(ins.guests.new_30d)}`) : "", ins?.guests?.new_30d >= 5 ? i18n.phrase("in 30 days", false) : "", ins?.guests?.new_30d >= 5 ? "up" : ""],
      [i18n.phrase("Hear about your rewards", false), "page", cnt(sm.listed), "", i18n.phrase("joined from your page", false), ""],
      [i18n.phrase("Saved your restaurant", false), "chat", cnt(ins?.guests?.saved ?? sm.favourited), "", i18n.phrase("in their Early Bird app", false), ""],
      [i18n.phrase("Came back", false), "star", cnt(sm.repeat_diners), "", i18n.phrase("booked 2 or more times", false), ""]])}
    ${ins ? lineChart({ title: i18n.phrase("Guests not back yet", false), vals: lapsed, labels: [i18n.phrase("30 to 60 days", false), i18n.phrase("60 to 90 days", false), i18n.phrase("Over 90 days", false)], right: ("<span class=\"pt-period\">" + i18n.phrase("Right now", true) + "</span>"),
      foot: lapsedAll >= 5 ? i18n.phrase("%@ guests have not been back in over 30 days", false, `${num(lapsedAll)}`) : i18n.phrase("Each number shows once there are 5 or more.", false), btn: ("<span><a class=\"btn line sm\" href=\"#/biz/v/" + `${vid}` + "?tab=likes\">" + i18n.phrase("What guests like", true) + "</a> <a class=\"btn line sm\" href=\"#/biz/v/" + `${vid}` + "?tab=reviews\">" + i18n.phrase("Reviews", true) + "</a></span>"),
      // owner-gaps-02: a Reviews button beside What guests like (the Reviews page stays off the left menu)
      empty: i18n.phrase("Nobody has been away more than 30 days.", false) }) : ""}
    ${darkCard(i18n.phrase("Your guests", false), ("<p class=\"pt-sum\">" + i18n.phrase("Early Bird shows you how many guests book, save your restaurant and come back. It doesn't show who. Each number shows once there are 5 or more.", true) + "</p>\n      <p class=\"small muted\">" + i18n.phrase("You reach your guests with messages in Early Bird.", true) + "</p>"), { id: "list" })}`);
  const gqf = document.getElementById("gq");
  if (gqf) gqf.onsubmit = (e) => { e.preventDefault(); go(`/biz/v/${vid}`, { tab: "guests", ...(document.getElementById("gq-in").value.trim() ? { q: document.getElementById("gq-in").value.trim() } : {}) }); };
  const gx = document.getElementById("gx");
  if (gx) gx.onclick = async () => {
    try {
      const x = await rpc("customers_export", { p_venue: vid });
      const cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const csv = ["first_name,last_name,phone,email,visits,bookings,last_visit"].concat((x.rows || []).map((c) => [c.first_name, c.last_name, c.phone, c.email, c.visits, c.bookings, c.last_visit].map(cell).join(","))).join("\n");
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "early-bird-guests.csv"; a.click();
    } catch (e) { toast(errText(e)); }
  };
}

/* ───────────────────────────── Offers to guests ───────────────────────────── */
export const KINDS = { come_try: [i18n.phrase("New diners", false), i18n.phrase("Come and try us", false), i18n.phrase("Diners who haven't been yet.", false)], comeback: [i18n.phrase("Come back", false), i18n.phrase("Come back soon", false), i18n.phrase("Diners who've visited before.", false)],
  birthday: [i18n.phrase("Birthday", false), i18n.phrase("Happy birthday from us", false), i18n.phrase("Diners in their birthday month.", false)], winback: [i18n.phrase("We miss you", false), i18n.phrase("We miss you", false), i18n.phrase("Diners who haven't been for a while.", false)] };
export async function viewOffersTab(vid, q) {
  setTitle(i18n.phrase("Rewards for guests", false));
  loadingFrame(vid, "offers", i18n.phrase("Rewards for guests", false));
  let offers, venue, sub, segs;
  try { [offers, venue, sub] = await Promise.all([rpc("venue_offers", { p_venue: vid }), venueInfo(vid), rpc("venue_subscription", { p_venue: vid }).catch(() => null)]); }
  catch (e) { return failFrame(vid, "offers", i18n.phrase("Rewards for guests", false), e); }
  const canSend = !!sub?.features?.messages;
  if (canSend) segs = (await rpc("segments", { p_venue: vid }).catch(() => ({}))).segments || [];
  const stl = { active: ["ok", i18n.phrase("Running", false)], draft: ["", i18n.phrase("Draft", false)], paused: ["", i18n.phrase("Paused", false)], ended: ["bad", i18n.phrase("Ended", false)] };
  const m2 = c => i18n.money(c, "USD", true);
  const rows = (offers || []).map((o) => ("<div class=\"pt-row pt-or orow\" data-id=\"" + `${esc(o.id)}` + "\">\n        <div class=\"pt-mc\"><b>" + `${esc(o.title)}` + "</b><span>" + i18n.phrase("%@ · %@ credit per diner after their visit", true, `${esc(KINDS[o.kind]?.[0] || o.kind)}`, `${m2(o.reward_cents)}`) + "</span></div>\n        <div class=\"pt-c\"><small>" + i18n.phrase("Claimed · visited", true) + "</small>" + `${o.claims || 0}` + " · " + `${o.redeemed || 0}` + "</div>\n        <div class=\"pt-c\"><small>" + i18n.phrase("Paid · left", true) + "</small>" + i18n.phrase("%@ · %@ of %@", true, `${m2(o.funded_cents || 0)}`, `${m2(o.budget_left_cents ?? o.budget_cents)}`, `${m2(o.budget_cents)}`) + "\n          <i class=\"pt-bar\"><i style=\"width:" + `${o.budget_cents ? Math.min(100, Math.round(100 * (1 - (o.budget_left_cents ?? o.budget_cents) / o.budget_cents))) : 0}` + "%\"></i></i></div>\n        <div class=\"pt-c\"><span class=\"pt-st " + `${stl[o.status]?.[0] || ""}` + "\">" + `${esc(stl[o.status]?.[1] || o.status)}` + "</span></div>\n        <div class=\"pt-act\">" + `${o.status === "active" ? `<button class="btn sm pt-ghost o-st" data-s="paused" type="button">${i18n.ui("Pause")}</button>` : o.status !== "ended" ? `<button class="btn sm o-st" data-s="active" type="button">${o.status === "draft" ? i18n.phrase("Start", true) : i18n.phrase("Resume", true)}</button>` : ""}` + "\n          " + `${o.status !== "ended" ? ("<button class=\"btn sm pt-ghost o-st\" data-s=\"ended\" type=\"button\" id=\"end-" + `${esc(o.id)}` + "\">" + i18n.phrase("End reward", true) + "</button>") : ""}` + "</div></div>")).join("");
  showPortal(venue, "offers", i18n.phrase("Rewards for guests", false), ("\n    <div class=\"pt-notice\">" + i18n.phrase("Give diners a reason to book: a reward in Early Bird credit, paid after they visit and you check them in. You set a budget, and rewards paid come on your monthly Early Bird statement, never more than the budget.", true) + "</div>\n    " + `${darkCard(i18n.phrase("Your rewards", false), (offers || []).length ? rows : ("<p class=\"pt-none\">" + i18n.phrase("No rewards yet.", true) + "</p>"), { right: ("<button class=\"btn sm\" type=\"button\" id=\"of-jump\">" + i18n.phrase("%@New reward", true, `${pic("plus")}`) + "</button>") })}` + "\n    <form class=\"pt-card\" id=\"of\" novalidate><h3>" + i18n.phrase("New reward", true) + "</h3>\n      <div class=\"pt-two\"><label class=\"field\"><span>" + i18n.phrase("Who it's for", true) + "</span><select id=\"of-kind\">" + `${Object.entries(KINDS).map(([k, v]) => `<option value="${k}">${v[0]}: ${v[2]}</option>`).join("")}` + "</select></label>\n      <label class=\"field\" id=\"of-lap-w\" hidden><span>" + i18n.phrase("No visit for (days)", true) + "</span><input id=\"of-lap\" type=\"number\" min=\"7\" max=\"730\" value=\"60\" inputmode=\"numeric\"></label></div>\n      <label class=\"field\"><span>" + i18n.phrase("Title diners see", true) + "</span><input id=\"of-title\" maxlength=\"80\" value=\"" + `${esc(KINDS.come_try[1])}` + "\"></label>\n      <label class=\"field\"><span>" + i18n.phrase("More detail (optional)", true) + "</span><textarea id=\"of-desc\" rows=\"2\" maxlength=\"400\" placeholder=\"" + i18n.phrase("For example: valid for early dinner, Monday to Thursday", true) + "\"></textarea></label>\n      <div class=\"pt-two\"><label class=\"field\"><span>" + i18n.phrase("Reward per diner ($ credit)", true) + "</span><input id=\"of-rew\" type=\"number\" min=\"1\" max=\"200\" step=\"1\" value=\"5\" inputmode=\"decimal\"></label>\n        <label class=\"field\"><span>" + i18n.phrase("Total budget ($)", true) + "</span><input id=\"of-bud\" type=\"number\" min=\"0\" step=\"10\" value=\"100\" inputmode=\"decimal\"></label></div>\n      <p class=\"small muted\" id=\"of-sum\"></p>\n      <div id=\"of-msg\"></div><div class=\"pt-btns\"><button class=\"btn\" type=\"submit\" data-s=\"active\">" + i18n.phrase("Start the reward", true) + "</button><button class=\"btn line\" type=\"submit\" data-s=\"draft\">" + i18n.phrase("Save as draft", true) + "</button></div></form>\n    " + `${canSend ? ("<form class=\"pt-card\" id=\"os\" novalidate><h3>" + i18n.phrase("Tell your guests", true) + "</h3><p class=\"small muted\">" + i18n.phrase("Sent through Early Bird to guests on a list who agreed to hear about your rewards. Up to 4 a week.", true) + "</p>\n        <div class=\"pt-two\"><label class=\"field\"><span>" + i18n.phrase("Reward", true) + "</span><select id=\"os-o\">" + `${(offers || []).filter((o) => o.status === "active").map((o) => `<option value="${esc(o.id)}">${esc(o.title)}</option>`).join("")}` + "</select></label>\n        <label class=\"field\"><span>" + `${i18n.ui("To")}` + "</span><select id=\"os-s\">" + `${(segs || []).map((sg) => ("<option value=\"" + `${esc(sg.id)}` + "\">" + i18n.phrase("%@ (%@ can hear)", true, `${esc(sg.name)}`, `${sg.reachable}`) + "</option>")).join("")}` + "</select></label></div>\n        <div id=\"os-msg\"></div><div class=\"pt-btns\"><button class=\"btn navy\" type=\"submit\">" + `${i18n.ui("Send")}` + "</button></div></form>")
      : ("<div class=\"pt-card\"><h3>" + i18n.phrase("Tell your guests directly", true) + "</h3><p class=\"small muted\">" + i18n.phrase("Diners already see your running rewards in the Early Bird app. Messaging your guests directly is part of the Growth plan.", true) + " <a href=\"../support.html\">" + i18n.phrase("Ask us about it", true) + "</a>.</p></div>")}`));
  document.getElementById("of-jump").onclick = () => { document.getElementById("of").scrollIntoView({ behavior: "smooth", block: "start" }); document.getElementById("of-title").focus({ preventScroll: true }); };
  const kind = document.getElementById("of-kind"), title = document.getElementById("of-title"), lapW = document.getElementById("of-lap-w");
  const sum = () => { const rw = +document.getElementById("of-rew").value || 0, bd = +document.getElementById("of-bud").value || 0; document.getElementById("of-sum").textContent = rw > 0 ? i18n.phrase("Up to %@ diners can get %@ each. You only pay for rewards after a visit.", false, `${Math.floor(bd / rw)}`, `${m2(Math.round(rw * 100))}`) : ""; };
  kind.onchange = () => { if (Object.values(KINDS).some((v) => v[1] === title.value) || !title.value) title.value = KINDS[kind.value][1]; lapW.hidden = kind.value !== "winback"; };
  document.getElementById("of-rew").oninput = sum; document.getElementById("of-bud").oninput = sum; sum();
  document.getElementById("of").onsubmit = async (e) => {
    e.preventDefault();
    const status = e.submitter?.dataset.s || "active", msg = document.getElementById("of-msg");
    const rw = Math.round((+document.getElementById("of-rew").value || 0) * 100), bd = Math.round((+document.getElementById("of-bud").value || 0) * 100);
    if (!title.value.trim()) { msg.innerHTML = note(i18n.phrase("Give the reward a title.", false)); return; }
    if (rw < 100) { msg.innerHTML = note(i18n.phrase("Set a reward of at least $1.", false)); return; }
    if (bd < rw) { msg.innerHTML = note(i18n.phrase("Set a budget of at least one reward.", false)); return; }
    const o = { kind: kind.value, title: title.value.trim(), description: document.getElementById("of-desc").value.trim() || null, reward_kind: "credit", reward_cents: rw, budget_cents: bd, per_user_limit: 1, status,
      ...(kind.value === "winback" ? { lapsed_days: Math.min(Math.max(+document.getElementById("of-lap").value || 60, 7), 730) } : {}) };
    await busyForm(e.currentTarget, async () => {
      try { await rpc("save_offer", { p_venue: vid, p_offer: o }); toast(status === "active" ? i18n.phrase("Reward started.", false) : i18n.phrase("Reward saved.", false)); viewOffersTab(vid, q); }
      catch (err) { msg.innerHTML = note(/deal_not_live/.test(err.code || "") ? i18n.phrase("Your listing needs to be live before a reward can run. Save it as a draft for now.", false) : /invalid_budget/.test(err.code || "") ? i18n.phrase("That budget is above the most allowed. Try a smaller one.", false) : errText(err)); }
    });
  };
  document.querySelectorAll(".o-st").forEach((b) => { b.onclick = async () => {
    if (b.dataset.s === "ended" && !confirmInline(b.id, i18n.phrase("Tap again to end it", false))) return;
    const o = offers.find((x) => x.id === b.closest(".orow").dataset.id);
    const keep = ["id", "kind", "title", "description", "reward_kind", "reward_cents", "reward_percent", "budget_cents", "per_user_limit", "audience_segment_id", "lapsed_days", "starts_at", "ends_at"];
    try { await rpc("save_offer", { p_venue: vid, p_offer: { ...Object.fromEntries(keep.map((k) => [k, o[k]])), status: b.dataset.s } }); viewOffersTab(vid, q); }
    catch (err) { toast(/deal_not_live/.test(err.code || "") ? i18n.phrase("Your listing needs to be live for a reward to run.", false) : errText(err)); }
  }; });
  const os = document.getElementById("os");
  if (os) os.onsubmit = async (e) => {
    e.preventDefault(); const msg = document.getElementById("os-msg");
    const o = document.getElementById("os-o").value, sg = document.getElementById("os-s").value;
    if (!o || !sg) { msg.innerHTML = note(!o ? i18n.phrase("Start a reward first.", false) : i18n.phrase("Make a guest list (segment) in the Early Bird app first.", false)); return; }
    await busyForm(e.currentTarget, async () => {
      try { const x = await rpc("send_offer", { p_venue: vid, p_offer: o, p_segment: sg }); msg.innerHTML = note(i18n.phrase("Sent to %@ guest%@.", false, `${x.sent}`, `${x.sent === 1 ? "" : "s"}`), "ok"); }
      catch (err) { msg.innerHTML = note(/too_many_messages/.test(err.code || err.message || "") ? i18n.phrase("You can send up to 4 messages a week.", false) : errText(err)); }
    });
  };
}

/* ───────────────────────────── the new screens (portal-more.js) ───────────────────────────── */
export const MORE_TABS = ["results", "likes", "guest", "reviews", "codes", "statement"];
export async function viewMoreTab(vid, q) { return (await import("./portal-more.js?v=global25")).default(vid, q); }
