// Early Bird web booking. A static single-page app: no build step, no framework, no secrets.
// It calls the same `api.*` database functions and the same `pay` Edge Function as the iPhone app
// (see ~/earlybird/backend/API.md), so prices, fees, holds, cancellation credit and codes are decided by the server.
// Look and wording follow the app (EarlyBird/Theme/Theme.swift, BookingSheet.swift).
// Everything except the sign-in screen needs a signed-in diner: a signed-out visitor only ever sees "Sign in to book".
const CFG = window.EB_CONFIG;
const APP = document.getElementById("app");

/* ───────────────────────────── helpers ───────────────────────────── */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = (cents) => (Number(cents || 0) / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
const m0 = (cents) => (cents % 100 === 0 ? `$${cents / 100}` : money(cents)); // "$24", "$2.50" like the app
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private mode */ } },
};
const sstore = {
  get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch { /* ignore */ } },
};
function loadDeviceId() {
  let id = store.get("eb.web.device");
  if (!id) { id = (crypto.randomUUID ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () => ((Math.random() * 16) | 0).toString(16))).toLowerCase(); store.set("eb.web.device", id); }
  return id;
}
let deviceId = loadDeviceId();
const CREDIT = CFG.creditName || "Early Bird credit";

const time12 = (t) => { // "17:30" → "5:30PM" (the app's style)
  const [h, m] = String(t).split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")}${h < 12 ? "AM" : "PM"}`;
};
const dateObj = (d) => new Date(d + "T12:00:00Z");
const fmtDate = (d, o) => dateObj(d).toLocaleDateString("en-GB", { timeZone: "UTC", ...o });
const fmtLong = (d) => fmtDate(d, { weekday: "long", day: "numeric", month: "long", year: "numeric" }).replace(/,/g, "");
const todayAt = (tz) => new Intl.DateTimeFormat("en-CA", { timeZone: tz || "America/New_York" }).format(new Date());
const fmtStamp = (iso) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const cuisineText = (v) => (v.cuisines || []).slice(0, 3).join(", ");
const slugify = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const val = (id) => (document.getElementById(id)?.value || "").trim();
// Verified restaurant details fix public display and block impossible slot times.
// The availability API remains the source for every other restaurant's slots.
function venueDisplay(v) {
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
function openHours(hours) {
  return (hours || []).filter((h) => h && h.o && h.c && h.o !== h.c);
}
function slotFitsVerifiedHours(v, date, time) {
  if (String(v.slug || "").toLowerCase() !== "crudoenudo") return true;
  const close = new Date(`${date}T12:00:00Z`).getUTCDay() >= 4 ? "21:30" : "21:00";
  return String(time) >= "12:00" && String(time) < close;
}

const ICONS = {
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
const ic = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ""}</svg>`;

// The card photo: the server's mosaic puts the best venue shot first (an exterior or view of quality 3+, labelled by the
// photo-label read), else the best food (0250), the same order the app uses. Older fields are the fallback.
const cardPhoto = (v) => (v && ((v.mosaic || []).find((m) => m && m.url)?.url || v.photo || (v.dish_photos || [])[0])) || "";
const ERR = {
  sold_out: "That table was just taken. Please pick another time.",
  slot_in_past: "That time is too soon to book. Please pick a later one.",
  slot_not_offered: "That time isn't available. Please pick another.",
  too_far_ahead: "That date is too far ahead. Please pick an earlier day.",
  party_too_big: "That's more diners than this time allows.",
  invalid_diners: "Please choose how many are dining.",
  deal_not_found: "This restaurant isn't taking bookings right now.",
  option_not_offered: "That option isn't offered here.",
  hold_expired: "Your table hold ran out. Please choose a time again.",
  payment_in_progress: "A payment has already started for this table.",
  payment_required: "A payment is needed to confirm this booking.",
  credit_changed: `Your ${CREDIT} changed. Please start the booking again.`,
  not_cancellable: "This booking can't be cancelled any more.",
  not_signed_in: "Please sign in to continue.",
  not_found: "We couldn't find that booking.",
  code_busy: "Please try again in a moment.",
  payments_not_configured: "Card payments aren't switched on yet. Please try again later.",
  config_unavailable: "Payments are temporarily unavailable. Please try again.",
  terms_required: "To book, please agree to the updated Terms first.",
  not_yet_bookable: "This restaurant has no active deals right now. Tap Notify me and we'll tell you in the app when it has one.",
};
class ApiError extends Error { constructor(code, message, status) { super(message || code); this.code = code; this.status = status; } }
const friendly = (e) => (e?.code === "overlapping_booking" && e.details) || ERR[e?.code] || (e?.code && !/^http_|^\d+$|^PGRST|^\d{5}$/.test(e.code) && /\s/.test(e.message) ? e.message : null) || "Something went wrong. Please try again.";

/* ───────────────────────────── auth (Supabase Auth, same as the app) ───────────────────────────── */
const SKEY = "eb.web.session";
const Auth = {
  session() {
    try {
      const s = JSON.parse(store.get(SKEY) || "null");
      return s && s.url === CFG.url ? s : null;
    } catch { return null; }
  },
  save(s) { store.set(SKEY, s ? JSON.stringify({ ...s, url: CFG.url }) : null); },
  // Stay signed in (owner, 21 Nov: "have cookies so they stay signed in"): the session lives in this browser's local storage
  // until the diner signs out. The short-lived access token is renewed quietly with the refresh token whenever it is near
  // its end; one tab renews at a time (Web Locks) and every tab re-reads the stored session, so two tabs never spend the
  // same refresh token. The sign-in screen only shows once Supabase has refused the refresh token itself.
  async token() {
    const s = this.session();
    if (!s) return null;
    if (s.expires_at * 1000 - Date.now() > 60000) return s.access_token;
    if (!this._renewing) {
      const renew = () => this._renew().finally(() => { this._renewing = null; });
      this._renewing = navigator.locks?.request ? navigator.locks.request("eb.web.renew", renew) : renew();
    }
    return this._renewing;
  },
  async _renew() {
    const s = this.session(); // re-read: another tab may have renewed it while this one waited for the lock
    if (!s) return null;
    if (s.expires_at * 1000 - Date.now() > 60000) return s.access_token;
    try {
      const n = await this.call("token?grant_type=refresh_token", { refresh_token: s.refresh_token });
      this.save(n);
      return n.access_token;
    } catch (e) {
      if (!e.status || e.status >= 500 || e.status === 429) return s.access_token; // offline or busy: keep the session, try later
      if (this.session()?.refresh_token === s.refresh_token) this.save(null); // refused for good: signed out
      return this.session()?.access_token || null;
    }
  },
  async call(path, body, { method = "POST", token } = {}) {
    const res = await fetch(`${CFG.url}/auth/v1/${path}`, {
      method, headers: { "Content-Type": "application/json", apikey: CFG.key, ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body),
    }).catch(() => { throw new ApiError("offline", "No connection. Check your internet and try again."); });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(j.error_code || j.error || "auth_failed", authMessage(j, res.status), res.status);
    return j;
  },
  // Phone sign-in: same two calls as the app (Auth.swift): text a code, then check it. The account is made the first time.
  async sendPhoneCode(phone) { await this.call("otp", { phone, create_user: true, channel: "sms" }); funnel("code_sent"); },
  async verifyPhoneCode(phone, code) { const j = await this.call("verify", { type: "sms", phone, token: code }); if (!j.access_token) throw new ApiError("otp_expired", "That code is wrong or has expired."); this.save(j); funnel("code_ok", null, { method: "phone" }); return j; },
  // The signed-in user's own sign-in details (email, phone, a pending new email).
  async user() { const t = await this.token(); if (!t) return null; const res = await fetch(`${CFG.url}/auth/v1/user`, { headers: { apikey: CFG.key, Authorization: `Bearer ${t}` } }); return res.ok ? res.json() : null; },
  // Add the other sign-in method to this account (Supabase Auth "update user"): the account stays the same person.
  async addEmail(email, password) { return this.call("user" + redirectQuery(), { email: email.toLowerCase(), password }, { method: "PUT", token: await this.token() }); },
  async addPhone(phone) { return this.call("user", { phone }, { method: "PUT", token: await this.token() }); },
  async confirmPhoneChange(phone, code) { const j = await this.call("verify", { type: "phone_change", phone, token: code }); if (j.access_token) this.save(j); return j; },
  async signIn(email, password) { const j = await this.call("token?grant_type=password", { email: email.toLowerCase(), password }); this.save(j); funnel("email_login", null, { method: "email" }); return j; },
  async signUp(email, password, first, last) {
    const j = await this.call("signup" + redirectQuery(), { email: email.toLowerCase(), password, data: { first_name: first, last_name: last } });
    if (!j.access_token) throw new ApiError("confirm_email", "Check your email to confirm your account, then sign in.");
    this.save(j);
    return j;
  },
  async reset(email) { await this.call("recover" + redirectQuery(), { email: email.toLowerCase() }); },
  // Sign out leaves nothing of this diner in the browser: the session, any half-finished payment and the device id
  // (a new one is made on the next booking) are removed, and the refresh token is revoked on the server.
  async signOut() {
    const s = this.session();
    this.save(null);
    sstore.set("eb.web.pending", null);
    store.set("eb.web.device", null); deviceId = loadDeviceId();
    store.set("eb.web.invite", null);
    if (s) fetch(`${CFG.url}/auth/v1/logout`, { method: "POST", headers: { apikey: CFG.key, Authorization: `Bearer ${s.access_token}` } }).catch(() => {});
  },
};
// Other tabs: signing in or out in one tab updates the others; a renewed token alone changes nothing on screen.
addEventListener("storage", (e) => {
  if (e.key !== SKEY && e.key !== null) return;
  const who = (v) => { try { return JSON.parse(v || "null")?.user?.id || null; } catch { return null; } };
  if (e.key === null || who(e.oldValue) !== who(e.newValue)) route();
});
// Coming back to a tab: renew the session quietly so the next tap doesn't wait on it.
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && Auth.session()) Auth.token(); });
const redirectQuery = () => (CFG.env === "production" ? `?redirect_to=${encodeURIComponent(CFG.siteUrl + "/reset-password.html")}` : "");
function authMessage(j, status) {
  const code = j.error_code || j.error || "";
  const m = String(j.msg || j.error_description || j.message || "").toLowerCase();
  if (code === "invalid_credentials" || m.includes("invalid login")) return "That email and password don't match.";
  if (code === "user_already_exists" || code === "email_exists" || m.includes("already registered")) return "There's already an account with this email. Sign in instead.";
  if (code === "weak_password") return "Choose a longer password (8+ characters).";
  if (code === "same_password") return "Choose a different password.";
  if (code === "otp_expired" || m.includes("expired or is invalid")) return "That code is wrong or has expired.";
  if (code === "phone_provider_disabled" || code === "sms_send_failed" || m.includes("unsupported phone")) return "Couldn't send a text right now. Use email instead.";
  if (code === "phone_exists") return "That number already belongs to another Early Bird account.";
  if (code === "validation_failed" && m.includes("phone")) return "Check your phone number and try again.";
  if (code.startsWith("over_") || status === 429 || m.includes("rate limit") || m.includes("security purposes")) return "Too many tries. Wait a minute and try again.";
  if (code === "validation_failed" || m.includes("valid email")) return "Check your email address and try again.";
  return j.msg || j.error_description || j.message || `Something went wrong (${status}).`;
}

/* ───────────────────────────── API (always with the diner's token) ───────────────────────────── */
// The booking funnel (0316): one step per screen a person reaches (restaurant page, time picked, sign-in shown, code
// sent / accepted, email sign-in, details, pay), with one random id for this visit so signed-out and signed-in steps join
// up. The server adds hold and booked itself, and the visit's ?src= tag. Fire and forget: it never holds anything up.
const FUNNEL_SESSION = (() => { try { let s = sessionStorage.getItem("eb.web.fsess"); if (!s) { s = Math.random().toString(36).slice(2, 12) + Date.now().toString(36); sessionStorage.setItem("eb.web.fsess", s); } return s; } catch { return null; } })();
function funnel(step, venue = null, props = {}) {
  try { rpc("funnel", { p_device: deviceId, p_step: step, p_venue: venue || null, p_props: { ...(FUNNEL_SESSION ? { session: FUNNEL_SESSION } : {}), ...props } }).catch(() => {}); } catch { /* never mind */ }
}
async function rpc(fn, params = {}) {
  const token = await Auth.token(); // visitors (not signed in) browse with the publishable key
  const res = await fetch(`${CFG.url}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: CFG.key, Authorization: `Bearer ${token || CFG.key}`, "Content-Type": "application/json", "Content-Profile": "api", "Accept-Profile": "api" },
    body: JSON.stringify(params),
  }).catch(() => { throw new ApiError("offline", "No connection. Check your internet and try again."); });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    const code = String(j.message || "").split(":")[0].trim();
    if (res.status === 401 || (res.status === 403 && j.code === "42501")) throw new ApiError("not_signed_in", "Please sign in to continue.", res.status);
    const err = new ApiError(code || `http_${res.status}`, j.message, res.status);
    err.details = j.details || null; err.hint = j.hint || null;   // e.g. overlapping_booking: details = the line to show, hint = the other booking (0220)
    throw err;
  }
  return res.status === 204 ? null : res.json();
}
async function pay(action, body = {}) {
  const token = await Auth.token();
  const res = await fetch(CFG.payUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: CFG.key, Authorization: `Bearer ${token || CFG.key}` },
    body: JSON.stringify({ action, ...body }),
  }).catch(() => { throw new ApiError("offline", "No connection. Check your internet and try again."); });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(j.error || `http_${res.status}`, j.error, res.status);
  return j;
}

/* ───────────────────────────── shared state and chrome ───────────────────────────── */
const S = { config: null, cities: null, city: null };
async function loadConfig() { if (!S.config) S.config = await rpc("config"); return S.config; }
async function loadCities() {
  if (!S.cities) {
    S.cities = await rpc("cities");
    const saved = store.get("eb.web.city");
    // No guessed city (owner, 21 Nov: "the website auto goes to nyc but i need it to be asking for location or select where
    // you are looking for"): the saved choice, else none, and Home asks.
    S.city = S.cities.find((c) => c.slug === saved) || null;
  }
  return S.cities;
}
const setCity = (c) => {
  S.city = c || null; store.set("eb.web.city", c ? c.slug : null);
  const sel = document.getElementById("hcity"); // the desktop header box, drawn before the page knew the city
  if (sel && c) { [...sel.options].forEach((o) => { if (!o.value) o.remove(); }); sel.value = c.slug; }
};
const kmBetween = (a, b, c, d) => { const r = (x) => (x * Math.PI) / 180, h = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
const nearestCity = (lat, lng) => (S.cities || []).reduce((best, c) => (!best || kmBetween(lat, lng, c.lat, c.lng) < kmBetween(lat, lng, best.lat, best.lng) ? c : best), null);
// One blurred photo per city behind the header (img/areas/CREDITS.md has each photo's source, author and licence).
const AREA_PHOTOS = { "new-york": { by: "Kidfly182", lic: "CC0" }, "los-angeles": { by: "Michael Chusid", lic: "CC0" } };
const areaPhoto = (c) => (c && AREA_PHOTOS[c.slug] ? { url: `../img/areas/${c.slug}.jpg`, ...AREA_PHOTOS[c.slug] } : null);
const heroAttrs = (c) => { const p = areaPhoto(c); return p ? ` hasphoto" style="--areaimg:url('${p.url}')` : ""; };
const photoCredit = (c) => { const p = areaPhoto(c); return p ? `<a class="photocredit" href="../img/areas/CREDITS.md" target="_blank" rel="noopener">Photo: ${esc(p.by)}, ${esc(p.lic)}</a>` : ""; };
// The offer, for both audiences, in a few words (no fee basis: the diner sees the actual fee when booking).
const offerHtml = () => `<ul class="offer">
  <li>${ic("fork")}<span><b>Diners</b> 50% off the food bill, with a small booking fee per diner.</span></li>
  <li>${ic("store")}<span><b>Restaurants</b> Listing is free. <a href="#/biz">List your restaurant</a></span></li></ul>`;
async function refreshTestBar() {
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
function drawTabs(path) {
  const el = document.getElementById("tabs");
  const signedIn = !!Auth.session();
  el.hidden = path === "/book" || path === "/signin" || path.startsWith("/r/") || path.startsWith("/biz"); // booking and restaurant-owner setup are focused flows: no diner tab bar
  const on = path === "/" || path.startsWith("/r/") || path === "/book" ? "home" : path.startsWith("/booking") ? "bookings" : path === "/account" ? "account" : "";
  const tab = (k, href, icon, label) => `<a href="${href}" class="${on === k ? "on" : ""}" ${on === k ? 'aria-current="page"' : ""}>${ic(icon)}${label}</a>`;
  el.innerHTML = tab("home", "#/", "home", "Home") + tab("bookings", "#/bookings", "cal", "Bookings") + (signedIn ? tab("account", "#/account", "person", "Profile") : tab("account", "#/signin", "person", "Sign in"));
}
// Desktop (1024 px and wider) follows the First Table-style website layout (FIRST_TABLE_WEB_FLOW.md): a white header with
// search and city, a navy footer, wide pages. Phones keep the app-style layout and the floating tab bar.
// Phones get the app's own screens (owner, 21 Nov: "the ui needs to feel exact same"): no logo header, the app's floating
// Home / Bookings / Profile pill bar, the app's restaurant page and booking sheet. Desktop (1024 px+) keeps the wide
// website layout with the app's pill-style nav buttons.
const DESK_MQ = matchMedia("(min-width: 1024px)");
const isDesk = () => DESK_MQ.matches;
DESK_MQ.addEventListener?.("change", () => route());
// Terms update notice (owner, 22 Nov 2026: deal rules, restaurant charges, arbitration). Shown on every page until the
// visitor closes it, for the 30 days in which existing users can still opt out under the update clause (terms §16).
// 23 Nov 2026: a new key, so people who closed the 22 Nov notice see the 15-minute change once
const TERMS_NOTICE = { key: "eb.terms.2026-11-23.seen", until: Date.parse("2026-12-24T00:00:00-08:00") };
function termsNotice() {
  let seen = false; try { seen = !!localStorage.getItem(TERMS_NOTICE.key); } catch { /* private mode: show it */ }
  const old = document.getElementById("tnote");
  if (seen || Date.now() > TERMS_NOTICE.until) { old?.remove(); return; }
  if (old) return;
  const el = document.createElement("div"); el.id = "tnote"; el.className = "tnote"; el.setAttribute("role", "status");
  el.innerHTML = `${ic("info")}<span><b>We've updated our terms</b> · more than 15 minutes late and the deal is void, plus deal rules and arbitration. <a href="../terms.html#16-changes-to-early-bird-and-to-these-terms" target="_blank" rel="noopener">Read the changes</a>. You can opt out of arbitration within 30 days at <a href="mailto:${SUPPORT}?subject=Arbitration%20opt-out">${SUPPORT}</a>.</span><button type="button" aria-label="Close">${ic("x")}</button>`;
  el.querySelector("button").addEventListener("click", () => { try { localStorage.setItem(TERMS_NOTICE.key, "1"); } catch { /* ignore */ } el.remove(); });
  APP.parentNode.insertBefore(el, APP);
}

async function drawChrome(path) {
  const desk = isDesk(), signedIn = !!Auth.session(), minimal = path === "/book", owner = isOwnerFlow();
  document.body.classList.toggle("desk", desk);
  const head = document.getElementById("dhead"), foot = document.getElementById("dfoot");
  head.hidden = foot.hidden = !desk;
  if (!desk) return;
  if (owner) { head.innerHTML = foot.innerHTML = ""; head.hidden = foot.hidden = true; return; }
  const legal = `<div class="df-legal"><a href="../legal.html">Legal</a><a href="../privacy.html">Privacy</a><a href="../support.html">Support</a><span>© 2026 Ngassa Holdings LLC, doing business as Early Bird</span></div>`;
  if (minimal) {
    head.innerHTML = ""; head.hidden = true; // the booking page is a sheet, like the app: no header
    foot.innerHTML = `<div class="df-in df-min">${legal}</div>`;
    return;
  }
  const on = (k) => ((k === "home" && (path === "/" || path.startsWith("/r/"))) || (k === "bookings" && path.startsWith("/booking")) || (k === "account" && path === "/account") ? ' class="on"' : "");
  const pill = (k, href, icon, label, cls = "") => `<a href="${href}" class="hpill ${cls}"${on(k)}>${ic(icon)}<span>${label}</span></a>`;
  head.innerHTML = `<div class="dh-in">
    <a class="dlogo" href="../?about" aria-label="Early Bird home"><img src="../img/bird-mark-gradient.png?v=20261122" alt="" width="29" height="24"><span>Early Bird</span></a>
    ${`<div class="hsearch" id="hsearch">${ic("search")}<input id="hs" type="search" placeholder="Search restaurants" autocomplete="off" aria-label="Search restaurants"><div id="hs-list" class="hs-list" role="listbox" hidden></div></div>
      <label class="hcity">${ic("pin")}<select id="hcity" aria-label="City"><option>City</option></select></label>`}
    <nav class="hnav" aria-label="Main">${pill("home", "#/", "home", "Home")}${pill("bookings", signedIn ? "#/bookings" : "#/signin", "cal", "Bookings")}${signedIn ? pill("account", "#/account", "person", "Profile") : pill("account", "#/signin", "person", "Sign in")}
      <a class="hpill ghost" href="../#how">${ic("help")}<span>How it works</span></a></nav></div>`;
  foot.innerHTML = `<div class="df-in"><div class="df-cols">
      <div><h3>Diners</h3><p>Book an early table and get 50% off the food bill. A small booking fee holds it.</p><a class="dbtn" href="#/">Find a table</a></div>
      <div><h3>Restaurants</h3><p>List your early tables on Early Bird for free and fill your quiet hours.</p><a class="dbtn ghost" href="#/biz">List your restaurant</a></div>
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
/* Restaurants that haven't joined yet (owner, 22 Nov 2026; terms §2 and §6): a plain notice where it matters, and the
   fee-back promise. is_partner comes from the backend (opted_in_at); until it's sent, every venue counts as not a partner. */
const SUPPORT = "support@eatearlybird.com";
const isPartner = (v) => v?.is_partner === true;
const npNote = (v) => (isPartner(v) ? "" : `<div class="npnote">${ic("info")}<span><b>Not an Early Bird partner yet</b> · If they don't honour 50% off, your fee comes back. <a href="../terms.html#6-the-discount-and-the-rules-for-it" target="_blank" rel="noopener">How it works</a></span></div>`);
const legalLinks = `<div class="legal"><a href="../legal.html">Legal</a><a href="../privacy.html">Privacy</a><a href="../support.html">Support</a></div>`;
const ownerBrand = `<a class="owner-brand" href="#/biz" aria-label="Early Bird for restaurants"><img src="../img/bird-mark-gradient.png?v=20261122" alt="" width="38" height="32"><span>Early Bird</span></a>`;
const isOwnerFlow = () => { const { path, q } = parseHash(); return path.startsWith("/biz") || (path === "/signin" && String(q.next || "").startsWith("#/biz")); };
const topbar = (right = "") => `<div class="wash"><div class="col"><div class="topbar${right ? "" : " empty"}">${right}</div></div></div>`;
const showPage = (inner, { wash = true, right = "", size = "" } = {}) => {
  if (isOwnerFlow()) { APP.innerHTML = `<div class="col ${size || ""} owner-shell">${ownerBrand}<div class="owner-content">${inner}</div>${legalLinks}</div>`; return; }
  if (isDesk()) { APP.innerHTML = `<div class="col ${size || (Auth.session() ? "" : "narrow")}">${inner}</div>`; return; }
  APP.innerHTML = (wash ? topbar(right) : "") + `<div class="col">${inner}${legalLinks}</div>`;
};
// A desktop page that brings its own full-width sections (hero, gallery): no wrapping column.
const showRaw = (html) => { APP.innerHTML = html; };
const plainPage = (inner) => showPage(inner, { wash: false });

/* ───────────────────────────── router ───────────────────────────── */
let view = { cleanup: null };
function parseHash() {
  const h = location.hash.replace(/^#/, "") || "/";
  const [path, qs] = h.split("?");
  return { path: path || "/", q: Object.fromEntries(new URLSearchParams(qs || "")) };
}
function go(path, q) {
  const qs = q && Object.keys(q).length ? "?" + new URLSearchParams(q).toString() : "";
  location.hash = "#" + path + qs;
}
const navigate = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };
const setTitle = (t) => { document.title = t ? `${t} | Early Bird` : "Early Bird: 50% off food at restaurants in Los Angeles and New York"; };
/* ───────────────────────────── invites and codes (0131_codes_and_referrals) ───────────────────────────── */
// A friend's invite link (https://eatearlybird.com/r/<code>, mapped by 404.html to #/invite/<code>) keeps the code in this
// browser through sign-up or sign-in, then redeems it once the diner is signed in; the stored code is then removed.
const IKEY = "eb.web.invite";
let claiming = null;
function claimInvite(quiet = false) {
  const code = store.get(IKEY);
  if (!code || claiming || !Auth.session()) return claiming;
  claiming = rpc("redeem_code", { p_code: code, p_device: deviceId })
    .then((r) => { store.set(IKEY, null); if (r?.message && !quiet) toast(r.message); return r; })
    .catch((e) => { if (e.code !== "offline") store.set(IKEY, null); return null; })
    .finally(() => { claiming = null; });
  return claiming;
}
async function viewInvite(raw) {
  setTitle("You're invited");
  const code = String(raw || "").trim();
  const p = await rpc("code_preview", { p_code: code }).catch(() => ({ valid: false }));
  const app = `<a class="btn grey" href="earlybird://r/${encodeURIComponent(code)}">Open in the Early Bird app</a><p class="small muted center">If you have the app on this phone.</p>`;
  if (!p?.valid) {
    store.set(IKEY, null);
    return plainPage(`<div class="gate"><h1 class="display">This invite link isn't valid</h1><p class="muted">Check the link with the friend who sent it. You can still find an early table at half price.</p></div>
      <div class="invite-actions"><a class="btn" href="#/">Find a table</a></div>`);
  }
  store.set(IKEY, p.code || code);
  const head = `<div class="gate"><div class="invite-bird">${ic("bird")}</div><h1 class="display">${esc(p.from_name || "A friend")} invited you</h1>
    <p class="invite-msg">${esc(p.message || (p.friend_fee_cap_cents ? `Your first booking fee is on us (up to ${money(p.friend_fee_cap_cents)})` : "Your first booking fee is on us"))}</p>
    <p class="muted">Book an early table and get 50% off the food bill.</p></div>`;
  if (Auth.session()) {
    plainPage(`${head}<p class="loading center">Adding it to your account…</p>`);
    const r = await claimInvite(true);
    const k = r?.ok ? "ok" : "err";
    return plainPage(`${head}${r?.message ? `<div class="msg ${k}" role="status">${esc(r.message)}</div>` : ""}<div class="invite-actions"><a class="btn" href="#/">Find a table</a>${app}</div>`);
  }
  plainPage(`${head}<div class="invite-actions"><a class="btn" href="#/signin?next=${encodeURIComponent("#/")}">Sign up to claim it</a><a class="btn pale" href="#/">Look around first</a>${app}</div>
    <p class="small muted center">It's added when you sign in or create your account on this browser. For new Early Bird accounts.</p>`);
}
async function route() {
  if (view.cleanup) { try { await view.cleanup(); } catch { /* ignore */ } view = { cleanup: null }; }
  const { path, q } = parseHash();
  document.body.classList.toggle("owner-flow", isOwnerFlow());
  window.scrollTo(0, 0);
  drawTabs(path);
  drawChrome(path);
  if (isOwnerFlow()) document.getElementById("tnote")?.remove(); else termsNotice();
  APP.innerHTML = '<div class="col"><p class="loading">Loading…</p></div>';
  try {
    // Visitors can browse, open restaurant pages and fill in the booking form without an account (owner, 22 Nov 2026:
    // sign-in at the highest intent). The booking form asks for sign-in on its last button; "My bookings" and Profile
    // still show the sign-in screen and open again after sign-in.
    if (path.startsWith("/invite/")) return await viewInvite(decodeURIComponent(path.slice(8)));
    // Restaurants listing themselves (eatearlybird.com/restaurants): its own module, loaded only when opened.
    if (path === "/biz" || path.startsWith("/biz/")) return await (await import("./biz.js" + new URL(import.meta.url).search)).default(path, q);
    if (Auth.session() && store.get(IKEY)) claimInvite();
    const guestReturn = (() => { try { const pd = JSON.parse(sstore.get("eb.web.pending") || "null"); return !!(pd && pd.guestToken && pd.id === new URLSearchParams(location.search).get("pay")); } catch { return false; } })();
    const needsAccount = path === "/account/ai" || path === "/bookings" || path.startsWith("/booking/") || path === "/account" || (new URLSearchParams(location.search).get("pay") && !guestReturn);
    if (!Auth.session() && (needsAccount || path === "/signin")) {
      const sq = new URLSearchParams(location.search);
      const next = sq.get("pay") ? "" : path === "/signin" ? q.next || "#/" : location.hash || "#/";
      return await viewSignIn({ ...q, next, mode: q.mode });
    }
    const sq = new URLSearchParams(location.search);
    if (sq.get("pay")) return await viewReturn(Object.fromEntries(sq)); // Stripe's redirect back (?pay=<booking id>)
    if (path === "/") return await viewHome(q);
    if (path.startsWith("/r/")) return await viewVenue(decodeURIComponent(path.slice(3)), q);
    if (path.startsWith("/post/")) return await viewPost(decodeURIComponent(path.slice(6)), q);
    if (path.startsWith("/posts/")) return await viewBio();
    if (path.startsWith("/a/")) return await viewArea(decodeURIComponent(path.slice(3)), q);
    if (path === "/book") return await viewCheckout(q);
    if (path === "/signin") return await viewSignIn(q);
    if (path === "/manage") return await viewGuestBooking(q);
    if (path === "/bookings") return await viewBookings();
    if (path.startsWith("/booking/")) return await viewBooking(path.slice(9), q);
    if (path === "/account") return await viewAccount();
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
function confirmDialog({ title, body, ok = "OK", cancel = "Cancel" }) {
  const d = document.getElementById("dlg");
  return new Promise((resolve) => {
    d.innerHTML = `<h2>${esc(title)}</h2><div>${body}</div><div class="actions"><button class="btn grey" value="no">${esc(cancel)}</button><button class="btn" value="yes">${esc(ok)}</button></div>`;
    d.querySelectorAll("button").forEach((b) => (b.onclick = () => { d.close(); resolve(b.value === "yes"); }));
    d.oncancel = () => resolve(false);
    d.showModal();
  });
}

/* ───────────────────────────── availability columns (results and restaurant page) ───────────────────────────── */
async function loadAvail(ids, meal, diners, from = null) {
  const out = {};
  const rows = await rpc("availability", { p_venues: ids, p_meal: meal, p_days: 8, p_diners: diners, ...(from ? { p_from: from } : {}) });
  rows.forEach((r) => (out[r.venue_id] = r));
  return out;
}
const dayLabel = (d, tz) => `${d === todayAt(tz) ? "Today" : fmtDate(d, { weekday: "short" })}<b>${fmtDate(d, { day: "numeric", month: "short" })}</b>`;
function checkoutHref(v, deal, date, time, meal, diners) {
  return `#/book?${new URLSearchParams({ v: v.slug, deal, date, time, meal, diners }).toString()}`;
}

/* ───────────────────────────── Home: search, quick search, results ───────────────────────────── */
const H = { q: "", near: null, cuisines: [], areas: [], prices: [], sort: "featured", date: "", map: false, meal: "dinner", diners: 2, disc: 0, rows: [], offset: 0, more: false, loading: false };
// Discount filter (owner, 22 Nov): "at least X% off". Every deal is 50% today; the other steps are ready for when restaurants offer them.
const DISCOUNTS = [[50, "50% off"], [40, "40% off or more"], [30, "30% off or more"], [20, "20% off or more"]];
const dealOff = (v) => Number(v.deal?.max_discount ?? v.deal?.discount ?? 0);
const discOk = (v) => !H.disc || dealOff(v) >= H.disc;
const SORTS = [["featured", "Featured first"], ["distance", "Nearest first"], ["highest_rated", "Highest rated"], ["new", "Newest"], ["alphabetical", "A to Z"]];
const list = (v) => String(v || "").split("|").filter(Boolean);
function homeParams(extra = {}) {
  const p = { city: S.city.slug, meal: H.meal, diners: H.diners, ...(H.q ? { q: H.q } : {}), ...(H.cuisines.length ? { c: H.cuisines.join("|") } : {}),
    ...(H.areas.length ? { a: H.areas.join("|") } : {}), ...(H.prices.length ? { p: H.prices.join("|") } : {}), ...(H.sort !== "featured" ? { sort: H.sort } : {}),
    ...(H.date ? { date: H.date } : {}), ...(H.disc ? { off: H.disc } : {}), ...(H.map ? { map: 1 } : {}), ...(H.near ? { near: `${H.near.lat},${H.near.lng}` } : {}), ...extra };
  Object.keys(p).forEach((k) => (p[k] === "" || p[k] == null) && delete p[k]);
  return p;
}
// "Near me": the browser's location (asked only when the button is pressed), rounded to about 100 m, kept in the address.
function useNearMe() {
  if (H.near) return go("/", homeParams({ near: "" }));
  if (!navigator.geolocation) return toast("Your browser can't share your location. Pick a city instead.");
  toast("Finding restaurants near you…");
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const lat = pos.coords.latitude, lng = pos.coords.longitude;
      loadCities().then(() => { if (!S.city || kmBetween(lat, lng, S.city.lat, S.city.lng) > 80) setCity(nearestCity(lat, lng)); go("/", homeParams({ near: `${lat.toFixed(3)},${lng.toFixed(3)}` })); });
    },
    () => toast("Location is off for this site. Allow it in your browser, or pick a city."),
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
}
function toast(text) {
  let t = document.getElementById("toast");
  if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
  t.textContent = text; t.classList.add("on"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("on"), 3500);
}
const distTxt = (v) => (H.near && v.distance_km != null ? `${(v.distance_km * 0.621).toFixed(v.distance_km < 16 ? 1 : 0)} mi` : "");
const nearChip = () => `<button class="pill near" type="button" id="nearme" aria-pressed="${!!H.near}">${ic("pin")}${H.near ? "Near me ✓" : "Near me"}</button>`;
// First visit, or no city chosen: ask where they're looking. "Use my location" asks the browser only when pressed;
// the cities (and their neighbourhoods) come from the backend.
function viewPickArea() {
  setTitle("Choose a city");
  const cities = (S.cities || []).filter((c) => (c.venues ?? 1) > 0);
  showPage(`<section class="pickhero"><h1 class="display">Where are you looking?</h1>
      <p class="muted">See restaurants with early tables near you, or pick a city.</p>
      <button class="btn" type="button" id="pick-near">${ic("locate")}Use my location</button></section>
    <div class="picklist" role="list">${cities.map((c) => `<a role="listitem" class="pickcity${heroAttrs(c)}" href="#/?city=${esc(c.slug)}"><b>${esc(c.name)}</b><span>${esc((c.areas || []).slice(0, 4).map((a) => a.name).join(" · "))}</span></a>`).join("")}</div>
    ${offerHtml()}`, { wash: false, size: "pick" });
  document.getElementById("pick-near").onclick = useNearMe;
}
async function viewHome(q) {
  setTitle("");
  await Promise.all([loadCities(), loadConfig()]);
  if (q.city) { const c = S.cities.find((x) => x.slug === q.city); if (c) setCity(c); }
  if (S.city) setTitle(`Restaurant deals in ${S.city.name}: 50% off food`);   // the title search shows (owner, 22 Nov 2026)
  const nm = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(q.near || ""); H.near = nm ? { lat: +nm[1], lng: +nm[2] } : null;
  if (!S.city && H.near) setCity(nearestCity(H.near.lat, H.near.lng));
  if (!S.city) return viewPickArea();
  H.q = q.q || ""; H.cuisines = list(q.c); H.areas = list(q.a); H.prices = list(q.p).map(Number).filter((n) => n >= 1 && n <= 4);
  H.sort = SORTS.some(([k]) => k === q.sort) ? q.sort : "featured"; H.date = /^\d{4}-\d{2}-\d{2}$/.test(q.date || "") ? q.date : ""; H.map = q.map === "1";
  H.disc = DISCOUNTS.some(([n]) => n === Number(q.off)) ? Number(q.off) : 0;
  H.meal = ["breakfast", "lunch", "dinner"].includes(q.meal) ? q.meal : H.meal;
  H.diners = Math.min(Math.max(Number(q.diners) || H.diners, 1), S.config.max_party || 12);
  if (isDesk()) return viewHomeDesk();
  H.cuisine = H.cuisines[0] || "";
  const params = () => ({ city: S.city.slug, meal: H.meal, diners: H.diners, ...(H.q ? { q: H.q } : {}), ...(H.cuisine ? { c: H.cuisine } : {}), ...(H.near ? { near: `${H.near.lat},${H.near.lng}` } : {}) });
  const maxD = Math.min(S.config.max_party || 12, 12);
  showPage(`
    <section class="mhero${heroAttrs(S.city)}"><div class="mtop"><label class="pinsel">${ic("pin")}<select id="f-city" aria-label="City">${S.cities.map((c) => `<option value="${esc(c.slug)}" ${c.slug === S.city.slug ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label><button class="iconbtn" type="button" id="focus-q" aria-label="Search">${ic("search")}</button></div>
      <h1 class="display">Ready to get <span class="gold">50% off</span> your food bill?</h1>${offerHtml()}${photoCredit(S.city)}</section>
    <form id="findform" role="search">
      <div class="searchbar">
        <label>${ic("fork")}<select id="f-meal" aria-label="Meal">${["breakfast", "lunch", "dinner"].map((m) => `<option value="${m}" ${m === H.meal ? "selected" : ""}>${m[0].toUpperCase() + m.slice(1)}</option>`).join("")}</select>
          <span class="sep">•</span><select id="f-diners" aria-label="Diners">${Array.from({ length: maxD }, (_, i) => i + 1).map((n) => `<option value="${n}" ${n === H.diners ? "selected" : ""}>${n} ${n === 1 ? "diner" : "diners"}</option>`).join("")}</select></label>
        <button type="submit" aria-label="Search">${ic("arrow")}</button>
      </div>
      <div class="textsearch">${ic("search")}<input id="f-q" type="search" placeholder="Search restaurants or cuisines" aria-label="Search" value="${esc(H.q)}" autocomplete="off"></div>
    </form>
    <div class="chiprow scrollx" id="chips" role="group" aria-label="Near me and cuisine" style="margin:4px 0 16px">${nearChip()}</div>
    <div class="sec"><h2 id="reshead">${H.cuisine ? esc(H.cuisine) + (H.near ? " near you" : " in " + esc(S.city.name)) : H.near ? "Near you" : "Most popular in " + esc(H.areas.length === 1 ? H.areas[0] : S.city.name)}</h2></div>
    <div id="grid"></div>
    <div style="margin-top:8px"><button class="btn pale" id="more" hidden>Show more</button></div>
    <div class="card help" style="margin-top:18px"><div>${ic("help")}</div><div><div class="title">How do I get 50% off?</div><div class="muted">See how Early Bird works</div><a class="learn" href="../#how">Learn more</a></div></div>`,
  { wash: false });
  document.getElementById("focus-q").onclick = () => { const i = document.getElementById("f-q"); i.scrollIntoView({ block: "center", behavior: "smooth" }); i.focus({ preventScroll: true }); };
  document.getElementById("findform").onsubmit = (e) => { e.preventDefault(); H.q = val("f-q"); go("/", { ...params(), meal: val("f-meal"), diners: val("f-diners"), ...(val("f-q") ? { q: val("f-q") } : { q: "" }) }); };
  document.getElementById("f-city").onchange = (e) => { const { near, ...rest } = params(); go("/", { ...rest, city: e.target.value }); };
  document.getElementById("f-meal").onchange = (e) => go("/", { ...params(), meal: e.target.value });
  document.getElementById("f-diners").onchange = (e) => go("/", { ...params(), diners: e.target.value });
  document.getElementById("more").onclick = () => loadResults(true);
  document.getElementById("nearme").onclick = useNearMe;
  const chipsP = rpc("cuisines", { p_lat: S.city.lat, p_lng: S.city.lng, p_radius_km: S.city.radius_km || 25 }).catch(() => []);
  await loadResults(false);
  chipsP.then((cs) => {
    const el = document.getElementById("chips");
    if (!el) return;
    let names = cs.map((c) => c.name);
    if (!names.length) names = [...new Set(H.rows.flatMap((r) => r.cuisines || []))].sort(); // no cuisine list yet: use what the results show
    if (H.cuisine && !names.includes(H.cuisine)) names.unshift(H.cuisine);
    el.innerHTML = nearChip() + names.slice(0, 14).map((n) => `<button class="pill" type="button" aria-pressed="${n === H.cuisine}" data-c="${esc(n)}">${esc(n)}</button>`).join("");
    document.getElementById("nearme").onclick = useNearMe;
    el.onclick = (e) => {
      const b = e.target.closest("[data-c]"); if (!b) return;
      const p = params(); if (b.dataset.c === H.cuisine) delete p.c; else p.c = b.dataset.c;
      go("/", p);
    };
  }).catch(() => {});
}
async function loadResults(append) {
  const grid = document.getElementById("grid");
  if (!grid || (append && (H.loading || !H.more))) return;
  H.loading = true;
  const seq = append ? H.seq : (H.seq = (H.seq || 0) + 1); // a newer search wins over an older one still loading
  if (!append) { H.rows = []; H.offset = 0; grid.innerHTML = '<p class="loading">Finding tables…</p>'; }
  try {
    const rows = await rpc("search_venues", {
      p_query: H.q || null, p_lat: H.near ? H.near.lat : S.city.lat, p_lng: H.near ? H.near.lng : S.city.lng, p_radius_km: H.near ? 15 : S.city.radius_km || 25,
      p_cuisines: H.cuisines.length ? H.cuisines : null, p_areas: H.areas.length ? H.areas : null, p_price: H.prices.length ? H.prices : null,
      p_limit: 24, p_offset: H.offset, p_sort: H.near && H.sort === "featured" ? "distance" : H.sort || "featured",
    });
    const avail = rows.length ? await loadAvail(rows.map((r) => r.id), H.meal, H.diners, H.date || null).catch(() => ({})) : {};
    if (!document.getElementById("grid") || seq !== H.seq) return;
    rows.forEach((r) => (r._avail = avail[r.id]));
    H.rows = H.rows.concat(rows);
    H.offset += rows.length;
    H.more = rows.length === 24;
    const desk = isDesk();
    const shown = H.rows.filter(discOk);
    grid.innerHTML = shown.length ? shown.map(desk ? resultHtmlDesk : resultHtml).join("")
      : H.near ? `<div class="card center"><b>No Early Bird restaurants near you yet.</b><p class="muted" style="margin:6px 0 12px">We're in ${esc(S.cities.map((c) => c.name).join(" and "))} for now.</p><a class="btn pale" href="#/?${new URLSearchParams(homeParams({ near: "" }))}">Show all of ${esc(S.city.name)}</a></div>`
      : `<div class="card center muted">No restaurants found${H.q ? ` for “${esc(H.q)}”` : ""}. Try fewer filters, another search or another city.</div>`;
    const more = document.getElementById("more"); if (more) more.hidden = !H.more;
    const cnt = document.getElementById("count"); if (cnt) cnt.textContent = shown.length ? `${shown.length}${H.more ? "+" : ""} restaurant${shown.length === 1 && !H.more ? "" : "s"}` : "";
    if (H.map) drawMap();
  } finally { H.loading = false; }
}
function thumbHtml(v) {
  const img = cardPhoto(v);
  return `<div class="thumb">${esc((v.name || "?").charAt(0))}${img ? `<img src="${esc(img)}" alt="" loading="lazy" onerror="this.remove()">` : ""}</div>`;
}
/* Preview listings (backend 0263, 23 Nov 2026): a listed restaurant that hasn't joined Early Bird (not a partner on the
   current terms, or still on a demo deal) is a preview. Guests see it with its photos, menu and deal, but no times and no
   Book; instead a Notify me (api.notify_when_bookable, signed in) so the app tells them when it takes bookings. Testers
   get can_book true and book it as a test booking. Wording (owner, 23 Nov 2026): "No active deals right now" and "Get
   notified when <name> has a deal", with no discount shown, because the restaurant hasn't agreed to a deal (see the
   Restaurant Terms notes on unclaimed listings). */
const isPreview = (v) => !!(v && v.preview && v.can_book === false);
// Quiet on purpose (owner, 23 Nov 2026: "make the no active less pronounced"): one small grey line with a Notify me link.
const notifyBtn = (v) => `<button type="button" class="pvlink" data-notify="${esc(v.id)}" aria-pressed="${!!v.notify_subscribed}" title="Get notified when ${esc(v.name || "this restaurant")} has a deal">${ic("bell")}<span>${v.notify_subscribed ? "We'll tell you" : "Notify me"}</span></button>`;
const previewHtml = (v) => `<p class="pvline"><span>No active deals right now</span><span aria-hidden="true">·</span>${notifyBtn(v)}</p>`;
// The list card's photo for a restaurant with no deal: its best food shot (mosaic food first, 0250), like the app's
// cards, with the grey line under the name (owner's pick, 23 Nov 2026: no tag on the photo).
// Food photos with their dish (0292: mosaic food tiles carry dish_name + price_minor, dish_photo_items lines up with
// dish_photos): [{url, name, price}], mosaic first, no repeats. The price is the menu's full price, never a deal price.
const foodShots = (v) => {
  const out = [], seen = new Set(), add = (url, it) => { if (!url || seen.has(url) || !/^https:\/\//.test(url)) return; seen.add(url); out.push({ url, name: String(it?.dish_name || "").replace(/\*+/g, "").trim() || null, price: it?.dish_name && it.price_minor > 0 && (it.currency || "USD") === "USD" ? it.price_minor : null }); };
  (v.mosaic || []).forEach((m) => { if (m && m.kind === "food") add(m.url, m); });
  (v.dish_photos || []).forEach((u, i) => add(u, (v.dish_photo_items || [])[i]));
  return out;
};
// "Spicy Rigatoni · $24" (owner, 23 Nov 2026: "where is the name of the item and price?"); nothing when the dish is unknown.
const dishCap = (f, cls) => (f && f.name ? `<span class="${cls}"><span>${esc(f.name)}</span>${f.price ? `<b>${m0(f.price)}</b>` : ""}</span>` : "");
// List card for a restaurant with no deal (owner, 23 Nov 2026: "the place photos then items also as secondaries"): the
// place's own photo first (the mosaic's best venue shot, as the app), then its dishes as a row of small photos with name
// and price. With no place photo, the first dish takes the big slot (captioned on the photo).
const placePhoto = (v) => (v.mosaic || []).find((m) => m && m.url && m.kind !== "food")?.url || v.photo || "";
const pvHero = (v) => { const p = placePhoto(v); if (p) return { url: p }; return foodShots(v)[0] || (cardPhoto(v) ? { url: cardPhoto(v) } : null); };
const foodPhoto = (v) => pvHero(v)?.url || "";
const pvPhoto = (v) => { const h = pvHero(v); return h ? `<img src="${esc(h.url)}" alt="" loading="lazy" onerror="this.remove()">${dishCap(h.name ? h : null, "dcap")}` : ""; };
const pvFoods = (v, n) => { const h = pvHero(v)?.url, f = foodShots(v).filter((x) => x.url !== h).slice(0, n);
  return f.length ? `<div class="pvfoods">${f.map((x) => `<figure class="fdish"><img src="${esc(x.url)}" alt="${esc(x.name || "")}" loading="lazy" onerror="this.parentNode.remove()">${dishCap(x, "fcap")}</figure>`).join("")}</div>` : ""; };
document.addEventListener("click", async (e) => {
  const b = e.target.closest && e.target.closest("[data-notify]"); if (!b) return;
  e.preventDefault(); e.stopPropagation();
  if (!Auth.session()) return navigate(`#/signin?next=${encodeURIComponent(location.hash || "#/")}`);
  const on = b.getAttribute("aria-pressed") !== "true";
  b.disabled = true;
  try {
    const r = await rpc("notify_when_bookable", { p_venue: b.dataset.notify, p_on: on });
    if (r?.bookable) { toast("Good news: you can book this restaurant now."); return route(); }
    const now = !!r?.notify_subscribed;
    document.querySelectorAll(`[data-notify="${CSS.escape(b.dataset.notify)}"]`).forEach((x) => { x.setAttribute("aria-pressed", String(now)); x.querySelector("span").textContent = now ? "We'll tell you" : "Notify me"; });
    toast(now ? "We'll tell you in the app when it has a deal." : "Notifications off for this restaurant.");
  } catch (err) { toast(friendly(err)); } finally { b.disabled = false; }
});
function resultHtml(v) {
  v = venueDisplay(v);   // the same verified corrections as the venue page (area, hours, address)
  const d = isPartner(v) ? v.deal : null, a = v._avail;
  const href = `#/r/${esc(v.slug)}?meal=${H.meal}&diners=${H.diners}`;
  const sub = [distTxt(v), v.area, cuisineText(v)].filter(Boolean).join(" • ");
  let cols = "";
  if (d && a) {
    cols = (a.days || []).map((day, i) => {
      const slots = (day.slots || []).filter((s) => s.left > 0 && slotFitsVerifiedHours(v, day.date, s.time));
      const head = `<div class="dh">${dayLabel(day.date, v.timezone)}</div>`;
      if (!day.open || !slots.length) return `<div class="dcol ${i % 2 ? "alt" : ""}">${head}<div class="none">No tables</div></div>`;
      const shown = slots.slice(0, 3), rest = slots.length - shown.length;
      return `<div class="dcol ${i % 2 ? "alt" : ""}">${head}<span class="badge">${slots[0].discount}% off</span>
        ${shown.map((s) => `<a class="slot" href="${checkoutHref(v, d.id, day.date, s.time, H.meal, H.diners)}">${time12(s.time)}</a>`).join("")}
        ${rest > 0 ? `<a class="slot more" href="${href}&date=${day.date}">${rest} more</a>` : ""}</div>`;
    }).join("");
  }
  if (isPreview(v)) return `<article class="res pv">${foodPhoto(v) ? `<a class="pvph" href="${href}" tabindex="-1">${pvPhoto(v)}</a>` : ""}<a class="head" href="${href}">${foodPhoto(v) ? "" : thumbHtml(v)}<div><div class="nm">${esc(v.name)}</div><div class="meta">${esc(sub)}</div></div></a>
    ${pvFoods(v, 6)}${previewHtml(v)}</article>`;
  return `<article class="res"><a class="head" href="${href}">${thumbHtml(v)}<div><div class="nm">${esc(v.name)}</div><div class="meta">${esc(sub)}</div>${v._note ? `<div class="pnote">${esc(v._note)}</div>` : ""}</div></a>
    ${d ? `<div class="chips chiprow"><span class="pill">${ic("card")}${m0(d.fee_per_diner_cents)} booking fee</span>${S.config.reward_per_booking_cents > 0 ? `<span class="pill">${ic("bird")}+${m0(S.config.reward_per_booking_cents)} credit</span>` : ""}</div>` : ""}
    ${cols ? `<div class="days">${cols}</div>` : d ? `<p class="muted small" style="padding:12px 18px 0">No ${H.meal} tables listed.</p>` : ""}</article>`;
}


/* ───────────────────────────── a tracked post (eatearlybird.com/go/<code> → #/post/<code>, 0204 link_post) ─────────────────────────────
   Owner, 22 Nov 2026: "just show in the booking thing on web but plug the app download". The post's photo and title, its
   restaurants as the usual result cards with times (same booking flow), and a slim "Get the app" card. The tap itself is
   counted by 404.html before it sends the visitor here. */
const APP_BETA = "https://xopcdblqmmrvyocqomqz.supabase.co/functions/v1/beta-join";   // TestFlight until the App Store listing is live
const appPlug = () => `<aside class="appplug"><span class="ap-bird">${ic("bird")}</span><div><b>Get the Early Bird app</b><span>Book in two taps. Your bookings and credit in one place.</span></div>
    <a class="btn" href="${APP_BETA}" target="_blank" rel="noopener">Download for iPhone</a></aside>`;
// The link in the Instagram bio (eatearlybird.com/go/<bio code> → #/posts/<bio code>, 0221 link_bio): the recent posts as
// tiles. Each tile opens the post's own tracked link, so that tap counts for the post too and the app opens it if installed.
async function viewBio() {
  const r = await rpc("link_bio", {}).catch(() => null);
  const posts = (r && r.ok && r.posts) || [];
  if (!posts.length) return go("/");
  await loadConfig();
  setTitle("From our Instagram");
  const n = (p) => (p.venues || []).length;
  showPage(`<div class="bioview"><header class="biohead"><p class="ph-kicker">${ic("tag")}50% off food, early tables</p><h1 class="display">From our Instagram</h1><p class="muted">Tap a post to see its restaurants and book.</p></header>
    <div class="biogrid">${posts.map((p) => `<a class="biotile" href="${esc(p.url)}">${p.photo ? `<img src="${esc(p.photo)}" alt="" loading="lazy" onerror="this.remove()">` : ""}<span class="bt-txt"><b>${esc(p.title || "Early tables")}</b>${n(p) ? `<small>${n(p)} restaurant${n(p) === 1 ? "" : "s"}</small>` : ""}</span></a>`).join("")}</div>
    ${appPlug()}</div>`, { size: "wide" });
}
// helpers for the post view's order: the first bookable time, the distance (only with location already allowed)
const nextSlot = (a) => { for (const d of a?.days || []) { if (!d.open) continue; const s = (d.slots || []).find((x) => x.left > 0); if (s) return { date: d.date, time: s.time }; } return null; };
const whenTxt = (n, tz) => { const today = todayAt(tz), t = dateObj(today); t.setUTCDate(t.getUTCDate() + 1);
  const day = n.date === today ? "" : n.date === t.toISOString().slice(0, 10) ? "tomorrow " : fmtDate(n.date, { weekday: "short" }) + " ";
  return day + time12(n.time); };
const haversineKm = (a, v) => { const r = (x) => x * Math.PI / 180, dLa = r(v.lat - a.lat), dLo = r(v.lng - a.lng);
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(v.lat)) * Math.sin(dLo / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
async function knownPosition() {
  try {
    if (!navigator.permissions || !navigator.geolocation) return null;
    const st = await navigator.permissions.query({ name: "geolocation" });
    if (st.state !== "granted") return null;   // never ask from here
    return await new Promise((res) => navigator.geolocation.getCurrentPosition((p) => res({ lat: p.coords.latitude, lng: p.coords.longitude }), () => res(null), { timeout: 4000, maximumAge: 600000 }));
  } catch { return null; }
}
async function viewPost(code, q) {
  const r = await rpc("link_post", { p_code: code }).catch(() => null);
  if (!r || !r.ok || !r.post) return go("/");
  const p = r.post;
  await Promise.all([loadConfig(), loadCities()]);
  H.meal = ["breakfast", "lunch", "dinner"].includes(q.meal) ? q.meal : H.meal;
  H.diners = Math.min(Math.max(Number(q.diners) || H.diners, 1), S.config.max_party || 12);
  const title = p.title || String(p.caption || "").split("\n")[0].trim() || "Early Bird picks";
  setTitle(title);
  // the header: a photo mosaic (0221 post.mosaic: up to 5, best first), else the post's own photos (owner: "make a mosaic")
  const pics = ((p.mosaic && p.mosaic.length ? p.mosaic : p.media) || []).filter((u) => /^https:\/\//.test(u)).slice(0, 5);
  const caption = p.title && p.caption ? String(p.caption).split("\n").find((l) => l.trim() && l.trim() !== p.title) : "";
  const plug = appPlug();
  const head = `<header class="posthead">${pics.length ? `<div class="mosaic m${pics.length}">${pics.map((u, i) => `<span class="mt t${i}"><img src="${esc(u)}" alt="" ${i ? 'loading="lazy"' : ""} onerror="this.parentNode.classList.add('none');this.remove()"></span>`).join("")}</div>` : ""}
    <p class="ph-kicker">${ic("tag")}50% off food at ${(p.venues || []).length === 1 ? "this restaurant" : `these ${(p.venues || []).length} restaurants`}</p>
    <h1 class="display">${esc(title)}</h1>${caption ? `<p class="muted">${esc(caption.trim())}</p>` : ""}</header>`;
  showPage(`<div class="postview">${head}<div id="grid"><p class="loading">Finding tables…</p></div>${plug}</div>`, { size: "wide" });
  // the same cards as Home: full venue rows (deal, fee, timezone) and their open times, in the post's order
  const pages = await Promise.all((p.venues || []).map((v) => rpc("venue_page", { p_slug: v.slug }).then((x) => x && x.venue).catch(() => null)));
  const rows = pages.filter((v) => v && v.deal);
  const avail = rows.length ? await loadAvail(rows.map((v) => v.id), H.meal, H.diners).catch(() => ({})) : {};
  rows.forEach((v) => (v._avail = avail[v.id]));
  // Like the app's Book now (owner: "show the places that are nearest with availability soonest"): soonest open time first,
  // ties by distance; no open time last, in the post's order. Distance only if the browser already allows location (no prompt).
  const here = await knownPosition();
  const order = new Map((p.venues || []).map((x, i) => [x.slug, i]));
  rows.forEach((v) => {
    v._next = nextSlot(v._avail);
    const km = here && v.lat != null ? haversineKm(here, v) : null;
    v._km = km;
    const dist = km != null ? `${(km * 0.621).toFixed(km < 16 ? 1 : 0)} mi` : v.area || "";
    v._note = [dist, v._next ? `next ${whenTxt(v._next, v.timezone)}` : ""].filter(Boolean).join(" · ");
  });
  rows.sort((a, b) => (a._next ? 0 : 1) - (b._next ? 0 : 1)
    || (a._next && b._next ? (a._next.date + a._next.time).localeCompare(b._next.date + b._next.time) : 0)
    || (a._km != null && b._km != null ? a._km - b._km : 0)
    || (order.get(a.slug) ?? 0) - (order.get(b.slug) ?? 0));
  // the post's own pick for each restaurant (0231: its best photo or dish, the cover only as a fallback)
  const picked = Object.fromEntries((p.venues || []).filter((x) => x.slug && /^https:\/\//.test(x.photo || "")).map((x) => [x.slug, x.photo]));
  rows.forEach((v) => { if (picked[v.slug]) { v.photo = picked[v.slug]; v.mosaic = [{ url: picked[v.slug] }]; } });   // the post's own photo wins
  const grid = document.getElementById("grid"); if (!grid) return;
  grid.innerHTML = rows.length ? rows.map(isDesk() ? resultHtmlDesk : resultHtml).join("")
    : `<div class="card center muted">These restaurants aren't taking Early Bird bookings right now. <a href="#/">See other restaurants</a></div>`;
}

/* ───────────────────────────── an area (eatearlybird.com/a/<slug>[/follow] → #/a/<slug>[/follow], 0230_area_follows) ─────────────────────────────
   Owner, 22 Nov 2026: stories per area that people "subscribe" to, so they hear about every new deal there. The page: the
   area's restaurants with deals (the usual result cards and times), a Follow button, and the app plug (alerts arrive in
   the app). /follow is the story's "Follow Silver Lake" sticker: the Follow button leads, but nothing is followed until
   the visitor taps it (the follow is the opt-in). ?l=<code> is the story's tracked link (0204): the tap is counted once. */
// City and area pages list every restaurant (owner, 29 Nov 2026: "Keep them, no deal"). A joined, bookable one shows its
// deal; any other shows no percent, fee or deal wording: the preview card (name, area, cuisine, photo, Notify me), as on
// its own page. Bookable ones come first; the count line says how many are listed and how many have a deal.
const hasBookableDeal = (v) => isPartner(v) && !!v?.deal && !isPreview(v) && v.can_book !== false;
const dealFirst = (rows) => rows.slice().sort((x, y) => hasBookableDeal(y) - hasBookableDeal(x));
const areaCount = (name, rows) => { const n = rows.length, d = rows.filter(hasBookableDeal).length;
  return n ? `${name} · ${n} restaurant${n === 1 ? "" : "s"}${d ? ` · ${d} with a deal` : ""}` : "No restaurants here yet."; };
const areaCard = (v) => (isDesk() ? resultHtmlDesk : resultHtml)(hasBookableDeal(v) ? v : { ...v, deal: null, preview: true, can_book: false });
const areaTarget = (path) => {
  const parts = path.split("/").filter(Boolean);
  const follow = parts[parts.length - 1] === "follow";
  if (follow) parts.pop();
  return { slug: parts.join("/").toLowerCase(), follow };
};
function countAreaLink(code) {
  if (!/^[A-Za-z0-9-]{3,40}$/.test(code || "")) return;
  try { if (sessionStorage.getItem("eb.web.link." + code)) return; sessionStorage.setItem("eb.web.link." + code, "1"); } catch { /* private mode */ }
  const ua = navigator.userAgent || "";
  const platform = /iPhone|iPad|iPod/.test(ua) ? "ios" : /Android/.test(ua) ? "android" : /Mobi/.test(ua) ? "other" : "desktop";
  let ref = ""; try { ref = document.referrer ? new URL(document.referrer).host : ""; } catch { ref = ""; }
  rpc("link_click", { p_code: code, p_device: deviceId, p_surface: "web", p_platform: platform, p_referrer: ref || null }).catch(() => {});
}
async function viewArea(path, q) {
  const { slug, follow } = areaTarget(path);
  if (q.l) countAreaLink(q.l);
  const a = await rpc("area_page", { p_area: slug }).catch(() => null);
  if (!a || !a.slug) return go("/");
  await Promise.all([loadConfig(), loadCities()]);
  H.meal = ["breakfast", "lunch", "dinner"].includes(q.meal) ? q.meal : H.meal;
  H.diners = Math.min(Math.max(Number(q.diners) || H.diners, 1), S.config.max_party || 12);
  setTitle(`Early tables in ${a.name}`);
  const here = `#/a/${encodeURIComponent(a.slug)}${follow ? "/follow" : ""}${q.l ? `?l=${encodeURIComponent(q.l)}` : ""}`;
  const where = a.kind === "city" ? a.name : `${a.name}, ${a.city.name}`;
  const rows = dealFirst((a.venues || []).filter(Boolean));
  const isCity = a.kind === "city";
  const followBtn = (on) => on
    ? `<button class="btn pale" id="fol" aria-pressed="true">${ic("bell")}Following</button>`
    : `<button class="btn" id="fol" aria-pressed="false">${ic("bell")}Follow ${esc(a.name)}</button>`;
  const why = (on) => on ? `We'll tell you in the Early Bird app when a new deal or new times appear in ${esc(a.name)}.`
    : `Get a notification in the Early Bird app when a new deal or new times appear in ${esc(a.name)}. At most one a day.`;
  showPage(`<div class="postview areaview"><header class="posthead">
      <p class="ph-kicker">${ic("tag")}50% off food, early tables</p>
      <h1 class="display">Early tables in ${esc(a.name)}</h1>
      <p class="muted">${isCity ? `${esc(a.name)} · Finding tables…` : esc(areaCount(a.name, rows))}</p>
      ${a.kind === "group" && (a.areas || []).length ? `<p class="small muted">${esc(a.areas.map((x) => x.name).join(" · "))}</p>` : ""}
      <div class="areafollow${follow && !a.following ? " lead" : ""}"><span id="folbtn">${followBtn(a.following)}</span><p class="small muted" id="folwhy">${why(a.following)}</p></div>
    </header><div id="grid">${isCity || rows.length ? '<p class="loading">Finding tables…</p>' : ""}</div>${appPlug()}</div>`, { size: "wide" });
  const wire = (on) => {
    const b = document.getElementById("fol"); if (!b) return;
    b.onclick = async () => {
      if (!Auth.session()) return navigate(`#/signin?next=${encodeURIComponent(here)}`);
      b.disabled = true;
      try {
        const r = on ? await rpc("unfollow_area", { p_area: a.slug, p_city: a.city.slug })
                     : await rpc("follow_area", { p_area: a.slug, p_city: a.city.slug, p_source: q.l ? "story" : "web", p_link: q.l || null });
        const now = !!r?.following;
        document.getElementById("folbtn").innerHTML = followBtn(now);
        document.getElementById("folwhy").innerHTML = why(now);
        toast(now ? `Following ${a.name}` : `Stopped following ${a.name}`);
        wire(now);
      } catch (e) { b.disabled = false; toast(friendly(e)); }
    };
  };
  wire(a.following);
  if (isCity) return drawCityAreas(a, rows);
  if (!rows.length) return;
  const bookable = rows.filter(hasBookableDeal);
  const avail = bookable.length ? await loadAvail(bookable.map((v) => v.id), H.meal, H.diners).catch(() => ({})) : {};
  rows.forEach((v) => (v._avail = avail[v.id]));
  const grid = document.getElementById("grid"); if (!grid) return;
  grid.innerHTML = rows.map(areaCard).join("");
}

/* A whole city (eatearlybird.com/a/la, /a/nyc: the city Instagram and TikTok accounts' bio links, owner 23 Nov 2026).
   area_page lists 60 restaurants at most, so a city page fetches every deal in the city the way Home does (search_venues,
   pages of 50) and shows them in sections by neighbourhood, biggest first, each linking to its own area page. */
const CITY_SECTION = 6;
async function drawCityAreas(a, fallbackRows) {
  const grid = document.getElementById("grid"); if (!grid) return;
  const c = (S.cities || []).find((x) => x.slug === a.city.slug) || {};
  const lat = c.lat ?? a.lat, lng = c.lng ?? a.lng, radius = c.radius_km || 25;
  let rows = [];
  try {
    for (let off = 0; off < 1000; off += 50) {
      const page = await rpc("search_venues", { p_lat: lat, p_lng: lng, p_radius_km: radius, p_limit: 50, p_offset: off, p_sort: "featured" });
      rows = rows.concat(page);
      if (page.length < 50) break;
    }
  } catch { rows = fallbackRows; }
  rows = dealFirst(rows.filter(Boolean));
  if (document.getElementById("grid") !== grid) return;
  const head = grid.closest(".areaview")?.querySelector(".posthead .muted");
  if (head) head.textContent = areaCount(a.name, rows);
  if (!rows.length) { grid.innerHTML = ""; return; }
  const by = new Map();
  rows.forEach((v) => { const k = venueDisplay(v).area || "More in " + a.name; if (!by.has(k)) by.set(k, []); by.get(k).push(v); });   // the area on the card (Crudo E Nudo: Santa Monica)
  const deals = (vs) => vs.filter(hasBookableDeal).length;
  const secs = [...by.entries()].sort((x, y) => deals(y[1]) - deals(x[1]) || y[1].length - x[1].length || x[0].localeCompare(y[0]));
  const card = areaCard;
  const avail = {};
  const draw = () => {
    grid.innerHTML = `<nav class="cityjump" aria-label="Neighbourhoods">${secs.map(([name, vs], i) => `<a href="#cs-${i}" data-jump="${i}">${esc(name)} <span>${vs.length}</span></a>`).join("")}</nav>`
      + secs.map(([name, vs], i) => {
        const real = !name.startsWith("More in ");
        return `<section class="citysec" id="cs-${i}"><div class="sechead"><h2>${esc(name)}</h2>${real ? `<a href="#/a/${esc(slugify(name))}">See ${esc(name)}</a>` : ""}</div>
          <div class="citygrid">${vs.map((v, j) => { v._avail = avail[v.id]; return `<div${j >= CITY_SECTION ? " data-more hidden" : ""}>${card(v)}</div>`; }).join("")}</div>
          ${vs.length > CITY_SECTION ? `<button class="btn pale citymore" type="button" data-sec="${i}">Show all ${vs.length} in ${esc(name)}</button>` : ""}</section>`;
      }).join("");
    grid.querySelectorAll("[data-jump]").forEach((l) => (l.onclick = (e) => { e.preventDefault(); document.getElementById("cs-" + l.dataset.jump)?.scrollIntoView({ behavior: "smooth", block: "start" }); }));
    grid.querySelectorAll(".citymore").forEach((b) => (b.onclick = () => { b.closest(".citysec").querySelectorAll("[data-more]").forEach((x) => (x.hidden = false)); b.remove(); }));
  };
  draw();
  // times: in batches, so a city of 100+ restaurants doesn't wait on one big call; redraw keeps any opened sections open
  const bookable = rows.filter(hasBookableDeal);
  for (let i = 0; i < bookable.length; i += 40) {
    const got = await loadAvail(bookable.slice(i, i + 40).map((v) => v.id), H.meal, H.diners).catch(() => ({}));
    Object.assign(avail, got);
  }
  if (!document.getElementById("grid")) return;
  const open = [...grid.querySelectorAll(".citysec")].filter((s) => !s.querySelector(".citymore")).map((s) => s.id);
  draw();
  open.forEach((id) => { const s = document.getElementById(id); s?.querySelectorAll("[data-more]").forEach((x) => (x.hidden = false)); s?.querySelector(".citymore")?.remove(); });
}

/* ───────────────────────────── desktop list (the First Table-style region page) ───────────────────────────── */
// Ratings (0105_ratings): v.rating / v.review_count count verified visits only, one per person; the reviews list can be
// longer (unverified reviews too) and can exist while v.rating is null.
const visitsTxt = (n) => `${n} verified visit${n === 1 ? "" : "s"}`;
const revExtras = (r, v) => `${r.dish ? `<div class="muted small">Had the ${esc(r.dish)}</div>` : ""}${r.reply?.text ? `<div class="revreply"><b>Reply from ${esc(v.name)}</b><p>${esc(r.reply.text)}</p></div>` : ""}`;
const stars5 = (r) => { const n = Math.round(Number(r) || 0); return `<span class="stars" aria-label="${Number(r).toFixed(1)} out of 5">${"★".repeat(n)}<span class="off">${"★".repeat(5 - n)}</span></span>`; };
const MEALS = ["breakfast", "lunch", "dinner"];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
async function viewHomeDesk() {
  const city = S.city, maxD = Math.min(S.config.max_party || 12, 12);
  const today = todayAt(city.timezone);
  const dates = Array.from({ length: Math.min(S.config.max_days_ahead || 14, 14) }, (_, i) => { const d = dateObj(today); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10); });
  const filterOn = H.cuisines.length || H.areas.length || H.prices.length || H.q;
  showRaw(`
    <section class="dhero${heroAttrs(city)}"><div class="wide dhero-in">
      <div><div class="crumbs"><a href="#/">Early Bird</a><span>/</span>${esc(city.name)}</div>
        <h1>${H.near ? "Restaurants near you" : `${esc(city.name)} restaurants`}</h1><p>Dine early and save 50% on your food bill</p></div>
      <div class="offerbox">${offerHtml()}</div>
    </div>${photoCredit(city)}</section>
    <div class="wide">
      <div class="fbar" id="fbar">
        <label>${ic("fork")}<select id="f-meal" aria-label="Meal">${MEALS.map((m) => `<option value="${m}" ${m === H.meal ? "selected" : ""}>${cap(m)}</option>`).join("")}</select></label>
        <label>${ic("cal")}<select id="f-date" aria-label="Date"><option value="">All dates</option>${dates.map((d) => `<option value="${d}" ${d === H.date ? "selected" : ""}>${d === today ? "Today, " : ""}${esc(fmtDate(d, { weekday: "short", day: "numeric", month: "short" }))}</option>`).join("")}</select></label>
        <label>${ic("person")}<select id="f-diners" aria-label="Diners">${Array.from({ length: maxD }, (_, i) => i + 1).map((n) => `<option value="${n}" ${n === H.diners ? "selected" : ""}>${n} ${n === 1 ? "diner" : "diners"}</option>`).join("")}</select></label>
        <label>${ic("tag")}<select id="f-off" aria-label="Discount"><option value="">Any discount</option>${DISCOUNTS.map(([n, t]) => `<option value="${n}" ${n === H.disc ? "selected" : ""}>${t}</option>`).join("")}</select></label>
      </div>
      <div class="lcols">
        <div class="lmain">
          <div class="qchips" id="qchips" role="group" aria-label="Near me and cuisine">${nearChip()}</div>
          <div class="sortrow"><span id="count" class="muted"></span>${H.q ? `<span class="qchip">“${esc(H.q)}” <a href="#/?${new URLSearchParams(homeParams({ q: "" }))}" aria-label="Clear search">×</a></span>` : ""}
            <label>Sort by <select id="f-sort">${SORTS.map(([k, l]) => `<option value="${k}" ${k === H.sort ? "selected" : ""}>${l}</option>`).join("")}</select></label></div>
          ${H.map ? `<div id="map" class="mapbox"><p class="loading" style="padding:20px">Loading the map…</p></div><div id="grid" hidden></div>` : `${filterOn || H.near ? "" : '<div id="newarr" class="newarr"></div>'}<div id="grid"></div><div id="sentinel"></div><button class="btn pale" id="more" hidden style="margin-top:10px">Show more</button>`}
          <section class="howband"><h2>Get up to the discount shown for each deal</h2><ol>
            <li><b>Find a restaurant</b><span>Pick an early time that suits you.</span></li>
            <li><b>Book the early table</b><span>Pay a small booking fee per diner to hold it.</span></li>
            <li><b>Enjoy your deal</b><span>Check in with your location or scan the restaurant's check-in puck. Drinks are full price.</span></li></ol></section>
        </div>
        <aside class="lside">
          <button class="btn outline" id="mapbtn" type="button">${ic(H.map ? "book" : "pin")} ${H.map ? "View list" : "View map"}</button>
          <div class="fgroup" id="g-cuisine"><h3>Cuisine</h3><div class="fl" id="fl-cuisine"><p class="loading">…</p></div></div>
          <div class="fgroup"><h3>Area</h3><input type="search" id="area-q" placeholder="Search areas" aria-label="Search areas"><div class="fl" id="fl-area">${(city.areas || []).map((a) => `<label class="ck"><span>${esc(a.name)}</span><input type="checkbox" data-area="${esc(a.name)}" ${H.areas.includes(a.name) ? "checked" : ""}></label>`).join("") || '<p class="muted small">No areas yet.</p>'}</div></div>
          <div class="fgroup"><h3>Price</h3><div class="fl">${[1, 2, 3, 4].map((n) => `<label class="ck"><span>${"$".repeat(n)}</span><input type="checkbox" data-price="${n}" ${H.prices.includes(n) ? "checked" : ""}></label>`).join("")}</div></div>
          ${filterOn ? `<button class="linklike" id="clear" type="button">Clear filters</button>` : ""}
        </aside>
      </div>
      ${(city.areas || []).length ? `<section class="areas"><h2>Areas in ${esc(city.name)}</h2><div class="areacols">${city.areas.map((a) => `<a href="#/?${new URLSearchParams({ city: city.slug, a: a.name })}">${esc(a.name)}</a>`).join("")}</div></section>` : ""}
    </div>`);
  const nav = (extra) => go("/", homeParams(extra));
  document.getElementById("f-meal").onchange = (e) => nav({ meal: e.target.value });
  document.getElementById("f-date").onchange = (e) => nav({ date: e.target.value });
  document.getElementById("f-diners").onchange = (e) => nav({ diners: e.target.value });
  document.getElementById("f-off").onchange = (e) => nav({ off: e.target.value });
  document.getElementById("f-sort").onchange = (e) => nav({ sort: e.target.value });
  document.getElementById("mapbtn").onclick = () => nav({ map: H.map ? "" : 1 });
  document.getElementById("nearme").onclick = useNearMe;
  const clr = document.getElementById("clear"); if (clr) clr.onclick = () => go("/", { city: city.slug, meal: H.meal, diners: H.diners });
  document.querySelectorAll("[data-area]").forEach((c) => (c.onchange = () => nav({ a: [...document.querySelectorAll("[data-area]:checked")].map((x) => x.dataset.area).join("|") })));
  document.querySelectorAll("[data-price]").forEach((c) => (c.onchange = () => nav({ p: [...document.querySelectorAll("[data-price]:checked")].map((x) => x.dataset.price).join("|") })));
  document.getElementById("area-q").oninput = (e) => { const t = e.target.value.toLowerCase(); document.querySelectorAll("#fl-area .ck").forEach((l) => (l.hidden = !l.textContent.toLowerCase().includes(t))); };
  const cuisinesP = rpc("cuisines", { p_lat: city.lat, p_lng: city.lng, p_radius_km: city.radius_km || 25 }).catch(() => []);
  const drawCuisines = (cs) => {
    const el = document.getElementById("fl-cuisine"); if (!el) return;
    let names = cs.map((c) => c.name);
    if (!names.length) names = [...new Set(H.rows.flatMap((r) => r.cuisines || []))].sort(); // no cuisine list yet: use what the results show
    H.cuisines.forEach((c) => names.includes(c) || names.unshift(c));
    // one-tap cuisine chips above the list (the sidebar keeps the full list)
    const qc = document.getElementById("qchips");
    if (qc) {
      qc.innerHTML = nearChip() + names.slice(0, 9).map((n) => `<button class="pill" type="button" data-qc="${esc(n)}" aria-pressed="${H.cuisines.includes(n)}">${esc(n)}</button>`).join("");
      document.getElementById("nearme").onclick = useNearMe;
      qc.querySelectorAll("[data-qc]").forEach((b) => (b.onclick = () => { const n = b.dataset.qc; const set = H.cuisines.includes(n) ? H.cuisines.filter((x) => x !== n) : [...H.cuisines, n]; nav({ c: set.join("|") }); }));
    }
    el.innerHTML = names.map((n, i) => `<label class="ck" ${i >= 10 && !H.cuisines.includes(n) ? "data-extra hidden" : ""}><span>${esc(n)}</span><input type="checkbox" data-cuisine="${esc(n)}" ${H.cuisines.includes(n) ? "checked" : ""}></label>`).join("")
      + (names.length > 10 ? `<button class="linklike small" type="button" id="cu-more">Show all ${names.length}</button>` : "");
    el.querySelectorAll("[data-cuisine]").forEach((c) => (c.onchange = () => nav({ c: [...el.querySelectorAll("[data-cuisine]:checked")].map((x) => x.dataset.cuisine).join("|") })));
    const m = document.getElementById("cu-more"); if (m) m.onclick = () => { el.querySelectorAll("[data-extra]").forEach((x) => (x.hidden = false)); m.remove(); };
    if (!names.length) el.innerHTML = '<p class="muted small">No cuisines to filter yet.</p>';
  };
  if (!H.map && !filterOn && !H.near) rpc("search_venues", { p_lat: city.lat, p_lng: city.lng, p_radius_km: city.radius_km || 25, p_sort: "new", p_limit: 4 }).then((rows) => {
    const el = document.getElementById("newarr"); if (!el || !rows.length) return;
    el.innerHTML = `<div class="sechead"><h2>New on Early Bird</h2><a href="#/?${new URLSearchParams(homeParams({ sort: "new" }))}">See all</a></div><div class="ncards">${rows.map((v) => `
      <a class="ncard" href="#/r/${esc(v.slug)}?meal=${H.meal}&diners=${H.diners}"><div class="nph">${esc(v.name.charAt(0))}${cardPhoto(v) ? `<img src="${esc(cardPhoto(v))}" alt="" loading="lazy" onerror="this.remove()">` : ""}</div>
        <b>${esc(v.name)}</b><span>${esc([v.area, (v.cuisines || [])[0]].filter(Boolean).join(" • "))}</span>${v.rating != null ? `<span>${stars5(v.rating)} ${Number(v.rating).toFixed(1)} (${v.review_count})</span>` : `<span class="muted">New</span>`}</a>`).join("")}</div>`;
  }).catch(() => {});
  await loadResults(false);
  drawCuisines(await cuisinesP);
  const sentinel = document.getElementById("sentinel");
  if (sentinel && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) loadResults(true); }, { rootMargin: "600px" });
    io.observe(sentinel);
    view.cleanup = () => io.disconnect();
  }
  const more = document.getElementById("more"); if (more) more.onclick = () => loadResults(true);
}
function resultHtmlDesk(v) {
  v = venueDisplay(v);   // the same verified corrections as the venue page (area, hours, address)
  const d = isPartner(v) ? v.deal : null, a = v._avail;
  const href = `#/r/${esc(v.slug)}?meal=${H.meal}&diners=${H.diners}`;
  let cols = "";
  if (d && a) {
    cols = (a.days || []).slice(0, 7).map((day) => {
      const slots = (day.slots || []).filter((s) => s.left > 0 && slotFitsVerifiedHours(v, day.date, s.time));
      const head = `<div class="dh ${slots.length && day.open ? "" : "off"}">${d && day.date === todayAt(v.timezone) ? "Today" : esc(fmtDate(day.date, { weekday: "short" }))} ${esc(fmtDate(day.date, { day: "numeric" }))}</div>`;
      if (!day.open || !slots.length) return `<div class="dcol">${head}<span class="badge ghost">–</span><div class="none">No tables</div></div>`;
      const shown = slots.slice(0, 2), rest = slots.length - shown.length;
      return `<div class="dcol">${head}<span class="badge">${slots[0].discount}% off</span>
        ${shown.map((s) => `<a class="slot" href="${checkoutHref(v, d.id, day.date, s.time, H.meal, H.diners)}">${time12(s.time)}</a>`).join("")}
        ${rest > 0 ? `<a class="more-t" href="${href}&date=${day.date}">More times</a>` : ""}</div>`;
    }).join("");
  }
  const where = [distTxt(v) && `<b class="dist">${distTxt(v)}</b>`, v.area && `${ic("pin")}${esc(v.area)}`, cuisineText(v) && `${ic("fork")}${esc(cuisineText(v))}`, priceTxt(v)].filter(Boolean).join("");
  return `<article class="drow"><a class="dthumb" href="${href}">${esc((v.name || "?").charAt(0))}${isPreview(v) ? pvPhoto(v) : cardPhoto(v) ? `<img src="${esc(cardPhoto(v))}" alt="" loading="lazy" onerror="this.remove()">` : ""}${v.rating >= 4.7 && v.review_count >= 20 ? '<span class="ribbon">Top rated</span>' : ""}</a>
    <div class="dbody"><div class="dtop"><a class="dname" href="${href}">${esc(v.name)} <span aria-hidden="true">›</span></a>${v.rating != null ? `<span class="drate">${Number(v.rating).toFixed(1)} ${stars5(v.rating)} <span class="muted">(${v.review_count})</span></span>` : isPreview(v) ? "" : '<span class="drate muted">New on Early Bird</span>'}</div>
      <div class="dwhere">${where}</div>${isPreview(v) ? pvFoods(v, 4) + previewHtml(v) + "</div></article>" : `${v._note ? `<div class="pnote">${esc(v._note)}</div>` : ""}
      ${d ? `<div class="dfacts"><span>${ic("card")}${m0(d.fee_per_diner_cents)} booking fee per diner</span>${S.config.reward_per_booking_cents > 0 ? `<span>${ic("bird")}+${m0(S.config.reward_per_booking_cents)} ${esc(CREDIT)}</span>` : ""}</div>` : ""}
      ${cols ? `<div class="ddays">${cols}</div>` : d ? `<p class="muted small">No ${H.meal} tables in these days.</p>` : ""}</div></article>`}`;
}
const priceTxt = (v) => (v.price_tier ? `<span class="price">${"$".repeat(v.price_tier)}</span>` : "");
// Map of the current results: Leaflet + OpenStreetMap tiles, loaded only when the map is opened.
let leafletReady = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve();
  if (leafletReady) return leafletReady;
  leafletReady = new Promise((res, rej) => {
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css"; document.head.appendChild(css);
    const js = document.createElement("script"); js.src = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"; js.onload = res; js.onerror = rej; document.head.appendChild(js);
  });
  return leafletReady;
}
async function drawMap() {
  const box = document.getElementById("map"); if (!box) return;
  try { await loadLeaflet(); } catch { box.innerHTML = '<p class="muted" style="padding:20px">The map could not load. Use the list instead.</p>'; return; }
  box.innerHTML = "";
  const pts = H.rows.filter((v) => v.lat && v.lng);
  const map = L.map(box, { scrollWheelZoom: true }).setView(H.near ? [H.near.lat, H.near.lng] : [S.city.lat, S.city.lng], 12);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors" }).addTo(map);
  const pin = L.divIcon({ className: "ebpin", html: "<span></span>", iconSize: [22, 22], iconAnchor: [11, 22] });
  pts.forEach((v) => L.marker([v.lat, v.lng], { icon: pin }).addTo(map).bindPopup(`<a href="#/r/${esc(v.slug)}?meal=${H.meal}&diners=${H.diners}"><b>${esc(v.name)}</b></a><br>${esc(v.area || "")}${isPartner(v) && v.deal && !isPreview(v) ? `<br>${v.deal.max_discount || v.deal.discount}% off food · ${m0(v.deal.fee_per_diner_cents)} fee` : ""}`));
  if (pts.length > 1) map.fitBounds(pts.map((v) => [v.lat, v.lng]), { padding: [40, 40] });
}

/* ───────────────────────────── restaurant page ───────────────────────────── */
async function viewVenue(slug, q) {
  const byId = slug.startsWith("id:") ? slug.slice(3) : null; // header search links by id
  const [page] = await Promise.all([rpc("venue_page", byId ? { p_id: byId } : { p_slug: slug }), loadConfig()]);
  if (!page || !page.venue) {
    showPage(`<div class="gate"><h1 class="display">We couldn't find that restaurant</h1><p><a class="btn" href="#/">Back to Home</a></p></div>`);
    return;
  }
  const v = { ...venueDisplay(page.venue), deal: isPartner(page.venue) ? page.venue.deal : null }, deal = v.deal;   // a restaurant that hasn't joined shows no deal
  funnel("venue_view", v.id);
  setTitle(deal && !isPreview(v) ? `${v.name}: ${deal.max_discount || deal.discount}% off food${v.area ? " in " + v.area : ""}` : `${v.name}${v.area ? " in " + v.area : ""}`);   // the title search shows (owner, 22 Nov 2026); a percent only for a partner with a deal (deal is null for a non-partner)
  if (isDesk()) return viewVenueDesk(v, q);
  const meals = deal?.meals?.length ? deal.meals : ["dinner"];
  const maxD = Math.min(deal?.max_diners || 6, S.config.max_party || 12);
  const B = { diners: Math.min(Number(q.diners) || 2, maxD), meal: meals.includes(q.meal) ? q.meal : meals.includes("dinner") ? "dinner" : meals[0], date: q.date || null, time: null, avail: null, loading: true };
  const img = cardPhoto(v);
  // A strip of the restaurant's food under the name (owner, 23 Nov 2026): the mosaic's food shots (0250, best first),
  // else its dish photos; not the hero again. Shown when there are 2 or more; it replaces the lower Photos row.
  const foods = foodShots(v).filter((f) => f.url !== img).slice(0, 8);
  const today = todayAt(v.timezone), dow = dateObj(today).getUTCDay();
  const hoursRows = [1, 2, 3, 4, 5, 6, 0].map((d) => {
    const h = openHours(v.hours).filter((x) => x.d === d);
    return `<tr class="${d === dow ? "today" : ""}"><td>${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d]}</td><td>${h.length ? h.map((x) => `${time12(x.o)} – ${time12(x.c)}`).join(", ") : "Closed"}</td></tr>`;
  }).join("");
  const menu = (v.menu || []).filter((s) => (s.items || []).length);
  showPage(`
    <div class="hero">${img ? `<img src="${esc(img)}" alt="" onerror="this.remove()">` : ""}<a class="round l" href="#/" aria-label="Back">${ic("back")}</a></div>
    <h1 class="vtitle">${esc(v.name)}</h1>
    ${v.rating != null ? `<div class="info"><span class="stars">★</span><span>${Number(v.rating).toFixed(1)}${v.review_count ? ` (${visitsTxt(v.review_count)})` : ""}</span></div>` : isPreview(v) ? "" : `<div class="info">${ic("bird")}<span>New on Early Bird</span></div>`}
    ${v.address ? `<div class="info">${ic("pin")}<a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v.name + " " + v.address)}" target="_blank" rel="noopener" style="color:inherit">${esc(v.address)}</a></div>` : ""}
    ${cuisineText(v) ? `<div class="info">${ic("fork")}<span>${esc(cuisineText(v))}</span></div>` : ""}
    ${v.description ? `<p style="margin:10px 0">${esc(v.description)}</p>` : ""}
    ${foods.length > 1 ? `<div class="photos foodstrip" style="margin:14px -18px 4px;padding:0 18px">${foods.map((f, i) => `<figure class="fdish"><img src="${esc(f.url)}" alt="${esc(f.name || "")}" ${i > 2 ? 'loading="lazy" ' : ""}onerror="this.parentNode.remove()">${dishCap(f, "fcap")}</figure>`).join("")}</div>` : ""}
    ${menu.length ? `<a class="btn pale" href="#menu" id="menu-btn" style="margin:14px 0">${ic("book")}&nbsp; Menu</a>` : ""}
    <hr class="rule">
    ${isPreview(v) ? previewHtml(v)
    : deal ? `<h2 class="title" style="font-size:26px">Availability</h2>
      <div class="filters">
        <label>${ic("fork")}<select id="b-meal" aria-label="Meal">${meals.map((m) => `<option value="${m}" ${m === B.meal ? "selected" : ""}>${m[0].toUpperCase() + m.slice(1)}</option>`).join("")}</select></label>
        <label>${ic("person")}<select id="b-diners" aria-label="Diners">${Array.from({ length: maxD }, (_, i) => i + 1).map((n) => `<option ${n === B.diners ? "selected" : ""} value="${n}">${n} ${n === 1 ? "diner" : "diners"}</option>`).join("")}</select></label>
      </div>
      <div class="chiprow"><span class="pill">${ic("card")}${m0(deal.fee_per_diner_cents)} booking fee</span>${S.config.reward_per_booking_cents > 0 ? `<span class="pill">${ic("bird")}+${m0(S.config.reward_per_booking_cents)} credit</span>` : ""}</div>
      <div id="slots"></div>
      ${deal.booking_type === "walk_in" ? '<p class="tiny muted" style="margin-top:10px">Walk-in deal: come at your time and check in.</p>' : ""}
      <hr class="rule">
      <h2 class="title">The deal</h2>${npNote(v)}
      <p style="margin:6px 0"><b>${deal.max_discount || deal.discount}% off your food bill</b>${deal.nodrink_discount ? `, or ${deal.nodrink_discount}% off with nothing extra to order` : ""}.</p>
      ${deal.requirements?.length ? `<p class="small muted">At full price: ${deal.requirements.map((r) => `${r.per_person} ${esc(r.label.toLowerCase())} per person`).join(", ")}.</p>` : ""}
      <ul class="rules">${(deal.conditions || []).map((c) => `<li>${ic("check")}<span>${esc(c)}</span></li>`).join("")}</ul>` : `<p class="muted">This restaurant doesn't have early tables listed right now.</p>`}
    ${(v.dish_photos || []).length > 1 && foods.length < 2 ? `<hr class="rule"><h2 class="title" style="margin-bottom:10px">Photos</h2><div class="photos">${v.dish_photos.map((p) => `<img src="${esc(p)}" alt="" loading="lazy" onerror="this.remove()">`).join("")}</div>` : ""}
    ${menu.length ? `<hr class="rule"><div class="menu" id="menu"><h2 class="title" style="margin-bottom:6px">Menu</h2>${v.deal_menu ? '<p class="muted small">Items marked “On the deal” are covered by the discount.</p>' : ""}
      ${menu.map((s, i) => `<details ${i === 0 ? "open" : ""}><summary>${esc(s.title)}</summary>${s.items.map((it) => `
        <div class="item"><div><span>${esc(it.name)}</span>${v.deal_menu && it.on_deal ? ' <span class="badge">On the deal</span>' : ""}${it.description ? `<div class="d">${esc(it.description)}</div>` : ""}</div><div class="p">${it.price_cents != null ? money(it.price_cents) : ""}</div></div>`).join("")}</details>`).join("")}</div>` : ""}
    ${openHours(v.hours).length ? `<hr class="rule"><h2 class="title" style="margin-bottom:8px">Opening hours</h2><table class="hours">${hoursRows}</table>` : ""}
    ${(v.reviews || []).length ? `<hr class="rule"><h2 class="title" style="margin-bottom:6px">Reviews</h2>${v.reviews.map((r) => `<div class="review"><div><span class="stars">${"★".repeat(r.rating)}</span> <b>${esc(r.author)}</b> ${r.verified ? '<span class="status ok">Verified visit</span>' : ""}${r.edited ? ' <span class="muted small">· Edited</span>' : ""}</div>${r.text ? `<div>${esc(r.text)}</div>` : ""}${revExtras(r, v)}</div>`).join("")}` : ""}
    ${deal && !isPreview(v) ? `<div class="stickybook"><div class="in"><button class="btn" id="b-go">Book</button></div></div>` : ""}`, { wash: false });
  const mb = document.getElementById("menu-btn");
  if (mb) mb.onclick = (e) => { e.preventDefault(); document.getElementById("menu").scrollIntoView({ behavior: "smooth" }); };
  if (!deal || isPreview(v)) return;
  const slotsEl = document.getElementById("slots"), goBtn = document.getElementById("b-go");
  async function fetchAvail() {
    B.loading = true; B.time = null; drawSlots();
    const r = await loadAvail([v.id], B.meal, B.diners).catch(() => ({}));
    B.avail = (r[v.id] || {}).days || [];
    B.loading = false; drawSlots();
  }
  function drawSlots() {
    if (B.loading) { slotsEl.innerHTML = '<p class="loading">Checking tables…</p>'; return; }
    const days = B.avail || [];
    if (!days.some((d) => d.open && d.slots.some((s) => s.left > 0 && slotFitsVerifiedHours(v, d.date, s.time)))) { slotsEl.innerHTML = `<p class="muted" style="margin-top:14px">No ${B.meal} tables in the next 8 days. Try another meal or number of diners.</p>`; return; }
    slotsEl.innerHTML = `<div class="days" style="padding-left:0;padding-right:0">${days.map((day, i) => {
      const head = `<div class="dh">${dayLabel(day.date, v.timezone)}</div>`;
      const slots = (day.slots || []).filter((s) => slotFitsVerifiedHours(v, day.date, s.time));
      if (!day.open || !slots.some((s) => s.left > 0)) return `<div class="dcol ${i % 2 ? "alt" : ""}">${head}<div class="none">No tables</div></div>`;
      return `<div class="dcol ${i % 2 ? "alt" : ""}">${head}<span class="badge">${slots.find((s) => s.left > 0).discount}% off</span>${slots.map((s) => s.left > 0
        ? `<button type="button" class="slot" data-date="${day.date}" data-time="${s.time}" aria-pressed="${B.date === day.date && B.time === s.time}">${time12(s.time)}${s.discount !== deal.discount ? `<small>${s.discount}% off</small>` : ""}</button>`
        : `<button class="slot" disabled>${time12(s.time)}</button>`).join("")}</div>`;
    }).join("")}</div>`;
    // a tap on a time goes straight to the booking step, as on desktop and in the app (owner: picking a time "doesnt do anything until u click book")
    slotsEl.querySelectorAll("[data-time]").forEach((b) => (b.onclick = () => { B.date = b.dataset.date; B.time = b.dataset.time; drawSlots(); goBtn.click(); }));
  }
  document.getElementById("b-meal").onchange = (e) => { B.meal = e.target.value; B.date = null; fetchAvail(); };
  document.getElementById("b-diners").onchange = (e) => { B.diners = +e.target.value; B.date = null; fetchAvail(); };
  goBtn.onclick = () => { if (!B.time) { const y = scrollY; slotsEl.scrollIntoView({ behavior: "smooth", block: "center" }); setTimeout(() => { if (scrollY === y) slotsEl.scrollIntoView({ block: "center" }); }, 400); toast("Pick a time first."); return; } go("/book", { v: v.slug, deal: deal.id, date: B.date, time: B.time, meal: B.meal, diners: B.diners }); };
  await fetchAvail();
  if (q.date) document.querySelector(`[data-date="${q.date}"]`)?.scrollIntoView({ inline: "center", block: "nearest" });
}


/* ───────────────────────────── desktop restaurant page ───────────────────────────── */
async function viewVenueDesk(v, q) {
  const deal = v.deal;
  await loadCities().catch(() => {});
  const city = (S.cities || []).find((c) => c.name === v.city);
  const meals = deal?.meals?.length ? deal.meals : ["dinner"];
  const maxD = Math.min(deal?.max_diners || 6, S.config.max_party || 12);
  const B = { diners: Math.min(Number(q.diners) || 2, maxD), meal: meals.includes(q.meal) ? q.meal : meals.includes("dinner") ? "dinner" : meals[0], avail: null, loading: true };
  const photos = [...new Set([...(v.mosaic || []).map((m) => m && m.url), v.photo, ...(v.dish_photos || []), ...(v.photos || [])].filter(Boolean))];
  const today = todayAt(v.timezone), dow = dateObj(today).getUTCDay();
  const hoursRows = [1, 2, 3, 4, 5, 6, 0].map((d) => {
    const h = openHours(v.hours).filter((x) => x.d === d);
    return `<tr class="${d === dow ? "today" : ""}"><td>${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d]}</td><td>${h.length ? h.map((x) => `${time12(x.o)} – ${time12(x.c)}`).join(", ") : "Closed"}</td></tr>`;
  }).join("");
  const menu = (v.menu || []).filter((s) => (s.items || []).length);
  const reviews = v.reviews || [];
  const rules = [...(deal?.requirements || []).map((r) => `Order ${r.per_person} ${r.label.toLowerCase()} per person`), ...(deal?.conditions || [])];
  const about = v.description || `${v.name}${cuisineText(v) ? ` serves ${cuisineText(v)}` : " is a restaurant"}${v.area ? ` in ${v.area}` : ""}.${deal && !isPreview(v) ? ` Book an early table on Early Bird and get ${deal.max_discount || deal.discount}% off your food bill.` : ` It has no active Early Bird deals right now.`}`;
  const tile = (src, i) => `<button type="button" class="gtile" data-ph="${i}">${src ? `<img src="${esc(src)}" alt="" loading="lazy" onerror="this.remove()">` : ""}</button>`;
  showRaw(`<div class="wide">
    <div class="crumbs vcrumbs"><a href="#/">${esc(v.city || "Restaurants")}</a>${v.area ? `<span>/</span><a href="#/?${new URLSearchParams({ city: city?.slug || "", a: v.area })}">${esc(v.area)}</a>` : ""}<span>/</span>${esc(v.name)}</div>
    <div class="vhead"><div><h1>${esc(v.name)}</h1>
      <div class="vrate">${v.rating != null ? `${stars5(v.rating)} <a href="#reviews" id="to-rev">${visitsTxt(v.review_count)}</a>` : isPreview(v) ? "" : `${ic("bird")} New on Early Bird`}</div></div>
      <div class="vlinks">${v.website ? `<a href="${esc(v.website)}" target="_blank" rel="noopener" aria-label="Website">${ic("share")}</a>` : ""}${v.phone ? `<a href="tel:${esc(v.phone)}" aria-label="Phone">${ic("info")}</a>` : ""}</div></div>
  </div>
  <div class="gallery ${photos.length > 1 ? "" : "one"}">
    <button type="button" class="gbig" data-ph="0">${photos[0] ? `<img src="${esc(photos[0])}" alt="" onerror="this.remove()">` : `<span>${esc(v.name.charAt(0))}</span>`}</button>
    ${photos.length > 1 ? `<div class="ggrid n${Math.min(photos.length - 1, 4)}">${photos.slice(1, 5).map((p, i) => tile(p, i + 1)).join("")}${photos.length > 5 ? `<button type="button" class="gmore" data-ph="5">+${photos.length - 5} photos</button>` : ""}</div>` : ""}
  </div>
  <div class="wide vcols">
    <div class="vleft">
      <h2 class="serif">Overview</h2>
      <div class="vinline">${cuisineText(v) ? `<span>${ic("fork")}${esc(cuisineText(v))}</span>` : ""}${v.address ? `<button type="button" class="linklike" id="loc-btn">${ic("pin")}Location</button>` : ""}${menu.length ? `<a href="#menu" id="to-menu">${ic("book")}Menu</a>` : ""}<a href="#contact" id="to-contact">${ic("info")}Contact</a></div>
      <div class="about" id="about"><p>${esc(about)}</p></div>
      ${deal && !isPreview(v) ? `<h3 class="vh3">The deal</h3>${npNote(v)}<p><b>${deal.max_discount || deal.discount}% off your food bill</b>${deal.nodrink_discount ? `, or ${deal.nodrink_discount}% off with nothing extra to order` : ""}. A booking fee of ${m0(deal.fee_per_diner_cents)} per diner holds the table.</p>` : ""}
      ${menu.length ? `<div class="menu" id="menu"><h2 class="serif">Menu</h2>${v.deal_menu ? '<p class="muted small">Items marked “On the deal” are covered by the discount.</p>' : ""}
        ${menu.map((s, i) => `<details ${i < 2 ? "open" : ""}><summary>${esc(s.title)}</summary>${s.items.map((it) => `
          <div class="item"><div><span>${esc(it.name)}</span>${v.deal_menu && it.on_deal ? ' <span class="badge">On the deal</span>' : ""}${it.description ? `<div class="d">${esc(it.description)}</div>` : ""}</div><div class="p">${it.price_cents != null ? money(it.price_cents) : ""}</div></div>`).join("")}</details>`).join("")}</div>` : ""}
      <div id="reviews"><h2 class="serif">What people say</h2>
        ${reviews.length ? `${v.rating != null ? `<div class="revsum">${stars5(v.rating)} <b>${Number(v.rating).toFixed(1)}</b> <span class="muted">from ${visitsTxt(v.review_count)}</span></div>` : `<div class="revsum">${ic("bird")} <span class="muted">New on Early Bird</span></div>`}
          ${reviews.map((r) => `<div class="drev"><span class="ava">${esc((r.author || "?").charAt(0))}</span><div><b>${esc(r.author)}</b><div class="muted small">${r.verified ? `Dined at ${esc(v.name)}` : "Reviewed"}${r.date ? ` on ${esc(fmtStamp(r.date))}` : ""}${r.edited ? " · Edited" : ""}</div><div>${stars5(r.rating)}</div>${r.text ? `<p>${esc(r.text)}</p>` : ""}${revExtras(r, v)}</div></div>`).join("")}`
        : `<p class="muted">No reviews yet. Diners can review after their visit.</p>`}</div>
      <div id="contact"><h2 class="serif">${openHours(v.hours).length ? "Opening hours and contact" : "Contact"}</h2>
        <div class="contact">${openHours(v.hours).length ? `<table class="hours">${hoursRows}</table>` : ""}
          <dl class="kv">${v.address ? `<dt>Address</dt><dd><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v.name + " " + v.address)}" target="_blank" rel="noopener">${esc(v.address)}</a></dd>` : ""}${v.phone ? `<dt>Phone</dt><dd><a href="tel:${esc(v.phone)}">${esc(v.phone)}</a></dd>` : ""}${v.website ? `<dt>Website</dt><dd><a href="${esc(v.website)}" target="_blank" rel="noopener">${esc(v.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""))}</a></dd>` : ""}</dl></div></div>
    </div>
    <aside class="vbook" id="vbook">
      ${isPreview(v) ? previewHtml(v)
      : deal ? `<h2 class="serif">Book early and save ${deal.max_discount || deal.discount}% on food</h2>
        <div class="vsel"><label>${ic("fork")}<select id="b-meal" aria-label="Meal">${meals.map((m) => `<option value="${m}" ${m === B.meal ? "selected" : ""}>${cap(m)}</option>`).join("")}</select></label>
          <label>${ic("person")}<select id="b-diners" aria-label="Diners">${Array.from({ length: maxD }, (_, i) => i + 1).map((n) => `<option ${n === B.diners ? "selected" : ""} value="${n}">${n} ${n === 1 ? "diner" : "diners"}</option>`).join("")}</select></label></div>
        <div class="dfacts"><span>${ic("card")}${m0(deal.fee_per_diner_cents)} booking fee per diner</span>${S.config.reward_per_booking_cents > 0 ? `<span>${ic("bird")}+${m0(S.config.reward_per_booking_cents)} ${esc(CREDIT)}</span>` : ""}</div>
        <div id="slots"></div>
        <div class="spc"><span>${ic("info")}Special conditions</span><button type="button" class="linklike" id="spc-btn">View</button></div>
        <ul class="rules" id="spc" hidden>${rules.map((c) => `<li>${ic("check")}<span>${esc(c)}</span></li>`).join("")}</ul>
        ${deal.booking_type === "walk_in" ? '<p class="tiny muted" style="margin:10px 0 0">Walk-in deal: come at your time and check in.</p>' : ""}`
      : `<h2 class="serif">No early tables right now</h2><p class="muted">This restaurant doesn't have early tables listed at the moment.</p>`}
    </aside>
  </div>
  <div class="wide"><section class="nearby" id="nearby"></section></div>`);
  const jump = (id, sel) => { const a = document.getElementById(id); if (a) a.onclick = (e) => { e.preventDefault(); document.querySelector(sel).scrollIntoView({ behavior: "smooth" }); }; };
  jump("to-menu", "#menu"); jump("to-contact", "#contact"); jump("to-rev", "#reviews");
  document.querySelectorAll("[data-ph]").forEach((b) => (b.onclick = () => photoDialog(photos, +b.dataset.ph)));
  const lb = document.getElementById("loc-btn"); if (lb) lb.onclick = () => mapDialog(v);
  const sb = document.getElementById("spc-btn"); if (sb) sb.onclick = () => { const u = document.getElementById("spc"); u.hidden = !u.hidden; sb.textContent = u.hidden ? "View" : "Hide"; };
  // nearby restaurants
  if (v.lat && v.lng) rpc("search_venues", { p_lat: v.lat, p_lng: v.lng, p_radius_km: 8, p_limit: 9, p_sort: "distance" }).then((rows) => {
    rows = rows.filter((r) => r.id !== v.id).slice(0, 8);
    const el = document.getElementById("nearby"); if (!el || !rows.length) return;
    el.innerHTML = `<h2 class="serif">Nearby${v.area ? ` ${esc(v.area)}` : ""} restaurants</h2><div class="ncards scroll">${rows.map((r) => `
      <a class="ncard" href="#/r/${esc(r.slug)}?meal=${B.meal}&diners=${B.diners}"><div class="nph">${esc(r.name.charAt(0))}${cardPhoto(r) ? `<img src="${esc(cardPhoto(r))}" alt="" loading="lazy" onerror="this.remove()">` : ""}</div>
        <b>${esc(r.name)}</b><span>${esc([r.area, (r.cuisines || [])[0]].filter(Boolean).join(" • "))}</span>${r.rating != null ? `<span>${stars5(r.rating)} ${Number(r.rating).toFixed(1)}</span>` : ""}</a>`).join("")}</div>`;
  }).catch(() => {});
  if (!deal || isPreview(v)) return;
  const slotsEl = document.getElementById("slots");
  async function fetchAvail() {
    slotsEl.innerHTML = '<p class="loading">Checking tables…</p>';
    const r = await loadAvail([v.id], B.meal, B.diners).catch(() => ({}));
    B.avail = (r[v.id] || {}).days || [];
    const days = B.avail.slice(0, 7);
    if (!days.some((d) => d.open && d.slots.some((s) => s.left > 0 && slotFitsVerifiedHours(v, d.date, s.time)))) { slotsEl.innerHTML = `<p class="muted" style="margin:12px 0">No ${B.meal} tables in the next days. Try another meal or number of diners.</p>`; return; }
    slotsEl.innerHTML = `<div class="ddays">${days.map((day) => {
      const slots = (day.slots || []).filter((s) => slotFitsVerifiedHours(v, day.date, s.time)), open = day.open && slots.some((s) => s.left > 0);
      const head = `<div class="dh ${open ? "" : "off"}">${day.date === today ? "Today" : esc(fmtDate(day.date, { weekday: "short" }))} ${esc(fmtDate(day.date, { day: "numeric" }))}</div>`;
      if (!open) return `<div class="dcol">${head}<span class="badge ghost">–</span><div class="none">No tables</div></div>`;
      return `<div class="dcol">${head}<span class="badge">${slots.find((s) => s.left > 0).discount}% off</span>${slots.map((s) => s.left > 0
        ? `<a class="slot" href="${checkoutHref(v, deal.id, day.date, s.time, B.meal, B.diners)}">${time12(s.time)}${s.discount !== deal.discount ? `<small>${s.discount}% off</small>` : ""}</a>`
        : `<span class="slot off">${time12(s.time)}</span>`).join("")}</div>`;
    }).join("")}</div>`;
  }
  document.getElementById("b-meal").onchange = (e) => { B.meal = e.target.value; fetchAvail(); };
  document.getElementById("b-diners").onchange = (e) => { B.diners = +e.target.value; fetchAvail(); };
  await fetchAvail();
}
function photoDialog(photos, start) {
  if (!photos.length) return;
  const d = document.getElementById("dlg");
  d.classList.add("wide-dlg");
  let i = Math.min(start, photos.length - 1);
  const draw = () => { d.innerHTML = `<div class="phv"><img src="${esc(photos[i])}" alt=""><div class="phbar"><button class="btn grey" type="button" id="ph-p">‹ Previous</button><span>${i + 1} / ${photos.length}</span><button class="btn grey" type="button" id="ph-n">Next ›</button><button class="btn" type="button" id="ph-x">Close</button></div></div>`;
    d.querySelector("#ph-p").onclick = () => { i = (i - 1 + photos.length) % photos.length; draw(); };
    d.querySelector("#ph-n").onclick = () => { i = (i + 1) % photos.length; draw(); };
    d.querySelector("#ph-x").onclick = () => d.close(); };
  d.onclose = () => d.classList.remove("wide-dlg");
  draw(); d.showModal();
}
// 0286: signed-in diners must accept the current Terms (which cover the AI checks) before a new hold. The server's
// guest.terms_summary is the canonical line; this copy is only used if it can't be read. Resolves true once accepted.
const TERMS_SUMMARY_FALLBACK = "By continuing you agree to the Terms and Privacy Policy. Receipts you scan and the reviews and photos you post are read by our AI provider, Anthropic, to check them.";
async function termsDialog() {
  const st = await rpc("guest_terms_status").catch(() => null);
  const summary = st?.summary || TERMS_SUMMARY_FALLBACK;
  const d = document.getElementById("dlg");
  return new Promise((resolve) => {
    let ok = false;
    d.innerHTML = `<h2>We've updated our Terms</h2><p>${esc(summary)}</p>
      <p class="small"><a href="../terms.html" target="_blank" rel="noopener">Terms</a> · <a href="../privacy.html" target="_blank" rel="noopener">Privacy Policy</a></p>
      <div class="ferr" id="e-tg" role="alert" hidden></div>
      <div class="actions"><button class="btn" type="button" id="tg-ok">Agree and continue</button><button class="btn grey" type="button" id="tg-no">Not now</button></div>`;
    d.querySelector("#tg-no").onclick = () => d.close();
    d.querySelector("#tg-ok").onclick = async (ev) => {
      const b = ev.currentTarget; b.disabled = true; b.textContent = "Saving…";
      try { await rpc("accept_guest_terms", { p_version: null, p_source: "web" }); ok = true; d.close(); }
      catch (e) { b.disabled = false; b.textContent = "Agree and continue"; const er = d.querySelector("#e-tg"); er.textContent = friendly(e); er.hidden = false; }
    };
    d.onclose = () => resolve(ok);
    d.showModal();
  });
}
async function mapDialog(v) {
  const d = document.getElementById("dlg");
  d.classList.add("wide-dlg");
  d.innerHTML = `<h2>${esc(v.name)}</h2><p class="muted">${esc(v.address || "")}</p><div id="vmap" class="mapbox small"></div><div class="actions"><a class="btn grey" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v.name + " " + (v.address || ""))}">Open in Google Maps</a><button class="btn" type="button" id="mx">Close</button></div>`;
  d.querySelector("#mx").onclick = () => d.close();
  d.onclose = () => d.classList.remove("wide-dlg");
  d.showModal();
  try {
    await loadLeaflet();
    const m = L.map("vmap").setView([v.lat, v.lng], 16);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors" }).addTo(m);
    L.marker([v.lat, v.lng], { icon: L.divIcon({ className: "ebpin", html: "<span></span>", iconSize: [22, 22], iconAnchor: [11, 22] }) }).addTo(m);
  } catch { document.getElementById("vmap").innerHTML = '<p class="muted" style="padding:16px">The map could not load.</p>'; }
}

/* ───────────────────────────── sign in: phone code (like the app) or email ───────────────────────────── */
const DIALS = [["🇺🇸", "+1"]];
function e164(dial, raw) {
  let d = String(raw || "").replace(/\D/g, "");
  if (String(raw || "").trim().startsWith("+")) return d.length >= 8 && d.length <= 15 && d.startsWith("1") ? "+" + d : null; // explicit +1 entry
  if (dial === "+1" && d.length === 11 && d[0] === "1") d = d.slice(1);
  d = d.replace(/^0+/, "");
  const full = dial.replace("+", "") + d;
  return d.length >= 7 && full.length <= 15 ? "+" + full : null;
}
const prettyPhone = (p) => (p ? `+${String(p).replace(/^\+/, "")}`.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "+1 ($1) $2-$3") : "");
// The SMS consent line under a phone number that gets a sign-in code: the same words as the sign-in page (legalSms).
const SMS_LINE = 'Early Bird texts 1 sign-in code per request. Msg &amp; data rates may apply. Reply STOP to opt out, HELP for help. By continuing you agree to the <a href="../terms.html" target="_blank" rel="noopener">Terms</a> and <a href="../privacy.html" target="_blank" rel="noopener">Privacy Policy</a>.';
// Six boxes over one invisible input: typing, paste and the phone's "From Messages" code suggestion (autocomplete=one-time-code) all fill it.
const codeBoxesHtml = () => `<div class="codebox" id="codebox"><div class="boxes" aria-hidden="true">${"<span></span>".repeat(6)}</div><input id="code-in" class="codein" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="40" aria-label="6-digit code"></div>`;
function bindCodeBoxes(onFull) {
  const inp = document.getElementById("code-in"), box = document.getElementById("codebox"), spans = [...box.querySelectorAll("span")];
  const render = () => { const v = inp.value; spans.forEach((sp, i) => { sp.textContent = v[i] || ""; sp.classList.toggle("cur", i === Math.min(v.length, 5)); }); };
  inp.addEventListener("input", () => { box.classList.remove("bad"); inp.value = inp.value.replace(/\D/g, "").slice(0, 6); render(); if (inp.value.length === 6) onFull(inp.value); });
  box.addEventListener("click", () => inp.focus());
  render(); inp.focus();
  return { value: () => inp.value, clear() { inp.value = ""; render(); inp.focus(); }, error() { box.classList.add("bad"); }, };
}

async function viewSignIn(q) {
  const ownerSetup = (q.next || "").startsWith("#/biz");
  setTitle(ownerSetup ? "Create your restaurant account" : "Sign in");
  funnel("signin_shown");
  const next = q.next || "#/";
  const toLinked = /^#\/(r|book|booking)\b/.test(next);
  const done = async () => {
    rpc("link_device", { p_device: deviceId }).catch(() => {}); // moves anything made on this browser to the account
    if (location.search) history.replaceState(null, "", location.pathname);
    navigate(next.startsWith("#") ? next : "#/");
  };
  if (Auth.session() && (await Auth.token())) return done();
  const st = { method: q.mode === "up" ? "email" : "phone", mode: q.mode === "up" ? "up" : "in", step: 0, dial: "+1", phone: "", e164: "", email: "", first: "", last: "", resendAt: 0, busy: false };
  let tick = null;
  view.cleanup = () => clearInterval(tick);
  const booking = next.startsWith("#/book?");   // the last step of a booking: the table is already held
  const head = () => `<div class="gate">${booking ? '<p style="margin:0 0 6px;font-size:12px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:var(--ember)">Last step</p>' : ""}<h1 class="display">${ownerSetup ? "Create your restaurant account" : booking ? "Sign in to book" : toLinked ? "Sign in to book your table" : "Sign in to book"}</h1>
    <p class="muted" style="font-size:18px">${booking ? "Your table is held. " : ""}${ownerSetup && st.method === "phone" ? "Enter your mobile number. We'll text a code—no password needed." : st.method === "phone" ? "We'll text you a code. New here? An account is made for you." : st.mode === "in" ? "Use the email and password you use in the Early Bird app." : "Create a free account. It works in the Early Bird app too."}</p>${booking ? `<p class="small" style="margin:8px 0 0"><a href="${esc(next)}">‹ Back to your booking</a></p>` : ""}</div>`;
  const legal = `<p class="tiny muted center" style="margin:12px 0 0">By continuing you accept the <a href="../terms.html" target="_blank" rel="noopener">Terms</a> and <a href="../privacy.html" target="_blank" rel="noopener">Privacy Policy</a>.</p>`;
  // phone sign-in only (Twilio toll-free verification, 23 Nov 2026): the SMS consent line, same words as iOS 4bb5615
  const legalSms = `<p class="tiny muted center" style="margin:12px 0 0">Early Bird texts 1 sign-in code per request. Msg &amp; data rates may apply. Reply STOP to opt out, HELP for help. By continuing you agree to the <a href="../terms.html" target="_blank" rel="noopener">Terms</a> and <a href="../privacy.html" target="_blank" rel="noopener">Privacy Policy</a>.</p>`;
  const msgHtml = (m, k) => (m ? `<div class="msg ${k || "err"}" role="alert">${esc(m)}</div>` : "");

  function drawPhone(msg = "", kind = "err") {
    st.method = "phone"; st.step = 0;
    showPage(`${head()}${msgHtml(msg, kind)}
      <form id="pf" class="card" novalidate>
        <label class="field">Phone number</label>
        <input id="p-num" type="tel" inputmode="tel" autocomplete="tel" placeholder="(310) 555-0101 or +1" style="margin-top:-6px" value="${esc(st.phone)}">
        <button class="btn" id="p-go" type="submit" style="margin-top:14px">${ownerSetup ? "Text me a code" : "Next"}</button>
        ${legalSms}</form>
      <p class="center"><button class="linklike" type="button" id="use-email">Use email instead</button></p>`);
    document.getElementById("use-email").onclick = () => { st.method = "email"; drawEmail(); };
    document.getElementById("pf").onsubmit = async (e) => {
      e.preventDefault();
      st.phone = val("p-num");
      const num = e164(st.dial, st.phone);
      if (!num) return drawPhone("Check your phone number and try again.");
      const btn = document.getElementById("p-go"); btn.disabled = true; btn.textContent = "Sending…";
      try { await Auth.sendPhoneCode(num); st.e164 = num; drawCode(); }
      catch (err) { drawPhone(err.message); }
    };
  }
  function drawCode(msg = "", kind = "err") {
    st.step = 1; st.resendAt = st.resendAt > Date.now() ? st.resendAt : Date.now() + 30000;
    showPage(`<div class="gate"><h1 class="display">Enter the code</h1><p class="muted" style="font-size:18px">We texted a 6-digit code to ${esc(prettyPhone(st.e164))}.</p></div>
      ${msgHtml(msg, kind)}
      <div class="card">${codeBoxesHtml()}
        <button class="btn" id="v-go" type="button" style="margin-top:14px" disabled>Verify</button>
        <div class="actions" style="margin-top:12px"><button class="btn grey" id="v-back" type="button">Back</button><button class="btn grey" id="v-resend" type="button" disabled>Resend</button></div></div>`);
    const verify = async (code) => {
      if (st.busy) return; st.busy = true;
      const go = document.getElementById("v-go"); go.disabled = true; go.textContent = "Checking…";
      try { await Auth.verifyPhoneCode(st.e164, code); await done(); }
      catch (err) { st.busy = false; ctl.error(); ctl.clear(); go.textContent = "Verify"; go.disabled = true; const m = document.querySelector(".msg"); if (m) m.remove(); document.getElementById("codebox").insertAdjacentHTML("beforebegin", msgHtml(err.message)); }
    };
    const ctl = bindCodeBoxes((c) => { document.getElementById("v-go").disabled = false; verify(c); });
    document.getElementById("code-in").addEventListener("input", (e) => { document.getElementById("v-go").disabled = e.target.value.length !== 6; });
    document.getElementById("v-go").onclick = () => ctl.value().length === 6 && verify(ctl.value());
    document.getElementById("v-back").onclick = () => { st.resendAt = 0; drawPhone(); };
    const rs = document.getElementById("v-resend");
    clearInterval(tick);
    tick = setInterval(() => { const left = Math.ceil((st.resendAt - Date.now()) / 1000); if (!rs.isConnected) return clearInterval(tick); rs.disabled = left > 0; rs.textContent = left > 0 ? `Resend in ${left}s` : "Resend"; }, 500);
    rs.onclick = async () => { rs.disabled = true; try { await Auth.sendPhoneCode(st.e164); st.resendAt = Date.now() + 30000; ctl.clear(); } catch (err) { drawCode(err.message); } };
  }
  function drawEmail(msg = "", kind = "err") {
    st.method = "email";
    showPage(`${head()}${msgHtml(msg, kind)}
      <form id="af" class="card" novalidate>
        ${st.mode === "up" ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label class="field">First name<input id="a-first" type="text" autocomplete="given-name" value="${esc(st.first)}" required></label><label class="field">Last name<input id="a-last" type="text" autocomplete="family-name" value="${esc(st.last)}" required></label></div>` : ""}
        <label class="field">Email<input id="a-email" type="email" autocomplete="email" inputmode="email" value="${esc(st.email)}" required></label>
        <label class="field">Password<input id="a-pw" type="password" autocomplete="${st.mode === "in" ? "current-password" : "new-password"}" minlength="8" required></label>
        <button class="btn" id="a-go" type="submit">${st.mode === "in" ? "Sign in" : "Create account"}</button>
        ${st.mode === "in" ? `<p class="center small" style="margin:14px 0 0"><button class="linklike" type="button" id="a-forgot">Forgot password?</button></p>` : legal}
      </form>
      <p class="center">${st.mode === "in" ? `New to Early Bird? <button class="linklike" type="button" id="a-swap">Create an account</button>` : `Already have an account? <button class="linklike" type="button" id="a-swap">Sign in</button>`}<br><button class="linklike" type="button" id="use-phone" style="margin-top:10px">Use my phone number instead</button></p>`);
    document.getElementById("use-phone").onclick = () => drawPhone();
    document.getElementById("a-swap").onclick = () => { st.mode = st.mode === "in" ? "up" : "in"; drawEmail(); };
    const forgot = document.getElementById("a-forgot");
    if (forgot) forgot.onclick = async () => {
      const email = (st.email = val("a-email"));
      if (!/^\S+@\S+\.\S+$/.test(email)) return drawEmail("Type your email above first, then tap Forgot password.");
      try { await Auth.reset(email); drawEmail("Check your email for a link to set a new password.", "ok"); } catch (e) { drawEmail(e.message); }
    };
    document.getElementById("af").onsubmit = async (e) => {
      e.preventDefault();
      const email = (st.email = val("a-email")), pw = document.getElementById("a-pw").value;
      st.first = val("a-first"); st.last = val("a-last");
      if (!/^\S+@\S+\.\S+$/.test(email)) return drawEmail("Check your email address and try again.");
      if (pw.length < 8) return drawEmail("Choose a longer password (8+ characters).");
      const btn = document.getElementById("a-go"); btn.disabled = true; btn.textContent = "One moment…";
      try {
        if (st.mode === "in") await Auth.signIn(email, pw);
        else { if (!st.first) { btn.disabled = false; return drawEmail("Please add your first name."); } await Auth.signUp(email, pw, st.first, st.last); }
        await done();
      } catch (err) { drawEmail(err.message); }
    };
  }
  if (st.method === "email") drawEmail(q.reset ? "Your password was changed. Sign in with it." : "", "ok"); else drawPhone(q.reset ? "Your password was changed. Sign in with it." : "", "ok");
}

/* ───────────────────────────── checkout: "Make a booking" ───────────────────────────── */
// Diets and allergies: no separate consent prompt (owner, 23 Nov 2026: "Privacy Policy only"). The Privacy Policy and the
// Consumer Health Data Privacy Policy cover a diet or allergy written in the request.
// The diet pills on the booking step: the same keys and labels as the iPhone and Android apps (VisitDetails.diets).
const DIETS = [["vegetarian", "Vegetarian"], ["vegan", "Vegan"], ["pescatarian", "Pescatarian"], ["gluten_free", "Gluten-free"],
  ["dairy_free", "Dairy-free"], ["nut_free", "Nut-free"], ["halal", "Halal"], ["kosher", "Kosher"], ["no_pork", "No pork"]];
// What the restaurant gets for this booking (0299 set_booking_details): exactly what's on the sheet, cleared fields as empty.
// Sent just before the booking is confirmed (and before a card payment); one retry, and a failure never stops the booking.
async function saveVisit(id, d) {
  if (!id || !d) return;
  const t = (x) => String(x || "").trim().slice(0, 120) || null;
  const send = () => rpc("set_booking_details", { p_device: deviceId, p_booking: id, p_details: { dietary: d.dietary || [], allergies: t(d.allergies), note: t(d.request) } });
  try { await send(); } catch { try { await sleep(800); await send(); } catch { /* the booking goes ahead */ } }
}
const HEALTH_WORDS = /\b(allerg\w*|intoleran\w*|anaphyla\w*|epi-?pen|coeliac|celiac|gluten\w*|dairy|lactose|(tree )?nuts?|peanuts?|shellfish|sesame|soy|eggs?|vegan|vegetarian|pescatarian|halal|kosher|diets?|dietary|diabet\w*|pregnan\w*)\b/i;
function normalisePhone(raw) {
  const t = String(raw || "").trim(), digits = t.replace(/\D/g, "");
  if (t.startsWith("+")) return digits.length >= 8 && digits.length <= 15 ? "+" + digits : null;
  if (digits.length === 10) return "+1" + digits;
  if (digits.length === 11 && digits[0] === "1") return "+" + digits;
  return null;
}
async function viewCheckout(q) {
  setTitle("Make a booking");
  // One page: party, details, payment and one "Pay and book" button (like Apple Pay checkouts). If something is
  // missing, that field is marked, scrolled to and focused, with a line saying what to add.
  const C = { hold: null, venue: null, profile: null, intent: null, timer: null, done: false, paying: false, details: null, cardComplete: false, busy: false };
  const slug = q.v, wanted = { deal: q.deal, date: q.date, time: q.time, meal: q.meal || "dinner", diners: Number(q.diners) || 2, option: q.opt === "nodrink" ? "nodrink" : "standard" };
  if (!slug || !wanted.deal || !wanted.date || !wanted.time) return go("/");
  const guest = !Auth.session();   // a visitor: the table is held for this browser; sign-in comes on the last button
  const [page, profile] = await Promise.all([rpc("venue_page", { p_slug: slug }), guest ? Promise.resolve({}) : rpc("profile"), loadConfig()]);
  if (!page?.venue) return go("/");
  C.venue = page.venue; C.profile = profile;
  const v = C.venue;
  // overlapping_booking (0220): one table per 90 minutes, any restaurant; the server's line says which one, with a link to it
  const out = (msg, e) => { const other = e?.code === "overlapping_booking" && e.hint;
    if (e?.code === "not_yet_bookable") return showPage(`<div class="sheethead"><h1>${esc(v.name)}</h1><a class="x" href="#/r/${esc(v.slug)}" aria-label="Close">${ic("x")}</a></div>${previewHtml(v)}<a class="btn pale" href="#/r/${esc(v.slug)}" style="margin-top:12px">See ${esc(v.name)}</a>`, { wash: false });
    showPage(`<div class="sheethead"><h1>${other ? "You already have a table then" : "Couldn't hold that table"}</h1><a class="x" href="#/r/${esc(v.slug)}" aria-label="Close">${ic("x")}</a></div><div class="msg err">${esc(msg)}</div>${other ? `<a class="btn" href="#/booking/${esc(other)}">View booking</a><a class="btn pale" href="#/r/${esc(v.slug)}" style="margin-top:10px">Choose another time</a>` : `<a class="btn" href="#/r/${esc(v.slug)}">Choose another time</a>`}`, { wash: false }); };
  const holdOnce = () => rpc("hold", { p_device: deviceId, p_deal: wanted.deal, p_date: wanted.date, p_time: wanted.time, p_diners: wanted.diners, p_meal: wanted.meal, p_option: wanted.option });
  const makeHold = async () => {
    try { C.hold = await holdOnce(); }
    catch (e) { if (e.code !== "terms_required" || !(await termsDialog())) throw e; C.hold = await holdOnce(); }   // 0286
  };
  const hd = () => C.hold;
  const payNeeded = () => hd().payment_mode === "stripe" && hd().amount_due_cents > 0;
  const prepPayment = async () => {
    if (guest) { C.intent = null; C.guestPay = false; C.guestToken = null; if (payNeeded()) await startGuestPay(); return; }
    C.intent = payNeeded() ? await pay("intent", { claim_id: hd().booking_id }) : null;
  };
  // Pay first, sign in later (owner, 24 Nov 2026: "let them buy the booking, super frictionless"; backend 0317): a visitor
  // pays at once (the card is only authorised), the server checks the phone and the hold, then charges and confirms. The
  // booking stays a guest booking, managed by its private link, until they verify their number. If guest checkout is off
  // or can't start, the visitor signs in on the sheet as before.
  async function startGuestPay() {
    try {
      const gs = await rpc("guest_checkout_start", { p_device: deviceId, p_booking: hd().booking_id });
      C.guestToken = gs.token;
      C.intent = await pay("guest_intent", { booking_id: hd().booking_id, guest_token: C.guestToken });
      C.guestPay = true;
    } catch { C.intent = null; C.guestPay = false; C.guestToken = null; }
  }
  if (isPreview(v)) return out(ERR.not_yet_bookable, { code: "not_yet_bookable" });   // don't even try to hold
  funnel("time_picked", v.id);
  try { await makeHold(); await prepPayment(); } catch (e) { if (e.code === "not_signed_in") throw e; return out(friendly(e), e); }
  C.details = { name: [profile.first_name, profile.last_name].filter(Boolean).join(" ").replace(/^Early Bird diner$/, ""), phone: profile.phone || "", request: "", dietary: [], allergies: "", share: true, marketing: false, accepted: false, venueRef: "", bookedWithVenue: false, firstVisit: null };
  // Saved considerations, diet and allergies follow the diner (0299; owner + legal, 24 Nov 2026): the hold's details_prefill
  // fills the fields; the diner can edit or clear anything, and the restaurant gets only what's left on the sheet.
  { const pf = hd()?.details_prefill || {};
    C.details.dietary = (pf.dietary || []).filter((k) => DIETS.some(([x]) => x === k));
    C.details.allergies = String(pf.allergies || "").slice(0, 120); C.details.request = String(pf.considerations || pf.note || "").slice(0, 120); }
  // Back from signing in: put back what the visitor had typed (same table only), then they pay.
  const DRAFT = "eb.web.draft", draftKey = [slug, wanted.deal, wanted.date, wanted.time].join("|");
  let resumed = false, autoGo = false;
  try { const dr = JSON.parse(sstore.get(DRAFT) || "null"); if (dr && dr.key === draftKey && !guest) {
    const dd = dr.details || {};
    Object.assign(C.details, dd, { name: dd.name || C.details.name, phone: dd.phone || C.details.phone,
      // a known account's saved diet, allergies and considerations fill in whatever the visitor left empty (0299)
      dietary: dd.dietary?.length ? dd.dietary : C.details.dietary, allergies: dd.allergies || C.details.allergies, request: dd.request || C.details.request });
    resumed = true; autoGo = !!dr.auto; } } catch { /* ignore */ }
  if (!guest) sstore.set(DRAFT, null);
  // "Email me Early Bird news and offers" (0298; owner, 24 Nov 2026: ticked, and you can untick it). Asked only of someone
  // who has never answered: a signed-in diner with any earlier answer (here, in Settings or at sign-up) isn't asked again.
  // news: true/false = the box's state, undefined = no box (nothing is sent).
  if (C.details.news === undefined) C.details.news = true;
  if (!guest) { try { const ec = await rpc("email_consent", {}); if (!ec || ec.source) C.details.news = undefined; } catch { C.details.news = undefined; } }
  const unmount = () => { try { C.paymentEl?.destroy(); C.expressEl?.destroy(); } catch { /* ignore */ } C.paymentEl = C.expressEl = null; };
  view.cleanup = () => { clearInterval(C.timer); unmount(); if (C.hold && !C.intent && !C.done) rpc("release_hold", { p_device: deviceId, p_claim: C.hold.booking_id }).catch(() => {}); };

  function startTimer() {
    clearInterval(C.timer);
    const tick = () => {
      const el = document.getElementById("timer"); if (!el) return;
      const ms = new Date(C.hold.expires_at) - Date.now();
      if (ms <= 0) { clearInterval(C.timer); el.textContent = "0:00"; if (!C.done && !C.paying) { const b = document.getElementById("expired"); if (b) b.hidden = false; const g = document.getElementById("c-go"); if (g) g.disabled = true; } return; }
      const s = Math.floor(ms / 1000);
      el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
      el.classList.toggle("low", s < 60);
    };
    tick(); C.timer = setInterval(tick, 1000);
  }
  const reqText = () => (hd().requirements || []).map((r) => `${r.per_person} ${r.label.toLowerCase()} per person`).join(", ");
  const rules = () => { const r = [...(v.deal?.conditions || [])]; if (reqText() && hd().option !== "nodrink") r.unshift(`Order ${reqText()}`); if (!r.some((c) => /15 ?min/i.test(c))) r.unshift("Arrive within 15 minutes of your time"); return r; };
  const cfg = S.config;
  // a tester's booking at a preview restaurant (0263): Stripe test mode, nothing is charged
  const testBadge = (mode) => (hd()?.is_test ? '<span class="testbadge">Test booking: no real charge · card 4242 4242 4242 4242</span>' : mode === "test" ? '<span class="testbadge">TEST MODE · card 4242 4242 4242 4242</span>' : "");
  const due = () => (C.intent ? C.intent.amount_cents : hd().amount_due_cents);
  // Signing in happens here, in the booking step (owner, 24 Nov 2026: no separate sign-in page): the phone number on the
  // sheet gets a code, the code is typed (or auto-filled) right here, and after the day's 2 codes (0294) or on "Use email
  // instead" it's email and password, also here. Then the step reloads as the account and carries on to book or pay.
  C.si = C.si || { phase: "phone", e164: "", email: "", resendAt: 0, busy: false, msg: "", kind: "err" };
  const goLabel = () => (guest && C.guestPay ? `Pay ${money(due())} and book` : guest ? (C.si.phase === "code" ? "Verify and continue" : C.si.phase === "email" ? "Sign in and continue" : "Continue") : payNeeded() ? `Pay ${money(due())} and book` : "Book now");

  const summaryMobile = () => {
    const h = hd();
    return `<div class="sheethead"><div><h1>Make a booking</h1><div class="green small" style="margin-top:6px;display:flex;gap:8px;align-items:center">${ic("seal")}Guaranteed booking • Flexible cancellation</div></div><a class="x" href="#/r/${esc(v.slug)}" aria-label="Close">${ic("x")}</a></div>
      <div class="sumrow">${thumbHtml(v)}<div><span class="deal-pill">${ic("tag")}${h.discount}% off food bill</span><div class="nm">${esc(v.name)}</div>
      <div class="muted">${time12(h.time)}, ${esc(fmtLong(h.date))}</div></div></div>
      <div class="holdpill">Table held for <span class="timer" id="timer">–</span></div>
      <div id="expired" class="msg err" hidden>Your hold ran out. <a href="#/r/${esc(v.slug)}">Choose a time again</a>.</div>`;
  };
  const summaryDesk = () => {
    const h = hd();
    return `<aside class="coright"><div class="holdbar"><span class="hb-l">We're holding this table for you for the next</span><span class="hb-s">Table held for</span> <b id="timer">–</b></div>
      <div id="expired" class="msg err" hidden>Your hold ran out. <a href="#/r/${esc(v.slug)}">Choose a time again</a>.</div>
      <div class="cowhen">${time12(h.time)}, ${esc(fmtDate(h.date, { weekday: "long", day: "numeric", month: "long" }))}</div>
      <span class="deal-pill">${ic("tag")}${h.discount}% off food bill</span>
      <div class="covenue">${thumbHtml(v)}<div><b>${esc(v.name)}</b>${v.rating != null ? `<div>${stars5(v.rating)} ${Number(v.rating).toFixed(1)} (${v.review_count})</div>` : ""}
        ${v.address ? `<div class="muted">${ic("pin")}${esc(v.address)}</div>` : ""}${cuisineText(v) ? `<div class="muted">${ic("fork")}${esc(cuisineText(v))}</div>` : ""}</div></div>
      ${linesHtml()}
      <div class="assure"><span>${ic("check")}Guaranteed booking</span><span>${ic("cancel")}Flexible cancellation</span></div></aside>`;
  };
  const linesHtml = () => {
    const h = hd();
    return `<div class="lines"><div><span>Booking fee${h.fee_per_diner_cents != null ? ` (${h.diners} × ${money(h.fee_per_diner_cents)})` : ""}</span><span>${money(h.fee_cents)}</span></div>
      ${h.promo_cents > 0 ? `<div class="g"><span>Free booking fee</span><span>−${money(h.promo_cents)}</span></div>` : ""}
      ${h.credit_cents - (h.promo_cents || 0) > 0 ? `<div class="g"><span>Paid from your ${esc(CREDIT)}</span><span>−${money(h.credit_cents - (h.promo_cents || 0))}</span></div>` : ""}
      ${h.credit_kept_cents > 0 && h.amount_due_cents > 0 ? `<div class="k"><span>${money(h.credit_kept_cents)} credit saved for a fee it covers in full</span></div>` : ""}
      <div class="tot"><span>To pay now</span><span>${money(due())}</span></div>
      <div class="g"><span>${ic("check")} Est. savings on food</span><span>${m0(h.saving_cents)}</span></div>
      ${cfg.reward_per_booking_cents > 0 ? `<div class="n"><span>${ic("bird")} ${esc(CREDIT)} you'll earn</span><span>+${money(cfg.reward_per_booking_cents)}</span></div>` : ""}</div>`;
  };
  const field = (id, label, input, hint = "") => `<div class="grow-f" id="w-${id}"><label for="${id}">${label}</label>${input}${hint ? `<div class="fhint">${hint}</div>` : ""}<div class="ferr" id="e-${id}" role="alert" hidden></div></div>`;

  function formHtml(msg) {
    const d = C.details, h = hd();
    return `${msg ? `<div class="msg err" role="alert">${esc(msg)}</div>` : resumed ? `<div class="msg ok" role="status">You're signed in. Check your details${payNeeded() ? " and pay" : ""} to book.</div>` : ""}
      <section class="grp"><h2 class="grp-h">Your table</h2>
        <div class="grow"><span>Diners</span><div class="stepper"><button type="button" id="d-minus" aria-label="Fewer diners" ${h.diners <= 1 ? "disabled" : ""}>−</button><span id="d-n" aria-live="polite">${h.diners}</span><button type="button" id="d-plus" aria-label="More diners" ${h.diners >= h.max_diners ? "disabled" : ""}>+</button></div></div>
        ${h.nodrink_discount ? `<div class="grow col"><span>Discount</span><div class="seg" role="radiogroup" aria-label="Discount option">
          <button type="button" role="radio" data-opt="standard" aria-checked="${h.option === "standard"}"><b>${h.standard_discount}% off food</b><small>${reqText() ? esc(reqText()) : "Nothing extra"}</small></button>
          <button type="button" role="radio" data-opt="nodrink" aria-checked="${h.option === "nodrink"}"><b>${h.nodrink_discount}% off food</b><small>No drinks needed</small></button></div></div>` : ""}
      </section>
      ${h.reservation_url ? `<section class="grp"><h2 class="grp-h">Book with ${esc(v.name)} first</h2>
        <p class="small muted" style="margin:0 0 10px">This restaurant takes reservations on its own site. Book ${time12(h.time)}, ${esc(fmtLong(h.date))} for ${h.diners}, then come back to add your ${h.discount}% off.</p>
        <a class="btn pale" href="${esc(h.reservation_url)}" target="_blank" rel="noopener">Open ${esc(v.name)} booking</a>
        ${field("c-ref", "Reservation name or number <span class=\"optl\">optional</span>", `<input id="c-ref" type="text" maxlength="80" value="${esc(d.venueRef)}">`)}
        <div class="grow-f" id="w-c-bv"><label class="check" style="margin:0"><input type="checkbox" id="c-bv" ${d.bookedWithVenue ? "checked" : ""}><span>I've booked ${time12(h.time)} with ${esc(v.name)}</span></label><div class="ferr" id="e-c-bv" role="alert" hidden></div></div></section>` : ""}
      <section class="grp"><h2 class="grp-h">Your details</h2>
        ${field("c-name", "Name", `<input id="c-name" type="text" autocomplete="name" maxlength="80" value="${esc(d.name)}" placeholder="First and last name">`)}
        ${guest && C.guestPay ? field("c-phone", "Mobile", `<input id="c-phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="32" placeholder="(310) 555-0101" value="${esc(d.phone)}">`, "For this booking. Apple Pay or Google Pay can fill this in.")
          + field("c-email", "Email", `<input id="c-email" type="email" autocomplete="email" inputmode="email" maxlength="120" placeholder="you@example.com" value="${esc(d.email || "")}">`, "For this booking.")
          : guest ? field("c-phone", "Your phone number", `<input id="c-phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="32" placeholder="(310) 555-0101" value="${esc(d.phone)}" ${C.si.phase === "code" ? "readonly" : ""}>`, SMS_LINE)
          : field("c-phone", "Mobile", `<input id="c-phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="32" placeholder="(310) 555-0101" value="${esc(d.phone)}">`, "Only for this booking, if the restaurant needs to reach you.")}
        <fieldset class="fv visit"><legend>Would you like the restaurant to make any special considerations for your booking, so you're treated like a regular? <em>Optional</em></legend>
          ${DIETS.map(([k, l]) => `<label><input type="checkbox" name="c-diet" value="${k}" ${d.dietary.includes(k) ? "checked" : ""}><span>${l}</span></label>`).join("")}</fieldset>
        ${field("c-all", "Allergies", `<input id="c-all" type="text" maxlength="120" value="${esc(d.allergies)}" placeholder="e.g. peanuts, shellfish">`, "We'll save this to your account so every restaurant you book knows. Edit or clear it any time in Profile.")}
        ${field("c-req", "A note for the restaurant", `<input id="c-req" type="text" maxlength="120" value="${esc(d.request)}" placeholder="A high chair, a window seat, a birthday…">`)}
      </section>
      ${payNeeded() && guest && !C.guestPay ? `<section class="grp"><h2 class="grp-h">Payment</h2><p class="small muted" style="margin:0">After the code, pay ${money(due())} with Apple Pay, Google Pay or a card. Your table stays held.</p></section>`
        : payNeeded() ? `${guest && C.guestPay ? '<p class="small" style="margin:18px 0 -4px">Your card is only held now. We charge it once your booking is confirmed; if it can\'t be, the hold is released and you\'re not charged.</p>' : ""}<section class="grp"><h2 class="grp-h">Payment</h2><div id="express-element"></div><div id="pay-element"></div><div class="ferr" id="e-card" role="alert" hidden></div></section>` : ""}
      <details class="disc"><summary><b>Early Bird conditions</b><span>${esc(rules().slice(0, 2).join(" · "))}</span></summary><ul class="rules">${rules().map((c) => `<li>${ic("check")}<span>${esc(c)}</span></li>`).join("")}</ul></details>
      <details class="disc"><summary><b>Cancellation policy</b><span>All of the fee back as ${esc(CREDIT)} within ${cfg.cancel_full_credit_minutes} minutes</span></summary>
        <div class="policy">Cancellations come back as ${esc(CREDIT)} for booking fees on other Early Bird bookings, used first on your next one, for ${cfg.credit_valid_days} days.
        <table><tr><td>Within ${cfg.cancel_full_credit_minutes} minutes of booking</td><td>The whole fee</td></tr><tr><td>Later, before the day</td><td>${cfg.cancel_before_day_percent}% of the fee</td></tr><tr><td>On the day, or no-show</td><td>Nothing</td></tr></table></div></details>
      <div class="lines-m">${linesHtml()}</div>
      ${npNote(v)}
      <div class="grow-f agree" id="w-c-ok"><label class="check"><input type="checkbox" id="c-ok" ${d.accepted ? "checked" : ""}><span>I agree to the <a href="../terms.html" target="_blank" rel="noopener">Terms</a>, <a href="../terms.html#6-the-discount-and-the-rules-for-it" target="_blank" rel="noopener">deal rules</a> and <a href="../terms.html#7-cancelling" target="_blank" rel="noopener">cancellation policy</a>, including <a href="../terms.html#19-disputes-and-arbitration" target="_blank" rel="noopener">binding individual arbitration</a>. If I arrive more than 15 minutes late or break the deal rules, I lose the deal and any booking fee I paid.</span></label><div class="ferr" id="e-c-ok" role="alert" hidden></div></div>
      <fieldset class="fv"><legend>Been to ${esc(v.name)} before? <em>Optional</em></legend>
        <label><input type="radio" name="c-fv" value="true" ${d.firstVisit === true ? "checked" : ""}><span>First time here</span></label>
        <label><input type="radio" name="c-fv" value="false" ${d.firstVisit === false ? "checked" : ""}><span>Been before</span></label></fieldset>
      ${guest && C.guestPay ? "" : `<label class="check small"><input type="checkbox" id="c-sh" ${d.share ? "checked" : ""}><span>Share my name, mobile number and email with ${esc(v.name)}, so they can contact me about my bookings</span></label>
      <label class="check small"><input type="checkbox" id="c-mk" ${d.marketing ? "checked" : ""}><span>Let ${esc(v.name)} send me offers through Early Bird</span></label>`}
      ${d.news !== undefined ? `<label class="check small"><input type="checkbox" id="c-nw" ${d.news ? "checked" : ""}><span>Email me Early Bird news and offers</span></label>` : ""}
      ${guest && !C.guestPay ? siHtml() : ""}
      <div class="paybar"><div class="paysum"${guest && C.guestPay ? ' style="min-width:0;max-width:112px"' : ""}><b>${money(due())}</b>${guest && C.guestPay ? '<span style="font-size:11.5px;line-height:1.25">Held now, charged once confirmed</span>' : ""}<span>${guest && C.guestPay ? "" : guest && payNeeded() && !C.guestPay ? "to pay after sign-in" : payNeeded() ? "to pay now" : due() === 0 && h.credit_cents > 0 ? (h.promo_cents >= h.credit_cents ? "free booking fee" : "covered by credit") : "nothing to pay"}</span></div><button class="btn" id="c-go" type="button"${guest && C.guestPay ? ' style="white-space:nowrap;min-width:0;padding-left:14px;padding-right:14px;font-size:clamp(13.5px,4.3vw,18px)"' : ""}>${goLabel()}</button></div>
      ${testBadge(C.intent?.mode || h.stripe_mode)}`;
  }

  let funnelDetails = false;
  function draw(msg) {
    unmount();
    if (!funnelDetails) { funnelDetails = true; funnel("details", v.id, { booking_id: hd().booking_id }); }
    const body = formHtml(msg);
    if (isDesk()) showPage(`<div id="co"><div class="cotop"><a href="#/r/${esc(v.slug)}">‹ Back to ${esc(v.name)}</a></div><h1 class="cohead">Finalise your booking</h1><div class="cogrid"><div class="coleft">${body}</div>${summaryDesk()}</div></div>`, { size: "wide" });
    else showPage(`<div id="co">${summaryMobile()}${body}</div>`, { wash: false });
    startTimer();
    bind();
    if (C.intent) mountPayment();
  }
  const capture = () => {
    const d = C.details;
    d.name = val("c-name"); d.phone = val("c-phone"); if (document.getElementById("c-email")) d.email = val("c-email"); d.request = val("c-req"); d.allergies = val("c-all");
    d.dietary = [...document.querySelectorAll('input[name="c-diet"]:checked')].map((x) => x.value);
    d.share = !!document.getElementById("c-sh")?.checked; d.marketing = !!document.getElementById("c-mk")?.checked; d.accepted = !!document.getElementById("c-ok")?.checked;
    if (document.getElementById("c-nw")) d.news = document.getElementById("c-nw").checked;
    const fv = document.querySelector('input[name="c-fv"]:checked'); d.firstVisit = fv ? fv.value === "true" : null; // optional; tells the restaurant (0200)
    if (document.getElementById("c-ref")) { d.venueRef = val("c-ref"); d.bookedWithVenue = document.getElementById("c-bv").checked; }
  };
  // Change party size or discount option: take a fresh hold with the new choice (a started card payment can't be re-priced).
  async function rehold(change) {
    if (C.busy) return; C.busy = true;
    capture(); Object.assign(wanted, change);
    try { await makeHold(); await prepPayment(); C.busy = false; draw(); }
    catch (e) { C.busy = false; if (e.code === "not_signed_in") throw e; if (e.code === "overlapping_booking") return out(friendly(e), e); draw(friendly(e)); }
  }
  const clearErr = (id) => { document.getElementById("w-" + id)?.classList.remove("bad"); const e = document.getElementById("e-" + id); if (e) e.hidden = true; };
  const showErr = (id, text) => {
    const w = document.getElementById("w-" + id) || document.getElementById(id), e = document.getElementById("e-" + id);
    w?.classList.add("bad"); if (e) { e.textContent = text; e.hidden = false; }
    (w || e)?.scrollIntoView({ block: "center", behavior: "smooth" });
    const input = document.getElementById(id); if (input && input.focus) setTimeout(() => input.focus({ preventScroll: true }), 300);
  };
  // The first thing missing, in the order it appears on the page.
  function firstProblem({ skipCard = false, wallet = false } = {}) {
    capture();
    const d = C.details, h = hd();
    if (guest && C.guestPay) {   // pay-first: a wallet fills in name, phone and email; a typed card needs them here
      if (!wallet && d.name.trim().length < 2) return ["c-name", "Add your name for the booking."];
      if (!wallet && !normalisePhone(d.phone)) return ["c-phone", d.phone ? "That doesn't look like a mobile number. Use 10 digits, or + and your country code." : "Add your mobile number."];
      if (!wallet && !/^\S+@\S+\.\S+$/.test(d.email || "")) return ["c-email", "Add your email address."];
      if (!skipCard && !C.cardComplete) return ["card", "Add your card details, or use Apple Pay / Google Pay above."];
      if (!d.accepted) return ["c-ok", "Tick to agree to the conditions."];
      return null;
    }
    if (d.name.trim().length < 2) return ["c-name", "Add your name for the booking."];
    if (!normalisePhone(d.phone)) return ["c-phone", d.phone ? "That doesn't look like a mobile number. Use 10 digits, or + and your country code." : "Add your mobile number."];
    if (h.reservation_url && !d.bookedWithVenue) return ["c-bv", `Book with ${v.name} first, then tick this.`];
    if (!skipCard && payNeeded() && !C.cardComplete) return ["card", "Add your card details, or use Apple Pay / Google Pay above."];
    if (!d.accepted) return ["c-ok", "Tick to agree to the conditions."];
    return null;
  }
  function bind() {
    const h = hd();
    document.getElementById("d-minus").onclick = () => h.diners > 1 && rehold({ diners: h.diners - 1 });
    document.getElementById("d-plus").onclick = () => h.diners < h.max_diners && rehold({ diners: h.diners + 1 });
    document.querySelectorAll("[data-opt]").forEach((b) => (b.onclick = () => b.dataset.opt !== h.option && rehold({ option: b.dataset.opt })));
    ["c-name", "c-phone", "c-ref"].forEach((id) => document.getElementById(id)?.addEventListener("input", () => clearErr(id)));
    document.getElementById("c-ok").addEventListener("change", () => clearErr("c-ok"));
    document.getElementById("c-bv")?.addEventListener("change", () => clearErr("c-bv"));
    document.getElementById("c-go").onclick = submit;
    if (guest) bindSignIn();
  }
  function siHtml() {
    const si = C.si, m = si.msg ? `<div class="msg ${si.kind}" role="alert">${esc(si.msg)}</div>` : "";
    if (si.phase === "code") return `<section class="grp" id="si"><h2 class="grp-h">Enter the code</h2>${m}<p class="small muted" style="margin:0 0 10px">We texted a 6-digit code to ${esc(prettyPhone(si.e164))}.</p>${codeBoxesHtml()}
      <p class="small" style="margin:12px 0 0"><button class="linklike" type="button" id="si-resend" disabled>Resend</button> · <button class="linklike" type="button" id="si-change">Change number</button> · <button class="linklike" type="button" id="si-email">Use email instead</button></p></section>`;
    if (si.phase === "email") return `<section class="grp" id="si"><h2 class="grp-h">Sign in with email</h2>${m}
      <label class="field">Email<input id="si-em" type="email" autocomplete="email" inputmode="email" value="${esc(si.email)}"></label>
      <label class="field">Password<input id="si-pw" type="password" autocomplete="current-password"></label>
      <p class="small" style="margin:8px 0 0"><button class="linklike" type="button" id="si-forgot">Forgot password?</button> · <button class="linklike" type="button" id="si-phone">Use a text code instead</button></p></section>`;
    return `<div id="si" class="small muted" style="margin:6px 0 0">${m}Continue texts a code to your phone number to sign you in. New here? An account is made for you. <button class="linklike" type="button" id="si-email">Use email instead</button></div>`;
  }
  let siTick = null, funnelSignin = false;
  // the sign-in step in the sheet (0316 funnel): counted once, when a visitor first moves on to it
  const signinShown = () => { if (!funnelSignin) { funnelSignin = true; funnel("signin_shown", v.id, { booking_id: hd().booking_id }); } };
  function bindSignIn() {
    const si = C.si;
    const em = document.getElementById("si-email"); if (em) em.onclick = () => { signinShown(); capture(); si.phase = "email"; si.msg = ""; draw(); document.getElementById("si-em")?.focus(); };
    const ph = document.getElementById("si-phone"); if (ph) ph.onclick = () => { capture(); si.phase = "phone"; si.msg = ""; draw(); };
    const ch = document.getElementById("si-change"); if (ch) ch.onclick = () => { capture(); si.phase = "phone"; si.msg = ""; si.resendAt = 0; draw(); document.getElementById("c-phone")?.focus(); };
    const fg = document.getElementById("si-forgot"); if (fg) fg.onclick = async () => {
      capture(); si.email = val("si-em");
      if (!/^\S+@\S+\.\S+$/.test(si.email)) { si.msg = "Type your email above first, then tap Forgot password."; si.kind = "err"; return draw(); }
      try { await Auth.reset(si.email); si.msg = "Check your email for a link to set a new password."; si.kind = "ok"; } catch (e) { si.msg = e.message; si.kind = "err"; }
      draw();
    };
    if (si.phase === "code") {
      const ctl = bindCodeBoxes((c) => verifyCode(c, ctl));
      const rs = document.getElementById("si-resend");
      clearInterval(siTick);
      siTick = setInterval(() => { if (!rs.isConnected) return clearInterval(siTick); const left = Math.ceil((si.resendAt - Date.now()) / 1000); rs.disabled = left > 0; rs.textContent = left > 0 ? `Resend in ${left}s` : "Resend"; }, 500);
      rs.onclick = () => { capture(); sendCode(true); };
    }
  }
  const LIMIT_RE = /today's \d+ text codes|daily limit|text codes for this number/i;
  async function sendCode(again = false) {
    const si = C.si, num = normalisePhone(C.details.phone);
    signinShown();
    if (!num) return showErr("c-phone", "That doesn't look like a mobile number. Use 10 digits, or + and your country code.");
    const btn = document.getElementById("c-go"); btn.disabled = true; btn.textContent = "Sending…";
    try { await Auth.sendPhoneCode(num); si.e164 = num; si.phase = "code"; si.resendAt = Date.now() + 30000; si.msg = again ? "We sent a new code." : ""; si.kind = "ok"; }
    catch (e) {
      // after the day's 2 codes for this number (0294): email and password, right here
      if (LIMIT_RE.test(e.message || "")) { si.phase = "email"; si.msg = "You've had today's 2 text codes for this number. Sign in with your email and password instead."; si.kind = "info"; }
      else { si.msg = e.message || friendly(e); si.kind = "err"; }
    }
    draw();
  }
  async function verifyCode(code, ctl) {
    const si = C.si; if (si.busy) return; si.busy = true;
    const btn = document.getElementById("c-go"); btn.disabled = true; btn.textContent = "Checking…";
    try { await Auth.verifyPhoneCode(si.e164, code); await signedIn(); }
    catch (e) { si.busy = false; ctl?.error(); ctl?.clear(); btn.disabled = false; btn.textContent = goLabel(); const box = document.getElementById("codebox"); document.querySelector("#si .msg")?.remove(); box?.insertAdjacentHTML("beforebegin", `<div class="msg err" role="alert">${esc(e.message || friendly(e))}</div>`); }
  }
  async function emailSignIn() {
    const si = C.si; si.email = val("si-em"); const pw = document.getElementById("si-pw")?.value || "";
    if (!/^\S+@\S+\.\S+$/.test(si.email)) { si.msg = "Check your email address and try again."; si.kind = "err"; return draw(); }
    if (!pw) { si.msg = "Type your password."; si.kind = "err"; return draw(); }
    const btn = document.getElementById("c-go"); btn.disabled = true; btn.textContent = "Signing in…";
    try { await Auth.signIn(si.email, pw); await signedIn(); }
    catch (e) { si.msg = e.message || friendly(e); si.kind = "err"; draw(); }
  }
  // Signed in: move this browser's things to the account, keep what was typed, and reload the step as the account. The
  // next hold (as the account) replaces the visitor's; the step then books, or shows the card form, by itself.
  async function signedIn() {
    rpc("link_device", { p_device: deviceId }).catch(() => {});
    clearInterval(siTick);
    sstore.set(DRAFT, JSON.stringify({ key: draftKey, details: C.details, auto: true }));
    C.done = true; C.si = null;
    route();
  }
  async function submit() {
    if (C.busy || C.paying) return;
    if (guest && !C.guestPay) {
      const g = firstProblem({ skipCard: true });
      if (g) return showErr(g[0], g[1]);
      C.details.phone = normalisePhone(C.details.phone);
      if (C.si.phase === "email") return emailSignIn();
      if (C.si.phase === "code") { const v = document.getElementById("code-in")?.value || ""; return v.length === 6 ? verifyCode(v) : document.getElementById("code-in")?.focus(); }
      return sendCode();
    }
    const p = firstProblem();
    if (p) return showErr(p[0], p[1]);
    C.details.phone = normalisePhone(C.details.phone);
    const btn = document.getElementById("c-go");
    if (!payNeeded()) {
      btn.disabled = true; btn.textContent = "Booking…";
      try { await saveVisit(hd().booking_id, C.details); const b = await rpc("confirm", confirmParams(hd().booking_id)); C.done = true; after(b); }
      catch (e) { if (e.code === "hold_expired" || e.code === "overlapping_booking") { clearInterval(C.timer); C.done = true; return out(friendly(e), e); } btn.disabled = false; btn.textContent = goLabel(); draw(friendly(e)); }
      return;
    }
    btn.disabled = true; btn.textContent = "Paying…"; C.paying = true; clearErr("card");
    if (!C.guestPay) await saveVisit(hd().booking_id, C.details);
    sstore.set("eb.web.pending", JSON.stringify({ id: hd().booking_id, details: C.details, ...(C.guestPay ? { guestToken: C.guestToken } : {}) }));
    const { error } = await C.stripe.confirmPayment({ elements: C.elements, confirmParams: { return_url: returnUrl(), payment_method_data: { billing_details: { name: C.details.name, email: (C.guestPay ? C.details.email : C.profile.email) || undefined, phone: C.details.phone } } }, redirect: "if_required" });
    if (error) { C.paying = false; btn.disabled = false; btn.textContent = goLabel(); return showErr("card", error.message || "The payment didn't go through. Try another card."); }
    await finishPayment();
  }
  const returnUrl = () => `${location.origin}${location.pathname}?pay=${hd().booking_id}`;
  async function finishGuest() {
    unmount();
    showPage(`<div class="gate"><h1 class="display">Finishing your booking…</h1><p class="muted">Checking your table. Please don't close this page.</p></div>`, { wash: false });
    clearInterval(C.timer);
    const r = await guestFinish(hd().booking_id, C.guestToken, C.details, C.wallet);
    if (r.paid) { C.done = true; return guestBooked(r); }
    // refused before charging (the authorisation is released): say why; for a fixable one, a fresh payment on the same table
    C.paying = false; C.wallet = null;
    if (r.error === "hold_expired" || r.error === "overlapping_booking" || r.error === "too_many_bookings") { C.done = true; return out(r.message, { code: r.error }); }
    try { C.intent = await pay("guest_intent", { booking_id: hd().booking_id, guest_token: C.guestToken }); } catch { C.done = true; return out(r.message, { code: r.error }); }
    startTimer(); draw(r.message);
  }
  function mountPayment() {
    const info = C.intent;
    funnel("pay", v.id, { booking_id: hd().booking_id });
    C.cardComplete = false;
    C.stripe = C.stripe && C.stripeKey === info.publishable_key ? C.stripe : Stripe(info.publishable_key); C.stripeKey = info.publishable_key;
    const elements = (C.elements = C.stripe.elements({ clientSecret: info.client_secret, appearance: { theme: "stripe", variables: { colorPrimary: "#34548A", colorText: "#14171F", colorDanger: "#C8402F", fontFamily: "-apple-system, BlinkMacSystemFont, system-ui, sans-serif", borderRadius: "12px", fontSizeBase: "16px", spacingUnit: "4px" } } }));
    let express = null;
    try {
      express = C.expressEl = elements.create("expressCheckout", { buttonHeight: 50, buttonType: { applePay: "book", googlePay: "book" }, paymentMethods: { applePay: "auto", googlePay: "auto", link: "never", amazonPay: "never", paypal: "never", klarna: "never" }, ...(C.guestPay ? { emailRequired: true, phoneNumberRequired: true } : {}) });
      express.mount("#express-element");
      express.on("ready", (e) => {
        const any = e.availablePaymentMethods && Object.values(e.availablePaymentMethods).some(Boolean);
        const box = document.getElementById("express-element");
        if (!any) box?.remove(); else box?.insertAdjacentHTML("afterend", '<div class="ordiv"><span>or pay by card</span></div>');
      });
      // Apple Pay / Google Pay: check the form first; the wallet sheet only opens when nothing is missing.
      express.on("click", (event) => { const p = firstProblem({ skipCard: true, wallet: !!C.guestPay }); if (p) { showErr(p[0], p[1]); return; } C.details.phone = normalisePhone(C.details.phone); event.resolve(); });
      express.on("confirm", async (ev) => {
        C.paying = true; clearErr("card");
        if (C.guestPay) { const bd = ev?.billingDetails || {}; C.wallet = { name: bd.name || "", email: bd.email || "", phone: bd.phone || "" }; }
        else await saveVisit(hd().booking_id, C.details);
        sstore.set("eb.web.pending", JSON.stringify({ id: hd().booking_id, details: C.details, ...(C.guestPay ? { guestToken: C.guestToken } : {}) }));
        const { error } = await C.stripe.confirmPayment({ elements, clientSecret: info.client_secret, confirmParams: { return_url: returnUrl() }, redirect: "if_required" });
        if (error) { C.paying = false; showErr("card", error.message); return; }
        await finishPayment();
      });
    } catch { /* express checkout unavailable: the card form still works */ }
    const pe = (C.paymentEl = elements.create("payment", { layout: "tabs", wallets: { applePay: express ? "never" : "auto", googlePay: express ? "never" : "auto" } }));
    pe.mount("#pay-element");
    pe.on("change", (e) => { C.cardComplete = !!e.complete; if (e.complete) clearErr("card"); });
  }
  const confirmParams = (id) => ({ p_device: deviceId, p_claim: id, p_name: C.details.name.trim(), p_phone: C.details.phone, p_request: null, p_external_ref: C.details.venueRef || null, p_share_contact: C.details.share ? true : null, p_marketing: C.details.marketing ? true : null, p_first_visit: C.details.firstVisit ?? null });
  function after(b) {
    if (C.guestPay) return;
    newsConsent(b?.id || hd().booking_id, C.details);
    const n = C.details.name.trim().split(/\s+/);
    rpc("save_profile", { p_first: n[0], p_last: n.slice(1).join(" ") || null, p_phone: C.details.phone }).catch(() => {});
    sstore.set("eb.web.pending", null);
    go("/booking/" + b.id, { new: 1 });
  }
  async function finishPayment() {
    if (C.guestPay) return finishGuest();
    unmount();
    showPage(`<div class="gate"><h1 class="display">Finishing your booking…</h1><p class="muted">Confirming your payment. Please don't close this page.</p></div>`, { wash: false });
    clearInterval(C.timer);
    try { const b = await settleBooking(hd().booking_id, C.details); C.done = true; if (b) after(b); }
    catch (e) {
      showPage(`<div class="gate"><h1 class="display">We're still confirming</h1></div><div class="msg err">${esc(e.message || friendly(e))}</div>
        <p>If you were charged, don't pay again: your booking will appear under <a href="#/bookings">Bookings</a> as soon as the payment is confirmed, or contact <a href="../support.html">support</a>.</p>`, { wash: false });
    }
  }
  draw();
  // Just signed in from this step: carry on by itself (book now, or bring up the card form).
  if (autoGo) { if (!payNeeded()) submit(); else { document.getElementById("pay-element")?.scrollIntoView({ block: "center" }); toast("You're signed in. Pay to book."); } }
}

// The booking's answer to "Email me Early Bird news and offers" (0298): sent once when the booking is made, ticked or
// not (unticked records a no). It never holds up the booking: one quiet retry, then it's left.
function newsConsent(id, d) {
  if (!d || d.news === undefined || !id) return;
  const send = () => rpc("set_email_consent", { p_on: !!d.news, p_source: "booking", p_booking: id });
  send().catch(() => sleep(2000).then(send)).catch(() => {});
  d.news = undefined;   // once
}
/* Guest checkout (0317): finish a visitor's authorised payment. The server takes name, phone and email from the wallet
   (else from what was typed), refuses before charging on an overlap, an expired hold, a bad number or email, or a limit,
   and otherwise charges and confirms. The details and the email-news answer travel with it. */
const GUEST_REFUSALS = {
  overlapping_booking: "There's already a table booked then with this phone number. Nothing was charged.",
  hold_expired: "Your table's hold ran out before the payment finished. Nothing was charged. Pick a time again.",
  bad_phone: "That phone number doesn't work for a booking (US or Canada numbers only). Nothing was charged. Check it and pay again.",
  bad_email: "That email address doesn't look right. Nothing was charged. Check it and pay again.",
  too_many_bookings: "That's more bookings than we can take from one person today. Nothing was charged.",
};
async function guestFinish(id, token, d, wallet) {
  const t = (x) => String(x || "").trim().slice(0, 120) || null;
  const body = { action: "guest_finish", booking_id: id, guest_token: token, rules_ack: true,
    contact: { name: (wallet?.name || d.name || "").trim() || undefined, phone: normalisePhone(wallet?.phone || d.phone) || undefined, email: (wallet?.email || d.email || "").trim() || undefined },
    details: { dietary: d.dietary || [], allergies: t(d.allergies), note: t(d.request) },
    ...(d.news === undefined ? {} : { email_news: !!d.news }) };
  let j = {};
  try {
    const res = await fetch(CFG.payUrl, { method: "POST", headers: { "Content-Type": "application/json", apikey: CFG.key, Authorization: `Bearer ${CFG.key}` }, body: JSON.stringify(body) });
    j = await res.json().catch(() => ({}));
    if (res.ok && j.paid) return j;
  } catch { j = { error: "offline" }; }
  return { paid: false, error: j.error || "failed", message: GUEST_REFUSALS[j.error] || j.detail || "The booking didn't go through. If you were charged, contact support; otherwise nothing was charged." };
}
// The private link that manages a guest booking: kept in this browser (and shown on the confirmation) until the number is verified.
const GUEST_KEY = "eb.web.guest";
const guestTokens = () => { try { return JSON.parse(store.get(GUEST_KEY) || "[]"); } catch { return []; } };
function guestBooked(r) {
  try { store.set(GUEST_KEY, JSON.stringify([r.manage_token, ...guestTokens().filter((x) => x !== r.manage_token)].slice(0, 20))); } catch { /* private mode */ }
  sstore.set("eb.web.pending", null); sstore.set("eb.web.draft", null);
  navigate(`#/manage?t=${encodeURIComponent(r.manage_token)}&new=1`);
}
// Ask the server to check the payment with Stripe (it confirms the booking), then save the diner's details.
async function settleBooking(id, d) {
  let r = null;
  for (let i = 0; i < 12; i++) {
    r = await pay("verify", { claim_id: id });
    if (r.paid) break;
    if (r.status === "canceled" || r.status === "requires_payment_method") throw new ApiError("payment_failed", "The payment didn't go through. Please go back and try again.");
    await sleep(1500);
  }
  if (!r?.paid) throw new ApiError("pending", "Your payment is still processing.");
  if (r.payment_status === "credited") {
    showPage(`<div class="gate"><h1 class="display">That table was taken</h1></div><div class="msg info">Your payment arrived after your hold ran out and the table had gone, so we've kept your fee as ${esc(CREDIT)}. You can use it on your next booking.</div><a class="btn" href="#/">Find another table</a>`, { wash: false });
    return null;
  }
  try {
    return await rpc("confirm", { p_device: deviceId, p_claim: id, p_name: d.name.trim(), p_phone: d.phone, p_request: null, p_external_ref: d.venueRef || null, p_share_contact: d.share ? true : null, p_marketing: d.marketing ? true : null, p_first_visit: d.firstVisit ?? null });
  } catch (e) {
    // Paid already: the payment path confirms the booking itself (verify/webhook → finalize), so a confirm error here
    // (e.g. overlapping_booking or payment_required while the webhook is a moment behind) means "check the booking".
    for (let i = 0; i < 6; i++) {
      const bk = await rpc("booking", { p_device: deviceId, p_booking: id }).catch(() => null);
      if (bk && bk.status === "confirmed") return { ...bk, id: bk.id || id };
      await sleep(1500);
    }
    throw e;
  }
}
// Stripe sends the diner back here after a redirect-based payment method (?pay=<booking id>).
async function viewReturn(q) {
  setTitle("Booking");
  const id = q.pay;
  showPage(`<div class="gate"><h1 class="display">Finishing your booking…</h1><p class="muted">Confirming your payment.</p></div>`, { wash: false });
  let pending = null;
  try { pending = JSON.parse(sstore.get("eb.web.pending") || "null"); } catch { /* ignore */ }
  const d = pending?.id === id ? pending.details : { name: "", phone: "", request: "", share: false, marketing: false, venueRef: "" };
  history.replaceState(null, "", location.pathname + "#/");
  if (pending?.id === id && pending.guestToken) {
    if (q.redirect_status === "failed") return showPage(`<div class="gate"><h1 class="display">Booking not completed</h1></div><div class="msg err">The payment didn't go through. Nothing was charged.</div><a class="btn" href="#/">Back to restaurants</a>`, { wash: false });
    const r = await guestFinish(id, pending.guestToken, d, null);
    if (r.paid) return guestBooked(r);
    sstore.set("eb.web.pending", null);
    return showPage(`<div class="gate"><h1 class="display">Booking not completed</h1></div><div class="msg err">${esc(r.message)}</div><a class="btn" href="#/">Back to restaurants</a>`, { wash: false });
  }
  try {
    if (q.redirect_status === "failed") throw new ApiError("payment_failed", "The payment didn't go through. Please try booking again.");
    const b = await settleBooking(id, d);
    if (b) newsConsent(b.id || id, d);
    sstore.set("eb.web.pending", null);
    if (b) go("/booking/" + b.id, { new: 1 });
  } catch (e) {
    showPage(`<div class="gate"><h1 class="display">Booking not completed</h1></div><div class="msg err">${esc(e.message || friendly(e))}</div><a class="btn" href="#/bookings">Bookings</a>`, { wash: false });
  }
}

/* ───────────────────────────── a guest booking (0317) ───────────────────────────── */
// The confirmation and manage page for a booking made without an account (#/manage?t=<manage token>). The token is the
// whole credential, so it lives after # (never in a server log or referrer). "Verify your number" is the usual phone code;
// then claim_guest_bookings moves the booking into the account (only when the verified phone is the booking's phone).
async function viewGuestBooking(q) {
  setTitle("Your booking");
  const t = q.t || "";
  let b = null;
  try { b = await rpc("guest_booking", { p_manage_token: t }); } catch (e) {
    if (e.code === "sign_in_to_manage") return showPage(`<div class="gate"><h1 class="display">This booking is in your account</h1><p class="muted">Sign in to see or change it.</p></div><a class="btn" href="#/bookings">My bookings</a>`, { wash: false });
    return showPage(`<div class="gate"><h1 class="display">This link doesn't work</h1><p class="muted">It may be old or incomplete.</p></div><a class="btn" href="#/">Back to restaurants</a>`, { wash: false });
  }
  const link = `${CFG.siteUrl || location.origin}/book/#/manage?t=${encodeURIComponent(t)}`;
  const v = b.venue || {}, when = `${esc(fmtDate(b.date, { weekday: "long", month: "long", day: "numeric" }))} at ${time12(b.time)}`;
  const st = { step: "offer", e164: normalisePhone(b.phone || b.guest_phone || "") || "", msg: "", kind: "err", resendAt: 0, busy: false };
  let tick = null; view.cleanup = () => clearInterval(tick);
  const verifyHtml = () => {
    const m = st.msg ? `<div class="msg ${st.kind}" role="alert">${esc(st.msg)}</div>` : "";
    if (b.status !== "confirmed") return "";
    if (st.step === "code") return `<div class="card"><div class="title">Enter the code</div>${m}<p class="small muted">We texted a 6-digit code to ${esc(prettyPhone(st.e164))}.</p>${codeBoxesHtml()}<p class="small" style="margin:12px 0 0"><button class="linklike" type="button" id="g-resend" disabled>Resend</button> · <button class="linklike" type="button" id="g-email">Use email instead</button></p></div>`;
    if (st.step === "email") return `<div class="card"><div class="title">Sign in with email</div>${m}<label class="field">Email<input id="g-em" type="email" autocomplete="email"></label><label class="field">Password<input id="g-pw" type="password" autocomplete="current-password"></label><button class="btn" id="g-login" type="button">Sign in</button></div>`;
    return `<div class="card"><div class="title">Verify your number to manage this booking</div>${m}<p class="small muted" style="margin:4px 0 10px">We'll text a code to ${esc(prettyPhone(st.e164) || "your number")}. Then the booking is in your Early Bird account, in the app and here. You can do this later.</p>
      <button class="btn pale" id="g-send" type="button">Text me a code</button><p class="tiny muted" style="margin:10px 0 0">${SMS_LINE}</p></div>`;
  };
  const draw = () => {
    showPage(`${q.new ? '<div class="gate"><h1 class="display">You\'re booked</h1></div>' : '<h1 class="display" style="margin:14px 0 16px">Your booking</h1>'}
      <div class="card"><b style="font-size:19px">${esc(v.name || "")}</b><div class="muted">${when} · ${b.diners} ${b.diners === 1 ? "diner" : "diners"}</div>
        ${b.status === "confirmed" ? `<div class="small muted" style="margin-top:10px">Check in when you arrive.</div>` : ""}
        <div class="small" style="margin-top:8px">${statusPill(b)}</div></div>
      ${b.status === "confirmed" ? `<div class="card"><div class="title" role="heading" aria-level="2">Share with your guests</div><p class="small muted" style="margin:4px 0 10px">Sends the restaurant, time, party, address, a map and the restaurant page. It doesn't include your manage link.</p><button class="btn pale" id="g-share" type="button">${ic("share")}&nbsp; Share</button></div>` : ""}
      <div class="card"><div class="title">Manage this booking</div>
        <p class="small" style="margin:4px 0 6px;word-break:break-all"><a href="${esc(link)}">${esc(link)}</a></p>
        <p class="small muted" style="margin:0 0 10px">This is your private link to manage this booking. Anyone who has it can see and cancel the booking, so don't share it.</p>
        ${b.status === "confirmed" ? '<button class="btn grey" id="g-cancel" type="button">Cancel booking</button>' : ""}</div>
      ${verifyHtml()}`, { wash: false });
    bindAll();
  };
  const signedIn = async () => {
    try { const r = await rpc("claim_guest_bookings", { p_device: deviceId, p_manage_tokens: [t] }); rpc("link_device", { p_device: deviceId }).catch(() => {});
      const id = (r?.booking_ids || [])[0];
      if (r?.claimed) { try { store.set(GUEST_KEY, JSON.stringify(guestTokens().filter((x) => x !== t))); } catch { /* ignore */ } toast("Verified. This booking is in your account."); return navigate(id ? `#/booking/${id}` : "#/bookings"); }
      st.step = "offer"; st.msg = "You're signed in, but this number isn't the one on the booking, so it stays here."; st.kind = "info"; draw();
    } catch (e) { st.step = "offer"; st.msg = friendly(e); st.kind = "err"; draw(); }
  };
  const shareText = () => {
    const site = CFG.siteUrl || location.origin, addr = v.address || "";
    return [`Early Bird booking: ${v.name || ""}`, `${time12(b.time)}, ${fmtDate(b.date, { weekday: "long", month: "long", day: "numeric" })}`,
      `${b.diners} ${b.diners === 1 ? "diner" : "diners"}`, addr,
      addr ? `Map: https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((v.name || "") + " " + addr)}` : "",
      v.slug ? `${site}/v/${v.slug}` : ""].filter(Boolean).join("\n");
  };
  const bindAll = () => {
    const sh = document.getElementById("g-share");
    if (sh) sh.onclick = async () => {
      const text = shareText();
      if (navigator.share) { try { await navigator.share({ title: `Booking at ${v.name || "the restaurant"}`, text }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
      try { await navigator.clipboard.writeText(text); toast("Copied. Paste it to your guests."); } catch { prompt("Copy this for your guests:", text); }
    };
    const c = document.getElementById("g-cancel");
    if (c) c.onclick = async () => {
      if (!confirm("Cancel this booking?")) return;
      c.disabled = true;
      try { await rpc("guest_cancel", { p_manage_token: t }); toast("Booking cancelled."); b = await rpc("guest_booking", { p_manage_token: t }); draw(); }
      catch (e) { c.disabled = false; toast(friendly(e)); }
    };
    const s = document.getElementById("g-send");
    if (s) s.onclick = async () => {
      funnel("signin_shown", v.id || null, { booking_id: b.id });
      if (!st.e164) { st.step = "email"; draw(); return; }
      s.disabled = true;
      try { await Auth.sendPhoneCode(st.e164); st.step = "code"; st.msg = ""; st.resendAt = Date.now() + 30000; }
      catch (e) { if (/today's \d+ text codes|text codes for this number/i.test(e.message || "")) { st.step = "email"; st.msg = "You've had today's 2 text codes for this number. Sign in with your email and password instead."; st.kind = "info"; } else { st.msg = e.message; st.kind = "err"; } }
      draw();
    };
    const em = document.getElementById("g-email"); if (em) em.onclick = () => { st.step = "email"; st.msg = ""; draw(); };
    const lg = document.getElementById("g-login");
    if (lg) lg.onclick = async () => { lg.disabled = true; try { await Auth.signIn(val("g-em"), document.getElementById("g-pw").value); await signedIn(); } catch (e) { st.msg = e.message; st.kind = "err"; draw(); } };
    if (st.step === "code") {
      const ctl = bindCodeBoxes(async (code) => { if (st.busy) return; st.busy = true; try { await Auth.verifyPhoneCode(st.e164, code); await signedIn(); } catch (e) { st.busy = false; ctl.error(); ctl.clear(); } });
      const rs = document.getElementById("g-resend"); clearInterval(tick);
      tick = setInterval(() => { if (!rs.isConnected) return clearInterval(tick); const left = Math.ceil((st.resendAt - Date.now()) / 1000); rs.disabled = left > 0; rs.textContent = left > 0 ? `Resend in ${left}s` : "Resend"; }, 500);
      rs.onclick = async () => { rs.disabled = true; try { await Auth.sendPhoneCode(st.e164); st.resendAt = Date.now() + 30000; ctl.clear(); } catch (e) { st.msg = e.message; draw(); } };
    }
  };
  draw();
}

/* ───────────────────────────── bookings ───────────────────────────── */
const statusPill = (b) => { const m = { confirmed: ["ok", "Confirmed"], cancelled: ["", "Cancelled"], redeemed: ["ok", "Used"], no_show: ["bad", "No-show"] }[b.status] || ["", b.status]; return `<span class="status ${m[0]}">${m[1]}</span>`; };
async function viewBookings() {
  setTitle("Bookings");
  const list = await rpc("my_bookings", { p_device: deviceId });
  const today = (b) => todayAt(b.venue?.timezone);
  const upcoming = list.filter((b) => b.status === "confirmed" && b.date >= today(b)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const past = list.filter((b) => !upcoming.includes(b)).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const row = (b) => `<a class="brow" href="#/booking/${b.id}"><div><b>${esc(b.venue?.name || "Restaurant")}</b><span class="muted small">${esc(fmtDate(b.date, { weekday: "short", day: "numeric", month: "short" }))} • ${time12(b.time)} • ${b.diners} ${b.diners === 1 ? "diner" : "diners"}</span></div><div class="center">${statusPill(b)}${b.status === "confirmed" && b.code ? `<div class="small" style="font-family:ui-monospace,Menlo,monospace;letter-spacing:.1em;margin-top:4px">${esc(b.code)}</div>` : ""}</div></a>`;
  showPage(`<h1 class="display" style="margin:14px 0 16px">Bookings</h1>
    ${list.length ? "" : `<div class="card center muted">No bookings yet.<br><br><a class="btn" href="#/">Find a table</a></div>`}
    ${upcoming.length ? `<div class="sec"><h2>Upcoming</h2></div>${upcoming.map(row).join("")}` : ""}
    ${past.length ? `<div class="sec"><h2>Past and cancelled</h2></div>${past.map(row).join("")}` : ""}`);
}
function cancelPreview(b) {
  const cfg = S.config, minutes = (Date.now() - new Date(b.confirmed_at || b.created_at)) / 60000, today = todayAt(b.venue?.timezone);
  let pct = 0, why = `Cancelling on the day of your booking doesn't earn any ${CREDIT}.`;
  if (minutes <= cfg.cancel_full_credit_minutes) { pct = 100; why = `You're within ${cfg.cancel_full_credit_minutes} minutes of booking, so you get the whole fee back.`; }
  else if (today < b.date) { pct = cfg.cancel_before_day_percent; why = `You're cancelling before the day of the booking, so you get ${pct}% of the fee back.`; }
  return { pct, cents: Math.round((b.fee_cents * pct) / 100), why };
}
// Get help on a booking: "Didn't get the discount?" (terms §6: report within 7 days of the booking time; the whole fee
// comes back, to the card or as credit). By email with the booking details filled in, so nothing is lost.
function helpCard(b, v) {
  if (b.status !== "confirmed" && b.status !== "completed" && b.status !== "no_show") return "";
  const days = (Date.now() - new Date(`${b.date}T12:00:00Z`).getTime()) / 864e5;
  if (days > 8) return "";
  const subject = `Didn't get the discount: booking ${b.code || b.id}`;
  const body = `Restaurant: ${v.name || ""}\nDate and time: ${b.date} ${b.time}\nBooking code: ${b.code || ""}\nBooking id: ${b.id}\n\nWhat happened:\n\nI'd like my booking fee back: to my card / as Early Bird credit (delete one)\n`;
  return `<div class="card" style="margin-top:14px"><div class="title">Get help</div>
    <a class="helprow" href="mailto:${SUPPORT}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}"><span><b>Didn't get the discount?</b><small>${isPartner(v) ? "Tell us within 7 days and we'll refund your booking fee and follow it up." : "This restaurant isn't an Early Bird partner yet. Tell us within 7 days and your whole fee comes back, to your card or as credit."}</small></span>${ic("arrow")}</a>
    <p class="tiny muted" style="margin:8px 0 0">Or email <a href="mailto:${SUPPORT}">${SUPPORT}</a> with your booking code.</p></div>`;
}
async function viewBooking(id, q) {
  await loadConfig();
  const b = await rpc("booking", { p_device: deviceId, p_booking: id });
  setTitle("Booking");
  if (b.status === "held" || b.status === "expired") {
    showPage(`<div class="gate"><h1 class="display">Not confirmed</h1></div><div class="msg info">This table was held but the booking wasn't completed.</div><a class="btn" href="#/bookings">Bookings</a>`, { wash: false });
    return;
  }
  const v = b.venue || {}, walkIn = b.booking_type === "walk_in";
  const isNew = q.new === "1" && b.status === "confirmed";
  const testNote = b.is_test ? '<div class="msg info"><b>Test booking: no real charge.</b> This restaurant isn\'t on Early Bird yet, so this booking is for testing only.</div>' : "";
  const cancellable = b.status === "confirmed" && b.date >= todayAt(v.timezone);
  const cp = cancellable ? cancelPreview(b) : null;
  showPage(`${testNote}
    ${isNew ? `<div class="center"><div class="tick" aria-hidden="true">${ic("check")}</div><h1 class="display">Booking successful</h1><p class="muted" style="margin-top:6px">Check in when you arrive.</p></div>` : `<div class="sheethead"><h1>Your booking ${statusPill(b)}</h1></div>`}
    ${b.status === "confirmed" ? `<div class="card" style="margin-top:16px"><div class="center muted small">${walkIn ? "Walk-in deal" : "Table booking"}</div>
      <p class="center small muted" style="margin:6px 0 0">${walkIn ? `Arrive at ${time12(b.time)} and check in when you get there.` : `Arrive within your booked time and check in when you get there. ${b.discount}% off your food bill.`}</p></div>` : ""}
    ${b.status === "cancelled" ? `<div class="msg info">This booking was cancelled${b.cancelled_at ? " on " + esc(fmtStamp(b.cancelled_at)) : ""}.</div>` : ""}
    <div class="card"><div class="sumrow" style="margin-top:0">${thumbHtml(v)}<div><span class="deal-pill">${ic("tag")}${b.discount}% off food bill</span><div class="nm">${esc(v.name || "Restaurant")}</div><div class="muted">${time12(b.time)}, ${esc(fmtLong(b.date))}</div></div></div>
      <dl class="kv"><dt>Diners</dt><dd>${b.diners}${b.option === "nodrink" ? " (no drinks needed)" : ""}</dd>
        <dt>Booking fee</dt><dd>${money(b.fee_cents)}${b.promo_cents > 0 ? ` (${money(b.promo_cents)} free booking fee)` : ""}${b.credit_used_cents - (b.promo_cents || 0) > 0 ? ` (${money(b.credit_used_cents - (b.promo_cents || 0))} from your ${esc(CREDIT)})` : ""}${b.amount_paid_cents ? ` · ${money(b.amount_paid_cents)} paid by card` : ""}</dd>
        ${b.saving_cents ? `<dt>Est. savings</dt><dd class="green">${m0(b.saving_cents)} on food</dd>` : ""}
        ${b.requirements?.length ? `<dt>At full price</dt><dd>${b.requirements.map((r) => `${r.per_person} ${esc(r.label.toLowerCase())} per person`).join(", ")}</dd>` : ""}
        ${b.guest_name ? `<dt>Name</dt><dd>${esc(b.guest_name)}</dd>` : ""}${b.special_request ? `<dt>Request</dt><dd>${esc(b.special_request)}</dd>` : ""}
        ${v.address ? `<dt>Where</dt><dd><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((v.name || "") + " " + v.address)}" target="_blank" rel="noopener">${esc(v.address)}</a></dd>` : ""}
        ${v.phone ? `<dt>Phone</dt><dd><a href="tel:${esc(v.phone)}">${esc(v.phone)}</a></dd>` : ""}</dl>
      ${b.reward_cents > 0 && b.status === "confirmed" ? `<p class="small" style="margin:12px 0 0;color:var(--slot)">+${money(b.reward_cents)} ${esc(CREDIT)} for this booking, available after your visit.</p>` : ""}</div>
    <div class="actions">${b.status === "confirmed" ? `<button class="btn pale" id="ics" type="button">Add to calendar</button>` : ""}${v.slug ? `<a class="btn pale" href="#/r/${esc(v.slug)}">Restaurant</a>` : ""}</div>
    ${helpCard(b, v)}
    ${cancellable ? `<div class="card" style="margin-top:14px"><div class="title">Cancel this booking</div><p class="small muted" style="margin:6px 0 12px">${esc(cp.why)} ${cp.cents ? `That's about <b>${money(cp.cents)}</b> as ${esc(CREDIT)}.` : ""}</p><button class="btn danger" id="cancel" type="button">Cancel booking</button></div>` : ""}`);
  const ics = document.getElementById("ics"); if (ics) ics.onclick = () => downloadIcs(b);
  const cb = document.getElementById("cancel");
  if (cb) cb.onclick = async () => {
    const p = cancelPreview(b);
    const ok = await confirmDialog({ title: "Cancel this booking?", ok: "Cancel booking", cancel: "Keep it",
      body: `<p>${esc(p.why)}</p><p>${p.cents ? `You'll get <b>${money(p.cents)}</b> as ${esc(CREDIT)}, valid for ${S.config.credit_valid_days} days.` : `You won't get any ${CREDIT} back.`}</p>${b.reward_cents ? `<p class="small muted">The ${money(b.reward_cents)} ${esc(CREDIT)} reward for this booking is taken back.</p>` : ""}` });
    if (!ok) return;
    cb.disabled = true; cb.textContent = "Cancelling…";
    try {
      const r = await rpc("cancel", { p_device: deviceId, p_claim: b.id });
      await viewBooking(b.id, {});
      const m = r.credited_cents > 0 ? `Booking cancelled. ${money(r.credited_cents)} ${CREDIT} added${r.credit_expires_at ? ", use it by " + fmtStamp(r.credit_expires_at) : ""}.` : "Booking cancelled.";
      APP.insertAdjacentHTML("afterbegin", `<div class="col"><div class="msg ok" role="status">${esc(m)}</div></div>`);
    } catch (e) { cb.disabled = false; cb.textContent = "Cancel booking"; alert(friendly(e)); }
  };
}
function downloadIcs(b) {
  const start = new Date(b.starts_at), end = new Date(start.getTime() + 90 * 60000), v = b.venue || {};
  const f = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const text = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Early Bird//Booking//EN", "BEGIN:VEVENT", `UID:${b.id}@eatearlybird.com`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(start)}`, `DTEND:${f(end)}`,
    `SUMMARY:Early Bird at ${v.name || "restaurant"}`, `DESCRIPTION:Check in when you arrive. ${b.discount}% off your food bill.`, `LOCATION:${(v.address || "").replace(/,/g, "\\,")}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/calendar" }));
  a.download = `early-bird-${slugify(v.name || "booking")}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/* ───────────────────────────── profile ───────────────────────────── */
// "Email me Early Bird news and offers" (0298), the Settings switch: on/off is the diner's latest answer, sent with source
// "settings". Hidden if the server doesn't answer.
function drawNewsCard() {
  const card = document.getElementById("news-card"); if (!card) return;
  rpc("email_consent", {}).then((ec) => {
    if (!ec) return;
    card.innerHTML = `<div class="title">Emails</div><label class="check"><input type="checkbox" id="news-sw" ${ec.on ? "checked" : ""}><span>Email me Early Bird news and offers</span></label>
      ${ec.has_email ? "" : '<p class="small muted" style="margin:6px 0 0">Add your email to get them.</p>'}`;
    card.hidden = false;
    const sw = document.getElementById("news-sw");
    sw.onchange = async () => {
      sw.disabled = true;
      try { const r = await rpc("set_email_consent", { p_on: sw.checked, p_source: "settings" }); sw.checked = !!r?.on; toast(sw.checked ? "You'll get Early Bird news and offers by email." : "No more Early Bird news and offers by email."); }
      catch (e) { sw.checked = !sw.checked; toast(friendly(e)); }
      sw.disabled = false;
    };
  }).catch(() => {});
}
// What every restaurant you book sees on the booking step (0299): saved diet, allergies and considerations. Edit or clear
// here (set_booking_defaults: each key sent replaces what's saved; empty clears it; `note` works before and after 0310).
function drawPrefsCard() {
  const card = document.getElementById("prefs-card"); if (!card) return;
  rpc("booking_defaults", {}).then((bd) => {
    if (!bd) return;
    const diet = bd.dietary || [], note = bd.considerations ?? bd.note ?? "";
    card.innerHTML = `<div class="title">For restaurants you book</div>
      <p class="small muted" style="margin:4px 0 0">Filled in on every booking, where you can change it for that booking.</p>
      <form id="prefs-f" novalidate>
        <fieldset class="fv visit"><legend>Dietary needs</legend>${DIETS.map(([k, l]) => `<label><input type="checkbox" name="pf-diet" value="${k}" ${diet.includes(k) ? "checked" : ""}><span>${l}</span></label>`).join("")}</fieldset>
        <label class="field">Allergies<input id="pf-all" type="text" maxlength="120" value="${esc(bd.allergies || "")}" placeholder="e.g. peanuts, shellfish"></label>
        <label class="field">Special considerations<input id="pf-note" type="text" maxlength="120" value="${esc(note)}" placeholder="A quiet table, a high chair…"></label>
        <div class="actions" style="margin-top:10px"><button class="btn pale" type="submit">Save</button><button class="btn grey" type="button" id="pf-clear">Clear all</button></div></form>`;
    card.hidden = false;
    const save = async (vals) => {
      try { await rpc("set_booking_defaults", { p_defaults: vals }); toast("Saved."); drawPrefsCard(); }
      catch (e) { toast(friendly(e)); }
    };
    document.getElementById("prefs-f").onsubmit = (e) => {
      e.preventDefault();
      const t = (id) => document.getElementById(id).value.trim().slice(0, 120);
      save({ dietary: [...document.querySelectorAll('input[name="pf-diet"]:checked')].map((x) => x.value), allergies: t("pf-all"), note: t("pf-note") });
    };
    document.getElementById("pf-clear").onclick = () => save({ dietary: [], allergies: "", note: "" });
  }).catch(() => {});
}
async function viewAccount() {
  setTitle("Profile");
  const [p, cr, au, ps] = await Promise.all([rpc("profile"), rpc("my_credit", { p_device: deviceId }), Auth.user(), rpc("my_passes", { p_device: deviceId }).catch(() => null)]);
  const passes = (ps?.passes || []).filter((x) => x.status === "available");
  const passCard = passes.length ? `<div class="card"><div class="title">Free booking fees</div>${passes.map((x) => `<div class="item"><div><span>${esc(x.title)}</span>${x.expires_at ? `<div class="d">Use by ${esc(fmtStamp(x.expires_at))}</div>` : ""}</div><b>Up to ${money(x.cap_cents)}</b></div>`).join("")}
    <p class="small muted" style="margin-top:6px">Taken off your next booking fee automatically, before any credit.</p></div>` : "";
  const codeCard = `<div class="card"><div class="title">Have a code?</div><form id="codef" class="codef" novalidate><input id="code-in" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Code or invite link" aria-label="Code or invite link"><button class="btn" type="submit">Apply</button></form><div id="code-msg"></div></div>`;
  const email = au?.email || "", phone = au?.phone || "", pendingEmail = au?.new_email || "";
  const sign = `<div class="card"><div class="title">How you sign in</div>
    <dl class="kv" style="margin:10px 0 4px"><dt>Phone</dt><dd>${phone ? esc(prettyPhone(phone)) : '<span class="muted">Not added</span>'}</dd>
      <dt>Email</dt><dd>${email ? esc(email) : pendingEmail ? `<span class="muted">Waiting for you to confirm ${esc(pendingEmail)}</span>` : '<span class="muted">Not added</span>'}</dd></dl>
    <p class="small muted" style="margin:6px 0 10px">${!email ? "Add an email and a password to sign in with them too, in the app or on the website. It stays the same account, with the same bookings and balance." : !phone ? "Add your phone number to sign in with a texted code too. It stays the same account." : "You can sign in either way. It is the same account."}</p>
    <div id="link-area">${!email && !pendingEmail ? '<button class="btn pale" id="add-email" type="button">Add email and password</button>' : !phone ? '<button class="btn pale" id="add-phone" type="button">Add phone number</button>' : ""}</div></div>`;
  showPage(`<h1 class="display" style="margin:14px 0 16px">Profile</h1>
    <div class="card"><b style="font-size:19px">${esc([p.first_name, p.last_name].filter(Boolean).join(" ") || "Early Bird diner")}</b><div class="muted">${esc(email || prettyPhone(phone) || p.email || "")}</div></div>
    ${sign}
    <div class="card"><div class="title">${esc(CREDIT)}</div><div class="balance">${money(cr.balance_cents)}</div>
      ${cr.pending_cents ? `<div class="muted small">${money(cr.pending_cents)} pending (available after your visit)</div>` : ""}
      <p class="small muted" style="margin-top:8px">Credit from a cancellation is used first on your next booking fee. Credit you earn is used only when it covers a whole booking fee. It's for booking fees only and has no cash value. <a href="../credit-terms.html">${esc(CREDIT)} terms</a></p>
      ${(cr.credits || []).length ? `<div class="title" style="font-size:16px;margin:14px 0 4px">Expiring soonest</div>${cr.credits.slice(0, 6).map((c) => `<div class="item"><div><span>${esc(c.title)}</span><div class="d">${c.pending ? "Pending" : c.expires_at ? "Use by " + esc(fmtStamp(c.expires_at)) : ""}</div></div><div class="p">${money(c.cents)}</div></div>`).join("")}` : ""}</div>
    ${passCard}${codeCard}
    <div class="card" id="prefs-card" hidden></div>
    <div class="card" id="news-card" hidden></div>
    <a class="card airow" href="#/account/ai"><span class="ai-ic">${ic("bird")}</span><span><b>AI bookings</b><small id="ai-state">Book from Claude or ChatGPT</small></span>${ic("arrow")}</a>
    <div class="actions"><a class="btn pale" href="#/bookings">Bookings</a><button class="btn grey" id="so" type="button">Sign out</button></div>
    <p class="center small muted" style="margin-top:20px"><a href="../account-deletion.html" style="color:inherit">Delete my account</a></p>`);
  document.getElementById("so").onclick = async () => { await Auth.signOut(); navigate("#/"); };
  drawNewsCard();
  drawPrefsCard();
  rpc("ai_booking_status").then((a) => { const el = document.getElementById("ai-state"); if (el && a) el.textContent = a.enabled ? `On · ${a.card ? `${cap(a.card.brand || "card")} •• ${a.card.last4}` : "no card"}` : "Off"; }).catch(() => {});
  document.getElementById("codef").onsubmit = async (e) => {
    e.preventDefault();
    const inp = document.getElementById("code-in"), out = document.getElementById("code-msg"), btn = e.target.querySelector("button");
    const code = inp.value.trim();
    if (!code) { out.innerHTML = '<div class="msg err" role="alert">Type or paste your code.</div>'; inp.focus(); return; }
    btn.disabled = true;
    try {
      const r = await rpc("redeem_code", { p_code: code, p_device: deviceId });
      if (r.ok) { toast(r.message || "Code added."); return route(); }
      out.innerHTML = `<div class="msg err" role="alert">${esc(r.message || "That code didn't work.")}</div>`;
    } catch (err) { out.innerHTML = `<div class="msg err" role="alert">${esc(friendly(err))}</div>`; }
    btn.disabled = false;
  };
  const area = document.getElementById("link-area");
  const note = (m, k = "err") => `<div class="msg ${k}" role="alert">${esc(m)}</div>`;
  const ae = document.getElementById("add-email");
  if (ae) ae.onclick = () => {
    area.innerHTML = `<form id="ef" novalidate><label class="field">Email<input id="l-email" type="email" autocomplete="email" inputmode="email" required></label>
      <label class="field">Password<input id="l-pw" type="password" autocomplete="new-password" minlength="8" required><span class="hint">8 or more characters. You'll use it with this email to sign in.</span></label>
      <div id="l-msg"></div><button class="btn" id="l-go" type="submit">Add email</button></form>`;
    document.getElementById("ef").onsubmit = async (e) => {
      e.preventDefault();
      const em = val("l-email"), pw = document.getElementById("l-pw").value, m = document.getElementById("l-msg");
      if (!/^\S+@\S+\.\S+$/.test(em)) return (m.innerHTML = note("Check your email address and try again."));
      if (pw.length < 8) return (m.innerHTML = note("Choose a longer password (8+ characters)."));
      const b = document.getElementById("l-go"); b.disabled = true; b.textContent = "One moment…";
      try { await Auth.addEmail(em, pw); area.innerHTML = note(`We emailed a link to ${em}. Open it to finish: after that you can sign in with this email and password.`, "ok"); }
      catch (err) { b.disabled = false; b.textContent = "Add email"; m.innerHTML = note(err.code === "email_exists" ? "That email already belongs to another Early Bird account." : err.message); }
    };
  };
  const ap = document.getElementById("add-phone");
  if (ap) ap.onclick = () => {
    area.innerHTML = `<form id="pf2" novalidate><label class="field">Phone number</label><input id="l-num" type="tel" inputmode="tel" autocomplete="tel" placeholder="(310) 555-0101 or +1" style="margin-top:-6px">
      <div id="l-msg" style="margin-top:10px"></div><button class="btn" id="l-go" type="submit" style="margin-top:6px">Send code</button></form>`;
    document.getElementById("pf2").onsubmit = async (e) => {
      e.preventDefault();
      const num = e164("+1", val("l-num")), m = document.getElementById("l-msg");
      if (!num) return (m.innerHTML = note("Check your phone number and try again."));
      const b = document.getElementById("l-go"); b.disabled = true; b.textContent = "Sending…";
      try { await Auth.addPhone(num); } catch (err) { b.disabled = false; b.textContent = "Send code"; return (m.innerHTML = note(err.message)); }
      area.innerHTML = `<p class="small">We texted a 6-digit code to ${esc(prettyPhone(num))}.</p>${codeBoxesHtml()}<div id="l-msg" style="margin-top:10px"></div>`;
      let busy = false;
      const ctl = bindCodeBoxes(async (c) => {
        if (busy) return; busy = true;
        try { await Auth.confirmPhoneChange(num, c); await viewAccount(); }
        catch (err) { busy = false; ctl.error(); ctl.clear(); document.getElementById("l-msg").innerHTML = note(err.message); }
      });
    };
  };
}

/* ───────────────────────────── Profile → AI bookings (0213/0216, backend/AI_BOOKINGS.md) ─────────────────────────────
   One switch (off by default), the card that pays booking fees, two limits, the assistants connected to this account
   (Supabase Auth OAuth grants) and what they booked. The card is saved with Stripe's Payment Element in setup mode
   (pay: card_setup → confirmSetup → card_saved); the assistant never sees the card number. */
async function viewAiBookings() {
  setTitle("AI bookings");
  const authFetch = async (path, method = "GET") => {
    const token = await Auth.token();
    const r = await fetch(`${CFG.url}/auth/v1${path}`, { method, headers: { apikey: CFG.key, Authorization: `Bearer ${token}` } });
    if (r.status === 404) return null;   // OAuth server off (the local test stack)
    if (!r.ok) throw new ApiError(`http_${r.status}`, "That didn't work. Try again.");
    return r.status === 204 ? true : r.json().catch(() => true);
  };
  const [st, hist, grants] = await Promise.all([rpc("ai_booking_status"), rpc("ai_booking_history").catch(() => []), authFetch("/user/oauth/grants").catch(() => null)]);
  const A = { st, hist: hist || [], grants: Array.isArray(grants) ? grants : grants?.grants || [], msg: "", adding: false };
  const cardTxt = (c) => `${cap(c.brand || "Card")} •• ${esc(c.last4)}${c.exp_month ? ` <span class="muted">· ${String(c.exp_month).padStart(2, "0")}/${String(c.exp_year).slice(-2)}</span>` : ""}`;
  const gName = (g) => g.client?.client_name || g.client?.name || g.client_name || g.name || "An assistant";
  const gId = (g) => g.client?.client_id || g.client?.id || g.client_id || g.id;
  const who = (c) => (/claude/i.test(c || "") ? "Claude" : /chatgpt|openai/i.test(c || "") ? "ChatGPT" : "An assistant");
  let stripe = null, elements = null;

  function draw() {
    const s = A.st, on = !!s.enabled;
    showPage(`<p style="margin:10px 0 0"><a href="#/account">‹ Profile</a></p>
      <h1 class="display" style="margin:8px 0 6px">AI bookings</h1>
      <p class="muted" style="margin:0 0 16px">Let AI assistants book for you. When you ask Claude or ChatGPT for a table, they can book it and pay the booking fee with this card. They never see your card number. Off by default.</p>
      ${A.msg ? `<div class="msg err" role="alert">${esc(A.msg)}</div>` : ""}
      <div class="card aiswitch"><div><b>Let assistants book and pay</b><small>${on ? "On. An assistant asks you to confirm each booking in the chat first." : s.card ? "Off. Assistants send you a link to book instead." : "Add a card to switch this on."}</small></div>
        <button type="button" class="sw" id="ai-sw" role="switch" aria-checked="${on}" aria-label="Let assistants book and pay"><i></i></button></div>
      <div class="card"><div class="title">Card for booking fees</div>
        ${A.adding ? `<div id="ai-pe" style="margin:10px 0"></div><div id="ai-pe-msg"></div><div class="actions"><button class="btn" id="ai-save" type="button">Save card</button><button class="btn grey" id="ai-cancel" type="button">Cancel</button></div><p class="tiny muted" style="margin:8px 0 0">By saving it, you let Early Bird charge this card later for the booking fee on bookings an assistant makes for you, after you confirm each one in the chat and within your limits. Stored by Stripe; Early Bird keeps only the brand, last 4 digits and expiry.</p>`
          : s.card ? `<div class="item"><div><span>${cardTxt(s.card)}</span></div></div><div class="actions"><button class="btn pale" id="ai-add" type="button">Replace card</button><button class="btn grey" id="ai-rm" type="button">Remove</button></div>`
          : `<p class="small muted" style="margin:6px 0 10px">No card yet.</p><button class="btn pale" id="ai-add" type="button">Add a card</button>`}</div>
      <div class="card"><div class="title">Limits</div>
        <div class="ai-lim"><label for="ai-party">Biggest party</label><select id="ai-party">${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${i + 1 === (s.max_party || 6) ? "selected" : ""}>${i + 1} ${i ? "diners" : "diner"}</option>`).join("")}</select></div>
        <div class="ai-lim"><label for="ai-fee">Highest booking fee</label><span class="ai-money">$<input id="ai-fee" type="number" inputmode="numeric" min="0" max="200" step="1" value="${Math.round((s.max_fee_cents ?? 3000) / 100)}"></span></div>
        <p class="small muted" style="margin:8px 0 10px">Bigger parties or higher fees get a link to book yourself instead.</p>
        <button class="btn pale" id="ai-lims" type="button">Save limits</button></div>
      <div class="card"><div class="title">Connected assistants</div>
        ${A.grants.length ? A.grants.map((g) => `<div class="item"><div><span>${esc(gName(g))}</span>${g.granted_at || g.created_at ? `<div class="d">Connected ${esc(fmtStamp(g.granted_at || g.created_at))}</div>` : ""}</div><button class="btn grey ai-dc" type="button" data-id="${esc(gId(g))}">Disconnect</button></div>`).join("")
          : `<p class="small muted" style="margin:6px 0 0">None yet. Add Early Bird in Claude or ChatGPT to connect one. <a href="../ai/">How</a></p>`}</div>
      <div class="card"><div class="title">Booked by an assistant</div>
        ${A.hist.length ? A.hist.map((h) => `<a class="item" href="#/booking/${esc(h.booking_id)}"><div><span>${esc(h.venue)}</span><div class="d">${esc(fmtDate(h.date, { weekday: "short", day: "numeric", month: "short" }))}, ${time12(h.time)} · ${h.party} ${h.party === 1 ? "diner" : "diners"} · ${who(h.client)}${h.status && h.status !== "confirmed" ? ` · ${esc(cap(h.status))}` : ""}</div></div><b>${money(h.fee_cents)}</b></a>`).join("")
          : `<p class="small muted" style="margin:6px 0 0">Nothing yet.</p>`}</div>`);
    bind();
  }
  const fail = (e) => { A.msg = friendly(e); A.adding = false; draw(); };
  async function setAi(enabled) {
    const party = Number(document.getElementById("ai-party").value), fee = Math.min(200, Math.max(0, Math.round(Number(document.getElementById("ai-fee").value) || 0)));
    try { A.st = { ...A.st, ...(await rpc("set_ai_booking", { p_enabled: enabled, p_max_party: party, p_max_fee_cents: fee * 100 })) }; A.msg = ""; draw(); return true; }
    catch (e) { if (e.code === "card_required") { A.wantOn = true; await startAdd(); return false; } fail(e); return false; }
  }
  async function startAdd() {
    A.adding = true; A.msg = ""; draw();
    try {
      const r = await pay("card_setup");
      stripe = Stripe(r.publishable_key);
      elements = stripe.elements({ clientSecret: r.client_secret, appearance: { theme: "stripe", variables: { colorPrimary: "#14171F", colorText: "#14171F", colorDanger: "#C8402F", fontFamily: "-apple-system, BlinkMacSystemFont, system-ui, sans-serif", borderRadius: "12px", fontSizeBase: "16px" } } });
      elements.create("payment", { layout: "tabs", paymentMethodOrder: ["card"], wallets: { applePay: "never", googlePay: "never" } }).mount("#ai-pe");
    } catch (e) { fail(e); }
  }
  function bind() {
    const $ = (id) => document.getElementById(id);
    $("ai-sw").onclick = () => setAi(!A.st.enabled);
    $("ai-lims").onclick = async () => { if (await setAi(!!A.st.enabled)) toast("Limits saved."); };
    if ($("ai-add")) $("ai-add").onclick = startAdd;
    if ($("ai-cancel")) $("ai-cancel").onclick = () => { A.adding = false; draw(); };
    if ($("ai-rm")) $("ai-rm").onclick = async () => {
      if (!confirm("Remove this card? AI bookings switch off.")) return;
      try { await pay("card_remove"); A.st = await rpc("ai_booking_status"); toast("Card removed."); draw(); } catch (e) { fail(e); }
    };
    if ($("ai-save")) $("ai-save").onclick = async () => {
      const b = $("ai-save"); b.disabled = true; b.textContent = "Saving…";
      const { error, setupIntent } = await stripe.confirmSetup({ elements, redirect: "if_required", confirmParams: { return_url: location.href } });
      if (error) { b.disabled = false; b.textContent = "Save card"; $("ai-pe-msg").innerHTML = `<div class="msg err" role="alert">${esc(error.message || "That card didn't work.")}</div>`; return; }
      try { await pay("card_saved", { setup_intent: setupIntent.id }); A.st = await rpc("ai_booking_status"); A.adding = false; toast("Card saved."); draw(); if (A.wantOn && !A.st.enabled) { A.wantOn = false; await setAi(true); } } catch (e) { fail(e); }
    };
    document.querySelectorAll(".ai-dc").forEach((b) => (b.onclick = async () => {
      b.disabled = true;
      try { await authFetch(`/user/oauth/grants?client_id=${encodeURIComponent(b.dataset.id)}`, "DELETE"); A.grants = A.grants.filter((g) => gId(g) !== b.dataset.id); toast("Disconnected."); draw(); } catch (e) { fail(e); }
    }));
  }
  draw();
}

/* ───────────────────────────── shared with biz.js (the restaurant pages) ───────────────────────────── */
window.EB = { CFG, Auth, ApiError, rpc, esc, ic, money, fmtStamp, showPage, plainPage, toast, go, navigate, setTitle, friendly,
  store, sstore, viewSignIn, isDesk, time12, setCleanup: (fn) => { view.cleanup = fn; } };

/* ───────────────────────────── start ───────────────────────────── */
window.addEventListener("hashchange", route);
refreshTestBar();
route();
