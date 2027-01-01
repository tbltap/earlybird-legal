import { digitsOf } from "./locale.js?v=global35";
import i18n from "./language.js?v=global35";
// Early Bird web booking: the router (routes and sign-in gate exactly as live) and the shared view helpers.
// The screens live in views/*.js; the logic that must not change lives in core.js. window.EB is kept for biz/biz.js.
import { renderShell } from "./shell.js?v=global35";
import { ApiError, Auth, CFG, CREDIT, S, deviceId, friendly, loadCities, pay, rpc, sstore, store } from "./core.js?v=global35";
import { list, viewArea, viewBio, viewHome, viewPost } from "./views/find.js?v=global35";
import { viewVenue } from "./views/place.js?v=global35";
// find-lazy-01 (4 Dec 2026): the booking, bookings and account screens load when one of them opens, so Find and the
// place pages don't download them first. Same functions and names as before.
const LAZY = { checkout: () => import("./views/checkout.js?v=global35"), bookings: () => import("./views/bookings.js?v=global35"), account: () => import("./views/account.js?v=global35") };
const lazyView = (mod, name) => async (...a) => (await LAZY[mod]())[name](...a);
const viewCheckout = lazyView("checkout", "viewCheckout"), viewReturn = lazyView("checkout", "viewReturn");
const viewBooking = lazyView("bookings", "viewBooking"), viewBookings = lazyView("bookings", "viewBookings"), viewGuestBooking = lazyView("bookings", "viewGuestBooking");
const viewAccount = lazyView("account", "viewAccount"), viewAccountSub = lazyView("account", "viewAccountSub"), viewAiBookings = lazyView("account", "viewAiBookings"),
  viewInvite = lazyView("account", "viewInvite"), viewMembership = lazyView("account", "viewMembership"), viewSignIn = lazyView("account", "viewSignIn");

export const APP = document.getElementById("app");

/* ───────────────────────────── helpers ───────────────────────────── */
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
document.documentElement.lang = i18n.language;
document.documentElement.dir = i18n.dir;
const intro = document.getElementById("app")?.querySelector(".seo-intro .loading");
if (intro) intro.textContent = i18n.tr("Loading…");
document.getElementById("tabs")?.setAttribute("aria-label", i18n.tr("Main navigation"));
// Older USD-only _cents fields may lack a code. New menus and holds supply it explicitly.
export const money = (minor, currency = "USD") => i18n.money(minor, currency);
export const m0 = (minor, currency = "USD") => i18n.money(minor, currency, true);
export const time12 = i18n.time;
export const dateObj = (d) => new Date(d + "T12:00:00Z");
export const fmtDate = (d, o) => dateObj(d).toLocaleDateString(i18n.locale, { timeZone: "UTC", ...o });
export const fmtLong = (d) => fmtDate(d, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
export const todayAt = (tz) => {
  const parts = new Intl.DateTimeFormat("en", { calendar: "gregory", numberingSystem: "latn", timeZone: tz || "America/New_York",
    year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  return ["year", "month", "day"].map(type => parts.find(p => p.type === type).value).join("-");
};
export const fmtStamp = (iso) => new Date(iso).toLocaleDateString(i18n.locale, { month: "short", day: "numeric", year: "numeric" });
export const cuisineText = (v) => (v.cuisines || []).slice(0, 3).join(", ");
export const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const val = (id) => (document.getElementById(id)?.value || "").trim();

// Verified restaurant details fix public display and block impossible slot times.
// The availability API remains the source for every other restaurant's slots.
export function venueDisplay(v) {
  const out = { ...v };
  const slug = String(out.slug || "").toLowerCase();
  if (slug === "crudoenudo") {
    out.area = "Santa Monica";
    out.hours = [
      ...[0, 1, 2, 3].map((d) => ({ d, o: "12:00", c: "21:00" })),
      ...[4, 5, 6].map((d) => ({ d, o: "12:00", c: "21:30" })),
    ];
  }
  if (typeof out.address === "string") out.address = out.address.replace(/,?\s+CA\s+(\d{5})(?:-\d{4})?$/, ", CA $1");
  return out;
}
export function openHours(hours) {
  return (hours || []).filter((h) => h && h.o && h.c && h.o !== h.c);
}
export function slotFitsVerifiedHours(v, date, time) {
  if (String(v.slug || "").toLowerCase() !== "crudoenudo") return true;
  const close = new Date(`${date}T12:00:00Z`).getUTCDay() >= 4 ? "21:30" : "21:00";
  return String(time) >= "12:00" && String(time) < close;
}

export const ICONS = {
  pin: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',   // area follow (0230)
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  fork: '<path d="M7 3v8M4.5 3v5a2.5 2.5 0 0 0 5 0V3M7 11v10M17 21V3c-2.3 1-3.5 3.6-3.5 7 0 1.6 1.2 2.5 3.5 2.5"/>',
  person: '<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5c1-4 4-5.5 7.5-5.5s6.5 1.5 7.5 5.5"/>',
  card: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M6.5 15h3"/>',
  bird: '<path d="M4 15c3 1 6 .5 8-2 2.200-2.800 1.500-6.500 5-8 .500 2-.300 3.500-1.500 4.500 2.500.300 4.500 1.500 5 3-2-.500-3.500 0-4.500 1.500C14 17.500 9 19 4 15z"/>',
  tag: '<path d="M3.500 12.500V4.500a1 1 0 0 1 1-1h8l8 8-9 9-8-8z"/><circle cx="8" cy="8" r="1.300"/>',
  book: '<path d="M12 6.500C10 5 7 4.500 3.500 5v13c3.500-.5 6.500 0 8.500 1.500 2-1.500 5-2 8.500-1.500V5C17 4.500 14 5 12 6.500zM12 6.500v13"/>',
  home: '<path d="M3.500 11.500L12 4l8.500 7.500M6 10v10h4.500v-6h3v6H18V10"/>',
  cal: '<rect x="3.500" y="5" width="17" height="15.500" rx="2.500"/><path d="M3.500 10h17M8 3v4M16 3v4"/>',
  back: '<path d="M19 12H5M11 5l-7 7 7 7"/>',
  chevron: '<path d="M15 5l-7 7 7 7"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
  seal: '<path d="M12 3l2.200 1.700 2.800-.1.900 2.600 2.300 1.600-.9 2.700.9 2.700-2.300 1.600-.9 2.600-2.800-.1L12 21l-2.200-1.700-2.800.1-.9-2.600-2.300-1.600.9-2.700-.9-2.700 2.300-1.600.9-2.600 2.800.1z"/><path d="M8.500 12l2.500 2.500 4.500-5"/>',
  cancel: '<circle cx="12" cy="12" r="8.500"/><path d="M8.500 12.500l2.500 2.500 4.500-5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  store: '<path d="M4 10v9h16v-9M3 10l1.500-5h15L21 10c0 1.400-1.100 2.500-2.500 2.500S16 11.400 16 10c0 1.400-1.100 2.500-2.500 2.500h-3C9.100 12.500 8 11.400 8 10c0 1.400-1.100 2.500-2.500 2.500S3 11.400 3 10z"/><path d="M10 19v-4h4v4"/>',
  locate: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.500"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.700.400-1 .900-1 1.700M12 17v.1"/>',
  clock: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500M12 7.500v.1"/>',
  share: '<path d="M12 15V4M8 8l4-4 4 4M5 12v7h14v-7"/>',
};
export const ic = (n, cls = "") => `<svg class="i ${cls}"${i18n.dir === "rtl" && ["arrow","back","chevron"].includes(n) ? ' style="transform:scaleX(-1)"' : ""} viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ""}</svg>`;

// The card photo: the server's mosaic puts the best venue shot first (an exterior or view of quality 3+, labelled by the
// photo-label read), else the best food (0250), the same order the app uses. Older fields are the fallback.
export const cardPhoto = (v) => (v && ((v.mosaic || []).find((m) => m && m.url)?.url || v.photo || (v.dish_photos || [])[0])) || "";
export const setCity = (c) => {
  S.city = c || null; store.set("eb.web.city", c ? c.slug : null);
  const sel = document.getElementById("hcity"); // the desktop header box, drawn before the page knew the city
  if (sel && c) { [...sel.options].forEach((o) => { if (!o.value) o.remove(); }); sel.value = c.slug; }
};
export const kmBetween = (a, b, c, d) => { const r = (x) => (x * Math.PI) / 180, h = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
export const nearestCity = (lat, lng) => (S.cities || []).reduce((best, c) => (!best || kmBetween(lat, lng, c.lat, c.lng) < kmBetween(lat, lng, best.lat, best.lng) ? c : best), null);
// One blurred photo per city behind the header (img/areas/CREDITS.md has each photo's source, author and licence).
export const AREA_PHOTOS = { "new-york": { by: "Kidfly182", lic: "CC0" }, "los-angeles": { by: "Michael Chusid", lic: "CC0" } };
export const areaPhoto = (c) => (c && AREA_PHOTOS[c.slug] ? { url: `../img/areas/${c.slug}.jpg`, ...AREA_PHOTOS[c.slug] } : null);
export const heroAttrs = (c) => { const p = areaPhoto(c); return p ? ` hasphoto" style="--areaimg:url('${p.url}')` : ""; };
export const photoCredit = (c) => { const p = areaPhoto(c); return p ? ("<a class=\"photocredit\" href=\"../img/areas/CREDITS.md\" target=\"_blank\" rel=\"noopener\">" + i18n.phrase("Photo: %@, %@", true, `${esc(p.by)}`, `${esc(p.lic)}`) + "</a>") : ""; };
export const offerHtml = () => ("<ul class=\"offer\"><li>" + `${ic("fork")}` + "<span>" + i18n.phrase("One small booking fee per booking. You see it before you pay. Deals are on food and drink. Any deal rule shows before you book.", true) + "</span></li></ul>");
export async function refreshTestBar() {
  const bar = document.getElementById("testbar");
  try {
    const st = await pay("status");
    if (CFG.env !== "production") {
      bar.innerHTML = ("<b>" + i18n.phrase("Local test preview.", true) + "</b> " + i18n.phrase("Test data and Stripe test mode: nothing real is booked or charged. Test card 4242 4242 4242 4242, any future date, any CVC.", true));
      bar.hidden = false;
    } else if (st.mode === "test" || !st.charging) {
      bar.innerHTML = ("<b>" + i18n.phrase("Test mode.", true) + "</b> " + i18n.phrase("No real charges. Test card 4242 4242 4242 4242, any future date, any CVC.", true));
      bar.hidden = false;
    } else bar.hidden = true;
  } catch { bar.hidden = CFG.env === "production"; }
}
export function drawTabs(path) {
  const el = document.getElementById("tabs");
  const signedIn = !!Auth.session();
  // Owner, 30 Nov 2026 (web-bottom-pill-01): "remove the bottom white pill please". The floating Home / Bookings / Sign in
  // bar is never shown; the menu (top left) has Find a table, My bookings and Your account (sign in).
  el.hidden = true; return;
  const on = path === "/" || path.startsWith("/r/") || path === "/book" ? "home" : path.startsWith("/booking") ? "bookings" : path === "/account" ? "account" : "";
  const tab = (k, href, icon, label) => `<a href="${href}" class="${on === k ? "on" : ""}" ${on === k ? 'aria-current="page"' : ""}>${ic(icon)}${i18n.ui(label)}</a>`;
  el.innerHTML = tab("home", "#/", "home", "Home") + tab("bookings", "#/bookings", "cal", "Bookings") + (signedIn ? tab("account", "#/account", "person", "Profile") : tab("account", "#/signin", "person", "Sign in"));
}
// Desktop (1024 px and wider) follows the First Table-style website layout (FIRST_TABLE_WEB_FLOW.md): a white header with
// search and city, a navy footer, wide pages. Phones keep the app-style layout and the floating tab bar.
// Phones get the app's own screens (owner, 21 Nov: "the ui needs to feel exact same"): no logo header, the app's floating
// Home / Bookings / Profile pill bar, the app's restaurant page and booking sheet. Desktop (1024 px+) keeps the wide
// website layout with the app's pill-style nav buttons.
export const DESK_MQ = matchMedia("(min-width: 1024px)");
export const isDesk = () => DESK_MQ.matches;
// Re-draw for the desktop/phone layout when the 1024 px line is crossed, except in deal setup: it has its own full-screen
// layout, and re-routing sent the owner back a step (restaurant-e2e H3-6: desktop resize, tablet rotation).
// H3-6/H4-1: forms keep what was typed: the deal wizard and Add your restaurant are not re-routed at the breakpoint
DESK_MQ.addEventListener?.("change", () => { if (!/^#\/biz\/(deal\/|new\b)/.test(location.hash)) route(); });
export async function drawChrome(path) {
  const desk = isDesk(), signedIn = !!Auth.session(), minimal = path === "/book", owner = isOwnerFlow();
  document.body.classList.toggle("desk", desk);
  const head = document.getElementById("dhead"), foot = document.getElementById("dfoot");
  head.hidden = foot.hidden = !desk;
  if (!desk) return;
  if (owner) { head.innerHTML = foot.innerHTML = ""; head.hidden = foot.hidden = true; return; }
  const legal = ("<div class=\"df-legal\"><a href=\"../legal.html\">" + i18n.phrase("Legal", true) + "</a><a href=\"../privacy.html\">" + `${i18n.ui("Privacy")}` + "</a><a href=\"../support.html\">" + `${i18n.ui("Support")}` + "</a><span>" + i18n.phrase("© 2026 NGASSA Holdings, LLC. Early Bird is a trade name of NGASSA Holdings, LLC.", true) + "</span></div>");
  if (minimal) {
    head.innerHTML = ""; head.hidden = true; // the booking page is a sheet, like the app: no header
    foot.innerHTML = `<div class="df-in df-min">${legal}</div>`;
    return;
  }
  const on = (k) => ((k === "home" && (path === "/" || path.startsWith("/r/"))) || (k === "bookings" && path.startsWith("/booking")) || (k === "account" && path.startsWith("/account")) ? ' class="on"' : "");
  const pill = (k, href, icon, label, cls = "") => `<a href="${href}" class="hpill ${cls}"${on(k)}>${ic(icon)}<span>${i18n.ui(label)}</span></a>`;
  head.innerHTML = ("<div class=\"dh-in\">\n    <a class=\"dlogo\" href=\"/\" aria-label=\"" + i18n.phrase("Early Bird home", true) + "\"><img src=\"/img/logo-boxes.svg?v=20261220bls1\" alt=\"Early Bird\" style=\"width:76px;height:auto;display:block\"></a>\n    <nav class=\"hnav\" aria-label=\"" + i18n.phrase("Main navigation", true) + "\">" + `${pill("bookings", signedIn ? "#/bookings" : "#/signin", "cal", "Bookings")}` + `${signedIn ? pill("account", "#/account", "person", "Profile") : pill("account", "#/signin", "person", "Sign in")}` + "</nav></div>");
  foot.innerHTML = `<div class="df-in">${legal}</div>`;

}
/* Partner status comes from the backend's is_partner flag (opted_in_at); until it is set, a venue is not a partner. */
export const SUPPORT = "support@eatearlybird.com";
export const isPartner = (v) => v?.is_partner === true;
export const legalLinks = ("<div class=\"legal\"><a href=\"../legal.html\">" + i18n.phrase("Legal", true) + "</a><a href=\"../privacy.html\">" + `${i18n.ui("Privacy")}` + "</a><a href=\"../support.html\">" + `${i18n.ui("Support")}` + "</a></div>");
export const ownerBrand = ("<a class=\"owner-brand\" href=\"#/biz\" aria-label=\"" + i18n.phrase("Early Bird for restaurants", true) + "\"><img src=\"/img/logo-boxes.svg?v=20261220bls1\" alt=\"Early Bird\" style=\"width:92px;height:auto;display:block\"><span></span></a>");
export const isOwnerFlow = () => { const { path, q } = parseHash(); return path.startsWith("/biz") || (path === "/signin" && String(q.next || "").startsWith("#/biz")); };
export const topbar = (right = "") => `<div class="wash"><div class="col"><div class="topbar${right ? "" : " empty"}">${right}</div></div></div>`;
export const showPage = (inner, { wash = true, right = "", size = "" } = {}) => {
  if (isOwnerFlow()) { APP.innerHTML = `<div class="col ${size || ""} owner-shell">${ownerBrand}<div class="owner-content">${inner}</div>${legalLinks}</div>`; return; }
  if (isDesk()) { APP.innerHTML = `<div class="col ${size || (Auth.session() ? "" : "narrow")}">${inner}</div>`; return; }
  APP.innerHTML = (wash ? topbar(right) : "") + `<div class="col">${inner}${legalLinks}</div>`;
};
// A desktop page that brings its own full-width sections (hero, gallery): no wrapping column.
export const showRaw = (html) => { APP.innerHTML = html; };
export const plainPage = (inner) => showPage(inner, { wash: false });

/* ───────────────────────────── router ───────────────────────────── */
export let view = { cleanup: null };
export function parseHash() {
  const h = location.hash.replace(/^#/, "") || "/";
  const [path, qs] = h.split("?");
  return { path: path || "/", q: Object.fromEntries(new URLSearchParams(qs || "")) };
}
export function go(path, q) {
  const qs = q && Object.keys(q).length ? "?" + new URLSearchParams(q).toString() : "";
  location.hash = "#" + path + qs;
}
export const navigate = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };
export const setTitle = (t) => { document.title = t ? i18n.phrase("%@ · Early Bird", false, `${t}`) : i18n.phrase("Get up to 50% off food and drink nearby · Early Bird", false); };
/* ───────────────────────────── invites and codes (0131_codes_and_referrals) ───────────────────────────── */
// A friend's invite link (https://eatearlybird.com/r/<code>, mapped by 404.html to #/invite/<code>) keeps the code in this
// browser through sign-up or sign-in, then redeems it once the diner is signed in; the stored code is then removed.
export const IKEY = "eb.web.invite";
export let claiming = null;
export function claimInvite(quiet = false) {
  const code = store.get(IKEY);
  if (!code || claiming || !Auth.session()) return claiming;
  claiming = rpc("redeem_code", { p_code: code, p_device: deviceId })
    .then((r) => { store.set(IKEY, null); if (r?.message && !quiet) toast(r.message); return r; })
    .catch((e) => { if (e.code !== "offline") store.set(IKEY, null); return null; })
    .finally(() => { claiming = null; });
  return claiming;
}
// Welcome credit (owner's first-open ask, 30 Nov 2026; server NNNN_welcome_credit): once signed in, ask once per account on
// this browser; the server decides (state "new" = just added, with its own message). Runs after an invite claim so a
// friend's link is recorded first. Quiet if the server doesn't have it yet or anything fails.
const WKEY = "eb.web.welcome.";
// The $10 is given by the `welcome` function (owner's anti-repeat checks: refuses app/VoIP numbers and repeat devices); the
// rpc then only answers status. Same answer shape. If the function is missing or unreachable (404, network), ask the rpc.
async function welcomeCall() {
  const tok = Auth.session()?.access_token;
  try {
    const res = await fetch(`${CFG.functionsUrl || CFG.url + "/functions/v1"}/welcome`, { method: "POST",
      headers: { apikey: CFG.key, Authorization: `Bearer ${tok}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_device: deviceId, platform: "web" }) });
    if (res.status !== 404) return await res.json();
  } catch { /* network: fall back below */ }
  return rpc("welcome_credit", { p_device: deviceId });
}
let welcoming = null;
export function claimWelcome() {
  const uid = Auth.session()?.user?.id;
  if (!uid || welcoming || store.get(WKEY + uid) || sstore.get(WKEY + uid)) return welcoming;
  // An invite claimed just before has its own toast ("You joined with …'s invite…"); there's one toast at a time, so the
  // welcome message is shown together with it rather than replacing it (web-welcome-01).
  welcoming = Promise.resolve(claiming).then((inv) => welcomeCall().then((r) => ({ inv, r })))
    .then(({ inv, r }) => { store.set(WKEY + uid, "1"); if (r?.state === "new" && r.message) toast(inv?.message ? `${inv.message} ${r.message}` : r.message); return r; })
    .catch(() => { sstore.set(WKEY + uid, "1"); return null; })   // try again next visit, not on every page
    .finally(() => { welcoming = null; });
  return welcoming;
}
const LOADING = `<div class="col"><p class="loading">${i18n.ui("Loading…")}</p></div>`;
let holdTimer = null, holdObs = null;
function holdScreen(wait) {
  clearTimeout(holdTimer); holdObs?.disconnect(); holdObs = null;
  if (!wait) return;
  const shown = APP.firstElementChild && !APP.querySelector(":scope > .col > .loading:only-child");
  if (!shown) { window.scrollTo(0, 0); APP.innerHTML = LOADING; return; }
  const done = (fill) => { clearTimeout(holdTimer); holdObs?.disconnect(); holdObs = null; APP.removeAttribute("aria-busy"); if (fill) APP.innerHTML = LOADING; window.scrollTo(0, 0); };
  APP.setAttribute("aria-busy", "true");
  holdObs = new MutationObserver(() => done(false));
  holdObs.observe(APP, { childList: true });
  holdTimer = setTimeout(() => done(true), 400);
}
/* ───────────────────────────── invite-only (invite-only-book-02) ───────────────────────────── */
// Owner 12 Dec 2026: "the booking online also invite only please". Anyone who isn't in sees the invite gate first, like the app.
const GKEY = "eb.web.gatecode";            // a code checked before sign-in, redeemed right after it
let gateSeen = { who: undefined, inn: true }, gateNote = "";
const gateWho = () => { const s = Auth.session(); return s ? (s.user?.id || "in") : ""; };
async function admittedNow() {
  const who = gateWho();
  if (gateSeen.who === who) return gateSeen.inn;
  try { const s = await rpc("invite_status", {}); gateSeen = { who, inn: !s?.invite_only || !!s?.admitted }; }
  catch { return true; }                 // offline or an older server: the server's own gate on booking still holds
  return gateSeen.inn;
}
async function inviteFirst(path) {
  if (path === "/signin" || path.startsWith("/invite/") || path === "/manage") return false;
  if (new URLSearchParams(location.search).get("pay")) return false;
  if (Auth.session()) {
    if (store.get(IKEY)) { await claimInvite(true); gateSeen.who = undefined; }
    const pending = sstore.get(GKEY);
    if (pending) {
      sstore.set(GKEY, null);
      try { const r = await rpc("redeem_invite", { p_code: pending, p_device: deviceId }); gateSeen.who = undefined;
            if (r && !r.ok && r.message) gateNote = r.message; }
      catch (x) { gateNote = friendly(x); }
    }
  }
  if (await admittedNow()) return false;
  drawGate(gateNote); gateNote = "";
  return true;
}
// invite-only-book-05 (owner 12 Dec 2026 ~06:10 picked direction "B" of the restraint pass): one warm restaurant photo fills the
// screen, a dark scrim, white type, one field, one yellow button, one quiet line of links. "Early Bird is invite-only." /
// "Have a code?". After a good code: a white sheet rises over the dimmed photo with the photoreal hummingbird bringing the $10
// (the picture runs to the sheet's right edge so the arm leaves it), "You're in.", who invited you, the credit, one button.
// The words sit at the bottom; the message line has a fixed height, so the button never moves. Styles: /assets/css/invite-gate.css.
// Also waitlist-email-match-01 (folded in): signed in with no email -> "Signed up with your email? Add it here".
const IG_PHOTO = `<div class="dB-photo"><img src="/assets/img/generated/story-dinner-530.jpg" alt="" width="1600" height="1200"></div>`;
function igShell(inner, ok = false) {
  return `<div class="dB${ok ? " dB-ok" : ""}">${IG_PHOTO}${ok ? `<div class="dB-sheet"><div class="dB-col">${inner}</div></div>` : `<div class="dB-scrim"><div class="dB-col">${inner}</div></div>`}</div>`;
}
function drawGate(note = "", accepted = null) {
  const back = location.hash && !location.hash.startsWith("#/signin") ? location.hash : "#/";
  const signin = `#/signin?next=${encodeURIComponent(back)}`;
  const signedIn = !!Auth.session();
  setTitle(i18n.phrase("Invite-only", false));
  const credit = accepted && accepted.welcome_cents > 0 ? m0(accepted.welcome_cents, accepted.currency) : "";
  const inner = accepted
    ? (credit ? `<div class="d-bleed" aria-hidden="true"><img class="d-hb" src="/img/welcome-hummingbird.jpg" alt="" width="972" height="648"></div>` : "")
      + ("<h1 class=\"d-big\">" + i18n.phrase("You're in.", true) + "</h1><p class=\"d-small\">" + `${accepted.from_name ? i18n.phrase("%@ invited you.", true, `${esc(accepted.from_name)}`) : i18n.phrase("Your invite is good.", true)}` + "</p>")
      + (credit ? ("<p class=\"d-small\"><b>" + i18n.phrase("%@ booking credit", true, `${esc(credit)}`) + "</b> " + i18n.phrase("is yours when you sign up.", true) + "</p>") : ("<p class=\"d-small\">" + i18n.phrase("Make your account to come in.", true) + "</p>"))
      + ("<a class=\"d-btn\" id=\"ig-account\" href=\"" + `${signin}` + "\">" + i18n.phrase("Continue with your number", true) + "</a>")
      + ("<p class=\"d-link\"><a id=\"ig-other\" href=\"#\">" + i18n.phrase("Use a different code", true) + "</a></p>")
    : ("<h1 class=\"d-big\">" + i18n.phrase("Early Bird is", true) + "<br>" + i18n.phrase("invite-only.", true) + "</h1><p class=\"d-small d-sub\">" + i18n.phrase("Have a code?", true) + "</p>")
      + ("<label class=\"d-field\"><span class=\"d-lab\">" + i18n.phrase("Invite code", true) + "</span><input id=\"ig-code\" autocomplete=\"off\" autocapitalize=\"characters\" spellcheck=\"false\" enterkeyhint=\"go\"></label>")
      + `<button class="d-btn" id="ig-go" type="button">${i18n.ui("Continue")}</button>`
      + `<p class="d-msg" id="ig-msg" role="alert">${esc(note)}</p>`
      + `<p class="d-link">${signedIn ? "" : `<a id="ig-signin" href="${signin}">${i18n.ui("Sign in")}</a>`}</p>`
      + (signedIn && !Auth.session()?.user?.email ? ("<p class=\"d-link d-match\">" + i18n.phrase("Signed up with your email?", true) + " <a id=\"ig-addemail\" href=\"#\">" + i18n.phrase("Add it here", true) + "</a></p>") : "");
  showPage(igShell(inner, !!accepted));
  const o = document.getElementById("ig-other");
  if (o) o.onclick = (e) => { e.preventDefault(); sstore.set(GKEY, null); drawGate(); };
  const ae = document.getElementById("ig-addemail"); if (ae) ae.onclick = (e) => { e.preventDefault(); drawGateEmail(); };
  const b = document.getElementById("ig-go"), c = document.getElementById("ig-code");
  if (c) { const pend = store.get(IKEY); if (pend) c.value = pend; c.onkeydown = (k) => { if (k.key === "Enter") b?.click(); }; }
  if (b) b.onclick = async () => {
    const code = val("ig-code"); if (!code) return drawGate(i18n.phrase("Enter your invite code.", false));
    b.disabled = true; b.textContent = i18n.tr("Checking…");
    try {
      if (Auth.session()) {
        const r = await rpc("redeem_invite", { p_code: code, p_device: deviceId });
        if (r && r.ok) { gateSeen.who = undefined; toast(r.message || i18n.phrase("You're in.", false)); return route(); }
        return drawGate((r && r.message) || i18n.phrase("That code doesn't work. Check it and try again.", false));
      }
      const p = await rpc("invite_preview", { p_code: code });
      if (!p || !p.valid) return drawGate((p && p.message) || i18n.phrase("That code doesn't work. Check it and try again.", false));
      sstore.set(GKEY, code);
      drawGate("", { from_name: p.from_name || "", welcome_cents: Number(p.welcome_cents) || 0 });
    } catch (x) { drawGate(friendly(x)); }
  };
}
// waitlist-email-match-01: add the email someone signed up with (GoTrue email_change + 6-digit code, as in
// "Keep your account safe"), then back through the gate: 0826's is_admitted matches a let-in entry by confirmed email.
function drawGateEmail(step = "email", email = "", msg = "") {
  setTitle(i18n.phrase("Add your email", false));
  const inner = (step === "code"
    ? ("<h1 class=\"d-big\">" + i18n.phrase("Check your email.", true) + "</h1><p class=\"d-small d-sub\">" + i18n.phrase("We sent a 6-digit code to", true) + " <b>" + `${esc(email)}` + "</b>.</p>")
      + ("<label class=\"d-field\"><span class=\"d-lab\">" + i18n.phrase("The 6-digit code", true) + "</span><input id=\"ig-ecode\" inputmode=\"numeric\" autocomplete=\"one-time-code\" maxlength=\"12\" enterkeyhint=\"go\" placeholder=\"" + `${i18n.ui("6-digit code")}` + "\"></label>")
      + `<button class="d-btn" id="ig-ego" type="button">${i18n.ui("Confirm")}</button>`
    : ("<h1 class=\"d-big\">" + i18n.phrase("Add your email.", true) + "</h1><p class=\"d-small d-sub\">" + i18n.phrase("The one you signed up with. We'll send it a code.", true) + "</p>")
      + `<label class="d-field"><span class="d-lab">${i18n.ui("Your email")}</span><input id="ig-email" type="email" dir="ltr" inputmode="email" autocomplete="email" value="${esc(email)}" enterkeyhint="go" placeholder="you@example.com"></label>`
      + ("<button class=\"d-btn\" id=\"ig-ego\" type=\"button\">" + i18n.phrase("Send code", true) + "</button>"))
    + `<p class="d-msg" role="alert">${esc(msg)}</p><p class="d-link"><a id="ig-eback" href="#">${i18n.ui("Back")}</a></p>`;
  showPage(igShell(inner));
  const go = document.getElementById("ig-ego"), inp = document.getElementById(step === "code" ? "ig-ecode" : "ig-email");
  if (inp) { inp.focus(); inp.onkeydown = (k) => { if (k.key === "Enter") go?.click(); }; }
  document.getElementById("ig-eback").onclick = (e) => { e.preventDefault(); drawGate(); };
  go.onclick = async () => {
    go.disabled = true; go.textContent = step === "code" ? i18n.tr("Checking…") : i18n.tr("Sending…");
    if (step !== "code") {
      const em = val("ig-email").toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(em)) return drawGateEmail("email", em, i18n.phrase("Check your email address and try again.", false));
      try { await Auth.call("user", { email: em }, { method: "PUT", token: await Auth.token() }); return drawGateEmail("code", em); }
      catch (x) { return drawGateEmail("email", em, /already|exists|in use/i.test(x?.message || "") ? i18n.phrase("That email is already on another account. Sign in with it instead.", false) : (x?.message || i18n.phrase("That didn't work. Try again.", false))); }
    }
    const code = digitsOf(val("ig-ecode")).replace(/\s+/g, "");
    if (!/^\d{6}$/.test(code)) return drawGateEmail("code", email, i18n.phrase("Type the 6-digit code.", false));
    try { const j = await Auth.call("verify", { type: "email_change", email, token: code }); if (j?.access_token) Auth.save(j); }
    catch { return drawGateEmail("code", email, i18n.phrase("That code didn't work. It may be mistyped or too old.", false)); }
    gateSeen.who = undefined;
    if (await admittedNow()) { toast(i18n.phrase("You're in.", false)); return route(); }
    drawGate(i18n.phrase("Your email is added. You're not in yet: we'll email you when you are.", false));
  };
}
export async function route() {
  if (view.cleanup) { try { await view.cleanup(); } catch { /* ignore */ } view = { cleanup: null }; }
  const { path, q } = parseHash();
  document.body.classList.toggle("owner-flow", isOwnerFlow());
  // Local-only flow previews let us review later onboarding screens without texting a real phone.
  document.body.classList.toggle("flow-preview", CFG.env !== "production" && !!q.preview);
  drawTabs(path);
  drawChrome(path);
  // No blank screen between screens (owner, 30 Nov 2026: "it full reloads and feels super un smooth"): a portal screen
  // of the same restaurant shows its skeleton in place (portal.js); anything else keeps the current screen until the
  // new one draws, and shows "Loading…" only if that takes longer than 0.4 s.
  if (window.EB_PORTAL_PENDING?.(path, q)) { window.scrollTo(0, 0); holdScreen(false); } else holdScreen(true);
  try {
    // Visitors can browse, open restaurant pages and fill in the booking form without an account (owner, 22 Nov 2026:
    // sign-in at the highest intent). The booking form asks for sign-in on its last button; "My bookings" and Profile
    // still show the sign-in screen and open again after sign-in.
    if (path.startsWith("/invite/")) return await viewInvite(decodeURIComponent(path.slice(8)));
    // Restaurants listing themselves (eatearlybird.com/restaurants): its own module, loaded only when opened.
    // person-links-01: "Who opened your link" (staff only; the server checks)
    if (path === "/people") return Auth.session() ? await (await import("./views/people.js?v=global35")).viewPeople() : await viewSignIn({ ...q, next: "#/people" });
    // web-stops01: "Where they stop" (staff only; the server checks)
    if (path === "/stops") return Auth.session() ? await (await import("./views/stops.js?v=global35")).viewStops() : await viewSignIn({ ...q, next: "#/stops" });
    if (path === "/biz" || path.startsWith("/biz/")) return await (await import("./biz/biz.js" + new URL(import.meta.url).search)).default(path, q);
    if (await inviteFirst(path)) return;   // invite-only-book-02: not in yet → the invite gate first
    if (Auth.session() && store.get(IKEY)) claimInvite();
    if (Auth.session()) claimWelcome();
    const guestReturn = (() => { try { const pd = JSON.parse(sstore.get("eb.web.pending") || "null"); return !!(pd && pd.guestToken && pd.id === new URLSearchParams(location.search).get("pay")); } catch { return false; } })();
    const needsAccount = path.startsWith("/account") || path === "/bookings" || path.startsWith("/booking/") || path === "/account" || (new URLSearchParams(location.search).get("pay") && !guestReturn);
    // proof-matrix-03 (W-6): an account page renews the session first; if the server refuses it, Auth.token() signs out
    // and the sign-in screen shows here, instead of the page drawing as a visitor ($0.00 credit). Offline keeps the session.
    if (needsAccount && Auth.session()) await Auth.token();
    if (!Auth.session() && (needsAccount || path === "/signin")) {
      const sq = new URLSearchParams(location.search);
      const next = sq.get("pay") ? "" : path === "/signin" ? q.next || "#/" : location.hash || "#/";
      return await viewSignIn({ ...q, next, mode: q.mode });
    }
    const sq = new URLSearchParams(location.search);
    if (sq.get("pay")) return await viewReturn(Object.fromEntries(sq)); // Stripe's redirect back (?pay=<booking id>)
    if (path === "/") return await viewHome(q);
    if (path === "/deals") return await viewHome({ ...q, now: "1" });
    if (path.startsWith("/r/")) return await viewVenue(decodeURIComponent(path.slice(3)), q);
    if (path.startsWith("/post/")) return await viewPost(decodeURIComponent(path.slice(6)), q);
    if (path.startsWith("/posts/")) return await viewBio();
    if (path.startsWith("/a/")) return await viewArea(decodeURIComponent(path.slice(3)), q);
    if (path === "/book") return await viewCheckout(q);
    if (path === "/signin") return await viewSignIn(q);
    if (path === "/manage") return await viewGuestBooking(q);
    if (path === "/bookings") return await viewBookings();
    if (path.startsWith("/booking/")) return await viewBooking(path.slice(9), q);
    if (path === "/membership" && window.EB_FEATURES?.membership) return await viewMembership(q); // hidden on live (Venuu Club not buyable; 0368 held)
    if (path === "/account") return await viewAccount();
    if (path.startsWith("/account/") && path !== "/account/ai") return await viewAccountSub(path.slice(9), q);
    if (path === "/account/ai") return await viewAiBookings();
    showPage(("<div class=\"gate\"><h1 class=\"display\">" + i18n.phrase("Page not found", true) + "</h1><p><a class=\"btn\" href=\"#/\">" + `${i18n.ui("Home")}` + "</a></p></div>"));
  } catch (e) {
    if (e.code === "not_signed_in") {
      if (Auth.session()) { Auth.save(null); return route(); } // the session ran out
      return viewSignIn({ next: location.hash || "#/" });      // the server only lets signed-in people see this
    }
    showPage(("<div class=\"msg err\">" + `${esc(friendly(e))}` + "</div><a class=\"btn\" href=\"" + (parseHash().path.startsWith("/biz") ? "#/biz" : "#/") + "\">" + i18n.phrase("Back to Home", true) + "</a>"));
    console.error(e);
  }
}
export function confirmDialog({ title, body, ok = "OK", cancel = "Cancel" }) {
  const d = document.getElementById("dlg");
  return new Promise((resolve) => {
    d.innerHTML = `<h2>${esc(title)}</h2><div>${body}</div><div class="actions"><button class="btn grey" value="no">${i18n.ui(cancel)}</button><button class="btn" value="yes">${i18n.ui(ok)}</button></div>`;
    d.querySelectorAll("button").forEach((b) => (b.onclick = () => { d.close(); resolve(b.value === "yes"); }));
    d.oncancel = () => resolve(false);
    d.showModal();
  });
}
export const dayLabel = (d, tz) => `${d === todayAt(tz) ? i18n.ui("Today") : fmtDate(d, { weekday: "short" })}<b>${fmtDate(d, { day: "numeric", month: "short" })}</b>`;
export function toast(text) {
  let t = document.getElementById("toast");
  if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
  t.textContent = text; t.classList.add("on"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("on"), String(text).length > 90 ? 7000 : 3500);   // long messages stay longer
}
export const MEALS = ["breakfast", "lunch", "dinner"];
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/* ───────────────────────────── shared with biz.js (the restaurant pages) ───────────────────────────── */
window.EB = { i18n, CFG, Auth, ApiError, rpc, esc, ic, money, fmtStamp, showPage, plainPage, toast, go, navigate, setTitle, friendly,
  store, sstore, viewSignIn, isDesk, time12, setCleanup: (fn) => { view.cleanup = fn; } };

/* ───────────────────────────── start ───────────────────────────── */
window.addEventListener("hashchange", route);
refreshTestBar();
const firstRoute = route();
// The site shell (book/shell.js): top bar, drawer, footer. The footer's cities wait for the first screen and reuse its cached
// `cities` call (loadCities), so the shell adds no server call to the ones the screen makes.
renderShell({ active: "find", rpc: (fn, params) => (fn === "cities" ? firstRoute.catch(() => {}).then(() => loadCities()) : rpc(fn, params)) });
