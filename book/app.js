// Early Bird web booking: the router (routes and sign-in gate exactly as live) and the shared view helpers.
// The screens live in views/*.js; the logic that must not change lives in core.js. window.EB is kept for biz/biz.js.
import { renderShell } from "./shell.js?v=20261218su16";
import { ApiError, Auth, CFG, CREDIT, S, deviceId, friendly, loadCities, pay, rpc, sstore, store } from "./core.js?v=20261218su16";
import { list, viewArea, viewBio, viewHome, viewPost } from "./views/find.js?v=20261218su16";
import { viewVenue } from "./views/place.js?v=20261218su16";
// find-lazy-01 (4 Dec 2026): the booking, bookings and account screens load when one of them opens, so Find and the
// place pages don't download them first. Same functions and names as before.
const LAZY = { checkout: () => import("./views/checkout.js?v=20261218su16"), bookings: () => import("./views/bookings.js?v=20261218su16"), account: () => import("./views/account.js?v=20261218su16") };
const lazyView = (mod, name) => async (...a) => (await LAZY[mod]())[name](...a);
const viewCheckout = lazyView("checkout", "viewCheckout"), viewReturn = lazyView("checkout", "viewReturn");
const viewBooking = lazyView("bookings", "viewBooking"), viewBookings = lazyView("bookings", "viewBookings"), viewGuestBooking = lazyView("bookings", "viewGuestBooking");
const viewAccount = lazyView("account", "viewAccount"), viewAccountSub = lazyView("account", "viewAccountSub"), viewAiBookings = lazyView("account", "viewAiBookings"),
  viewInvite = lazyView("account", "viewInvite"), viewMembership = lazyView("account", "viewMembership"), viewSignIn = lazyView("account", "viewSignIn");

export const APP = document.getElementById("app");

/* ───────────────────────────── helpers ───────────────────────────── */
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const money = (cents) => (Number(cents || 0) / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
export const m0 = (cents) => (cents % 100 === 0 ? `$${cents / 100}` : money(cents)); // "$24", "$2.50" like the app

export const time12 = (t) => { // "17:30" → "5:30PM" (the app's style)
  const [h, m] = String(t).split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")}${h < 12 ? "AM" : "PM"}`;
};
export const dateObj = (d) => new Date(d + "T12:00:00Z");
export const fmtDate = (d, o) => dateObj(d).toLocaleDateString("en-GB", { timeZone: "UTC", ...o });
export const fmtLong = (d) => fmtDate(d, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).replace(/,/g, "");
export const todayAt = (tz) => new Intl.DateTimeFormat("en-CA", { timeZone: tz || "America/New_York" }).format(new Date());
export const fmtStamp = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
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
export const ic = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ""}</svg>`;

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
export const photoCredit = (c) => { const p = areaPhoto(c); return p ? `<a class="photocredit" href="../img/areas/CREDITS.md" target="_blank" rel="noopener">Photo: ${esc(p.by)}, ${esc(p.lic)}</a>` : ""; };
export const offerHtml = () => `<ul class="offer"><li>${ic("fork")}<span>One small booking fee per booking, from $1. Deals are on food and drink. Any deal rule shows before you book.</span></li></ul>`;
export async function refreshTestBar() {
  const bar = document.getElementById("testbar");
  try {
    const st = await pay("status");
    if (CFG.env !== "production") {
      bar.innerHTML = "<b>Local test preview.</b> Test data and Stripe test mode: nothing real is booked or charged. Test card 4242 4242 4242 4242, any future date, any CVC.";
      bar.hidden = false;
    } else if (st.mode === "test" || !st.charging) {
      bar.innerHTML = "<b>Test mode.</b> No real charges. Test card 4242 4242 4242 4242, any future date, any CVC.";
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
  const tab = (k, href, icon, label) => `<a href="${href}" class="${on === k ? "on" : ""}" ${on === k ? 'aria-current="page"' : ""}>${ic(icon)}${label}</a>`;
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
  const legal = `<div class="df-legal"><a href="../legal.html">Legal</a><a href="../privacy.html">Privacy</a><a href="../support.html">Support</a><span>© 2026 NGASSA Holdings, LLC. Early Bird is a trade name of NGASSA Holdings, LLC.</span></div>`;
  if (minimal) {
    head.innerHTML = ""; head.hidden = true; // the booking page is a sheet, like the app: no header
    foot.innerHTML = `<div class="df-in df-min">${legal}</div>`;
    return;
  }
  const on = (k) => ((k === "home" && (path === "/" || path.startsWith("/r/"))) || (k === "bookings" && path.startsWith("/booking")) || (k === "account" && path.startsWith("/account")) ? ' class="on"' : "");
  const pill = (k, href, icon, label, cls = "") => `<a href="${href}" class="hpill ${cls}"${on(k)}>${ic(icon)}<span>${label}</span></a>`;
  head.innerHTML = `<div class="dh-in">
    <a class="dlogo" href="../?about" aria-label="Early Bird home"><img src="../img/bird-mark-gradient.png?v=20261214yellow1" alt="" width="29" height="24"><span>Early Bird</span></a>
    ${`<div class="hsearch" id="hsearch">${ic("search")}<input id="hs" type="search" placeholder="Search restaurants" autocomplete="off" aria-label="Search restaurants"><div id="hs-list" class="hs-list" role="listbox" hidden></div></div>
      <label class="hcity">${ic("pin")}<select id="hcity" aria-label="City"><option>City</option></select></label>`}
    <nav class="hnav" aria-label="Main">${pill("home", "#/", "home", "Home")}${pill("bookings", signedIn ? "#/bookings" : "#/signin", "cal", "Bookings")}${signedIn ? pill("account", "#/account", "person", "Profile") : pill("account", "#/signin", "person", "Sign in")}
      <a class="hpill ghost" href="../#how">${ic("help")}<span>How it works</span></a></nav></div>`;
  foot.innerHTML = `<div class="df-in"><div class="df-cols">
      <div><h3>Diners</h3><p>Book a table and get up to 50% off. A small booking fee holds it.</p><a class="dbtn" href="#/">Find a table</a></div>
      <div><h3>Restaurants</h3><p>Listing is free. No fees, no card, no monthly plan. Guests pay Early Bird a small fee for the voucher.</p><a class="dbtn ghost" href="../restaurants/contact/">List your restaurant</a> <a class="dbtn ghost" href="../restaurants/">Learn more</a></div>
      <div><h3>Get the app</h3><p>Early Bird for iPhone: your bookings and ${esc(CREDIT)} in your pocket.</p><a class="dbtn ghost" href="../?about#get">Learn more</a></div>
    </div>${legal}</div>`;
  // city picker
  loadCities().then(() => {
    const sel = document.getElementById("hcity"); if (!sel) return;
    sel.innerHTML = (S.city ? "" : '<option value="" selected>Choose a city</option>') + S.cities.map((c) => `<option value="${esc(c.slug)}" ${c.slug === S.city?.slug ? "selected" : ""}>${esc(c.name)}</option>`).join("");
    sel.onchange = () => { const c = S.cities.find((x) => x.slug === sel.value); if (!c) return; setCity(c); go("/", { city: c.slug }); };
  }).catch(() => {});
  // type-ahead search: restaurant names (api.suggest), opens the restaurant page
  const hs = document.getElementById("hs"), list = document.getElementById("hs-list");
  let t = null, seq = 0;
  const close = () => { list.hidden = true; };
  hs.addEventListener("input", () => {
    clearTimeout(t);
    const q = hs.value.trim();
    if (q.length < 2) return close();
    t = setTimeout(async () => {
      const my = ++seq;
      const rows = await rpc("suggest", { p_q: q, p_lat: S.city?.lat ?? null, p_lng: S.city?.lng ?? null }).catch(() => []);
      if (my !== seq) return;
      const re = new RegExp("(" + q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig");
      list.innerHTML = rows.length ? rows.map((r) => `<a role="option" href="#/r/id:${esc(r.id)}"><b>${esc(r.name).replace(re, "<mark>$1</mark>")}</b><span>${esc(r.area || "")}</span></a>`).join("")
        : `<div class="hs-empty">No restaurants match “${esc(q)}”.</div>`;
      list.hidden = false;
    }, 180);
  });
  hs.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { close(); hs.blur(); }
    if (e.key === "Enter") { e.preventDefault(); const first = list.querySelector("a"); if (first) location.hash = first.getAttribute("href"); else go("/", { city: S.city?.slug || "", q: hs.value.trim() }); close(); }
  });
  list.addEventListener("click", () => { close(); hs.value = ""; });
  document.addEventListener("click", (e) => { if (!e.target.closest("#hsearch")) close(); });
}
/* Partner status comes from the backend's is_partner flag (opted_in_at); until it is set, a venue is not a partner. */
export const SUPPORT = "support@eatearlybird.com";
export const isPartner = (v) => v?.is_partner === true;
export const legalLinks = `<div class="legal"><a href="../legal.html">Legal</a><a href="../privacy.html">Privacy</a><a href="../support.html">Support</a></div>`;
export const ownerBrand = `<a class="owner-brand" href="#/biz" aria-label="Early Bird for restaurants"><img src="../img/bird-sky.png?v=20261214yellow1" alt="" width="38" height="32"><span>Early Bird</span></a>`;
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
export const setTitle = (t) => { document.title = t ? `${t} · Early Bird` : "Get up to 50% off food and drink nearby · Early Bird"; };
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
const LOADING = '<div class="col"><p class="loading">Loading…</p></div>';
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
// Also waitlist-email-match-01 (folded in): signed in with no email -> "Joined the waitlist with your email? Add it here".
const IG_PHOTO = `<div class="dB-photo"><img src="/assets/img/generated/story-dinner-530.jpg" alt="" width="1600" height="1200"></div>`;
function igShell(inner, ok = false) {
  return `<div class="dB${ok ? " dB-ok" : ""}">${IG_PHOTO}${ok ? `<div class="dB-sheet"><div class="dB-col">${inner}</div></div>` : `<div class="dB-scrim"><div class="dB-col">${inner}</div></div>`}</div>`;
}
function drawGate(note = "", accepted = null) {
  const back = location.hash && !location.hash.startsWith("#/signin") ? location.hash : "#/";
  const signin = `#/signin?next=${encodeURIComponent(back)}`;
  const signedIn = !!Auth.session();
  setTitle("Invite-only");
  const credit = accepted && accepted.welcome_cents > 0 ? m0(accepted.welcome_cents) : "";
  const inner = accepted
    ? (credit ? `<div class="d-bleed" aria-hidden="true"><img class="d-hb" src="/img/welcome-hummingbird.jpg" alt="" width="972" height="648"></div>` : "")
      + `<h1 class="d-big">You're in.</h1><p class="d-small">${accepted.from_name ? `${esc(accepted.from_name)} invited you.` : "Your invite is good."}</p>`
      + (credit ? `<p class="d-small"><b>${esc(credit)} booking credit</b> is yours when you sign up.</p>` : `<p class="d-small">Make your account to come in.</p>`)
      + `<a class="d-btn" id="ig-account" href="${signin}">Continue with your number</a>`
      + `<p class="d-link"><a id="ig-other" href="#">Use a different code</a></p>`
    : `<h1 class="d-big">Early Bird is<br>invite-only.</h1><p class="d-small d-sub">Have a code?</p>`
      + `<label class="d-field"><span class="d-lab">Invite code</span><input id="ig-code" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"></label>`
      + `<button class="d-btn" id="ig-go" type="button">Continue</button>`
      + `<p class="d-msg" id="ig-msg" role="alert">${esc(note)}</p>`
      + `<p class="d-link">${signedIn ? "" : `<a id="ig-signin" href="${signin}">Sign in</a><span aria-hidden="true"> · </span>`}<a id="ig-waitlist" href="/waitlist/">Join the waitlist</a></p>`
      + (signedIn && !Auth.session()?.user?.email ? `<p class="d-link d-match">Joined the waitlist with your email? <a id="ig-addemail" href="#">Add it here</a></p>` : "");
  showPage(igShell(inner, !!accepted));
  const o = document.getElementById("ig-other");
  if (o) o.onclick = (e) => { e.preventDefault(); sstore.set(GKEY, null); drawGate(); };
  const ae = document.getElementById("ig-addemail"); if (ae) ae.onclick = (e) => { e.preventDefault(); drawGateEmail(); };
  const b = document.getElementById("ig-go"), c = document.getElementById("ig-code");
  if (c) { const pend = store.get(IKEY); if (pend) c.value = pend; c.onkeydown = (k) => { if (k.key === "Enter") b?.click(); }; }
  if (b) b.onclick = async () => {
    const code = val("ig-code"); if (!code) return drawGate("Enter your invite code.");
    b.disabled = true; b.textContent = "Checking…";
    try {
      if (Auth.session()) {
        const r = await rpc("redeem_invite", { p_code: code, p_device: deviceId });
        if (r && r.ok) { gateSeen.who = undefined; toast(r.message || "You're in."); return route(); }
        return drawGate((r && r.message) || "That code doesn't work. Check it and try again.");
      }
      const p = await rpc("invite_preview", { p_code: code });
      if (!p || !p.valid) return drawGate((p && p.message) || "That code doesn't work. Check it and try again.");
      sstore.set(GKEY, code);
      drawGate("", { from_name: p.from_name || "", welcome_cents: Number(p.welcome_cents) || 0 });
    } catch (x) { drawGate(friendly(x)); }
  };
}
// waitlist-email-match-01: add the email someone joined the waitlist with (GoTrue email_change + 6-digit code, as in
// "Keep your account safe"), then back through the gate: 0826's is_admitted matches a let-in entry by confirmed email.
function drawGateEmail(step = "email", email = "", msg = "") {
  setTitle("Add your email");
  const inner = (step === "code"
    ? `<h1 class="d-big">Check your email.</h1><p class="d-small d-sub">We sent a 6-digit code to <b>${esc(email)}</b>.</p>`
      + `<label class="d-field"><span class="d-lab">The 6-digit code</span><input id="ig-ecode" inputmode="numeric" autocomplete="one-time-code" maxlength="12" enterkeyhint="go" placeholder="6-digit code"></label>`
      + `<button class="d-btn" id="ig-ego" type="button">Confirm</button>`
    : `<h1 class="d-big">Add your email.</h1><p class="d-small d-sub">The one you joined the waitlist with. We'll send it a code.</p>`
      + `<label class="d-field"><span class="d-lab">Your email</span><input id="ig-email" type="email" inputmode="email" autocomplete="email" value="${esc(email)}" enterkeyhint="go" placeholder="you@example.com"></label>`
      + `<button class="d-btn" id="ig-ego" type="button">Send code</button>`)
    + `<p class="d-msg" role="alert">${esc(msg)}</p><p class="d-link"><a id="ig-eback" href="#">Back</a></p>`;
  showPage(igShell(inner));
  const go = document.getElementById("ig-ego"), inp = document.getElementById(step === "code" ? "ig-ecode" : "ig-email");
  if (inp) { inp.focus(); inp.onkeydown = (k) => { if (k.key === "Enter") go?.click(); }; }
  document.getElementById("ig-eback").onclick = (e) => { e.preventDefault(); drawGate(); };
  go.onclick = async () => {
    go.disabled = true; go.textContent = step === "code" ? "Checking…" : "Sending…";
    if (step !== "code") {
      const em = val("ig-email").toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(em)) return drawGateEmail("email", em, "Check your email address and try again.");
      try { await Auth.call("user", { email: em }, { method: "PUT", token: await Auth.token() }); return drawGateEmail("code", em); }
      catch (x) { return drawGateEmail("email", em, /already|exists|in use/i.test(x?.message || "") ? "That email is already on another account. Sign in with it instead." : (x?.message || "That didn't work. Try again.")); }
    }
    const code = val("ig-ecode").replace(/\s+/g, "");
    if (!/^\d{6}$/.test(code)) return drawGateEmail("code", email, "Type the 6-digit code.");
    try { const j = await Auth.call("verify", { type: "email_change", email, token: code }); if (j?.access_token) Auth.save(j); }
    catch { return drawGateEmail("code", email, "That code didn't work. It may be mistyped or too old."); }
    gateSeen.who = undefined;
    if (await admittedNow()) { toast("You're in."); return route(); }
    drawGate("Your email is added. You're not in yet: we'll email you when you are.");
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
    if (path === "/people") return Auth.session() ? await (await import("./views/people.js?v=20261218su16")).viewPeople() : await viewSignIn({ ...q, next: "#/people" });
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
    showPage(`<div class="gate"><h1 class="display">Page not found</h1><p><a class="btn" href="#/">Home</a></p></div>`);
  } catch (e) {
    if (e.code === "not_signed_in") {
      if (Auth.session()) { Auth.save(null); return route(); } // the session ran out
      return viewSignIn({ next: location.hash || "#/" });      // the server only lets signed-in people see this
    }
    showPage(`<div class="msg err">${esc(friendly(e))}</div><a class="btn" href="#/">Back to Home</a>`);
    console.error(e);
  }
}
export function confirmDialog({ title, body, ok = "OK", cancel = "Cancel" }) {
  const d = document.getElementById("dlg");
  return new Promise((resolve) => {
    d.innerHTML = `<h2>${esc(title)}</h2><div>${body}</div><div class="actions"><button class="btn grey" value="no">${esc(cancel)}</button><button class="btn" value="yes">${esc(ok)}</button></div>`;
    d.querySelectorAll("button").forEach((b) => (b.onclick = () => { d.close(); resolve(b.value === "yes"); }));
    d.oncancel = () => resolve(false);
    d.showModal();
  });
}
export const dayLabel = (d, tz) => `${d === todayAt(tz) ? "Today" : fmtDate(d, { weekday: "short" })}<b>${fmtDate(d, { day: "numeric", month: "short" })}</b>`;
export function toast(text) {
  let t = document.getElementById("toast");
  if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
  t.textContent = text; t.classList.add("on"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("on"), String(text).length > 90 ? 7000 : 3500);   // long messages stay longer
}
export const MEALS = ["breakfast", "lunch", "dinner"];
export const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/* ───────────────────────────── shared with biz.js (the restaurant pages) ───────────────────────────── */
window.EB = { CFG, Auth, ApiError, rpc, esc, ic, money, fmtStamp, showPage, plainPage, toast, go, navigate, setTitle, friendly,
  store, sstore, viewSignIn, isDesk, time12, setCleanup: (fn) => { view.cleanup = fn; } };

/* ───────────────────────────── start ───────────────────────────── */
window.addEventListener("hashchange", route);
refreshTestBar();
const firstRoute = route();
// The site shell (book/shell.js): top bar, drawer, footer. The footer's cities wait for the first screen and reuse its cached
// `cities` call (loadCities), so the shell adds no server call to the ones the screen makes.
renderShell({ active: "find", rpc: (fn, params) => (fn === "cities" ? firstRoute.catch(() => {}).then(() => loadCities()) : rpc(fn, params)) });
