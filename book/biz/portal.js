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
import { errText, note, billingCall, confirmInline, myClaims, busyForm, errNote } from "./biz.js?v=20261208trk";
import { showRaw } from "../app.js?v=20261208trk";
import { termsGate, withTerms, TERMS_VERSION } from "./onboarding.js?v=20261208trk";
import { stripeReady } from "../core.js?v=20261208trk";
const EB = window.EB;
const { CFG, Auth, rpc, esc, ic, showPage, toast, go, navigate, setTitle, friendly, viewSignIn, time12 } = EB;

const addDays = (iso, n) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dayName = (iso) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
const reqText = (b) => (b.option === "nodrink" ? "20% off, nothing extra to order" : `${b.discount || 50}% off${(b.requirements || []).length ? " · " + b.requirements.map((r) => `${r.per_person || 1} ${String(r.label || "").toLowerCase()} per diner`).join(", ") : ""}`);

/* ───────────────────────────── the frame ───────────────────────────── */
export const ensureCss = () => {
  if (document.getElementById("css-portal")) return;
  const l = document.createElement("link"); l.id = "css-portal"; l.rel = "stylesheet"; l.href = "/assets/css/portal.css?v=20261208trk"; document.head.appendChild(l);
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
  const items = [["bookings", "clock", "Today", t("bookings")], ["setup", "page", "Your listing", `#/biz/v/${vid}`], ["deals", "pct", "Incentive", t("deals")],
    ["page", "page", "Your page", t("page")], ["menu", "dish", "Menu", t("menu")], ["codes", "puck", "Check-in puck", t("codes")],
    ...(window.EB_FEATURES?.billing ? [["billing", "card", "Billing", t("billing")]] : [])];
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
  const [prof, cl] = await Promise.all([rpc("venue_profile", { p_venue: vid }).catch(() => null), claims()]);
  const mine = (cl || []).filter((c) => c.venue_id && c.status === "approved" && c.venue_status !== "closed"); // canonical-places
  const here = mine.find((c) => c.venue_id === vid);
  const photo = (prof?.photos || []).find((p) => p.is_cover) || (prof?.photos || [])[0];
  const v = { id: vid, name: prof?.name || here?.venue_name || "Your restaurant", photo: photo?.url || "",
    live: prof ? prof.status === "live" : here?.venue_status === "live" && here?.listing_status === "approved", // canonical-places: never "Live" when closed
    paused: here?.listing_status === "approved" && here?.venue_status !== "live",   // live-web-01: same rule as "Your restaurants"
    others: mine.filter((c) => c.venue_id !== vid).map((c) => ({ id: c.venue_id, name: c.venue_name || "Your restaurant" })) };
  VC.set(vid, v);
  return v;
}

const LOGO = `<img src="/img/bird-mark-gradient.png?v=20261208trk" alt="" width="34" height="28">Early Bird`;
export function portalShell(venue, active, title, body, opts = {}) {
  const vid = venue.id;
  // simp-web-biz-01 (simp-05, simp-06): no group titles, no "Set your incentive" button here; "Your listing" until live
  const groups = portalMenu(vid, opts.links).map(([g, items]) => `<div class="pt-grp">${g ? `<div class="pt-gh">${g}</div>` : ""}
    ${items.filter(([k]) => !(k === "setup" && venue.live)).map(([k, i, l, h]) => `<a href="${h}"${k === active ? ' class="on" aria-current="page"' : ""}>${pic(i)}<span>${esc(l)}</span></a>`).join("")}</div>`).join("");
  const others = venue.others || [];
  const vcard = `<div class="pt-vimg">${venue.photo ? `<img src="${esc(venue.photo)}" alt="" onerror="this.remove()">` : ""}</div><b>${esc(venue.name || "")}</b>${venue.live ? "<em>Live</em>" : venue.paused ? `<em style="background:var(--pale);color:inherit">Paused</em>` : ""}`;   // live-web-01
  const switcher = others.length
    ? `<details class="pt-venue"><summary>${vcard}${pic("down")}</summary><div class="pt-vlist"><span class="small muted">Switch restaurant</span>${others.map((o) => `<a href="#/biz/v/${esc(o.id)}?tab=${esc(active === "setup" ? "bookings" : active)}">${esc(o.name)}</a>`).join("")}<a href="#/biz">All your restaurants</a></div></details>`
    : `<div class="pt-venue">${vcard}</div>`;
  return `<div class="pt-mtop"><a class="logo" href="#/biz">${LOGO}</a><button class="pt-burger" type="button" aria-label="Menu" aria-expanded="false" aria-controls="pt-side"><span></span></button></div>
<div class="pt-app" data-vid="${esc(venue.id || "")}">
  <aside class="pt-side" id="pt-side">
    <a class="logo pt-logo" href="#/biz">${LOGO}</a>
    ${switcher}
    <nav aria-label="Your restaurant">${groups}
      <div class="pt-grp pt-foot"><a href="#/biz">${pic("store")}<span>Your restaurants</span></a><a href="/">${pic("back")}<span>Guest website</span></a></div>
    </nav>
  </aside>
  <div class="pt-scrim" hidden></div>
  <main class="pt-main">
    <div class="pt-title">${opts.back ? `<a class="pt-backbtn" href="${opts.back[0]}" aria-label="${esc(opts.back[1])}">${pic("back")}</a>` : ""}<h1>${esc(title)}</h1>${opts.toggle || ""}<div class="pt-right">${opts.extra || ""}</div></div>
    ${body}
  </main>
</div>`;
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
export const num = (n) => Number(n || 0).toLocaleString("en-US");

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
export const skeleton = () => `<div class="pt-sk" aria-busy="true" aria-label="Loading"><div class="pt-skt">${'<div class="pt-skc"><i class="a"></i><i class="b"></i><i class="c"></i></div>'.repeat(4)}</div>
  <div class="pt-skc"><i class="a w"></i><i class="plot"></i></div><div class="pt-skc"><i class="a"></i>${'<div class="pt-skr"><i></i><i></i><i></i><i></i></div>'.repeat(5)}</div></div>`;
// Draw the frame with the loading skeleton while the calls run.
export const loadingFrame = (vid, active, title, opts) => showPortal(cachedVenue(vid), active, title, skeleton(), opts);
export const failFrame = (vid, active, title, e) => showPortal(cachedVenue(vid), active, title, `${errNote(e)}<p><a class="btn line sm" href="#/biz">Your restaurants</a></p>`);

/* ── "Add photos" card (owner 30 Nov 2026; the app's OwnerPhotosCard): top of Today and the page/photos screen, only while
   it applies. (A) no place photos, (B) place photos but some dishes without one. Words: eb-copy (final, 30 Nov), all here. ── */
export const PHOTO_WORDS = {
  noneTitle: "Add photos so guests can find you",
  noneText: "Guests can't see your restaurant until it has photos. Dishes need photos to show up in search. Phone photos are fine, as long as they're real.",
  dishesTitle: (n) => (n === 1 ? "1 dish has no photo" : `${n} dishes have no photo`),
  dishesText: "Add a photo so guests can find them in search. Phone photos are fine.",
  button: "Add photos",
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
// page in a few taps: how much off (25-50, the server's list), how many tables (1-5), for how long (30 / 60 / 90 min).
// api.fill_tables_now works out the end in the restaurant's own time (never this computer's clock), calls deal_now
// (deal_now_merge, where the server has it, when a weekly time is running now: these run instead until they end) and queues
// the same pushes as the app (people who saved the place or follow its area, with the usual limits). Times are half-hours. The percent comes off what the deal covers: food only unless it is a whole-bill deal.
const FN = { mins: [[30, "30 min"], [60, "1 hour"], [90, "1½ hours"]] };
const fnSeg = (name, items, on) => `<div class="pt-seg fn-seg" role="group" data-name="${name}" style="flex-wrap:wrap;max-width:100%">${items.map(([v, label]) => `<button type="button" data-v="${v}" class="${String(v) === String(on) ? "on" : ""}" aria-pressed="${String(v) === String(on)}">${esc(label)}</button>`).join("")}</div>`;
const fnRow = (label, html) => `<div style="margin:14px 0 0"><div class="small" style="font-weight:600;margin-bottom:6px">${esc(label)}</div>${html}</div>`;
// simp-web-biz-01 (simp-54): no promise line; (simp-21) Schedule is off the menu, so these lines say Incentive
const fillNowHtml = (venue) => `<section class="pt-card" id="fn-card" style="margin-bottom:16px;border:2px solid var(--gold,#e9c46a)">
    <h3 style="margin-bottom:4px">Fill tables now</h3>
    <p class="small muted" style="margin:0">Tables empty right now? Add a time that starts now.</p>
    <div id="fn-body"><p class="small muted">Loading…</p></div></section>`;
async function wireFillNow(vid, venue) {
  const body = document.getElementById("fn-body");
  if (!body) return;
  const [ls, vd, nt] = await Promise.all([rpc("listing_status", { p_venue: vid }).catch(() => null), rpc("venue_deal", { p_venue: vid }).catch(() => null),
    rpc("now_tables", { p_venue: vid }).catch(() => null)]);
  if (!body.isConnected) return;   // the page moved on while these loaded
  if (!vd || nt?.deal === false) { body.innerHTML = `<p class="small">Set up your incentivized tables first. <a href="#/biz/v/${esc(vid)}">Go to your listing</a></p>`; return; }
  const pcts = (Array.isArray(ls?.offer_discounts) && ls.offer_discounts.length ? ls.offer_discounts : [25, 30, 35, 40, 45, 50]).filter((n) => n >= 25 && n <= 50).sort((a, b) => a - b);
  const food = (vd.off_types || []).map((t) => String(t).toLowerCase()).includes("drinks");
  const usual = nt?.usual || null;   // a weekly time running now: going live runs these instead until they end (deal_now_merge)
  const canMerge = nt?.can_merge === true;   // 0631 live: "Add more tables now"; before it the weekly time just shows (showUsual)
  const adding = !!usual && canMerge;
  // w-biz-15: no card on file = guests can't book (booking.bookable_needs_card); the listing's 'card' row says so
  const noCard = !!venue.noCard || (ls?.checklist || []).some((c) => c.key === "card" && !c.done);
  const st = { pct: pcts.includes(vd.discount) ? vd.discount : (pcts.includes(30) ? 30 : pcts[0]),
    tables: adding ? Math.min(5, (+usual.tables || 1) + 1) : 2, mins: 60 };
  const msg = (m, k = "err") => { const el = body.querySelector("#fn-msg"); if (el) el.innerHTML = note(m, k); };
  const draw = () => {
    body.innerHTML = `${fnRow("How much off?", fnSeg("pct", pcts.map((n) => [n, `${n}%`]), st.pct))}
      <p class="small muted" style="margin:6px 0 0">${food ? "Off food. Drinks stay full price." : "Off the whole bill, drinks too."}</p>
      ${fnRow("How many tables?", fnSeg("tables", [1, 2, 3, 4, 5].map((n) => [n, String(n)]), st.tables))}
      ${fnRow("For how long?", fnSeg("mins", FN.mins, st.mins))}
      ${adding ? `<p class="small muted" style="margin:12px 0 0">Your usual ${+usual.tables || ""} incentivized table${+usual.tables === 1 ? "" : "s"} run until ${esc(time12(usual.end))}. Add more now: the tables you pick here run instead, until they end. Then your usual tables come back.</p>` : ""}
      <div id="fn-msg" style="margin-top:12px"></div>
      ${noCard ? `<p class="small" style="margin-top:12px"><a href="#/biz/v/${esc(vid)}?tab=billing">Add a card</a> to take bookings, then turn these on.</p>` : ""}
      <div class="pt-btns" style="margin-top:14px"><button class="btn" type="button" id="fn-go" ${noCard ? "disabled" : ""}>${adding ? "Add more tables now" : "Go live now"}</button></div>`;
    body.querySelectorAll(".fn-seg").forEach((g) => g.querySelectorAll("button").forEach((b) => { b.onclick = () => { st[g.dataset.name] = +b.dataset.v; draw(); }; }));
    body.querySelector("#fn-go").onclick = (e) => goLive(e.target);
  };
  // Live now: what is running, with Stop (removes today's one-day window; bookings already made stay)
  const showLive = (w, date) => {
    body.innerHTML = `<div class="msg ok" role="status">Live now until ${esc(time12(w.end))}: ${w.tables} incentivized table${w.tables === 1 ? "" : "s"} at ${w.discount}% off${food ? " food" : ""}. Guests near you can book and come in.</div>
      <div class="pt-btns" style="margin-top:12px"><button class="btn line" type="button" id="fn-stop">Stop now</button></div><div id="fn-msg"></div>`;
    body.querySelector("#fn-stop").onclick = async (ev) => {
      ev.target.disabled = true;
      try { await rpc("deal_one_day", { p_venue: vid, p_date: date, p_action: "remove", p_start: w.start }); toast("Stopped."); draw(); }
      catch (err) { msg(errText(err)); ev.target.disabled = false; }
    };
  };
  const ERR = { overlap: "You already have incentivized tables running now. To change them, open Incentive.", too_late_today: "It's too late to start tables today. Try again tomorrow.",
    past_time: "It's too late to start tables today. Try again tomorrow.", deal_not_found: "Set up your incentivized tables first.",
    bad_discount: "Pick one of the percents shown.", bad_tables: "Pick 1 to 5 tables.", bad_minutes: "Pick how long." };
  const goLive = async (btn) => {
    btn.disabled = true;
    try {
      const r = await withTerms(vid, () => rpc("fill_tables_now", { p_venue: vid, p_minutes: st.mins, p_tables: st.tables, p_discount: st.pct, p_merge: adding }));
      showLive({ start: r.now_start, end: r.now_end, tables: st.tables, discount: st.pct }, r.date);
      toast(adding ? "More tables are live." : "Your tables are live.");
    } catch (err) {
      const raw = `${err?.code || ""} ${err?.message || ""}`, k = Object.keys(ERR).find((c) => raw.includes(c));
      msg(k ? ERR[k] : errText(err));
      btn.disabled = false;
    }
  };
  // A weekly time is running and the server can't run these over it: say so, nothing to turn on
  const showUsual = () => {
    body.innerHTML = `<div class="msg ok" role="status">Your usual incentivized tables are on now until ${esc(time12(usual.end))}. Guests near you can already book and come in.</div>
      <p class="small muted" style="margin:10px 0 0">You can start more tables here after that. To change these, open Incentive.</p>`;
  };
  if (nt?.now) showLive(nt.now, nt.date); else if (usual && !canMerge) showUsual(); else draw();
}

// od170-web-tick-02 (owner 7 Dec 2026, od-170; server 0743): a deal with its own booking link and the tick off can't take
// Early Bird bookings. Today says so, with a button to the tick on the Incentive tab. No link, no tables_held key (older
// server), the tick on, or a failed venue_deal call: no notice.
const heldOffNotice = (vid, vd) => (vd && String(vd.reservation_url || "").trim() && "tables_held" in vd && !vd.tables_held
  ? `<div class="msg info pt-notlive" role="status" id="th-home"><div><b>Guests can't book you in Early Bird yet</b><br>Tick "I keep my Early Bird tables free" to start taking bookings.
    <div class="pt-btns" style="margin-top:10px"><a class="btn sm" href="#/biz/v/${esc(vid)}?tab=deals&tick=1">Go to the tick</a></div></div></div>` : "");

/* ───────────────────────────── Today: bookings and check-in ───────────────────────────── */
export async function viewBookingsTab(vid, q) {
  setTitle("Bookings");
  const T = q.date ? "Bookings" : "Today";
  loadingFrame(vid, "bookings", T);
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
  const st = { confirmed: ["", "Booked"], redeemed: ["ok", "Checked in"], no_show: ["bad", "No-show"] };
  const diners = list.filter((b) => b.status !== "no_show").reduce((a, b) => a + (b.diners || 0), 0);
  const inn = list.filter((b) => b.status === "redeemed");
  const seated = inn.reduce((a, b) => a + (b.seated_diners || b.diners || 0), 0);
  const late = list.filter((b) => b.status === "no_show" || (b.status === "confirmed" && (b.phase === "running_late" || b.phase === "missed"))).length;
  const toCome = list.filter((b) => b.status === "confirmed" && (b.phase === "upcoming" || b.phase === "check_in_open")).length;
  const pl = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  // Diners booked at each time (from venue_bookings; no-shows left out).
  const times = [...new Set(list.map((b) => b.time))].sort();
  const byTime = times.map((t) => list.filter((b) => b.time === t && b.status !== "no_show").reduce((a, b) => a + (b.diners || 0), 0));
  const dayNav = `<div class="pt-daynav"><a class="pt-round" href="${url(addDays(d, -1))}" aria-label="Day before">${pic("back")}</a><b>${esc(dayName(d))}</b><a class="pt-round" href="${url(addDays(d, 1))}" aria-label="Next day">${pic("next")}</a></div>`;
  const toggle = q.date ? `<div class="pt-seg"><a href="#/biz/v/${vid}?tab=bookings">Today</a><span class="on">${esc(dayName(d).split(",")[0])}</span></div>` : "";
  // A guest who checked in can't be marked as not there (owner, 30 Nov 2026): the row says when they checked in and has no
  // No-show button (only confirmed bookings get one); the server refuses it too ("checked_in: …").
  // The time is shown only in the restaurant's own time: the server's label (checked_in_label, e.g. "6:02 PM") or the
  // venue's timezone; never this computer's clock.
  const inLabel = (b) => { const at = b.checked_in_at || b.redeemed_at, tz = b.timezone || venue?.timezone; let t = b.checked_in_label || "";
    try { if (!t && at && tz) t = new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: tz }); } catch { t = ""; }
    return `Checked in ✓${t ? " " + t : ""}`; };
  const rows = list.map((b) => `<div class="pt-row pt-bk" data-id="${esc(b.id)}">
        <div class="pt-mc"><b>${esc(time12(b.time))}</b><span>${esc(b.guest)}</span></div>
        <div class="pt-c">${b.diners} ${b.diners === 1 ? "diner" : "diners"}${b.visit_label ? `<small class="pt-pill ${b.first_visit ? "ok" : ""}">${esc(b.visit_label)}</small>` : ""}</div>
        <div class="pt-c"><span class="pt-deal">${esc(reqText(b))}</span>${b.special_request ? `<small class="pt-req">“${esc(b.special_request)}”</small>` : ""}</div>
        <div class="pt-act"><span class="pt-st ${st[b.status]?.[0] || ""}">${b.status === "redeemed" ? esc(inLabel(b)) : esc(st[b.status]?.[1] || b.status)}</span>
          ${b.status === "confirmed" ? `<button class="btn sm bk-in" type="button" data-code="${esc(b.code)}" data-diners="${b.diners}">Check in ${b.diners}</button><button class="btn sm pt-ghost bk-ns" type="button" id="ns-${esc(b.id)}" data-id="${esc(b.id)}">No-show</button>` : b.can_mark_no_show ? `<button class="btn sm pt-ghost bk-ns" type="button" id="ns-${esc(b.id)}" data-id="${esc(b.id)}">No-show</button>` : ""}</div></div>`).join("");
  showPortal(venue, "bookings", T, `<div id="th-home-slot" hidden></div>${nowCard}<div id="pt-photos-slot"></div>${notLive}
    ${tiles([[q.date ? "Booked" : "Booked today", "cal", num(list.length), pl(diners, "diner"), "booked", ""],
      ["Checked in", "users", num(inn.length), `${seated} seated`, "so far", ""],
      ["Late or missed", "pause", num(late), late ? pl(late, "booking") : "none", "late or no-show", ""],
      ["Still to come", "clock", num(toCome), toCome ? pl(toCome, "booking") : "none", "not here yet", ""]])}
    <div id="ci-msg"></div>
    ${lineChart({ title: "Guests booked, by time", vals: byTime, labels: times.map((t) => time12(t)), right: `<span class="pt-period">${esc(dayName(d))}</span>`,
      foot: list.length ? `${pl(diners, "diner")} in ${pl(list.length, "booking")}` : "", empty: "No Early Bird bookings on this day." })}
    ${darkCard(q.date ? "Bookings" : "Today's bookings", list.length ? rows : `<p class="pt-none">No Early Bird bookings on this day.</p>`,
      { right: `<span class="pt-note0">${list.length} booking${list.length === 1 ? "" : "s"} · ${diners} diner${diners === 1 ? "" : "s"}</span>` })}
    <p class="fine">${canScan ? "Guests check in by scanning the Venuu puck on their table. If a guest can't, tap Check in." : "When guests arrive, tap Check in."} You can mark a no-show once the booking time has passed.</p>`,
    { toggle, extra: dayNav });
  photosP.then((ps) => { const el = document.getElementById("pt-photos-slot"); if (el) el.outerHTML = photosCardHtml(ps, { place: `#/biz/v/${vid}?tab=page&photos=1`, dishes: `#/biz/v/${vid}?tab=menu` }); });
  if (nowCard) wireFillNow(vid, venue);   // fill-tables-now (0625)
  rpc("venue_deal", { p_venue: vid }).then((vd) => { const el = document.getElementById("th-home-slot"); if (el) el.outerHTML = heldOffNotice(vid, vd); }).catch(() => {});   // od170-web-tick-02
  const redeem = async (code, seated, msgEl) => {
    seated = Math.round(Number(seated));
    if (!Number.isFinite(seated) || seated < 1 || seated > 8) { msgEl.innerHTML = note("Enter 1 to 8 seated diners."); return; }
    try {
      let x;
      try { x = await rpc("redeem_booking_seated", { p_venue: vid, p_code: code, p_seated: seated }); }
      catch (e) {
        if (!/redeem_booking_seated|function.*not found|schema cache/i.test(`${e?.code || ""} ${e?.message || ""}`)) throw e;
        x = await rpc("redeem_booking", { p_venue: vid, p_code: code }); // safe during the backend rollout; no restaurant pricing is live yet
      }
      if (!x.ok) { msgEl.innerHTML = note(x.message || "That code didn't work."); return; }
      toast(x.created ? `${x.booking?.guest || "Guest"} checked in.` : "Already checked in.");
      viewBookingsTab(vid, { ...q, date: x.booking?.date || d });
    } catch (e) { msgEl.innerHTML = errNote(e); }
  };
  // owner (fraud): restaurants never type a seated count; check-in counts the booking's party size
  document.querySelectorAll(".bk-in").forEach((b) => { b.onclick = () => redeem(b.dataset.code, b.dataset.diners, document.getElementById("ci-msg")); });
  document.querySelectorAll(".bk-ns").forEach((b) => { b.onclick = async () => {
    if (!confirmInline(b.id, "Tap again: mark no-show")) return;
    // restaurant-card (owner: bill-unchecked-48h-01): a no-show is a report Early Bird checks with the guest, within 48 hours
    const NS = { report_too_late: "It's been more than 48 hours, so you can't report this one.", already_reported: "You already reported this one." };
    try { const r = await rpc("mark_no_show", { p_venue: vid, p_booking: b.dataset.id });
      toast(r?.already_reported ? NS.already_reported : r?.reported ? "No-show reported. We'll check with the guest." : "Marked as a no-show."); viewBookingsTab(vid, q); }
    catch (e) { const ci = /checked_in: (.+)/.exec(e.message || ""), k = Object.keys(NS).find((x) => `${e.code || ""} ${e.message || ""}`.includes(x));
      toast(k ? NS[k] : ci ? ci[1] : /too_early/.test(e.code || "") ? "You can mark a no-show once the booking time has passed." : errText(e)); b.textContent = "No-show"; delete b.dataset.armed; if (ci) viewBookingsTab(vid, q); }
  }; });
}

// "Your listing isn't live yet: <the next step>" for a restaurant that isn't live, from listing_status (the setup page's call).
const NEXT_STEP = { verified: "add a photo of your ownership document", document: "add a photo of your ownership document",
  deal: "set your days, times and tables", page: "add a photo and a short description to your page", pledge: "agree to the fair-incentive promise and send it",
  review: "agree to the fair-incentive promise and send it", card: "add a card for billing" };
async function nextStepLine(vid) {
  const ls = await rpc("listing_status", { p_venue: vid }).catch(() => null);
  if (!ls || ls.live) return "";
  let step;
  if (ls.status === "submitted") step = ls.checking?.message || "we're checking it";
  else {
    const todo = (ls.checklist || []).find((c) => !c.done && c.key !== "terms" && c.key !== "live");
    step = todo ? NEXT_STEP[todo.key] || todo.title : "send it";
    if (todo && (todo.key === "verified" || todo.key === "document")) {
      const c = ((await claims()) || []).find((x) => x.venue_id === vid && x.status !== "withdrawn");
      if ((c?.documents || []).length) step = "we're checking your document. A person checks it within a working day";
    }
  }
  step = String(step).replace(/\.$/, "");
  // H3-1: the card is still to do even while the wait line talks about ownership: say it, with its link.
  const card = (ls.checklist || []).some((c) => c.key === "card" && !c.done) && step !== NEXT_STEP.card && window.EB_FEATURES?.billing
    ? `${/\bcard\b/i.test(step) ? "" : " It also needs a card on file."} <a class="link" href="#/biz/v/${esc(vid)}?tab=billing">Add a card</a>` : "";
  return `<div class="msg info pt-notlive" role="status"><b>Your listing isn't live yet:</b> ${esc(step.charAt(0).toLowerCase() + step.slice(1))}.${card} <a class="link" href="#/biz/v/${esc(vid)}">Finish setting up</a></div>`;
}

/* ───────────────────────────── Billing ───────────────────────────── */
// H2-10: Billing reads fresh every time it shows: tapping Billing while on it, coming back with the browser's Back from
// Stripe (a page from the back/forward cache), and after checkout (?checkout=done) until Stripe's answer has arrived.
let billingOff = null;
export async function viewBillingTab(vid, q) {
  billingOff?.(); billingOff = null;
  setTitle("Restaurant billing");
  loadingFrame(vid, "billing", "Billing");
  let r, venue, card, plan = null;
  // H2-4: the card on file, from the billing function's own "card" answer ({ card: {brand,last4,exp_month,exp_year} | null },
  // owners only). Any error or no card: nothing is shown for it.
  try { [r, venue, card] = await Promise.all([rpc("restaurant_pricing", { p_venue: vid }), venueInfo(vid),
    billingCall({ action: "card", venue_id: vid }).then((x) => x?.card || null).catch(() => null)]); }
  catch (e) { return failFrame(vid, "billing", "Billing", e); }
  if (!location.hash.includes("tab=billing")) return;   // left while it loaded
  // od-140: the $20 a month for incentivized tables (api.incentives_plan); nothing shown if the call fails
  plan = await rpc("incentives_plan", { p_venue: vid }).catch(() => null);
  const money = (c) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: c % 100 ? 2 : 0 }).format((c || 0) / 100);
  const date = (v) => v ? new Date(v).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "";
  // No "plan" / "subscription" words for restaurants (owner, 30 Nov 2026: "no language about a plan for restraunts
  // recurring"). A price is current only while it runs (G9, rest-billing 30 Nov 2026): after it ends (status "cancelled") the restaurant can
  // start again, so the card shows its Start button, not "Current plan". The server allows a new checkout then.
  const live = !r.status || r.status === "active" || r.status === "past_due";
  (r.plans || []).forEach((p) => { if (!live) p.current = false; });
  const current = (r.plans || []).find((p) => p.current);
  const month = r.month || {};
  const waiting = q.checkout === "done" && !current;
  const checkoutNote = q.checkout === "done" ? (waiting ? note("We're confirming your card with Stripe. This page updates by itself when it's done.", "ok") : note("Your card is on file.", "ok"))
    : q.checkout === "cancelled" ? note("You didn't finish checkout. Your price hasn't changed.", "info") : "";
  const planCard = (p) => {
    const payg = p.key === "per_seated_diner";
    const f = r.founding, fnd = payg && f && f.gets_founding;
    const day = (v) => v ? new Date(`${String(v).slice(0, 10)}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "";
    const price = fnd ? `${money(p.seat_cents)} per guest we bring` : payg ? `${money(p.seat_cents)} per guest we bring` : `${money(p.annual_cents)} a year <span class="small muted">(${money(p.monthly_equivalent_cents)} a month)</span>`;   // leads with the yearly price, like the Terms box
    const detail = payg
      ? (fnd ? `Founding 100${f.number ? ` · founding restaurant ${f.number} of ${f.limit}` : (f.left < f.limit ? ` · ${f.left} place${f.left === 1 ? "" : "s"} left` : "")}. You pay ${money(p.seat_cents)} for each guest checked in at an incentivized table, billed once a month. The monthly plan is free for ${f.free_months} months from the day your incentivized tables first go live, rounded up to the end of the month, then ${money(f.monthly_cents)} a month. Nothing is charged before then.`
        : `You pay ${money(p.seat_cents)} for each guest who sits down, billed once a month.${f?.monthly_cents ? ` The monthly plan is ${money(f.monthly_cents)} a month.` : ""} Cancelled bookings aren't charged.`)
      : `${money(p.annual_cents)} charged upfront for 12 months. The monthly figure is an equivalent, not a monthly payment.`;
    const action = p.current ? `<span class="pt-st ok">${card ? "Card on file" : "Your price"}</span>`
      : `<button class="btn price-choose" type="button" data-plan="${esc(p.key)}" ${!r.can_manage || !p.available ? "disabled" : ""}>${payg ? "Add a card" : "Choose annual"}</button>`;
    return `<article class="pt-card pt-plan ${p.current ? "current" : ""}"><div class="pt-fh"><div><span class="small muted">${fnd ? "Founding 100" : payg ? "Pay only for diners who come" : ""}</span><h3>${esc(p.name)}</h3></div>${action}</div>
      <div class="pt-price">${price}</div><p class="small">${detail}</p>${fnd && f.free_puck ? `<p class="small"><a class="link" href="#/biz/v/${vid}?tab=codes">Order your free check-in puck</a>. Founding partners get their first one free.</p>` : ""}${fnd && r.can_manage ? `<label class="check small" for="fshow"><input type="checkbox" id="fshow" disabled><span>Show ${esc(venue?.name || "my restaurant")} by name on Early Bird's public list of founding restaurants</span></label>` : ""}${!p.available ? `<p class="small muted">You can't choose this price yet. We're still setting it up.</p>` : ""}</article>`;
  };
  // The summary as tiles: the same items the live page shows, under the same conditions.
  const items = [["Current price", "card", current ? esc(current.name) : "Not set up yet", "", "", ""]];
  const cardName = card ? `${String(card.brand || "Card").replace(/^./, (x) => x.toUpperCase()).replace(/^Amex$/, "American Express")} •••• ${card.last4 || ""}` : "";
  if (card) items.push(["Card on file", "card", esc(cardName), card.exp_month && card.exp_year ? `Expires ${String(card.exp_month).padStart(2, "0")}/${String(card.exp_year).slice(-2)}` : "", "", ""]);
  if (current?.key === "per_seated_diner") items.push(["This month", "users", `${month.seated_diners || 0} seated`, money(month.charges_cents || 0), month.pending_diners ? `${month.pending_diners} still being checked` : "", ""]);
  if (r.renews_at) items.push(["Renews", "cal", esc(date(r.renews_at)), "", "", ""]);
  if (r.ends_at) items.push(["Ends", "cal", esc(date(r.ends_at)), "", "", ""]);
  if (plan && plan.status) {     // od-140
    const pday = (v) => v ? new Date(`${String(v).slice(0, 10)}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "";
    const pm = money(plan.cents || 2000);
    const t = plan.status === "free" ? [`Free until ${pday(plan.free_until)}`, plan.first_charge_label ? `Then ${pm} a month, from ${plan.first_charge_label}` : `Then ${pm} a month`]
      : plan.status === "waiting_first_live" ? (r.founding?.gets_founding ? ["Free for now", "Your free months start when your first incentive goes live"]
        : ["Nothing to pay yet", `${pm} a month from the month your first incentive goes live`])   // plan-wording-01: since 0722 also non-founding
      : plan.status === "on" ? [`${pm} a month`, "Billed after each month, on your statement"]
      : plan.status === "ending" ? [`Ends ${pday(plan.ends_on)}`, `${pm} for that last month`] : null;
    if (t) items.push(["Incentivized tables", "cal", esc(t[0]), esc(t[1]), "", ""]);
  }
  if (r.status && r.status !== "active") items.push(["Status", "pause", esc(r.status.replaceAll("_", " ")), "", "", ""]);
  // card-check-01 (owner 6 Dec: "when they join get the payment method and authorize it for 5 dollars dont charge to make
  // sure itll work then make sure we always have a method on file"): the card is added and replaced here with Stripe's card
  // form (billing card_setup, confirmSetup, card_save), never Stripe Checkout, so billing v28 checks every new card with a
  // $5 hold it releases at once. A place whose card failed, expired or is missing gets a plain "Update card" prompt.
  const paygPlan = (r.plans || []).find((p) => p.key === "per_seated_diner");
  const showBox = r.can_manage && (card || current || paygPlan?.available);
  const goWords = card ? "Replace card" : "Add a card";
  const now = new Date();
  const expired = card?.exp_year && card?.exp_month && (card.exp_year < now.getFullYear() || (card.exp_year === now.getFullYear() && card.exp_month < now.getMonth() + 1));
  const fix = !r.can_manage ? "" : r.status === "past_due" ? "Your last bill didn't go through. Update your card and we'll try again."
    : expired ? "Your card has expired. Update your card so we can send your monthly bill."
    : current && !card ? "There's no card on file. Add a card so guests can keep booking." : "";
  const fixBox = fix ? `<div class="msg err" role="alert">${esc(fix)} <button class="btn" type="button" id="fix-card">${card ? "Update card" : "Add a card"}</button></div>` : "";
  const consent = `<p class="small pt-consent">By adding a card, the restaurant accepts the current <a class="link" href="../restaurant-terms.html" target="_blank" rel="noopener">Restaurant Terms</a> and ${money(paygPlan?.seat_cents || 200)} for each guest who ${r.founding?.gets_founding ? "sits at an incentivized table" : "sits down"}, billed monthly.</p>`;
  showPortal(venue, "billing", "Billing", `${checkoutNote}${fixBox}
    ${tiles(items)}
    <div class="pt-two">${(r.plans || []).filter((p) => p.key === "per_seated_diner" || p.current).map(planCard).join("")}</div>
    <div class="pt-two"><div class="pt-card"><h3>Who we count</h3><p class="small">Every guest at an incentivized table who checks in, by the booked party size. Guests check in themselves with your Venuu puck or their location. A booking nobody checks in counts 48 hours after its time, unless you report a no-show before then. Cancelled bookings aren't charged.</p></div></div>
    <div id="billing-msg"></div>
    ${showBox ? `<div class="pt-card pt-replace" id="card-replace"><h3>${card ? "Your card" : "Add a card"}</h3><p class="small">${card ? `${esc(cardName)}. Your new card replaces this one.` : "Your card pays your monthly bill."}</p>
      <p class="small muted">We check a new card with a $5 hold and release it right away. You aren't charged.</p>
      ${!card ? consent : ""}<div id="cr-msg"></div><div id="cr-el" class="cr-el" hidden></div>
      <div class="pt-btns"><button class="btn" type="button" id="cr-go">${goWords}</button><button class="btn line" type="button" id="cr-cancel" hidden>${card ? "Keep this card" : "Not now"}</button></div></div>` : ""}
    <div class="pt-btns">${current && r.can_manage ? `<button class="btn navy" type="button" id="billing-manage">See your bills</button>` : ""}<a class="btn line" href="#/biz/v/${vid}?tab=statement">Monthly statement</a></div>
    <p class="small muted">You pay ${money((r.plans || []).find((p) => p.key === "per_seated_diner")?.seat_cents || 200)} for each guest who ${r.founding?.gets_founding ? "sits at an incentivized table" : "sits down"}. We bill your card once a month. By continuing, the restaurant accepts the current <a href="../restaurant-terms.html" target="_blank" rel="noopener">Restaurant Terms</a>.</p>`);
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
    const FAILED = "This card didn't work. Try another card.";
    const save = async (extra = {}) => billingCall({ action: "card_save", venue_id: vid, setup_intent: cr.setup_intent,
      accept_terms: !current, terms_version: r.terms_version || TERMS_VERSION, can_confirm: true, ...extra });
    let keepMsg = false;
    crGo.onclick = async () => {
      if (!keepMsg) crMsg.innerHTML = ""; keepMsg = false; crGo.disabled = true;
      try {
        if (!cr) {
          crGo.textContent = "Opening the card form…";
          const x = await billingCall({ action: "card_setup", venue_id: vid });
          if (x?.client_secret) await stripeReady();
          if (!x?.client_secret || !window.Stripe) throw new Error("We couldn't open the card form. Please try again.");
          const stripe = Stripe(x.publishable_key), elements = stripe.elements({ clientSecret: x.client_secret, appearance: { theme: "stripe", variables: { borderRadius: "12px" } } });
          cr = { stripe, elements, setup_intent: x.setup_intent || String(x.client_secret).split("_secret_")[0] };
          cr.el = elements.create("payment", { layout: "tabs" }); crEl.hidden = false; cr.el.mount(crEl);
          crCancel.hidden = false; crGo.disabled = false; crGo.textContent = "Save card"; return;
        }
        crGo.textContent = "Checking your card…";
        const { error, setupIntent } = await cr.stripe.confirmSetup({ elements: cr.elements, redirect: "if_required", confirmParams: { return_url: location.href } });
        if (error) throw new Error(error.type === "validation_error" && error.message ? error.message : FAILED);
        cr.setup_intent = setupIntent?.id || cr.setup_intent;
        let out = await save();
        if (out?.card_check === "action" && out.check_client_secret) {
          const c = await cr.stripe.confirmCardPayment(out.check_client_secret, { payment_method: out.payment_method });
          if (c.error || c.paymentIntent?.status !== "requires_capture") throw new Error(FAILED);
          out = await save({ check_intent: out.check_intent });
        }
        toast(out?.started ? "Card saved. Billing has started." : card ? "Card replaced." : "Card saved."); reset(); viewBillingTab(vid, q);
      } catch (e) {
        // our own lines (plain Errors, no code) show as they are; server answers go through errText
        crMsg.innerHTML = note(!e?.code && e?.message ? e.message : errText(e));
        // a card that didn't work can't be used again: a fresh form for the next card, the message stays
        if (e?.code === "card_check_failed" || e?.message === FAILED) { reset(); keepMsg = true; crGo.click(); return; }
        crGo.disabled = false; crGo.textContent = cr ? "Save card" : goWords;
      }
    };
    const fixBtn = document.getElementById("fix-card");
    if (fixBtn) fixBtn.onclick = () => { document.getElementById("card-replace")?.scrollIntoView({ behavior: "smooth", block: "center" }); if (!cr) crGo.click(); };
  }
  const openBilling = async (action, plan) => {
    // Choosing a price needs the CURRENT Restaurant Terms, with the price (terms-at-deal-01, billing-terms-01 option A)
    if (action === "restaurant_checkout" && !(await termsGate(vid))) { msg.innerHTML = note("Accept the Restaurant Terms to choose a price. Only the restaurant's owner can accept them."); return; }
    msg.innerHTML = note("Opening the secure payment page…", "info");
    try {
      const x = await withTerms(vid, () => billingCall({ action, venue_id: vid, ...(plan ? { plan } : {}) }));
      if (!x.url || !/^https:\/\/[^/]*stripe\.com\//i.test(x.url)) throw new Error("We couldn't open the payment page. Please try again.");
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
        toast(fshow.checked ? "Your restaurant can show on the founding list." : "Your restaurant is off the founding list.");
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
  setTitle("Message your guests");
  loadingFrame(vid, "messages", "Message your guests");
  let aud, sent, venue;
  try { [aud, venue] = await Promise.all([rpc("venue_message_audience", { p_venue: vid }), venueInfo(vid)]); }
  catch (e) { if (e.status === 404 || /PGRST202/.test(e.code || "")) return go(`/biz/v/${vid}`, { tab: "guests" }); return failFrame(vid, "messages", "Message your guests", e); }
  let chats;
  [sent, chats] = await Promise.all([rpc("venue_sent_messages", { p_venue: vid, p_limit: 30 }).catch(() => []), rpc("venue_chats", { p_venue: vid, p_limit: 50 }).catch(() => null)]);
  const max = aud.max_length || 300, left = aud.sends_left_today ?? 1, guests = aud.guests || 0;
  const when = (t) => new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  const sentRows = (sent || []).map((m) => `<div class="pt-row"><div class="pt-mc"><b>${esc(m.body)}</b><span>${esc(when(m.sent_at))} · Sent to ${m.guests || 0} · Read by ${m.read || 0}</span></div></div>`).join("");
  const chatRows = (chats || []).map((c) => `<a class="pt-row mg-chat" href="#/biz/v/${esc(vid)}?tab=messages&chat=${encodeURIComponent(c.guest_id)}"><div class="pt-mc"><b>${c.unread ? '<i class="mg-dot" aria-label="Unread"></i>' : ""}${esc(c.name || "Guest")}</b><span>${c.last_from_guest ? "" : "You: "}${esc(c.last_body || "")}</span></div><div class="pt-c"><small>${c.last_at ? esc(when(c.last_at)) : ""}</small></div></a>`).join("");
  showPortal(venue, "messages", "Message your guests", `
    ${chats ? darkCard("Guest chats", chatRows || `<p class="pt-none">When a guest answers one of your messages, the chat shows up here.</p>`, { id: "chats" }) : ""}
    ${darkCard("Send a message", `<p class="pt-sum">${guests} guest${guests === 1 ? "" : "s"} said yes to messages from you.</p>
      ${aud.on === false ? note("Messages are off for this restaurant.") : `
      <label class="field"><span>Your message</span><textarea id="mg-body" maxlength="${max}" rows="4" ${left > 0 ? "" : "disabled"}></textarea></label>
      <p class="small muted"><span id="mg-n">0</span> of ${max} · ${left > 0 ? "You can send 1 message a day." : "You sent today's message. Try again tomorrow."}</p>
      <div class="mg-prev"><span class="small muted">How guests see it</span><div class="mg-line them"><span id="mg-pv">Your message shows here.</span></div></div>
      <div id="mg-msg"></div><button class="btn" type="button" id="mg-send" ${left > 0 && guests > 0 ? "" : "disabled"}>Send to ${guests} guest${guests === 1 ? "" : "s"}</button>`}`, { id: "send" })}
    ${darkCard("Sent", sentRows || `<p class="pt-none">No messages sent yet.</p>`, { id: "sent" })}
    ${darkCard("Texting list", `<p class="pt-sum">${aud.texts || 0} guest${aud.texts === 1 ? "" : "s"} said you can text them.</p>
      <p class="small muted">A spreadsheet of names and numbers to use in your own texting app. Early Bird doesn't send texts.</p>
      <p class="small muted">Rules: text only about your restaurant. Say who you are in every text. Stop texting anyone who replies STOP. Get a new list before each send and remove the numbers on the “stopped” list. Don't sell or share the list. You're responsible for following texting laws.</p>
      <div id="tx-msg"></div><button class="btn" type="button" id="tx-get" ${aud.texts ? "" : "disabled"}>Get the texting list</button>`, { id: "texts" })}`);
  const ERRW = { messages_blocked: "Early Bird paused messages for your restaurant. Contact us to talk about it.", daily_limit: "You sent today's message. Try again tomorrow.", too_long: `Keep it to ${max} characters.`, empty_message: "Type a message first.", not_partner: "Messages are for restaurants on Early Bird.", messages_off: "Messages are off for this restaurant.", not_allowed: "Only the restaurant's team can send messages." };
  const body = document.getElementById("mg-body"), n = document.getElementById("mg-n"), pv = document.getElementById("mg-pv"), send = document.getElementById("mg-send"), mm = document.getElementById("mg-msg");
  if (body) body.oninput = () => { n.textContent = body.value.length; pv.textContent = body.value.trim() || "Your message shows here."; };
  if (send) send.onclick = async () => {
    const text = (body?.value || "").trim();
    if (!text) { mm.innerHTML = note(ERRW.empty_message); return; }
    if (!send.dataset.armed) { send.dataset.armed = "1"; mm.innerHTML = note("It shows up in their Early Bird app right away. You can't take it back. Tap again to send.", "info"); send.textContent = `Yes, send to ${guests} guest${guests === 1 ? "" : "s"}`; return; }
    send.disabled = true;
    try { const r = await withTerms(vid, () => rpc("venue_send_message", { p_venue: vid, p_body: text })); toast(`Sent to ${r?.guests ?? guests} guest${(r?.guests ?? guests) === 1 ? "" : "s"}.`); go(`/biz/v/${vid}`, { tab: "messages" }); }
    catch (e) { send.disabled = false; delete send.dataset.armed; send.textContent = `Send to ${guests} guest${guests === 1 ? "" : "s"}`; mm.innerHTML = note(ERRW[e.code] || errText(e)); }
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
      document.getElementById("tx-msg").innerHTML = st.length ? note(`${st.length} number${st.length === 1 ? "" : "s"} stopped since your last list. Remove them from your texting app.`, "info") : "";
    } catch (e) { document.getElementById("tx-msg").innerHTML = note(e.code === "messages_blocked" ? ERRW.messages_blocked : errText(e)); }
    tx.disabled = false;
  };
}

// One guest's chat (the owner app's OwnerChatView): guest on the left, restaurant on the right, a time when an hour passes.
async function viewGuestChat(vid, q) {
  setTitle("Guest chat");
  loadingFrame(vid, "messages", "Guest chat");
  let c, venue;
  try { [c, venue] = await Promise.all([rpc("venue_chat", { p_venue: vid, p_guest: q.chat }), venueInfo(vid)]); }
  catch (e) { if (e.status === 404 || /PGRST202/.test(e.code || "")) return go(`/biz/v/${vid}`, { tab: "messages" }); return failFrame(vid, "messages", "Guest chat", e); }
  rpc("venue_chat_read", { p_venue: vid, p_guest: q.chat }).catch(() => {});
  const name = c.name || "Guest";
  const when = (t) => new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  let last = 0;
  const lines = (c.messages || []).map((m) => { const t = new Date(m.sent_at).getTime(); const stamp = t - last >= 3600e3 ? `<p class="mg-time">${esc(when(m.sent_at))}</p>` : ""; last = t;
    return `${stamp}<div class="mg-line ${m.from_guest ? "them" : "us"}"><span>${esc(m.body)}</span></div>`; }).join("");
  const ERRC = { no_chat: "You can reply once the guest has written to you.", messages_stopped: `${name} stopped your messages, so you can't reply.`, daily_limit: "That's 20 replies to this guest today. Try again tomorrow.",
    too_long: "Keep it to 500 characters.", replies_off: "Replies are off for now.", messages_blocked: "Early Bird paused messages for your restaurant. Contact us to talk about it.", empty_message: "Type a reply first." };
  showPortal(venue, "messages", "Guest chat", `<p><a class="link" href="#/biz/v/${esc(vid)}?tab=messages">← All chats</a></p>
    ${darkCard(esc(name), `<p class="small muted">Only ${esc(name)} sees your replies. Be kind and keep to your restaurant. Never ask for card numbers or passwords.</p>
      <div class="mg-thread">${lines || `<p class="pt-none">No messages yet.</p>`}</div>
      ${c.can_reply === false ? note(`${name} stopped your messages, so you can't reply.`, "info")
        : `<label class="field"><span>Your reply</span><textarea id="cr-body" maxlength="500" rows="3"></textarea></label><div id="cr-msg"></div><button class="btn" type="button" id="cr-send">Send reply</button>`}`, { id: "chat" })}`);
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
  setTitle("Guests");
  loadingFrame(vid, "guests", "Your guests");
  let r, venue, sub, ins;
  try { [r, venue, sub, ins] = await Promise.all([rpc("customers", { p_venue: vid, p_query: q.q || null, p_limit: 200 }), venueInfo(vid), rpc("venue_subscription", { p_venue: vid }).catch(() => null), rpc("guest_insights", { p_venue: vid }).catch(() => null)]); }
  catch (e) { return failFrame(vid, "guests", "Your guests", e); }
  const sm = r.summary || {}, list = r.customers || [];
  const when = (iso) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "");
  const lp = ins?.guests?.lapsed || {};
  const lapsed = [lp.d30_60 || 0, lp.d60_90 || 0, lp.d90_plus || 0], lapsedAll = lapsed.reduce((a, b) => a + b, 0);
  const rows = list.map((c) => `<div class="pt-row pt-gr">
        <div class="pt-mc"><b>${esc([c.first_name, c.last_name].filter(Boolean).join(" "))}</b>
          <span>${c.visits ? `${c.visits} visit${c.visits === 1 ? "" : "s"}` : `${c.bookings} booking${c.bookings === 1 ? "" : "s"}`} · ${c.covers} diner${c.covers === 1 ? "" : "s"} brought${c.last_visit || c.last_booking ? ` · last ${esc(when(c.last_visit || c.last_booking))}` : ""}${c.birthday_month ? ` · birthday in ${new Date(2026, c.birthday_month - 1, 1).toLocaleString("en-US", { month: "long" })}` : ""}</span></div>
        <div class="pt-c pt-contact">${c.share_contact ? `${c.phone ? `<a href="tel:${esc(c.phone)}">${esc(c.phone)}</a>` : ""}${c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : ""}` : `<span class="pt-dim">Contact not shared</span>`}</div>
        <div class="pt-c pt-badges">${c.share_contact ? '<span class="pt-pill ok">Shared contact</span>' : ""}${c.marketing ? '<span class="pt-pill">Hears your offers</span>' : ""}${c.favourite ? '<span class="pt-pill">♥ Favorite</span>' : ""}</div>
        <div class="pt-act"><a class="btn sm pt-ghost" href="#/biz/v/${vid}?tab=guest&g=${esc(c.id)}">Open</a></div></div>`).join("");
  showPortal(venue, "guests", "Your guests", `
    ${tiles([["Early Bird diners", "users", num(sm.diners), ins?.guests ? `${num(ins.guests.new_30d)} new` : "", ins?.guests ? "in 30 days" : "", ins?.guests?.new_30d ? "up" : ""],
      ["On your guest list", "page", num(sm.listed), "", "shared details or hear offers", ""],
      ["Shared their contact", "chat", num(sm.share_contact), "", sm.listed ? `of ${num(sm.listed)}` : "", ""],
      ["Came back", "star", num(sm.repeat_diners), "", "booked 2 or more times", ""]])}
    ${ins ? lineChart({ title: "Guests not back yet", vals: lapsed, labels: ["30 to 60 days", "60 to 90 days", "Over 90 days"], right: `<span class="pt-period">Right now</span>`,
      foot: lapsedAll ? `${num(lapsedAll)} guest${lapsedAll === 1 ? " has" : "s have"} not been back in over 30 days` : "", btn: `<a class="btn line sm" href="#/biz/v/${vid}?tab=likes">What guests like</a>`,
      empty: "Nobody has been away more than 30 days." }) : ""}
    ${darkCard("Your guests", `<p class="pt-sum">Your guest list shows diners who agreed to share their details with you, or to hear your offers. Phone and email appear only for guests who shared them.</p>
      <form class="textsearch pt-search" id="gq" role="search">${ic("search")}<input id="gq-in" type="search" placeholder="Search by name or phone" aria-label="Search guests" value="${esc(q.q || "")}"></form>
      ${list.length ? rows : `<p class="pt-none">${q.q ? `No guest matches “${esc(q.q)}”.` : "No guests on your list yet. They appear after their first Early Bird booking, when they agree to share their details."}</p>`}`,
      { id: "list", right: sub?.features?.export ? `<button class="btn sm" type="button" id="gx">Download guests who shared their contact (CSV)</button>` : "",
        foot: sub?.features?.export ? "The download has the guests who share their contact details. Use them to contact your own guests directly. Don't upload them to ad platforms or pass them on." : "" })}`);
  document.getElementById("gq").onsubmit = (e) => { e.preventDefault(); go(`/biz/v/${vid}`, { tab: "guests", ...(document.getElementById("gq-in").value.trim() ? { q: document.getElementById("gq-in").value.trim() } : {}) }); };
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
export const KINDS = { come_try: ["New diners", "Come and try us", "Diners who haven't been yet."], comeback: ["Come back", "Come back soon", "Diners who've visited before."],
  birthday: ["Birthday", "Happy birthday from us", "Diners in their birthday month."], winback: ["We miss you", "We miss you", "Diners who haven't been for a while."] };
export async function viewOffersTab(vid, q) {
  setTitle("Offers");
  loadingFrame(vid, "offers", "Offers to guests");
  let offers, venue, sub, segs;
  try { [offers, venue, sub] = await Promise.all([rpc("venue_offers", { p_venue: vid }), venueInfo(vid), rpc("venue_subscription", { p_venue: vid }).catch(() => null)]); }
  catch (e) { return failFrame(vid, "offers", "Offers to guests", e); }
  const canSend = !!sub?.features?.messages;
  if (canSend) segs = (await rpc("segments", { p_venue: vid }).catch(() => ({}))).segments || [];
  const stl = { active: ["ok", "Running"], draft: ["", "Draft"], paused: ["", "Paused"], ended: ["bad", "Ended"] };
  const m2 = (c) => "$" + (c / 100).toFixed(c % 100 ? 2 : 0);
  const rows = (offers || []).map((o) => `<div class="pt-row pt-or orow" data-id="${esc(o.id)}">
        <div class="pt-mc"><b>${esc(o.title)}</b><span>${esc(KINDS[o.kind]?.[0] || o.kind)} · ${m2(o.reward_cents)} credit per diner after their visit</span></div>
        <div class="pt-c"><small>Claimed · visited</small>${o.claims || 0} · ${o.redeemed || 0}</div>
        <div class="pt-c"><small>Paid · left</small>${m2(o.funded_cents || 0)} · ${m2(o.budget_left_cents ?? o.budget_cents)} of ${m2(o.budget_cents)}
          <i class="pt-bar"><i style="width:${o.budget_cents ? Math.min(100, Math.round(100 * (1 - (o.budget_left_cents ?? o.budget_cents) / o.budget_cents))) : 0}%"></i></i></div>
        <div class="pt-c"><span class="pt-st ${stl[o.status]?.[0] || ""}">${esc(stl[o.status]?.[1] || o.status)}</span></div>
        <div class="pt-act">${o.status === "active" ? `<button class="btn sm pt-ghost o-st" data-s="paused" type="button">Pause</button>` : o.status !== "ended" ? `<button class="btn sm o-st" data-s="active" type="button">${o.status === "draft" ? "Start" : "Resume"}</button>` : ""}
          ${o.status !== "ended" ? `<button class="btn sm pt-ghost o-st" data-s="ended" type="button" id="end-${esc(o.id)}">End offer</button>` : ""}</div></div>`).join("");
  showPortal(venue, "offers", "Offers to guests", `
    <div class="pt-notice">Give diners a reason to book: a reward in Early Bird credit, paid after they visit and you check them in. You set a budget, and rewards paid come on your monthly Early Bird statement, never more than the budget.</div>
    ${darkCard("Your offers", (offers || []).length ? rows : `<p class="pt-none">No offers yet.</p>`, { right: `<button class="btn sm" type="button" id="of-jump">${pic("plus")}New offer</button>` })}
    <form class="pt-card" id="of" novalidate><h3>New offer</h3>
      <div class="pt-two"><label class="field"><span>Who it's for</span><select id="of-kind">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}">${v[0]}: ${v[2]}</option>`).join("")}</select></label>
      <label class="field" id="of-lap-w" hidden><span>No visit for (days)</span><input id="of-lap" type="number" min="7" max="730" value="60" inputmode="numeric"></label></div>
      <label class="field"><span>Title diners see</span><input id="of-title" maxlength="80" value="${esc(KINDS.come_try[1])}"></label>
      <label class="field"><span>More detail (optional)</span><textarea id="of-desc" rows="2" maxlength="400" placeholder="For example: valid for early dinner, Monday to Thursday"></textarea></label>
      <div class="pt-two"><label class="field"><span>Reward per diner ($ credit)</span><input id="of-rew" type="number" min="1" max="200" step="1" value="5" inputmode="decimal"></label>
        <label class="field"><span>Total budget ($)</span><input id="of-bud" type="number" min="0" step="10" value="100" inputmode="decimal"></label></div>
      <p class="small muted" id="of-sum"></p>
      <div id="of-msg"></div><div class="pt-btns"><button class="btn" type="submit" data-s="active">Start the offer</button><button class="btn line" type="submit" data-s="draft">Save as draft</button></div></form>
    ${canSend ? `<form class="pt-card" id="os" novalidate><h3>Tell your guests</h3><p class="small muted">Sent through Early Bird to guests on a list who agreed to hear your offers. Up to 4 a week.</p>
        <div class="pt-two"><label class="field"><span>Offer</span><select id="os-o">${(offers || []).filter((o) => o.status === "active").map((o) => `<option value="${esc(o.id)}">${esc(o.title)}</option>`).join("")}</select></label>
        <label class="field"><span>To</span><select id="os-s">${(segs || []).map((sg) => `<option value="${esc(sg.id)}">${esc(sg.name)} (${sg.reachable} can hear)</option>`).join("")}</select></label></div>
        <div id="os-msg"></div><div class="pt-btns"><button class="btn navy" type="submit">Send</button></div></form>`
      : `<div class="pt-card"><h3>Tell your guests directly</h3><p class="small muted">Diners already see your running offers in the Early Bird app. Messaging your guest list directly is part of the Growth plan. <a href="../support.html">Ask us about it</a>.</p></div>`}`);
  document.getElementById("of-jump").onclick = () => { document.getElementById("of").scrollIntoView({ behavior: "smooth", block: "start" }); document.getElementById("of-title").focus({ preventScroll: true }); };
  const kind = document.getElementById("of-kind"), title = document.getElementById("of-title"), lapW = document.getElementById("of-lap-w");
  const sum = () => { const rw = +document.getElementById("of-rew").value || 0, bd = +document.getElementById("of-bud").value || 0; document.getElementById("of-sum").textContent = rw > 0 ? `Up to ${Math.floor(bd / rw)} diners can get ${m2(Math.round(rw * 100))} each. You only pay for rewards after a visit.` : ""; };
  kind.onchange = () => { if (Object.values(KINDS).some((v) => v[1] === title.value) || !title.value) title.value = KINDS[kind.value][1]; lapW.hidden = kind.value !== "winback"; };
  document.getElementById("of-rew").oninput = sum; document.getElementById("of-bud").oninput = sum; sum();
  document.getElementById("of").onsubmit = async (e) => {
    e.preventDefault();
    const status = e.submitter?.dataset.s || "active", msg = document.getElementById("of-msg");
    const rw = Math.round((+document.getElementById("of-rew").value || 0) * 100), bd = Math.round((+document.getElementById("of-bud").value || 0) * 100);
    if (!title.value.trim()) { msg.innerHTML = note("Give the offer a title."); return; }
    if (rw < 100) { msg.innerHTML = note("Set a reward of at least $1."); return; }
    if (bd < rw) { msg.innerHTML = note("Set a budget of at least one reward."); return; }
    const o = { kind: kind.value, title: title.value.trim(), description: document.getElementById("of-desc").value.trim() || null, reward_kind: "credit", reward_cents: rw, budget_cents: bd, per_user_limit: 1, status,
      ...(kind.value === "winback" ? { lapsed_days: Math.min(Math.max(+document.getElementById("of-lap").value || 60, 7), 730) } : {}) };
    await busyForm(e.currentTarget, async () => {
      try { await rpc("save_offer", { p_venue: vid, p_offer: o }); toast(status === "active" ? "Offer started." : "Offer saved."); viewOffersTab(vid, q); }
      catch (err) { msg.innerHTML = note(/deal_not_live/.test(err.code || "") ? "Your listing needs to be live before an offer can run. Save it as a draft for now." : /invalid_budget/.test(err.code || "") ? "That budget is above the most allowed. Try a smaller one." : errText(err)); }
    });
  };
  document.querySelectorAll(".o-st").forEach((b) => { b.onclick = async () => {
    if (b.dataset.s === "ended" && !confirmInline(b.id, "Tap again to end it")) return;
    const o = offers.find((x) => x.id === b.closest(".orow").dataset.id);
    const keep = ["id", "kind", "title", "description", "reward_kind", "reward_cents", "reward_percent", "budget_cents", "per_user_limit", "audience_segment_id", "lapsed_days", "starts_at", "ends_at"];
    try { await rpc("save_offer", { p_venue: vid, p_offer: { ...Object.fromEntries(keep.map((k) => [k, o[k]])), status: b.dataset.s } }); viewOffersTab(vid, q); }
    catch (err) { toast(/deal_not_live/.test(err.code || "") ? "Your listing needs to be live for an offer to run." : errText(err)); }
  }; });
  const os = document.getElementById("os");
  if (os) os.onsubmit = async (e) => {
    e.preventDefault(); const msg = document.getElementById("os-msg");
    const o = document.getElementById("os-o").value, sg = document.getElementById("os-s").value;
    if (!o || !sg) { msg.innerHTML = note(!o ? "Start an offer first." : "Make a guest list (segment) in the Early Bird app first."); return; }
    await busyForm(e.currentTarget, async () => {
      try { const x = await rpc("send_offer", { p_venue: vid, p_offer: o, p_segment: sg }); msg.innerHTML = note(`Sent to ${x.sent} guest${x.sent === 1 ? "" : "s"}.`, "ok"); }
      catch (err) { msg.innerHTML = note(/too_many_messages/.test(err.code || err.message || "") ? "You can send up to 4 messages a week." : errText(err)); }
    });
  };
}

/* ───────────────────────────── the new screens (portal-more.js) ───────────────────────────── */
export const MORE_TABS = ["results", "likes", "guest", "reviews", "codes", "statement"];
export async function viewMoreTab(vid, q) { return (await import("./portal-more.js?v=20261208trk")).default(vid, q); }
