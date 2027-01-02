import { dishAmounts } from "./locale.js?v=global37";
import i18n from "./language.js?v=global37";
// Early Bird web booking: the core that stays verbatim (moved from book/app.js, 29 Nov 2026; nothing changed but "export").
// Config, storage, device id, party limit, error words, sign-in (Auth), the server calls (rpc, pay, membership), config and
// cities, availability, preview/deal tests, ratings, cancel preview, payment settle, guest checkout finish.
// PM-owned after the foundation: builders never edit this file.
import { esc, isPartner, money, navigate, route, showPage, todayAt } from "./app.js?v=global37";
// Early Bird web booking. A static single-page app: no build step, no framework, no secrets.
// It calls the same `api.*` database functions and the same `pay` Edge Function as the iPhone app
// (see ~/earlybird/backend/API.md), so prices, fees, holds, cancellation credit and codes are decided by the server.
// Look and wording follow the app (EarlyBird/Theme/Theme.swift, BookingSheet.swift).
// Everything except the sign-in screen needs a signed-in diner: a signed-out visitor only ever sees "Sign in to book".
export const CFG = window.EB_CONFIG;
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* private mode */ } },
};
export const sstore = {
  get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch { /* ignore */ } },
};
export function loadDeviceId() {
  let id = store.get("eb.web.device");
  if (!id) { id = (function () { var c = window.crypto; if (c && c.randomUUID) return c.randomUUID(); if (c && c.getRandomValues) { var b = c.getRandomValues(new Uint8Array(16)), h = ""; b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128; for (var i = 0; i < 16; i++) { h += (b[i] + 256).toString(16).slice(1); if (i === 3 || i === 5 || i === 7 || i === 9) h += "-"; } return h; } return "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, function () { return ((Math.random() * 16) | 0).toString(16); }); })().toLowerCase(); store.set("eb.web.device", id); }
  return id;
}
export let deviceId = loadDeviceId();
export const CREDIT = CFG.creditName || "Early Bird credit";
export const BOOKING_PARTY_MIN = 1;
export const BOOKING_PARTY_MAX = 8; // live reads the server's max_party, which is 8 (0339, od-11); the local 6 was never published
export const partyMax = (limit = BOOKING_PARTY_MAX) => {
  const n = Math.trunc(Number(limit));
  return Number.isFinite(n) && n >= BOOKING_PARTY_MIN ? Math.min(BOOKING_PARTY_MAX, n) : BOOKING_PARTY_MAX;
};
export const clampParty = (value, fallback = 2, limit = BOOKING_PARTY_MAX) => {
  const n = Math.trunc(Number(value));
  const base = Number.isFinite(n) && n >= BOOKING_PARTY_MIN ? n : fallback;
  return Math.min(partyMax(limit), Math.max(BOOKING_PARTY_MIN, base));
};
export const ERR = {
  sold_out: i18n.phrase("That table was just taken. Please pick another time.", false),
  slot_in_past: i18n.phrase("That time is too soon to book. Please pick a later one.", false),
  slot_not_offered: i18n.phrase("That time isn't available. Please pick another.", false),
  too_far_ahead: i18n.phrase("That date is too far ahead. Please pick an earlier day.", false),
  party_too_big: i18n.phrase("That's more diners than this time allows.", false),
  invalid_diners: i18n.phrase("Please choose how many are dining.", false),
  deal_not_found: i18n.phrase("This restaurant isn't taking bookings right now.", false),
  option_not_offered: i18n.phrase("That option isn't offered here.", false),
  hold_expired: i18n.phrase("Your table hold ran out. Please choose a time again.", false),
  payment_in_progress: i18n.phrase("A payment has already started for this table.", false),
  payment_required: i18n.phrase("A payment is needed to confirm this booking.", false),
  credit_changed: i18n.phrase("Your %@ changed. Please start the booking again.", false, `${CREDIT}`),
  not_cancellable: i18n.phrase("This booking can't be canceled anymore.", false),
  not_signed_in: i18n.phrase("Please sign in to continue.", false),
  not_found: i18n.phrase("We couldn't find that booking.", false),
  code_busy: i18n.phrase("Please try again in a moment.", false),
  payments_not_configured: i18n.phrase("Card payments aren't switched on yet. Please try again later.", false),
  config_unavailable: i18n.phrase("Payments are temporarily unavailable. Please try again.", false),
  terms_required: i18n.phrase("That didn't go through. Please try again.", false),   // 0382: the server no longer asks; no Terms prompt on the web (errfirst-web-02: no "Something went wrong")
  book_with_restaurant: i18n.phrase("This offer isn't available.", false),   // regularsweb03
  not_yet_bookable: i18n.phrase("This restaurant has no active deals right now. Tap Notify me and we'll tell you in the app when it has one.", false),
  already_here: i18n.phrase("You're already here. Book-now tables are for guests on their way. Ask your host about today's offer.", false),   // 0621
  location_needed: i18n.phrase("Book-now needs your location once, to check you're on your way. Booking a later time doesn't.", false),   // 0621
};
export class ApiError extends Error { constructor(code, message, status) { super(message || code); this.code = code; this.status = status; } }
export const friendly = (e) => (e?.code === "overlapping_booking" && e.details) || ERR[e?.code] || (e?.code && !/^http_|^\d+$|^PGRST|^\d{5}$/.test(e.code) && /\s/.test(e.message) ? e.message : null) || i18n.phrase("That didn't go through. Please try again.", false);   // errfirst-web-02: never "Something went wrong"

/* ───────────────────────────── the Terms line at sign-in (web-termssaved87, 1 Jan 2027) ───────────────────────────── */
// "By continuing you agree to the Terms and Privacy Policy": when somebody continued under that line and signed in, the
// server records it once (api.guest_terms_status, then api.accept_guest_terms 'web'), as the app does. What is still to be
// recorded is kept in this browser for that account only ({ uid, at, v }), so a failed call is tried again on the next page.
// { mail, at, v } = an account made here that waits for its confirm code or link. v = the Terms that stood there: the server
// always records its current ones, so a yes counts only while they are still v. Without v (the server didn't answer) a note
// counts for 1 hour, with v for 7 days; after that it is erased. t/puck.js writes and reads the same note.
// Nothing is shown, the sign-in never waits for it, and a page opened while already signed in writes no note.
const TKEY = "eb.web.terms", HOUR = 3600000;
let termsNote = null, savingTerms = null;   // termsNote: for a browser that keeps nothing (private mode)
const writeTerms = (n) => { termsNote = n; store.set(TKEY, n ? JSON.stringify(n) : null); };
const readTerms = () => {
  const raw = store.get(TKEY); let n = termsNote;
  if (raw) try { n = JSON.parse(raw); } catch { n = {}; }
  if (!n) return null;
  const age = Date.now() - n.at;
  if (age > -HOUR && age < (n.v ? 168 : 1) * HOUR) return n;
  writeTerms(null); return null;   // too old, or not ours
};
export const termsMail = async (email) => {
  const mail = String(email).toLowerCase(), at = Date.now(); writeTerms({ mail, at });
  try { const v = (await rpc("guest_terms_status"))?.current_version, n = readTerms(); if (v && n?.mail === mail && n.at === at) writeTerms({ mail, at, v }); } catch { /* no v: it counts for an hour */ }
};
export const termsSeen = () => {
  const u = Auth.session()?.user; if (!u?.id) return;
  const n = readTerms(), made = n?.mail && n.mail === String(u.email || "").toLowerCase();   // the account made here: its yes is from then
  writeTerms(made ? { uid: u.id, at: n.at, v: n.v } : { uid: u.id, at: Date.now() });
  return Promise.race([saveTerms(), sleep(2000)]);   // never longer than 2 s, never an error
};
export function saveTerms() {
  const mine = () => { const n = readTerms(), uid = Auth.session()?.user?.id; return n && uid && n.uid === uid ? n : null; };
  if (savingTerms || !mine()) return savingTerms;
  const run = async () => {
    const n = mine(); if (!n) return;   // another tab did it
    const s = await rpc("guest_terms_status");
    if (!s || !s.current_version || mine()?.uid !== n.uid) return;
    // not needs_accept: the server always answers false there since 0382 (no "updated Terms" prompt). And if the Terms
    // changed after the line was seen, it isn't this yes.
    if (s.accepted_version !== s.current_version && !(n.v && n.v !== s.current_version)) {
      writeTerms({ ...n, v: s.current_version });
      await rpc("accept_guest_terms", { p_version: s.current_version, p_source: "web" });
    }
    if (mine()?.uid === n.uid) writeTerms(null);
  };
  savingTerms = (navigator.locks?.request ? navigator.locks.request("eb.web.terms", run) : run()).catch(() => {}).finally(() => { savingTerms = null; });
  return savingTerms;
}
addEventListener("hashchange", saveTerms);

/* ───────────────────────────── auth (Supabase Auth, same as the app) ───────────────────────────── */
export const SKEY = "eb.web.session";
export const Auth = {
  session() {
    try {
      const s = JSON.parse(store.get(SKEY) || "null");
      return s && s.url === CFG.url ? s : null;
    } catch { return null; }
  },
  save(s) { if (!s) writeTerms(null); store.set(SKEY, s ? JSON.stringify({ ...s, url: CFG.url }) : null); if (s) queueMicrotask(sendLanguage); },   // global11g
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
    }).catch(() => { throw new ApiError("offline", i18n.phrase("No connection. Check your internet and try again.", false)); });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new ApiError(j.error_code || j.error || "auth_failed", authMessage(j, res.status), res.status);
    return j;
  },
  // Phone sign-in: same two calls as the app (Auth.swift): text a code, then check it. The account is made the first time.
  // L6 (30 Nov 2026, with eb-go-live): the SMS hook now refuses when its limit check fails. Auth reports every hook
  // refusal the same way, so the answer of sms_request decides the words: codes left = "couldn't send", none = the cap.
  async sendPhoneCode(phone) {
    const r = await smsRequest(phone);
    if (r && r.ok === false) throw new ApiError(r.reason === "too_many_requests" ? "over_request_rate_limit" : "sms_daily_limit", r.reason === "too_many_requests" ? i18n.tr("Too many tries. Wait a minute and try again.") : TEXT_CAP);
    try { await this.call("otp", { phone, create_user: true, channel: "sms", data: { eb_sms_locale: i18n.language } }); }
    catch (e) { if (e.message === TEXT_CAP && r && r.ok === true) throw new ApiError("sms_send_failed", i18n.phrase("We couldn't send a code right now. Try again in a minute, or use email instead.", false)); throw e; }
    funnel("code_sent");
  },
  async verifyPhoneCode(phone, code) { const j = await this.call("verify", { type: "sms", phone, token: code }); if (!j.access_token) throw new ApiError("otp_expired", i18n.tr("That code is wrong or has expired.")); this.save(j); funnel("code_ok", null, { method: "phone" }); return j; },
  // The signed-in user's own sign-in details (email, phone, a pending new email).
  async user() { const t = await this.token(); if (!t) return null; const res = await fetch(`${CFG.url}/auth/v1/user`, { headers: { apikey: CFG.key, Authorization: `Bearer ${t}` } }); return res.ok ? res.json() : null; },
  // Add the other sign-in method to this account (Supabase Auth "update user"): the account stays the same person.
  async addEmail(email, password) { return this.call("user" + redirectQuery(), { email: email.toLowerCase(), password }, { method: "PUT", token: await this.token() }); },
  async addPhone(phone) { return this.call("user", { phone, data: { eb_sms_locale: i18n.language } }, { method: "PUT", token: await this.token() }); },
  async confirmPhoneChange(phone, code) { const j = await this.call("verify", { type: "phone_change", phone, token: code }); if (j.access_token) this.save(j); return j; },
  async signIn(email, password) { const j = await this.call("token?grant_type=password", { email: email.toLowerCase(), password }); this.save(j); funnel("email_login", null, { method: "email" }); return j; },
  // H3: `next` is where the person started (a #/ screen). The confirm link brings them back there, signed in.
  async signUp(email, password, first, last, next = "") {
    const j = await this.call("signup" + redirectQuery({ next: next || "#/" }), { email: email.toLowerCase(), password, data: { first_name: first, last_name: last } });
    if (!j.access_token) throw new ApiError("confirm_email", i18n.phrase("Check your email and tap the link to confirm your account. It brings you back here, signed in.", false));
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
    for (const k of ["listing-yes", "goal-plan", "tables-by-day", "fit-check", "restaurant-survey.signed-out", "trivia-reward", "texts-yes", "form-tab", "form-answers"]) try { localStorage.removeItem("eb.biz." + k); } catch { /* private browser */ }
    try { Object.keys(localStorage).filter((k) => k.startsWith("eb.biz.restaurant-survey.pending.")).forEach((k) => localStorage.removeItem(k)); } catch { /* private browser */ }
    try { sessionStorage.removeItem("eb.biz.after"); sessionStorage.removeItem("eb.biz.guided"); sessionStorage.removeItem("eb.biz.plan-note"); sessionStorage.removeItem("eb.biz.plan-code"); sessionStorage.removeItem("eb.biz.plan-code-left"); } catch { /* private browser */ }   // web-planchat24: a yes and answers nobody saved go with who gave them
    store.set("eb.web.device", null); deviceId = loadDeviceId();
    store.set("eb.web.invite", null);
    for (const s of [() => sessionStorage, () => localStorage]) try { const b = s(); for (const k of Object.keys(b)) if (/^eb\.(firstsetup|firstdeal|setupby|golive)\./.test(k)) b.removeItem(k); } catch { /* private browser */ }   // web-ending09: a kept offer belongs to who made it
    // scope=local (d04 + settings-qa, 30 Nov): sign out this browser only. Supabase's default is global, which also
    // signed the same person out of the app on their phone.
    if (s) fetch(`${CFG.url}/auth/v1/logout?scope=local`, { method: "POST", headers: { apikey: CFG.key, Authorization: `Bearer ${s.access_token}` } }).catch(() => {});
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
// Where Supabase Auth's email links land. Password reset and a new email: the reset page, as before. A sign-up confirm (H3):
// back to the web app on the screen the person started from (?next=), where the session in the link signs them in (below).
// Local: this browser's own address (siteUrl is live's). Supabase only follows addresses it allows; others go to its Site URL.
const safeNext = (n) => (/^#\/[^#]*$/.test(n || "") ? n : "#/");
export const redirectQuery = ({ next } = {}) => {
  if (next != null) return `?redirect_to=${encodeURIComponent(`${CFG.env === "production" ? CFG.siteUrl : location.origin}/book/?next=${encodeURIComponent(safeNext(next))}`)}`;
  return CFG.env === "production" ? `?redirect_to=${encodeURIComponent(CFG.siteUrl + "/reset-password.html")}` : "";
};
// H3: back from the sign-up confirm email. Supabase Auth adds the new session to the address
// (#access_token=…&refresh_token=…&expires_at=…&type=signup), or #error=… when the link is old or used. Keep the session
// (the user id comes from the token itself), take it out of the address and open ?next=, so the owner carries on signed in
// where they started (e.g. #/biz/start). A bad link opens sign-in, then the same screen. Runs before the first screen draws.
(() => {
  const h = location.hash, tail = h.slice(h.lastIndexOf("#") + 1);
  if (tail.startsWith("/") || !/(^|&)(access_token|error_description)=/.test(tail)) return;   // a normal screen address
  const frag = new URLSearchParams(tail), sq = new URLSearchParams(location.search);
  const cut = h.indexOf("#", 1);
  let next = safeNext(sq.get("next") || (h.startsWith("#/") && cut > 0 ? h.slice(0, cut) : ""));
  sq.delete("next");
  const at = frag.get("access_token"), rt = frag.get("refresh_token");
  if (at && rt) {
    let claims = {};
    try { claims = JSON.parse(atob(at.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))); } catch { /* keep going without */ }
    const expIn = Number(frag.get("expires_in")) || 3600;
    Auth.save({ access_token: at, refresh_token: rt, token_type: frag.get("token_type") || "bearer", expires_in: expIn,
      expires_at: Number(frag.get("expires_at")) || claims.exp || Math.floor(Date.now() / 1000) + expIn,
      user: claims.sub ? { id: claims.sub, email: claims.email || "", phone: claims.phone || "" } : null });
    if (frag.get("type") === "signup" && claims.email && readTerms()?.mail === String(claims.email).toLowerCase()) termsSeen();
    rpc("link_device", { p_device: deviceId }).catch(() => {});   // as after any sign-in: this browser's things join the account
  } else if (!Auth.session()) next = `#/signin?next=${encodeURIComponent(next)}`;
  history.replaceState(null, "", location.pathname + (sq.toString() ? `?${sq}` : "") + next);
})();
export const TEXT_CAP = i18n.phrase("You've used today's text codes for this number. Try again tomorrow, or use email and password instead.", false);
export function authMessage(j, status) {
  const code = j.error_code || j.error || "";
  const m = String(j.msg || j.error_description || j.message || "").toLowerCase();
  if (code === "invalid_credentials" || m.includes("invalid login")) return i18n.tr("That email and password don't match.");
  if (code === "user_already_exists" || code === "email_exists" || m.includes("already registered")) return i18n.tr("There's already an account with this email. Sign in instead.");
  if (code === "weak_password") return i18n.phrase("Choose a longer password (8+ characters).", false);
  if (code === "same_password") return i18n.phrase("Choose a different password.", false);
  if (code === "otp_expired" || m.includes("expired or is invalid")) return i18n.tr("That code is wrong or has expired.");
  // Our own cap of 2 text codes per number per 24 h: the SMS hook answers 400, which Supabase Auth reports as
  // "Invalid payload sent to hook" (eb-go-live, 29 Nov 2026).
  if (m.includes("payload sent to hook")) return TEXT_CAP;
  if (code === "phone_provider_disabled" || code === "sms_send_failed" || m.includes("unsupported phone")) return i18n.tr("Couldn't send a text right now. Use email instead.");
  if (code === "phone_exists") return i18n.phrase("That number already belongs to another Early Bird account.", false);
  if (code === "validation_failed" && m.includes("phone")) return i18n.phrase("Check your phone number and try again.", false);
  if (code.startsWith("over_") || status === 429 || m.includes("rate limit") || m.includes("security purposes")) return i18n.tr("Too many tries. Wait a minute and try again.");
  if (code === "validation_failed" || m.includes("valid email")) return i18n.tr("Check the email address.");
  return j.msg || j.error_description || j.message || i18n.phrase("That didn't go through. Please try again.", false);   // errfirst-web-02
}

/* ───────────────────────────── API (always with the diner's token) ───────────────────────────── */
// The booking funnel (0316): one step per screen a person reaches (restaurant page, time picked, sign-in shown, code
// sent / accepted, email sign-in, details, pay), with one random id for this visit so signed-out and signed-in steps join
// up. The server adds hold and booked itself, and the visit's ?src= tag. Fire and forget: it never holds anything up.
export const FUNNEL_SESSION = (() => { try { let s = sessionStorage.getItem("eb.web.fsess"); if (!s) { s = Math.random().toString(36).slice(2, 12) + Date.now().toString(36); sessionStorage.setItem("eb.web.fsess", s); } return s; } catch { return null; } })();
export function funnel(step, venue = null, props = {}) {
  try { rpc("funnel", { p_device: deviceId, p_step: step, p_venue: venue || null, p_props: { ...(FUNNEL_SESSION ? { session: FUNNEL_SESSION } : {}), ...props } }).catch(() => {}); } catch { /* never mind */ }
}
// 0411 (owner, 29 Nov 2026: "2 per surface so 2 web 2 app"): tell the server this text code is asked for on the web, right
// before the code is sent. Fail safe: a missing function (404 PGRST202 before 0411 is live), any error or a slow answer
// (4 s) changes nothing; the code is then sent exactly as before, with no message.
// Its answer ({ok, left} or {ok:false, reason}), or null when it errs or is slow (4 s): then the code is asked for as before and
// the hook decides.
async function smsRequest(phone) {
  try { return (await Promise.race([rpc("sms_request", { p_phone: phone, p_surface: "web" }), new Promise((r) => setTimeout(() => r(null), 4000))])) || null; } catch { return null; }
}
// regularsweb03: a signed-in guest's calls carry x-eb-regulars-page, so the server knows this site can do without an offer: it leaves
// out the offer where the guest is a regular and the restaurant gives regulars none, and refuses the hold (1541). At every other place
// its answers stay as they were. Only while the server's config says regulars is off is the header left out (kept in this browser).
const REG_KEY = "eb.web.regulars";
const regularsOn = () => store.get(REG_KEY) !== "0";
function noteRegulars(c) {
  if (!c) return;
  const on = c.regulars_on === true, was = regularsOn();
  if (on === was) return;
  store.set(REG_KEY, on ? null : "0");
  if (on && Auth.session()) window.dispatchEvent(new Event("hashchange"));   // switched on again: draw this page again, now without the offer
}
window.EB_EARLY?.config?.then(noteRegulars).catch(() => {});   // pages that never ask for the config themselves (Saved)
export async function rpc(fn, params = {}, { own = false } = {}) {
  const token = await Auth.token(); // visitors (not signed in) browse with the publishable key
  const res = await fetch(`${CFG.url}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: CFG.key, Authorization: `Bearer ${token || CFG.key}`, "Content-Type": "application/json", "Content-Profile": "api", "Accept-Profile": "api", ...(token && !own && regularsOn() ? { "x-eb-regulars-page": "1" } : {}) },
    body: JSON.stringify(params),
  }).catch(() => { throw new ApiError("offline", i18n.phrase("No connection. Check your internet and try again.", false)); });
  if (!res.ok) {
    const j = await res.json().catch(() => ({}));
    const code = String(j.message || "").split(":")[0].trim();
    if (res.status === 401 || (res.status === 403 && j.code === "42501")) throw new ApiError("not_signed_in", i18n.phrase("Please sign in to continue.", false), res.status);
    const err = new ApiError(code || `http_${res.status}`, j.message, res.status);
    err.details = j.details || null; err.hint = j.hint || null;   // e.g. overlapping_booking: details = the line to show, hint = the other booking (0220)
    throw err;
  }
  return res.status === 204 ? null : res.json();
}
// speed-01 (4 Dec 2026): Stripe.js used to be a blocking <script> on every booking, place and city page. It now loads
// when a payment starts: pay() waits for it before returning anything with a publishable key, so every Stripe(...) call
// (checkout, change booking, saved card) finds it ready.
let stripeP = null;
export const stripeReady = () => window.Stripe ? Promise.resolve() : (stripeP = stripeP || new Promise((ok, no) => {
  const s = document.createElement("script"); s.src = "https://js.stripe.com/v3/"; s.async = true;
  s.onload = () => (window.Stripe ? ok() : (stripeP = null, no(new ApiError("offline", i18n.phrase("Payments couldn't load. Check your internet and try again.", false)))));
  s.onerror = () => { stripeP = null; s.remove(); no(new ApiError("offline", i18n.phrase("Payments couldn't load. Check your internet and try again.", false))); };
  document.head.appendChild(s);
}));
export async function pay(action, body = {}) {
  const token = await Auth.token();
  const res = await fetch(CFG.payUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: CFG.key, Authorization: `Bearer ${token || CFG.key}` },
    body: JSON.stringify({ action, ...body }),
  }).catch(() => { throw new ApiError("offline", i18n.phrase("No connection. Check your internet and try again.", false)); });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(j.error || `http_${res.status}`, j.error, res.status);
  if (j && j.publishable_key) await stripeReady();   // speed-01
  return j;
}

/* ───────────────────────────── Venuu Club ───────────────────────────── */
export async function membershipCall(action, body = {}) {
  const token = await Auth.token();
  const res = await fetch(CFG.membershipUrl || CFG.payUrl.replace(/\/pay$/, "/membership"), {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: CFG.key, Authorization: `Bearer ${token || CFG.key}` },
    body: JSON.stringify({ action, ...body }),
  }).catch(() => { throw new ApiError("offline", i18n.phrase("No connection. Check your internet and try again.", false)); });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(j.error || `http_${res.status}`, j.detail || j.error, res.status);
  return j;
}

/* ───────────────────────────── shared state and chrome ───────────────────────────── */
export const S = { config: null, cities: null, city: null };
export async function loadConfig() { if (!S.config) { S.config = (window.EB_EARLY && await window.EB_EARLY.config) || await rpc("config"); noteRegulars(S.config); } return S.config; }   // find-lazy-01: the page may have started it
export async function loadCities() {
  if (!S.cities) {
    S.cities = (window.EB_EARLY && await window.EB_EARLY.cities) || await rpc("cities");   // find-lazy-01: the page may have started it
    const saved = store.get("eb.web.city");
    // No guessed city (owner, 21 Nov: "the website auto goes to nyc but i need it to be asking for location or select where
    // you are looking for"): the saved choice, else none, and Home asks.
    S.city = S.cities.find((c) => c.slug === saved) || null;
  }
  return S.cities;
}

/* ───────────────────────────── availability columns (results and restaurant page) ───────────────────────────── */
export async function loadAvail(ids, meal, diners, from = null, own = false) {
  const out = {};
  const rows = await rpc("availability", { p_venues: ids, p_meal: meal, p_days: 8, p_diners: clampParty(diners), ...(from ? { p_from: from } : {}) }, { own });
  // now-only-web-01 (1256): a started time the server keeps only for Come now in the app can't be booked here, so no page sees it
  rows.forEach((r) => { (r.days || []).forEach((d) => { if (d.slots) d.slots = d.slots.filter((s) => s.now_only !== true); }); out[r.venue_id] = r; });
  return out;
}
export function checkoutHref(v, deal, date, time, meal, diners) {
  return `#/book?${new URLSearchParams({ v: v.slug, deal, date, time, meal, diners: clampParty(diners) }).toString()}`;
}
/* Preview listings (backend 0263, 23 Nov 2026): a listed restaurant that hasn't joined Early Bird (not a partner on the
   current terms, or still on a demo deal) is a preview. Guests see it with its photos, menu and deal, but no times and no
   Book; instead a Notify me (api.notify_when_bookable, signed in) so the app tells them when it takes bookings. Testers
   get can_book true and book it as a test booking. Wording (owner, 23 Nov 2026): "No active deals right now" and "Get
   notified when <name> has a deal", with no discount shown, because the restaurant hasn't agreed to a deal (see the
   Restaurant Terms notes on unclaimed listings). */
export const isPreview = (v) => !!(v && v.preview && v.can_book === false);

/* ───────────────────────────── an area (eatearlybird.com/a/<slug>[/follow] → #/a/<slug>[/follow], 0230_area_follows) ─────────────────────────────
   Owner, 22 Nov 2026: stories per area that people "subscribe" to, so they hear about every new deal there. The page: the
   area's restaurants with deals (the usual result cards and times), a Follow button, and the app plug (alerts arrive in
   the app). /follow is the story's "Follow Silver Lake" sticker: the Follow button leads, but nothing is followed until
   the visitor taps it (the follow is the opt-in). ?l=<code> is the story's tracked link (0204): the tap is counted once. */
// City and area pages list every restaurant (owner, 29 Nov 2026: "Keep them, no deal"). A joined, bookable one shows its
// deal; any other shows no percent, fee or deal wording: the preview card (name, area, cuisine, photo, Notify me), as on
// its own page. Bookable ones come first; the count line says how many are listed and how many have a deal.
// deal-scope-01 (owner, 30 Nov 2026: "the deals are off the whole bill unless a rule is added please"). Same rule as the
// app's DealCover: the percent is off the whole bill; a rule shows only when the deal's own fields add one (off_types:
// "drinks", "alcohol", "desserts", "sides", "starters"; off_items: single dishes). Empty off_types = the whole bill.
// deal-scope-03 (5 Dec 2026): off_types is NOT NULL on the server, default {drinks} (food only); a deal object without it
// is read as that default, never as the whole bill.
// food-and-drink-web-01 (owner, 8 Dec 2026): every incentive is on food and drink. "drinks" and "alcohol" are never a rule
// any more (the app's DealCover does the same); an older deal that still has them is read as food and drink.
const RULE_NAMES = [["desserts", i18n.phrase("Desserts", false)], ["sides", i18n.phrase("Sides", false)], ["starters", i18n.phrase("Starters", false)]];
const offKinds = (deal) => (Array.isArray(deal?.off_types) ? deal.off_types : []).map((t) => String(t).toLowerCase()).filter((t) => t !== "drinks" && t !== "alcohol");
export function dealRule(deal) {
  const off = offKinds(deal);
  const items = (deal?.off_items || []).length > 0;
  const parts = RULE_NAMES.filter(([k]) => off.includes(k) && !(k === "alcohol" && off.includes("drinks"))).map(([, n]) => n);
  if (items) parts.push(parts.length ? i18n.phrase("the dishes without a deal price", false) : i18n.phrase("The dishes without a deal price", false));
  if (!parts.length) return null;
  const list = parts.length === 1 ? parts[0] : i18n.language === "en" ? parts.slice(0, -1).join(", ") + " and " + parts[parts.length - 1].toLowerCase() : new Intl.ListFormat(i18n.locale).format(parts);
  return i18n.phrase("%@ %@ full price.", false, `${list}`, `${parts.length === 1 && !items && !list.endsWith("s") ? "is" : "are"}`);
}
// reverse-happy-hour (owner, 3 Dec 2026): new deals are food only (off_types "drinks"); a restaurant can pick the whole bill.
// offWord: "off food" when drinks are the one thing left off, "off your bill" with no rule, plain "off" with any other rule
// (the rule shows next to it). cardRule: the short line under a card's chip ("Drinks full price"), null with no rule.
// food-and-drink-web-01: offWord is "off food and drink" with no rule, plain "off" with a rule (it shows next to it).
export const offWord = (deal) => (!dealRule(deal) ? i18n.phrase("off food and drink", false) : "off");
export const cardRule = (deal) => { const r = dealRule(deal); return r ? r.replace(/\.$/, "") : null; };
// "40% off food and drink", or "35% off · Desserts are full price".
export const dealLine = (deal, pct) => { const r = dealRule(deal); return `${pct}% ${offWord(deal)}${r ? " · " + r.replace(/\.$/, "") : ""}`; };
export const noOffer = (v) => v?.regular === true && !v.deal && !isPreview(v);   // regularsweb03: the server says this guest is a regular here with no offer, so no line about tables
export const hasBookableDeal = (v) => isPartner(v) && !!v?.deal && !isPreview(v) && v.can_book !== false;
export const dealFirst = (rows) => rows.slice().sort((x, y) => hasBookableDeal(y) - hasBookableDeal(x));
// Ratings: a star, the score out of 10, the count in brackets, "★ 9.4 (12)", never "9.4/10" (owner, 29 Nov 2026: "the
// ratings need to be star 9.6 (450) not 9.6/10"; the app's RatingText). Nothing stored changes (ratings stay 1-5); shown
// only where a rating exists. rate10 gives "★ 9.4"; callers add " (n)" where the count is known.
export const rate10 = (x) => { const s = i18n.number(Math.min(5, Math.max(0, Number(x))) * 2, 1); return ("<span aria-label=\"" + i18n.phrase("Rated %@ out of 10", true, `${s}`) + "\">★ " + `${s}` + "</span>"); };
export const review10 = (n) => { const s = i18n.number(Math.min(10, Math.max(0, Number(n) * 2))); return ("<span aria-label=\"" + i18n.phrase("Rated %@ out of 10", true, `${s}`) + "\">★ " + `${s}` + "</span>"); };
// A dish's online price (delivery apps), small under the dine-in one, only when it differs (0400, two-price-01; owner,
// 29 Nov 2026: "this needs the dine in and online price so wehave the 2 to show please"). Dine-in stays the price.
export const onlineNote = (it, currency) => {
  const {minor:regular,online} = dishAmounts(it,currency);
  if (!(online > 0 && regular > 0 && online !== regular)) return "";
  const amount = money(online, currency);
  return amount ? `<div class="muted small">${i18n.ui("Online")} <bdi>${amount}</bdi></div>` : "";
};

/* ───────────────────────────── checkout: "Make a booking" ───────────────────────────── */
// a43-health-tick (BUGS A-43; same words and version as the app's VisitDetails): diets and allergies need the diner's
// consent (0528, live since 30 Nov); without it the server drops them (health_dropped). A diner who adds any ticks the box
// once; set_health_consent records it before the details are saved. A guest paying first sends it with the details.
export const HEALTH_TICK_VERSION = "2026-12-01-tick";
export const HEALTH_TICK = i18n.phrase("Share my diet and allergies with the restaurants I book. Early Bird uses them only for my bookings and to leave out places and dishes that don't suit me. We never use them for ads or sell them.", false);
export const HEALTH_NEED = i18n.phrase("Tick the box to add your diet and allergies.", false);
export const healthShared = (d) => (d?.dietary || []).length > 0 || !!String(d?.allergies || "").trim();
// The diet pills on the booking step: the same keys and labels as the iPhone and Android apps (VisitDetails.diets).
export const DIETS = [["vegetarian", i18n.phrase("Vegetarian", false)], ["vegan", i18n.phrase("Vegan", false)], ["pescatarian", i18n.phrase("Pescatarian", false)], ["gluten_free", i18n.phrase("Gluten-free", false)],
  ["dairy_free", i18n.phrase("Dairy-free", false)], ["nut_free", i18n.phrase("Nut-free", false)], ["halal", i18n.phrase("Halal", false)], ["kosher", i18n.phrase("Kosher", false)], ["no_pork", i18n.phrase("No pork", false)]];
// What the restaurant gets for this booking (0299 set_booking_details): exactly what's on the sheet, cleared fields as empty.
// Sent just before the booking is confirmed (and before a card payment); one retry, and a failure never stops the booking.
export async function saveVisit(id, d) {
  if (!id || !d) return;
  const t = (x) => String(x || "").trim().slice(0, 120) || null;
  if (d.healthTick && !d.healthOk && healthShared(d)) {
    try { await rpc("set_health_consent", { p_device: deviceId, p_agree: true, p_version: HEALTH_TICK_VERSION }); d.healthOk = true; } catch { /* the details still go; the server keeps what it may */ }
  }
  const send = () => rpc("set_booking_details", { p_device: deviceId, p_booking: id, p_details: { dietary: d.dietary || [], allergies: t(d.allergies), note: t(d.request) } });
  try { return await send(); } catch { try { await sleep(800); return await send(); } catch { /* the booking goes ahead */ } }
}
import { normalisePhone } from "./locale.js?v=global37";
export { normalisePhone };

// The booking's answer to "Email me Early Bird news and offers" (0298): sent once when the booking is made, ticked or
// not (unticked records a no). It never holds up the booking: one quiet retry, then it's left.
export function newsConsent(id, d) {
  if (!d || d.news === undefined || !id) return;
  const send = () => rpc("set_email_consent", { p_on: !!d.news, p_source: "booking", p_booking: id });
  send().catch(() => sleep(2000).then(send)).catch(() => {});
  d.news = undefined;   // once
}
/* Guest checkout (0317): finish a visitor's authorised payment. The server takes name, phone and email from the wallet
   (else from what was typed), refuses before charging on an overlap, an expired hold, a bad number or email, or a limit,
   and otherwise charges and confirms. The details and the email-news answer travel with it. */
export const GUEST_REFUSALS = {
  overlapping_booking: i18n.phrase("There's already a table booked then with this phone number. Nothing was charged.", false),
  hold_expired: i18n.phrase("Your table's hold ran out before the payment finished. Nothing was charged. Pick a time again.", false),
  bad_phone: i18n.phrase("That phone number doesn't work for a booking. Nothing was charged. Check it and pay again.", false),
  bad_email: i18n.phrase("That email address doesn't look right. Nothing was charged. Check it and pay again.", false),
  too_many_bookings: i18n.phrase("That's more bookings than we can take from one person today. Nothing was charged.", false),
};
export async function guestFinish(id, token, d, wallet) {
  const t = (x) => String(x || "").trim().slice(0, 120) || null;
  const body = { action: "guest_finish", booking_id: id, guest_token: token, rules_ack: true,
    contact: { name: (wallet?.name || d.name || "").trim() || undefined, phone: normalisePhone(wallet?.phone || d.phone) || undefined, email: (wallet?.email || d.email || "").trim() || undefined, locale: i18n.language },   // global11g: texts in their language
    details: { dietary: d.dietary || [], allergies: t(d.allergies), note: t(d.request), health_consent: !!(d.healthOk || d.healthTick) },
    ...(d.news === undefined ? {} : { email_news: !!d.news }) };
  let j = {};
  try {
    const res = await fetch(CFG.payUrl, { method: "POST", headers: { "Content-Type": "application/json", apikey: CFG.key, Authorization: `Bearer ${CFG.key}` }, body: JSON.stringify(body) });
    j = await res.json().catch(() => ({}));
    if (res.ok && j.paid) return j;
  } catch { j = { error: "offline" }; }
  return { paid: false, error: j.error || "failed", message: GUEST_REFUSALS[j.error] || j.detail || i18n.phrase("The booking didn't go through. If you were charged, contact support; otherwise nothing was charged.", false) };
}
// The private link that manages a guest booking: kept in this browser (and shown on the confirmation) until the number is verified.
export const GUEST_KEY = "eb.web.guest";
export const guestTokens = () => { try { return JSON.parse(store.get(GUEST_KEY) || "[]"); } catch { return []; } };
export function guestBooked(r) {
  try { store.set(GUEST_KEY, JSON.stringify([r.manage_token, ...guestTokens().filter((x) => x !== r.manage_token)].slice(0, 20))); } catch { /* private mode */ }
  sstore.set("eb.web.pending", null); sstore.set("eb.web.draft", null);
  navigate(`#/manage?t=${encodeURIComponent(r.manage_token)}&new=1`);
}
// Ask the server to check the payment with Stripe (it confirms the booking), then save the diner's details.
export async function settleBooking(id, d) {
  let r = null;
  for (let i = 0; i < 12; i++) {
    r = await pay("verify", { claim_id: id });
    if (r.paid) break;
    if (r.status === "canceled" || r.status === "requires_payment_method") throw new ApiError("payment_failed", i18n.phrase("The payment didn't go through. Please go back and try again.", false));
    await sleep(1500);
  }
  if (!r?.paid) throw new ApiError("pending", i18n.phrase("Your payment is still processing.", false));
  if (r.payment_status === "credited") {
    showPage(("<div class=\"gate\"><h1 class=\"display\">" + i18n.phrase("That table was taken", true) + "</h1></div><div class=\"msg info\">" + i18n.phrase("Your payment arrived after your hold ran out and the table had gone, so we've kept your fee as %@. You can use it on your next booking.", true, `${esc(CREDIT)}`) + "</div><a class=\"btn\" href=\"#/\">" + i18n.phrase("Find another table", true) + "</a>"), { wash: false });
    return null;
  }
  try {
    return await rpc("confirm", { p_device: deviceId, p_claim: id, p_name: d.name.trim(), p_phone: d.phone, p_request: null, p_external_ref: null /* simp34-web-01 */, p_share_contact: d.share ? true : null, p_marketing: d.marketing ? true : null, p_first_visit: d.firstVisit ?? null });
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
// cancel-web-01: the amount is the server's (booking_json cancel_credit_now_minor, 0565/0567/0702: what api.cancel credits
// right now). Nothing is worked out here; only the words follow b.cancel_rule ('new' for bookings made from 31 Dec 2026).
export function cancelPreview(b) {
  const cfg = S.config || {}, cents = b.cancel_credit_now_minor, now = Date.now();
  if (typeof cents !== "number") return { pct: null, cents: null, why: i18n.phrase("Any %@ you're owed is added when it's canceled.", false, `${CREDIT}`) };
  const fullMin = cfg.cancel_full_credit_minutes ?? 60, isNew = b.cancel_rule === "new";
  const minutes = (now - new Date(b.confirmed_at || b.created_at)) / 60000, start = b.starts_at ? new Date(b.starts_at).getTime() : null;
  if (cents > 0) {
    if (minutes <= fullMin) return { pct: 100, cents, why: i18n.phrase("You're within %@ minutes of booking, so you get the whole fee back.", false, i18n.number(fullMin)) };
    const pct = (isNew ? cfg.cancel_late_percent : cfg.cancel_before_day_percent) ?? cfg.cancel_before_day_percent ?? 50;
    return { pct, cents, why: isNew ? i18n.phrase("You're canceling more than an hour before your table, so you get %@% of the fee back.", false, `${pct}`)
                                    : i18n.phrase("You're canceling before the day of the booking, so you get %@% of the fee back.", false, `${pct}`) };
  }
  let why = i18n.phrase("Canceling now doesn't earn any %@.", false, `${CREDIT}`);
  if (start && now >= start) why = i18n.phrase("Your table time has passed, so canceling now doesn't earn any %@.", false, `${CREDIT}`);
  else if (isNew && start && now >= start - (cfg.cancel_cutoff_minutes ?? 60) * 60000) why = i18n.phrase("Your table is less than an hour away, so canceling now doesn't earn any %@.", false, `${CREDIT}`);
  else if (!isNew && todayAt(b.venue?.timezone) >= b.date) why = i18n.phrase("Canceling on the day of your booking doesn't earn any %@.", false, `${CREDIT}`);
  return { pct: 0, cents: 0, why };
}

// global11g: pushes, texts and emails in this visitor's language (server 1373, api.set_my_locale). Once per account and
// language on this browser; quiet, and tried again on the next page load, if the server doesn't have it yet.
const LKEY = "eb.web.locale.";
let sendingLanguage = null;
export function sendLanguage() {
  const uid = Auth.session()?.user?.id;
  if (!uid || sendingLanguage || store.get(LKEY + uid) === i18n.language) return;
  sendingLanguage = rpc("set_my_locale", { p_locale: i18n.language })
    .then(() => store.set(LKEY + uid, i18n.language)).catch(() => {}).finally(() => { sendingLanguage = null; });
}
queueMicrotask(sendLanguage);
queueMicrotask(saveTerms);
