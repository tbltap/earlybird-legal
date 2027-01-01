import i18n from "../language.js?v=global31";
// errfirst-web-01: errors that need another step first say which, with a button to it (biz.js errNote)
// Early Bird for restaurants: home (your restaurants), find / claim, add a restaurant, proof documents, terms.
// Split verbatim out of biz.js (29 Nov 2026), then re-skinned (W6) to the approved mock-ups: the slide-in panel over a dimmed
// restaurants page (list-*.html) and the sign-in card (restaurants-list.html). Logic, server calls, their order, the error maps
// and every claim / terms sentence are unchanged; only the markup around them is new. Layout: /assets/css/onboard.css.
import { errText, note, uid, fname, prepareImage, checkPhoto, upload, myClaims, confirmInline, errNote, BACK_SVG } from "./biz.js?v=global31";
import { showRaw } from "../app.js?v=global31";
import { abroadOn, countryField, landOf, landHere, zoneBox, wireZone, timezoneSheet } from "./timezone.js?v=global31";   // signup-abroad01
const EB = window.EB;
const { CFG, Auth, rpc, esc, ic, showPage, toast, go, navigate, setTitle, friendly, viewSignIn, time12 } = EB;

export const TERMS_VERSION = "2026-11-28.earlybird-restaurant-v7"; // fallback only: the server records its own current version (restaurant.terms_version)

/* ───────────────────────────── the frame: bar, slide-in panel, sign-in card ───────────────────────────── */
// The layout file loads once, the first time any of these screens (or the terms box on the listing page) draws.
export const ensureCss = () => {
  if (document.getElementById("css-onboard")) return;
  const l = document.createElement("link"); l.id = "css-onboard"; l.rel = "stylesheet"; l.href = "/assets/css/onboard.css?v=20261220bls1"; document.head.appendChild(l);
};
ensureCss();
const LOGO = ("<a class=\"logo\" href=\"/restaurants/\"><img src=\"/img/logo-boxes.svg?v=20261220bls1\" alt=\"Early Bird\" style=\"width:76px;height:auto;display:block\"> <small>" + i18n.phrase("for restaurants", true) + "</small></a>");
// one-path-01 (owner 25 Dec, global change 1): signed out, the bar's List your restaurant opens the fit questions (/restaurants/fit/)
const topBar = () => ("<header class=\"top ob-top\"><div class=\"wrap\">" + `${LOGO}` + "\n  <nav class=\"nav\" aria-label=\"" + i18n.phrase("For restaurants", true) + "\"><a href=\"/restaurants/contact/\">" + i18n.phrase("Talk to us", true) + "</a></nav>\n  <div class=\"right\"><a class=\"hide-sm link\" href=\"/\">" + i18n.phrase("For guests", true) + "</a>" + `${Auth.session() ? `<a class="btn line sm" href="#/biz">${i18n.ui("Your restaurants")}</a>` : ("<a class=\"btn line sm hide-sm\" href=\"#/signin?next=" + `${encodeURIComponent("#/biz")}` + "\">" + `${i18n.ui("Log in")}` + "</a><a class=\"btn navy sm\" href=\"/restaurants/fit/\">" + i18n.phrase("List your restaurant", true) + "</a>")}` + "</div></div></header>");
const minBar = () => ("<header class=\"ls-min ob-top\"><div class=\"wrap\">" + `${LOGO}` + "<a class=\"btn line sm\" href=\"/restaurants/contact/\">" + i18n.phrase("Need help?", true) + "</a></div></header>");
const foot = ("<footer class=\"ob-foot\"><div class=\"wrap foot-low\">" + `${LOGO.replace(" <small>for restaurants</small>", "")}` + "\n  <a href=\"/restaurants/contact/\">" + i18n.phrase("Talk to us", true) + "</a><a href=\"../restaurant-terms.html\">" + i18n.phrase("Restaurant Terms", true) + "</a><a href=\"../privacy.html\">" + `${i18n.ui("Privacy")}` + "</a><a href=\"../support.html\">" + `${i18n.ui("Support")}` + "</a></div></footer>");
// The live flow's steps: find → you (name, role, ticks) → proof → set up the listing. Round 3: no "of 4" and no 4-dot bar.
// A new restaurant goes from step 2 straight to the deal setup and the listing page (their own screens and counters), so
// "Step 2 of 4" never reached 3 or 4. The label now says only the step it is on: "Step 2 · About you".
const STEPS = [i18n.phrase("Find your place", false), i18n.phrase("About you", false), i18n.phrase("Proof you run it", false), i18n.phrase("Set up your listing", false)];
const progressHtml = (n) => ("<p class=\"stepnum\" id=\"ob-step\">" + i18n.phrase("Step %@ · %@", true, `${n}`, `${STEPS[n - 1]}`) + "</p>");
const setStep = (n) => {
  const s = document.getElementById("ob-step"); if (s) s.textContent = i18n.phrase("Step %@ · %@", false, `${n}`, `${STEPS[n - 1]}`);
};
// The slide-in panel over a dimmed restaurants page. simp-web-biz-01 (simp-08): no "Fill your empty tables" promise.
export function panel(body, { step = 0, backHref = "", label = "Your restaurant", compact = "", closeHref = "", noBack = false } = {}) {
  ensureCss();
  document.body.classList.remove("rdy-grey");   // like-app-07c: only the restaurant page is on grey
  showRaw((`${topBar()}` + "<main class=\"ob ls-scene\">\n    <div class=\"ls-bgpage wrap\" aria-hidden=\"true\"><p class=\"eyebrow\">" + i18n.phrase("For restaurants", true) + "</p><p class=\"h1like\">" + i18n.phrase("Pick your times. Guests book your tables for up to 50% off.", true) + "</p>\n      <p class=\"lead\">" + i18n.phrase("You set the offer, the times and how many tables.", true) + "</p>\n      <img class=\"ob-bgimg\" src=\"/assets/img/generated/hero-restaurants.jpg\" alt=\"\"></div>\n    <div class=\"ls-dim\"></div>\n    <section class=\"ls-panel\" aria-label=\"" + `${esc(label)}` + "\">\n      <div class=\"ls-bar ebs-bar\">" + `${noBack ? "" : backHref ? `<a class="ebs-back" href="${backHref}" aria-label="${i18n.ui("Back")}">${BACK_SVG}</a>` : `<a class="ebs-back" href="${closeHref || "/restaurants/"}" aria-label="${i18n.ui("Close")}">✕</a>`}` + "<p class=\"ebs-title\">" + `${esc(label)}` + "</p>" + `${compact ? `<span class="ls-stepline" id="ob-step">${esc(compact)}</span>` : ""}` + "</div>\n      " + `${step && !compact ? progressHtml(step) : ""}` + "\n      <div class=\"ob-body\">" + `${body.includes("<h2") ? body.replace("<h2", "<h1").replace(/<\/h2>/, "</h1>") : `<h1 class="ob-sr">${esc(label)}</h1>${body}`}` + "</div>\n      <p class=\"ls-foot small muted\"><a class=\"link\" href=\"/restaurants/contact/\">" + i18n.phrase("Rather talk to us?", true) + "</a></p>\n    </section></main>" + `${foot}`));
  // like-app-04: the top bar already says it; the same words again as a heading go to screen readers only
  { const h = document.querySelector(".ob-body > h1"); if (h && h.textContent.trim() === label) h.classList.add("ebs-sr"); }
}
// The sign-in card: one rounded card under a minimal bar.
function cardPage(body, { one = true, cls = "" } = {}) {
  ensureCss();
  showRaw(`${minBar()}<main class="ob ls-login"><section class="ls-card ${one ? "ls-one" : ""} ${cls}">${body}</section></main>${foot}`);
}
// The restaurant price, shown before any box that accepts the Restaurant Terms (owner rule). Founding 100 (owner, 2 Dec
// 2026; Restaurant Terms §2 #founding-offer): founding-price-02: the numbers come from api.founding_offer ($2 per guest we bring, 2 months free, then $20 a month).
// The count comes from the server (api.founding_offer, 0596); once the 100 places are gone the standard price shows.
let FOUNDING = null;
rpc("founding_offer").then((x) => { FOUNDING = x || null; }).catch(() => {});
// waitlist (0608): "Y diners in Santa Monica are waiting", only when the server shows the count (50 or more)
let WAITING = null;
rpc("waitlist_stats").then((x) => { WAITING = (x?.cities || []).find((c) => c.slug === "santa-monica" && c.shown && c.count) || null; }).catch(() => {});
const usd = (c) => i18n.money(c, "USD", true);   // founding-price-02
const priceBox = () => {
  const f = FOUNDING, closed = f && f.open === false;
  const left = f && f.open && f.left < f.limit ? ("<br><span class=\"muted\">" + i18n.phrase("%@ founding place%@ left.", true, `${f.left}`, `${f.left === 1 ? "" : "s"}`) + "</span>") : "";
  const wait = WAITING ? ("<br><span class=\"muted\">" + i18n.phrase("%@ diners in %@ are waiting.", true, `${Number(WAITING.count).toLocaleString(i18n.locale)}`, `${esc(WAITING.name)}`) + "</span>") : "";
  // od165-web-02 (owner 7 Dec 2026, od-165): founding price line says you pay for guests who check in (no promise)
  // free-partner-biz-01 (owner 11 Dec 2026): partnering is free; no $2 / $1 / $20 a month / Founding 100 here.
  return ("<div class=\"price-box ob-price\" role=\"group\" aria-label=\"" + i18n.phrase("Restaurant price", true) + "\">\n    <div class=\"price-opt\"><span><b>" + i18n.phrase("Listing is free", true) + "</b><br><span class=\"muted\">" + i18n.phrase("No fees, no card, no monthly plan. Guests pay Early Bird a small fee for the voucher.", true) + "</span>" + `${wait}` + "</span></div>\n  </div>");
};

/* ───────────────────────────── home: pitch, or your restaurants ───────────────────────────── */
export async function viewBizHome() {
  setTitle(i18n.phrase("List your restaurant", false));
  if (!Auth.session()) {
    cardPage(conciergeHomeHtml(), { one: false, cls: "ls-gate" });
    return;
  }
  cardPage(("<p class=\"loading\">" + i18n.phrase("Loading your restaurants…", true) + "</p>"));
  // canonical-places: a closed restaurant is gone from the list (same rule as the app and api.my_venues).
  const claims = (await myClaims()).filter((c) => c.status !== "withdrawn" && c.venue_status !== "closed");
  // owner-list-01: places they own or manage without a claim (made owner by Early Bird, invited, handed over), as the app does (api.my_venues).
  // An admin's my_venues is every deal venue, so an admin (or an unknown answer) adds none.
  const admin = await rpc("is_admin").then((r) => r !== false, () => true);
  const managed = admin ? [] : ((await rpc("my_venues").catch(() => [])) || []).filter((v) => (v.role === "owner" || v.role === "manager") && v.status !== "closed" && !claims.some((c) => c.venue_id === v.id));
  const extra = await Promise.all(managed.map(async (v) => { const ls = await rpc("listing_status", { p_venue: v.id }).catch(() => null);
    return { id: "managed-" + v.id, venue_id: v.id, venue_name: v.name, venue_address: v.area || v.city || "", status: "approved", is_new_venue: false,
      listing_status: ls?.status || (v.status === "live" ? "approved" : ""), venue_status: v.status }; }));
  claims.push(...extra);
  // live-bookable-01 (owner 25 Dec 2026, mock C): a live restaurant whose deal has its own booking link with "I keep my Early Bird tables free"
  // off says Almost live, not Live (od170: guests can't book it). venue_deal per live row; a failed call keeps Live, as before.
  const almost = new Set((await Promise.all(claims.filter((c) => c.venue_id && c.listing_status === "approved" && c.venue_status === "live")
    .map((c) => rpc("venue_deal", { p_venue: c.venue_id }).then((vd) => ((vd && String(vd.reservation_url || "").trim() && "tables_held" in vd && !vd.tables_held) ? c.venue_id : null), () => null)))).filter(Boolean));
  const ALMOST = "Almost live: tick “I keep my Early Bird tables free” so guests can book";
  const row = (c) => {
    const st = c.status === "pending" && !c.is_new_venue ? "Waiting for your document" : c.status === "rejected" ? "Not approved" : c.listing_status === "approved" ? (c.venue_status === "live" ? (almost.has(c.venue_id) ? ALMOST : "Live") : "Paused") : c.listing_status === "submitted" ? "Being checked" : c.listing_status === "sent_back" ? "Needs changes" : "Setting up";
    // like-app-08e: a restaurant still setting up opens its app-style page; a live one its Bookings; a paused one its tabs.
    const href = c.venue_id && (c.status === "approved" || c.is_new_venue) ? (st === "Live" || st === ALMOST ? `#/biz/v/${c.venue_id}?tab=bookings` : st === "Paused" ? `#/biz/v/${c.venue_id}` : `#/biz/ready/${c.venue_id}`) : `#/biz/claim/${c.id}`;
    const k = st === "Live" ? "live" : st === "Not approved" ? "bad" : st === "Being checked" ? "check" : "setup";
    return `<li><a class="ls-rrow" href="${href}"><div><b>${esc(c.venue_name || i18n.phrase("Your restaurant", false))}</b><br><span class="muted small">${esc(c.venue_address || "")}</span></div><span class="ls-st ${k}"${st === ALMOST ? ' style="grid-column:1/-1;order:3;justify-self:start;white-space:normal;border-radius:12px;background:#fdf0d5!important;color:#7a5200!important"' : ""}>${st === ALMOST ? i18n.phrase(ALMOST, true) : i18n.ui(st)}</span><span class="btn line sm" aria-hidden="true">${i18n.ui("Open")}</span></a></li>`;
  };
  cardPage(("<p class=\"eyebrow\">" + i18n.phrase("For restaurants", true) + "</p><h1>" + `${i18n.ui("Your restaurants")}` + "</h1>\n    " + `${claims.length ? `<ul class="ls-rlist">${claims.map(row).join("")}</ul>` : ("<div class=\"ob-empty\"><h2>" + i18n.phrase("Set up your restaurant.", true) + "</h2><p class=\"muted\">" + i18n.phrase("Find or add it, upload your menu, then choose the times you want to fill and the rules for your offer. We do the pricing and listing work around those answers.", true) + "</p><a class=\"btn lg block\" href=\"#/biz/start\">" + i18n.phrase("Find and claim your restaurant", true) + "</a><a class=\"btn line lg block\" href=\"#/biz/new\" data-ev=\"biz-new\">" + i18n.phrase("New to Early Bird? Add your restaurant", true) + "</a></div>")}` + "\n    " + `${claims.length ? `<a class="btn line lg block" href="#/biz/start">${i18n.ui("Add another restaurant")}</a>` : ""}` + "\n    <p class=\"fine\">" + i18n.phrase("Listing is free.", true) + " <a class=\"link\" href=\"#/biz/why\">" + i18n.phrase("How Early Bird works", true) + "</a></p>"));
}
// simp-web-biz-01 (simp-42): no "drinks stay full price" / "best margin" line
// one-path-01 (owner 25 Dec, global change 1): one main button, List your restaurant, to the fit questions (/restaurants/fit/);
// Already listed? Sign in is a small link; Find and claim and Add your restaurant are gone (the fit questions lead to both)
function conciergeHomeHtml() {
  return ("<div class=\"ls-head\"><p class=\"eyebrow\">" + i18n.phrase("Early Bird for restaurants", true) + "</p><h1>" + i18n.phrase("Add, claim or manage your restaurant", true) + "</h1></div>\n    <div class=\"ob-acts\">\n      <p class=\"ls-lead\">" + i18n.phrase("Listing is free: no fees, no card, no monthly plan. Sign in to see your restaurants, find yours to claim it, or add it if it's new.", true) + "</p>\n      <p class=\"ls-lead\" data-set=\"restaurant-pitch-message-01\">" + i18n.phrase("Early Bird brings more guests through your door in the windows you choose. You set how many tables, which times, and the offer. A small offer plus more guests can turn capacity you aren’t using into profit.", true) + "</p>\n      <p class=\"ls-lead small muted\"><i>" + i18n.phrase("A full room sells itself. When there’s atmosphere, guests relax, feel at home, and are in the mood to treat themselves.", true) + "</i></p>\n      <a class=\"btn lg block\" href=\"/restaurants/fit/\" data-ev=\"biz-fit\">" + i18n.phrase("List your restaurant", true) + "</a>\n      <p class=\"ls-alt small muted\"><a class=\"ls-ul\" href=\"#/signin?next=" + `${encodeURIComponent("#/biz")}` + "\" data-ev=\"biz-signin\">" + i18n.phrase("Already listed? Sign in", true) + "</a></p>\n      <p class=\"ls-alt small muted\">" + i18n.phrase("Rather talk to us?", true) + " <a class=\"ls-ul\" href=\"/restaurants/contact/\">" + i18n.phrase("We'll set it up", true) + "</a></p>\n    </div>");
}

/* ───────────────────────────── find and claim ───────────────────────────── */
const BIZ_PREFILL = "eb.biz.restaurant-prefill";
export const savePrefill = (a) => { try { sessionStorage.setItem(BIZ_PREFILL, JSON.stringify(a)); } catch { /* private browser */ } };
const readPrefill = () => { try { return JSON.parse(sessionStorage.getItem(BIZ_PREFILL) || "null"); } catch { return null; } };
const clearPrefill = () => { try { sessionStorage.removeItem(BIZ_PREFILL); } catch { /* private browser */ } };
// sm-join-form (3 Dec 2026): the Santa Monica page's Join form keeps its entry here (localStorage, so it survives an email
// confirmation in a new tab). After sign-in it is tied to the account (api.restaurant_join_link, 0612: owner alert), its names
// fill in the forms, and it is cleared once the place is added or claimed (the server ties the claim to it).
const BIZ_JOIN = "eb.biz.join";
const readJoin = () => { try { const j = JSON.parse(localStorage.getItem(BIZ_JOIN) || "null"); return j && j.id && Date.now() - (j.at || 0) < 30 * 864e5 ? j : null; } catch { return null; } };
// ob-nocafe-01 (owner 11 Dec 2026): no "Are you a café?" box at sign-up, so no cafe-feedback-01 listener or signup note.
export const clearJoin = () => { try { localStorage.removeItem(BIZ_JOIN); } catch { /* private browser */ } };
// No entry on this browser but opened from the Join email (?join=1): the server matches the account's confirmed email or
// phone to the entry instead (0613).
let joinLinked = null;
export const linkJoin = (fromLink = false) => { const j = readJoin(); if (!Auth.session() || (!j && !fromLink)) return Promise.resolve(null);
  return (joinLinked ||= rpc("restaurant_join_link", j ? { p_join: j.id, p_token: j.token } : { p_join: null, p_token: null })
    .catch(() => { joinLinked = null; return null; })); };
// like-app-04 (owner 17 Dec: "if it doesn't pull up, you can add it manually"): one short line under the search and results.
const MANUAL_LINE = (i18n.phrase("Not showing up?", true) + " <a class=\"link\" href=\"#/biz/new\">" + i18n.phrase("Add it manually", true) + "</a>");
// like-app-04 (owner: "it should also pull the location"): results near them, as the app sends its location. The browser's
// location when they allow it (asked once, 5 s at most); otherwise Santa Monica, where Early Bird launches
// (resto-find-manual-top-01, owner 18 Dec: a search showed Fullerton, Philadelphia and Cleveland first).
// Google only leans toward the location (a 50 km bias), so a name with no match nearby brings back matches from anywhere
// in the US. Nearest first; the far ones stay, below (web-findplace80: the owner, 1 Jan, "it didnt list the locations"). Rows without a position come last.
const kmBetween = (a, b) => { const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
export const nearFirst = (rows, at) => !at ? rows : rows.map((r) => { const a = r.autofill || r; const ok = typeof a.lat === "number" && typeof a.lng === "number";
  return { r, km: ok ? kmBetween(at, { lat: a.lat, lng: a.lng }) : null }; })
  .sort((x, y) => (x.km ?? 1e9) - (y.km ?? 1e9)).map((x) => x.r);
let nearP = null, nearNow = null;
// search never waits for the location prompt: it uses the location once known (a live fix the person allowed), none until then
// (claimsearch-web-01, owner #381: no Los Angeles default)
export const nearSoFar = () => nearNow;
export const nearMe = () => nearP ||= new Promise((res) => {
  if (!navigator.geolocation) return res(null);
  const t = setTimeout(() => res(null), 5000);
  navigator.geolocation.getCurrentPosition((p) => { clearTimeout(t); nearNow = { lat: p.coords.latitude, lng: p.coords.longitude }; res(nearNow); },
    () => { clearTimeout(t); res(null); }, { timeout: 5000, maximumAge: 600000 });
});
export async function restaurantFunction(body) {
  const token = await Auth.token();
  const res = await fetch(`${CFG.functionsUrl || CFG.url + "/functions/v1"}/find-restaurant`, {
    method: "POST", headers: { apikey: CFG.key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body),
  }).catch(() => { throw new Error(i18n.phrase("Google Maps isn't answering right now.", false)); });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.ok) {
    const reason = j.reason || "search_failed";
    if (reason === "too_many_lookups") throw new Error(i18n.phrase("Lots of searches just now. Try again in a minute.", false));
    if (reason === "places_unavailable") throw new Error(i18n.phrase("Google Maps isn't answering right now.", false));
    throw new Error(i18n.phrase("We couldn't search Google Maps just now.", false));
  }
  return j;
}
/* web-findplace80: every place of that name, ours and Google's (each street once). Only when they type a name on "Add your restaurant", tap "Show more places", or the form gave a name without a place.
   Outside the US, and when Google doesn't answer: the search the page had before */
export async function allPlaces(name, where = "", land = landHere()) {
  const at = nearSoFar(), g = (L) => (L || []).map((p) => ({ name: p.name, address: p.address || "", autofill: p.autofill || { ...p, source_id: p.place_id || null } }));
  if (!land || land === "US") { const j = await restaurantFunction({ action: "search", q: [name, where].filter(Boolean).join(", "), lat: at?.lat ?? null, lng: at?.lng ?? null }).catch(() => null);
    if (j && (j.google?.length || j.early_bird?.length || j.venuu?.length)) return { early_bird: j.early_bird || [], venuu: j.venuu || [], google: g(j.google), attribution: j.attribution || null }; }
  const o = await restaurantFunction({ action: "outside_search", q: name, city: where || undefined, lat: at?.lat ?? null, lng: at?.lng ?? null, ...(await abroadOn() ? { anywhere: true } : {}) }).catch(() => null);
  return { early_bird: [], venuu: [], google: g(o?.places), attribution: o?.attribution || null };
}
const PREVIEW_SEARCH = {
  found: { q: "Juniper", early_bird: [{ id: "preview-early-bird", name: "Juniper & Stone", address: "1429 Market Street, Los Angeles, CA", area: "Venice", claimed: false, my_claim: null }], venuu: [], google: [], google_enabled: true },
  google: { q: "Juniper", early_bird: [], venuu: [], google: [{ name: "Juniper & Stone", address: "1429 Market Street, Los Angeles, CA", autofill: { source: "google", source_id: "ChIJpreviewGoogle001", place_id: "ChIJpreviewGoogle001", name: "Juniper & Stone", address: "1429 Market Street, Los Angeles, CA", lat: 34, lng: -118.47 } }], google_enabled: true, attribution: i18n.phrase("Google Maps", false) },
  empty: { q: "Juniper", early_bird: [], venuu: [], google: [], google_enabled: true },
};
// claimsearch-web-01: "Juniper, Venice" or "Juniper Los Angeles" -> ["Juniper", "Venice"|"Los Angeles"]; else [text, ""]
const CITY_TAIL = /\s+(new york( city)?|nyc|los angeles|la|brooklyn|manhattan|queens|santa monica|venice|pasadena|hollywood)$/i;
export function splitCity(text) {
  const t = text.trim(), c = t.lastIndexOf(",");
  if (c > 0 && t.slice(0, c).trim().length >= 2) return [t.slice(0, c).trim(), t.slice(c + 1).trim()];
  const m = t.match(CITY_TAIL);
  if (m && t.length - m[0].length >= 2) { const city = m[1].toLowerCase(); return [t.slice(0, t.length - m[0].length).trim(), city === "nyc" ? "New York" : city === "la" ? "Los Angeles" : m[1]]; }
  return [t, ""];
}
// fit-pilot-01 (owner, 25 Dec 2026: "go into the listing flow right from there"): what their plan already filled in, kept for this tab by /restaurants/fit/
const planNote = () => { try { const n = JSON.parse(sessionStorage.getItem("eb.biz.plan-note") || "null");
  if (!n || typeof n.times !== "string" || !n.times || !(Number.isInteger(n.tables) || Number.isInteger(n.orders)) || !Number.isInteger(n.off)) return "";   // web-planchat16: orders = cafes and fast casual
  return `<div class="lp-card" id="bf-plan" style="padding:14px 18px;margin:0 0 14px"><b>${i18n.phrase("Already filled in from your plan", true)}</b><p class="small" style="margin:6px 0 0">✓ ${esc(n.times.slice(0, 200))}<br>✓ ${Number.isInteger(n.orders) ? i18n.phrase("Up to %@ extra orders an hour, %@% offer", true, `${n.orders}`, `${n.off}`) : i18n.phrase("Up to %@ tables, %@% offer", true, `${n.tables}`, `${n.off}`)}</p></div>`;
} catch { return ""; } };
export async function viewFind(q, onboarding = false) {
  setTitle(i18n.phrase("Find your restaurant", false));
  linkJoin(!!q.join);
  const p = await rpc("profile").catch(() => ({}));
  const myName = [p.first_name, p.last_name].filter(Boolean).join(" ").replace(/^Early Bird diner$/, "") || readJoin()?.name || "";
  const preview = CFG.env !== "production" ? PREVIEW_SEARCH[q.preview] : null;
  const startQuery = preview?.q || q.q || "";
  panel(("<div id=\"bf-head\"><h2>" + i18n.phrase("Find your restaurant", true) + "</h2>\n    <label class=\"ls-f ob-search\">" + `${ic("search")}` + "<input id=\"bf-q\" type=\"search\" placeholder=\"" + i18n.phrase("Restaurant name and city", true) + "\" aria-label=\"" + i18n.phrase("Restaurant name and city", true) + "\" autocomplete=\"off\" value=\"" + `${esc(startQuery)}` + "\"></label></div>\n    " + planNote() + "<p class=\"small ls-or\" id=\"bf-manual\">" + `${MANUAL_LINE}` + "</p>\n    <div id=\"bf-res\" class=\"ls-list ob-results\" aria-live=\"polite\"></div>"),
    { step: 1, backHref: "#/biz", label: i18n.phrase("Find your restaurant", false) });
  const inp = document.getElementById("bf-q"), out = document.getElementById("bf-res"), manual = document.getElementById("bf-manual");
  let t = null, seq = 0, ot = null;
  const outside = new Map();   // claimsearch-web-01: one outside search per text
  const going = (r) => r.my_claim === "pending" || r.my_claim === "approved";   // web-planchat28: theirs already: on to where they left off
  const resultRow = (r, kind, i) => `<button class="ls-rrow ob-res" type="button" data-kind="${kind}" data-i="${i}" ${kind === "claim" && r.claimed && !going(r) ? 'aria-disabled="true" style="opacity:.6;cursor:default"' : ""}><div><b>${esc(r.name)}</b><br><span class="muted small">${esc([r.address, r.area].filter(Boolean).join(" · "))}</span></div>
    <span class="bizresult-action btn line sm">${kind === "claim" ? (going(r) ? i18n.phrase("Continue", true) : r.claimed ? i18n.phrase("Has an owner", true) : r.my_claim ? esc(r.my_claim === "pending" ? i18n.phrase("Claim sent", false) : r.my_claim) : i18n.phrase("That's mine", true)) : r.autofill?.source === "google" ? i18n.phrase("This is us", true) : i18n.phrase("Add it", true)}</span></button>`;
  const renderResults = (data, noteText = "") => {
    const ours = data.early_bird || [], others = nearFirst([...(data.venuu || []), ...(data.google || [])], nearSoFar());
    if (!ours.length && !others.length) {
      manual.hidden = false; manual.innerHTML = MANUAL_LINE; manual.querySelector("a")?.addEventListener("click", clearPrefill);
      out.innerHTML = ("<p class=\"small muted ob-empty\">" + i18n.phrase("Nothing found for “%@”.", true, `${esc(inp.value.trim())}`) + "</p>" + `${noteText ? `<p class="small muted center">${esc(noteText)}</p>` : ""}`);
      return;
    }
    manual.hidden = false;
    // like-app-01: the app's last row, "Add “…”" with "Takes a minute: the address and you're on."
    manual.innerHTML = MANUAL_LINE; manual.querySelector("a")?.addEventListener("click", clearPrefill);
    out.innerHTML = `${ours.length ? ("<p class=\"eyebrow ob-src\">" + i18n.phrase("On Early Bird", true) + "</p>" + `${ours.map((r, i) => resultRow(r, "claim", i)).join("")}`) : ""}
      ${others.length ? (`${(data.venuu || []).length ? ("<p class=\"eyebrow ob-src\">" + i18n.phrase("Not on Early Bird yet", true) + "</p>") : ""}` + `${others.map((r, i) => resultRow(r, "add", i)).join("")}` + "<p class=\"fine muted ob-credit\">" + (String(data.attribution || "").startsWith("©") ? esc(data.attribution) : i18n.phrase("Results from %@", true, `${esc(data.attribution || (data.google?.length ? i18n.phrase("Google Maps", false) : "Venuu"))}`)) + "</p>") : ""}
      ${noteText ? `<p class="small muted center">${esc(noteText)}</p>` : ""}`;
    if (!data.all && !preview && ours.length + (data.venuu || []).length) {   // web-findplace80: we have one of that name; theirs may be another
      out.insertAdjacentHTML("beforeend", `<button class="btn line block" type="button" id="bf-more">${i18n.phrase("Show more places", true)}</button>`);
      document.getElementById("bf-more").onclick = async (e) => { const b = e.currentTarget, my = seq, [n, c] = splitCity(inp.value); b.disabled = true; b.textContent = i18n.tr("Loading…");
        const r = await allPlaces(n, c); if (my !== seq || !b.isConnected) return; renderResults({ ...data, google: r.google, attribution: r.attribution, all: true }, r.google.length ? "" : i18n.phrase("We found no other places with that name.", false)); };
    }
    // owner-gaps-02: the tapped row, so the message shows under it
    out.querySelectorAll('[data-kind="claim"]').forEach((b) => { b.onclick = () => claimSheet(ours[+b.dataset.i], b); });
    out.querySelectorAll('[data-kind="add"]').forEach((b) => { b.onclick = async () => {
      const r = others[+b.dataset.i], action = b.querySelector(".bizresult-action");
      b.disabled = true; const old = action.innerHTML; action.textContent = i18n.tr("Loading…");
      try {
        let a = r.autofill || r;
        if (a.source === "google" && a.place_id && !preview) a = (await restaurantFunction({ action: "details", place_id: a.place_id, ...(await abroadOn() ? { anywhere: true } : {}) })).autofill || a;
        savePrefill(a); go("/biz/new", { prefill: "1", ...(CFG.env !== "production" ? { preview: "new" } : {}) });
      } catch (e) { b.disabled = false; action.innerHTML = old; toast(e.message); }
    }; });
  };
  const search = async () => {
    const term = inp.value.trim(), my = ++seq; clearTimeout(ot);
    if (term.length < 2) { out.innerHTML = ""; manual.hidden = false; return; }
    out.innerHTML = `<p class="loading">${i18n.ui("Searching…")}</p>`;
    if (preview) { if (my === seq) renderResults(preview); return; }
    let data, noteText = "";
    const at = nearSoFar(), [name, city] = splitCity(term);
    try {   // claimsearch-web-01 (owner #381): our own places first, nothing outside while we have a match
      let r = await rpc("search_places", { p_query: name, p_lat: at?.lat ?? null, p_lng: at?.lng ?? null, p_city: city || null, p_limit: 8 });
      if (city && r?.more_needed) r = await rpc("search_places", { p_query: term, p_lat: at?.lat ?? null, p_lng: at?.lng ?? null, p_city: null, p_limit: 8 });   // "Hotel Venice"
      const places = Array.isArray(r?.places) ? r.places : [];
      data = { early_bird: places.filter((x) => x.source === "early_bird"), venuu: places.filter((x) => x.source === "directory"), google: [], more: !!r?.more_needed };
    } catch (_) {   // a server without search_places yet: the old search
      try { data = await restaurantFunction({ action: "search", q: term, lat: at?.lat ?? null, lng: at?.lng ?? null }); }
      catch (e) {
        const rows = await rpc("claimable_venues", { p_query: term, p_limit: 20 }).catch(() => []);
        data = { early_bird: rows, venuu: [], google: [], google_enabled: false }; noteText = e.message;
      }
    }
    if (my !== seq) return;
    const known = outside.get(term.toLowerCase());
    if (data.more && known) { renderResults(known, noteText); return; }
    renderResults(data, noteText);
    // nothing of ours: one outside search for this text once they stop typing (OpenStreetMap's rules: no search-as-you-type)
    clearTimeout(ot);
    if (data.more) ot = setTimeout(async () => {
      const key = term.toLowerCase();
      if (my !== seq || outside.has(key)) return;
      outside.set(key, null);
      try {
        const o = await restaurantFunction({ action: "outside_search", q: name, city: city || undefined, lat: at?.lat ?? null, lng: at?.lng ?? null, ...(await abroadOn() ? { anywhere: true } : {}) });
        const rows = (o.places || []).map((p) => ({ name: p.name, address: p.address || "",
          autofill: { source: p.source, source_id: p.place_id || null, place_id: p.place_id || null, name: p.name, address: p.address || null, lat: p.lat, lng: p.lng, ...(p.country ? { country: p.country } : {}) } }));
        const found = { early_bird: [], venuu: [], google: rows, attribution: o.attribution || null };
        outside.set(key, found);
        if (my === seq && rows.length) renderResults(found);
      } catch (_) { /* keep "Nothing found"; "Add it" stays below */ }
    }, 900);
  };
  inp.oninput = () => { clearTimeout(t); t = setTimeout(search, 220); };
  manual.querySelector("a").onclick = clearPrefill;
  nearMe().then(() => { if (nearNow && inp.value.trim().length >= 2 && document.getElementById("bf-q") === inp && !document.getElementById("bf-head").hidden) search(); });   // resto-find-manual-top-01: once known, search again near them
  inp.focus(); try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (_) {} if (inp.value) search();
  // The claim form takes the panel's place as step 2 ("About you"); "Back to the search" brings the search back.
  const sheetOpen = (on) => { document.getElementById("bf-head").hidden = on; { const nx = document.querySelector(".ob-next"); if (nx) nx.hidden = on; }   /* claim-fix-01: that box is gone since 8 Dec */ setStep(on ? 2 : 1); if (on) manual.hidden = true; };
  function claimSheet(r, row) {
    if (going(r)) return go(`/biz/${r.my_claim === "approved" ? "ready" : "confirm"}/${r.id}`);
    // owner-gaps-02: a place that has an owner says so and how to reach us (the row is aria-disabled, not disabled, so the tap arrives)
    if (r.claimed) {
      out.querySelector(".ob-owned")?.remove();
      row?.insertAdjacentHTML("afterend", "<div class=\"msg info ob-owned\" role=\"status\"><span>" + i18n.phrase("This restaurant already has an owner on Early Bird. If it's yours, %@.", true, "<a class=\"link\" href=\"/restaurants/contact/\">" + i18n.phrase("contact us", true) + "</a>") + "</span></div>");
      return;
    }
    sheetOpen(true);
    out.innerHTML = ("<form class=\"ob-form\" id=\"bf-claim\" novalidate data-ev-form=\"biz_claim\"><h2>" + i18n.phrase("About you", true) + "</h2><p class=\"ls-sub\">" + i18n.phrase("You're claiming", true) + " <b>" + `${esc(r.name)}` + "</b><br><span class=\"muted small\">" + `${esc(r.address || "")}` + "</span></p>\n      <label class=\"ls-f\"><span class=\"ob-lab\">" + `${i18n.ui("Your name")}` + "</span><input id=\"bc-name\" autocomplete=\"name\" value=\"" + `${esc(myName)}` + "\" maxlength=\"120\" required></label>\n      <fieldset class=\"ob-seg\"><legend class=\"ob-lab\">" + i18n.phrase("You are the", true) + "</legend><label class=\"price-opt\"><input type=\"radio\" name=\"bc-role\" value=\"owner\" checked><span>" + i18n.phrase("Owner", true) + "</span></label><label class=\"price-opt\"><input type=\"radio\" name=\"bc-role\" value=\"manager\"><span>" + i18n.phrase("Manager", true) + "</span></label></fieldset>\n      " + `${r.phone_hint ? ("<p class=\"small muted ls-hint\">" + i18n.phrase("Signed in with the restaurant's own phone number (ending %@)? You can start setting up straight away.", true, `${esc(r.phone_hint)}`) + "</p>") : ""}` + "\n      " + `${setupAcknowledgements("bc")}` + "\n      <div id=\"bc-msg\"></div><button class=\"btn lg block\" type=\"submit\">" + i18n.phrase("Claim %@", true, `${esc(r.name)}`) + "</button>\n      <button class=\"btn line block\" type=\"button\" id=\"bc-cancel\">" + i18n.phrase("Back to the search", true) + "</button></form>");
    document.getElementById("bc-cancel").onclick = () => { sheetOpen(false); return search(); };
    document.getElementById("bf-claim").onsubmit = async (e) => {
      e.preventDefault();
      const name = document.getElementById("bc-name").value.trim(), role = document.querySelector('input[name="bc-role"]:checked').value, msg = document.getElementById("bc-msg");
      if (!name) { msg.innerHTML = note(i18n.phrase("Add your name.", false)); return; }
      if (!document.getElementById("bc-rights").checked) { rightsNote(msg, "bc-rights"); return; }   // resto-preview-29
      e.target.querySelector('button[type="submit"]').disabled = true;
      try {
        const j0 = readJoin();
        await linkJoin();
        const c = await rpc("start_venue_claim", { p_venue: r.id, p_name: name, p_role: role });
        try { e.target.dispatchEvent(new CustomEvent("ev:form-submit", { bubbles: true })); } catch (_) {}   // outreach-tracking: server said ok
        clearJoin();
        go(c.status === "approved" && c.venue_id ? `/biz/deal/${c.venue_id}` : `/biz/confirm/${c.venue_id}`, c.status === "approved" ? { first: "1" } : {});
      } catch (err) { try { e.target.dispatchEvent(new CustomEvent("ev:form-error", { bubbles: true, detail: { error: "request_failed" } })); } catch (_) {} msg.innerHTML = errNote(err); e.target.querySelector('button[type="submit"]').disabled = false; }
    };
  }
}

// "My restaurant isn't here": the address is placed on the map (OpenStreetMap's search) so the restaurant gets its city.
export async function geocode(address) {
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(address)}`, { headers: { Accept: "application/json" } });
    const j = await r.json();
    return j[0] ? { lat: Number(j[0].lat), lng: Number(j[0].lon) } : null;
  } catch { return null; }
}
export async function viewNew(q = {}) {
  const prefill = q.prefill ? readPrefill() : null, q0 = q;
  setTitle(prefill ? i18n.phrase("Confirm your restaurant", false) : i18n.phrase("Add your restaurant", false));
  linkJoin();
  const p = await rpc("profile").catch(() => ({}));
  const abroad = !!Auth.session() && await abroadOn();   // signup-abroad01
  const join = readJoin();
  const myName = [p.first_name, p.last_name].filter(Boolean).join(" ").replace(/^Early Bird diner$/, "") || join?.name || "";
  panel(("<h2>" + `${prefill ? i18n.phrase("Confirm your restaurant", true) : i18n.phrase("Add your restaurant", true)}` + "</h2><p class=\"ls-sub\">" + `${prefill?.source === "google" ? i18n.phrase("Google Maps filled in the basics. Check them, then continue.", true) : i18n.phrase("Only the details we need to create the draft. You can finish the page after the menu is added.", true)}` + "</p>\n    <form class=\"ob-form\" id=\"bn\" novalidate data-ev-form=\"biz_new\">\n      <label class=\"ls-f\"><span class=\"ob-lab\">" + `${i18n.ui("Restaurant name")}` + "</span><input id=\"bn-v\" maxlength=\"160\" autocomplete=\"organization\" value=\"" + `${esc(prefill?.name || join?.restaurant || "")}` + "\" required></label><div id=\"bn-res\" class=\"ls-list ob-results\" aria-live=\"polite\"></div>\n      <label class=\"ls-f\"><span class=\"ob-lab\">" + `${i18n.ui("Address")}` + "</span><input id=\"bn-a\" maxlength=\"400\" autocomplete=\"street-address\" placeholder=\"" + (abroad && (landOf(prefill) || landHere()) !== "US" ? i18n.phrase("Street, city, country", true) : i18n.phrase("Street, city, state, ZIP", true)) + "\" value=\"" + `${esc(prefill?.address || "")}` + "\" required></label>" + (abroad ? countryField("bn-c", landOf(prefill)) + zoneBox("bn-z") : "") + "\n      <label class=\"ls-f\"><span class=\"ob-lab\">" + `${i18n.ui("Your name")}` + "</span><input id=\"bn-n\" maxlength=\"120\" autocomplete=\"name\" value=\"" + `${esc(myName)}` + "\" required></label>\n      <fieldset class=\"ob-seg\"><legend class=\"ob-lab\">" + i18n.phrase("You are the", true) + "</legend><label class=\"price-opt\"><input type=\"radio\" name=\"bn-role\" value=\"owner\" checked><span>" + i18n.phrase("Owner", true) + "</span></label><label class=\"price-opt\"><input type=\"radio\" name=\"bn-role\" value=\"manager\"><span>" + i18n.phrase("Manager", true) + "</span></label></fieldset>\n      <input id=\"bn-p\" type=\"hidden\" value=\"" + `${esc(prefill?.phone || "")}` + "\"><input id=\"bn-w\" type=\"hidden\" value=\"" + `${esc(prefill?.website || "")}` + "\">\n      " + `${setupAcknowledgements("bn")}` + "\n      <div id=\"bn-msg\"></div><button class=\"btn lg block\" type=\"submit\">" + i18n.phrase("Add the restaurant", true) + "</button></form>"),
    { step: 2, backHref: "#/biz/start", label: prefill ? i18n.phrase("Confirm your restaurant", false) : i18n.phrase("Add your restaurant", false) });
  const $n = (id) => document.getElementById(id), form0 = $n("bn"), sameAdr = () => $n("bn-a").value.trim() === (prefill?.address || "");
  const tz = abroad ? wireZone("bn-z", () => ({ country: $n("bn-c").value, address: $n("bn-a").value, zone: prefill?.timezone && sameAdr() && $n("bn-c").value === landOf(prefill) ? prefill.timezone : "" })) : null;
  if (tz) { $n("bn-c").addEventListener("change", () => { $n("bn-a").placeholder = $n("bn-c").value === "US" ? i18n.phrase("Street, city, state, ZIP", false) : i18n.phrase("Street, city, country", false); tz.draw(); }); $n("bn-a").addEventListener("input", () => tz.draw()); }
  /* web-findplace80: another name = looked up again, all its locations under the box. A tap fills in the rest */
  { const inp = $n("bn-v"), out = $n("bn-res"); let t = 0, n = 0;
    const look = async () => { const q = inp.value.trim(), my = ++n; if (q.length < 3) { out.innerHTML = ""; return; } out.innerHTML = `<p class="loading">${i18n.ui("Searching…")}</p>`;
      const r = await allPlaces(q, "", abroad ? $n("bn-c")?.value : "US"); if (my !== n || !out.isConnected) return;
      const mine = r.early_bird, L = [...mine, ...nearFirst([...r.venuu, ...r.google], nearSoFar())].slice(0, 8);
      out.innerHTML = L.length ? `<p class="small muted ls-hint">${i18n.phrase("Is it one of these? Tap yours.", true)}</p>${L.map((x, i) => `<button class="ls-rrow ob-res" type="button" data-i="${i}"><div><b>${esc(x.name)}</b><br><span class="muted small">${esc([x.address, x.area].filter(Boolean).join(" · "))}</span></div></button>`).join("")}${r.google.length && r.attribution ? `<p class="fine muted ob-credit">${String(r.attribution).startsWith("©") ? esc(r.attribution) : i18n.phrase("Results from %@", true, esc(r.attribution))}</p>` : ""}`
        : `<p class="small muted ls-hint">${i18n.phrase("We didn't find that name. Type the address yourself.", true)}</p>`;
      out.querySelectorAll("[data-i]").forEach((b) => { b.onclick = async () => { const x = L[+b.dataset.i]; n++; clearTimeout(t);
        if (mine.includes(x)) { clearPrefill(); return go("/biz/start", { q: [x.name, x.area || x.city].filter(Boolean).join(", ") }); }   // on Early Bird already: the page that claims it
        b.disabled = true; let a = x.autofill || x;
        if (a.source === "google" && a.place_id) a = (await restaurantFunction({ action: "details", place_id: a.place_id, ...(abroad ? { anywhere: true } : {}) }).catch(() => null))?.autofill || a;
        if (!form0.isConnected) return; savePrefill({ ...a, name: a.name || x.name, address: a.address || x.address }); await viewNew({ ...q0, prefill: "1" }); document.getElementById("bn-a")?.scrollIntoView({ block: "center" }); }; }); };
    inp.addEventListener("input", () => { clearTimeout(t); n++; t = setTimeout(look, 600); }); }
  document.getElementById("bn").onsubmit = async (e) => {
    e.preventDefault();
    const v = (id) => document.getElementById(id).value.trim(), msg = document.getElementById("bn-msg"), btn = e.target.querySelector("button");
    const miss = !v("bn-v") ? ["bn-v", i18n.phrase("Add the restaurant's name.", false)] : !v("bn-a") ? ["bn-a", i18n.phrase("Add the restaurant's address.", false)] : abroad && !v("bn-c") ? ["bn-c", i18n.phrase("Choose your country.", false)] : abroad && !tz.value() ? ["bn-z", i18n.phrase("Choose your time zone.", false)] : !v("bn-n") ? ["bn-n", i18n.phrase("Add your name.", false)] : null;
    if (miss?.[0] === "bn-z" && !document.getElementById("bn-z")) tz.ask();
    if (miss) { msg.innerHTML = note(miss[1]); document.getElementById(miss[0]).focus(); return; }
    if (!document.getElementById("bn-rights").checked) { rightsNote(msg, "bn-rights"); return; }   // resto-preview-29
    btn.disabled = true; msg.innerHTML = note(i18n.phrase("Adding it…", false), "info");
    const pos = prefill?.lat != null && prefill?.lng != null && (sameAdr() || !v("bn-a")) ? { lat: prefill.lat, lng: prefill.lng } : await geocode(v("bn-a"));
    try {
      const role = document.querySelector('input[name="bn-role"]:checked').value;
      const j0 = readJoin();
      await linkJoin();
      const c = await rpc("request_new_venue", { p_venue_name: v("bn-v"), p_address: v("bn-a"), p_phone: v("bn-p"), p_website: v("bn-w"), p_name: v("bn-n"),
        p_role: role, p_lat: pos?.lat ?? null, p_lng: pos?.lng ?? null, p_place_id: sameAdr() ? prefill?.place_id || null : null });
      // signup-abroad01: refused (not possible at that place) = asked again; closed = the listing page asks, and it can't go live without it
      if (abroad && c.venue_id) await rpc("set_venue_timezone", { p_venue: c.venue_id, p_timezone: tz.value(), p_country: v("bn-c") }).catch(() => timezoneSheet(c.venue_id, "", v("bn-c")));
      try { e.target.dispatchEvent(new CustomEvent("ev:form-submit", { bubbles: true })); } catch (_) {}   // outreach-tracking: server said ok
      // hours-web-01 (owner 17 Dec: "have the hours and the days that they're open come from that"): Google's opening hours
      // go to "Which days are you open?" (dealsetup.js), where the owner checks them; kept in this tab only until then
      if (c.venue_id && Array.isArray(prefill?.hours) && prefill.hours.length) { try { sessionStorage.setItem(`eb.gh.${c.venue_id}`, JSON.stringify(prefill.hours)); } catch { /* private browser */ } }
      clearPrefill(); clearJoin();
      // like-app-05: straight to the first offer. No pin step on the web (owner 17 Dec): an address that didn't place on the
      // map gets its pin in the app ("Is the pin on your door?") before it can go live.
      if (c.venue_id) return go(`/biz/deal/${c.venue_id}`, { first: "1" });
      go(`/biz/claim/${c.id}`);
    } catch (err) {
      if (err?.code === "venue_exists" && err.hint) {   // web-ownplace65: their own request has this place: go on with it
        const c = (await myClaims().catch(() => [])).find((x) => x.venue_id === err.hint && ["pending", "approved"].includes(x.status));
        if (c) { clearPrefill(); clearJoin(); return go(window.EB_FEATURES?.guided ? `/biz/ready/${c.venue_id}` : `/biz/v/${c.venue_id}`); }
      } try { e.target.dispatchEvent(new CustomEvent("ev:form-error", { bubbles: true, detail: { error: "request_failed" } })); } catch (_) {} msg.innerHTML = errNote(err); btn.disabled = false; }
  };
}

/* ───────────────────────────── the map pin (the app's "Is the pin on your door?") ───────────────────────────── */
// A new restaurant whose address didn't place on the map can't go live until it has a pin. The owner taps the map where the
// door is; api.set_venue_location(p_venue, p_lat, p_lng) saves it (0155: a draft's pin, by its editor). Same words as the app.
const PIN_START = { lat: 34.0522, lng: -118.2437 };   // Los Angeles, when even the city can't be found
export const pinHtml = (address, { skip = false } = {}) => ("<div class=\"ob-pin\">\n    " + `${address ? `<p class="small muted ob-pinaddr">${esc(address)}</p>` : ""}` + "\n    <div class=\"ob-pinmap\" id=\"pin-map\" aria-label=\"" + i18n.phrase("Map. Tap where your door is to put the pin there.", true) + "\"><p class=\"loading\">" + i18n.phrase("Loading the map…", true) + "</p></div>\n    <p class=\"small muted\">" + i18n.phrase("Guests nearby see you first. Tap the map where your door is to put the pin there.", true) + "</p>\n    <div id=\"pin-msg\" aria-live=\"polite\"></div><button class=\"btn lg block\" type=\"button\" id=\"pin-go\" disabled>" + i18n.phrase("Tap the map to set the pin", true) + "</button>\n    " + `${skip ? ("<p class=\"center small\"><button class=\"linkbtn link\" type=\"button\" id=\"pin-skip\">" + i18n.phrase("Do it later", true) + "</button></p>") : ""}` + "</div>");
export async function wirePin(venueId, address, after) {
  const box = document.getElementById("pin-map"), b = document.getElementById("pin-go"), msg = document.getElementById("pin-msg");
  if (!box || !b) return;
  try { await (await import("../views/find.js?v=global31")).loadLeaflet(); }
  catch { box.innerHTML = ("<p class=\"small muted ob-pinfail\">" + i18n.phrase("The map didn't load. Check your connection and try again.", true) + "</p><button class=\"btn line sm\" type=\"button\" id=\"pin-again\">" + i18n.phrase("Try again", true) + "</button>");
    document.getElementById("pin-again").onclick = () => { box.innerHTML = ("<p class=\"loading\">" + i18n.phrase("Loading the map…", true) + "</p>"); wirePin(venueId, address, after); }; return; }   // web-ownersteps32
  if (!box.isConnected) return;
  // H2-6: start near what was typed. The part after the street (city, state, ZIP), then the ZIP alone, on the map; else an
  // Early Bird area or city named in the address (api.cities, the list the site already uses); else Los Angeles.
  const a = String(address || ""), rest = a.split(",").slice(1).join(",").trim(), zip = (/\b\d{5}\b/.exec(a) || [])[0];
  let near = (rest && await geocode(rest)) || (zip && await geocode(zip)) || null, zoom = near ? 15 : 11;
  if (!near) {
    const cities = await rpc("cities").catch(() => []), low = a.toLowerCase();
    const named = (x) => x?.name && x.lat != null && x.lng != null && low.includes(String(x.name).toLowerCase());
    const area = (cities || []).flatMap((x) => x.areas || []).find(named), city = (cities || []).find(named);
    if (area) { near = { lat: area.lat, lng: area.lng }; zoom = 14; } else if (city) { near = { lat: city.lat, lng: city.lng }; zoom = 12; }
  }
  if (!box.isConnected) return;
  const c = near || PIN_START, L = window.L;
  box.innerHTML = "";
  const map = L.map(box, { scrollWheelZoom: false }).setView([c.lat, c.lng], zoom);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap contributors" }).addTo(map);
  let pin = null;
  map.on("click", (e) => {
    if (pin) pin.setLatLng(e.latlng);
    else pin = L.marker(e.latlng, { draggable: true, title: i18n.phrase("Your door", false), alt: i18n.phrase("Map pin: your door", false), icon: L.divIcon({ className: "ebpin", html: "<span></span>", iconSize: [22, 22], iconAnchor: [11, 22] }) }).addTo(map);
    b.disabled = false; b.textContent = i18n.phrase("Yes, that's it", false); msg.innerHTML = "";
    const h = document.getElementById("pin-h"); if (h) h.textContent = i18n.phrase("Is the pin on your door?", false);   // a pin exists now: ask
  });
  b.onclick = async () => {
    if (!pin) return;
    const ll = pin.getLatLng();
    b.disabled = true; msg.innerHTML = note(i18n.phrase("Saving the pin…", false), "info");
    try { await rpc("set_venue_location", { p_venue: venueId, p_lat: ll.lat, p_lng: ll.lng }); toast(i18n.phrase("Pin saved.", false)); after(); }
    catch (err) { msg.innerHTML = errNote(err); b.disabled = false; }
  };
}
// Right after "Add the restaurant": the pin question in the same panel. "Do it later" goes on; the listing asks again.
function pinPanel(venueId, address, after) {
  setTitle(i18n.phrase("Drop the pin on your door", false));
  panel(("<h2 id=\"pin-h\">" + i18n.phrase("Drop the pin on your door", true) + "</h2><p class=\"ls-sub\">" + i18n.phrase("We couldn't find your address on the map. Tap where your door is, so guests can find you. Your listing can't go live without it.", true) + "</p>\n    " + `${pinHtml(address, { skip: true })}`), { step: 2, label: i18n.phrase("Drop the pin on your door", false) });
  document.getElementById("pin-skip").onclick = after;
  wirePin(venueId, address, after);
}
// The same question in a pop-up, from the listing page. Resolves true once the pin is saved, false if closed.
export function pinSheet(venueId, address) {
  ensureCss();
  return new Promise((resolve) => {
    const bg = document.createElement("div"); bg.className = "sheet-bg open ob-tsheet";
    bg.innerHTML = ("<div class=\"sheet\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"pin-h\"><div class=\"head\"><h3 id=\"pin-h\">" + i18n.phrase("Drop the pin on your door", true) + "</h3><button class=\"x\" type=\"button\" aria-label=\"" + `${i18n.ui("Close")}` + "\">✕</button></div>" + `${pinHtml(address)}` + "</div>");
    const done = (v) => { removeEventListener("hashchange", away); bg.remove(); resolve(v); };
    const away = () => done(false);
    addEventListener("hashchange", away);
    bg.querySelector(".x").onclick = () => done(false);
    bg.onclick = (e) => { if (e.target === bg) done(false); };
    document.body.appendChild(bg);
    wirePin(venueId, address, () => done(true));
  });
}

// The tick before a claim (never pre-ticked). No Terms here (terms-at-deal-01): they come with the first deal, price shown.
// Its own words are also the checkbox's accessible name (run 3: it was read out as "on").
// resto-preview-29 (sim run 18 Dec): the "tick the box" message goes right under the box, scrolled into view
const rightsNote = (msg, id) => {
  msg.innerHTML = ""; const b = document.getElementById(id), l = b?.closest("label"); document.getElementById(`${id}-need`)?.remove();
  l?.insertAdjacentHTML("afterend", `<div id="${id}-need">${note(i18n.phrase("Tick this box to go on. It says you own or manage this restaurant.", false))}</div>`);
  l?.scrollIntoView({ block: "center", behavior: "smooth" });
  b?.addEventListener("change", () => document.getElementById(`${id}-need`)?.remove(), { once: true });
};
export const RIGHTS_LINE = i18n.phrase("I own or manage this restaurant, can create its listing, and will upload only menus and photos I have the right to use.", false);
export function setupAcknowledgements(pre) {
  return ("<div class=\"setup-ack ob-ack\">\n    <p class=\"ob-lab\">" + `${i18n.ui("Price")}` + "</p>\n    " + `${priceBox()}` + "\n    <label class=\"check\" for=\"" + `${pre}` + "-rights\"><input type=\"checkbox\" id=\"" + `${pre}` + "-rights\" name=\"" + `${pre}` + "-rights\" value=\"agree\" required aria-labelledby=\"" + `${pre}` + "-rights-l\" aria-label=\"" + `${RIGHTS_LINE}` + "\"><span id=\"" + `${pre}` + "-rights-l\">" + `${RIGHTS_LINE}` + "</span></label>\n    <p class=\"small muted ls-hint\">" + i18n.phrase("No long-term commitment. You can stop listing at any time; confirmed bookings must still be honored. Results vary, and Early Bird does not guarantee bookings.", true) + "</p>\n    <p class=\"small muted\">" + i18n.phrase("You agree to the Restaurant Terms, with the price, only when you first set up your offer.", true) + "</p>\n  </div>");
}

/* ───────────────────────────── proof: ownership documents ───────────────────────────── */
export const DOC_KINDS = i18n.phrase("a business license or business tax registration, a state LLC or corporation filing, an IRS EIN letter, a seller's or health permit, a liquor license, or a utility bill or lease in the business name at the restaurant's address", false);
// H13: a document the automatic check couldn't decide (unclear) or couldn't reach (no verdict) waits for a person. Say so, with the time.
// owner 30 Nov (via eb-copy): a person check can take up to a week; AI is the fast way
const BY_HAND = i18n.phrase("A person will check it. This can take up to a week.", false);
// selfserve-docs-01 (owner yes): the AI reads a document only after this named tick (off by default). Words as the app (eb-copy).
const DOC_AI_VERSION = "2026-12-01.doc-ai-v4";   // eb-copy: the words below; the server accepts a list of versions (v1, v3, v4)
// The consent words, shown on the tick and again before "Check it with AI" after an unticked upload. Change both with the version.
const DOC_AI_TEXT = i18n.phrase("Check it now with AI and you can be live in minutes. We send the photo to Anthropic to match the name and address.", false);
// web-paperphoto52 (owner, 31 Dec: "remove the check with ai thing"): on the website in a browser there is no tick. The line below says beforehand who checks the photo, and the server keeps that this line
// was shown (api.add_claim_document_told), never a yes. web-paperphoto59 (owner, 31 Dec: "remove all ai statements from that page state 3rd party verification see processors information dont say ai on the page"): nothing a browser shows in this step names AI.
// In the app the question stays (Apple's rule): a web view that isn't a browser we know counts as the app, and so does a phone that STARTED at "?open=document" (biz.js, eb.docask): the app's links do that, a visitor on the website taps their way there.
const DOC_NOTICE_VERSION = "2026-12-31.doc-notice-v2";   // the words of the line and this version belong together (claims.ai_notice_versions)
export const askAI = () => {
  try { if (sessionStorage.getItem("eb.docask") === "1") return true; } catch { return true; }
  const u = navigator.userAgent; return /AppleWebKit/.test(u) && !/Safari\/|Instagram|FBAN|FBAV|FB_IAB|LinkedInApp|GSA\//.test(u); };
// The line (#doc-told) is there only when the server says that the check is on for these words: otherwise a person checks the photo and the line would be untrue. Owner, 31 Dec: one line, at the very bottom, small.
// Sticky: on a small phone it stays at the lower edge, so it can be read before a photo is picked
let notice = null;
export async function showTold() {
  if (askAI()) return;
  const here = location.hash, on = await (notice ||= rpc("claim_photo_notice", { p_version: DOC_NOTICE_VERSION }).then((x) => x === true, () => { notice = null; return false; }));
  const $ = (i) => document.getElementById(i); if (!on || location.hash !== here || $("doc-told") || !($("doc-file") || $("en-file"))) return;
  const at = $("cf-next") || $("cf-later")?.closest("p") || $("wd")?.closest("p") || $("pp-go")?.parentElement || document.querySelector(".en > :last-child") || $("doc-msg"); if (!at) return;
  at.insertAdjacentHTML("afterend", `<p id="doc-told" style="position:sticky;bottom:0;z-index:1;margin:0;padding:14px 0 12px;background:inherit;text-align:center;font-size:10px;line-height:1.4;font-weight:400;color:#5F6673">${i18n.phrase("A third-party verification service checks your photo.", true)} <a href="/privacy.html#processors" target="_blank" rel="noopener" style="display:inline-block;padding:14px 8px;margin:-14px -8px;color:inherit;font-weight:inherit;text-decoration:underline">${i18n.phrase("See our processors.", true)}</a></p>`);
  let bg = at.parentElement, c = ""; while (bg && /^(rgba\(0, 0, 0, 0\)|transparent|)$/.test(c)) { c = getComputedStyle(bg).backgroundColor; bg = bg.parentElement; }
  $("doc-told").style.background = /^(rgba\(0, 0, 0, 0\)|transparent|)$/.test(c) ? "#fff" : c;
}
// adds a photo from a page that showed the line (an element #doc-told). told = false: the server doesn't take it that way (switched off, or not there yet), so it is added the usual way and a person checks it
export async function addTold(claim, path) {
  try { return { ...(await rpc("add_claim_document_told", { p_claim: claim, p_path: path, p_version: DOC_NOTICE_VERSION })), told: true }; }
  catch (e) { if (!/notice_off|notice_version_old|PGRST202|could not find the function/i.test(`${e?.code} ${e?.message}`)) throw e; }
  return { ...(await rpc("add_claim_document", { p_claim: claim, p_path: path })), told: false };
}
let aiOffer = null;   // the document just added without the tick: offer the AI check under the list once
const docName = (c) => c?.venue_name || i18n.phrase("your restaurant", false);
export function docsHtml(c) {
  ensureCss();
  const docs = c.documents || [];
  const row = (d) => {
    const ok = d.verdict === "accepted" && d.match?.overall === "match";
    return `<div class="ls-file ob-doc ${ok ? "done" : ""}"><span class="ls-tick ${ok ? "" : "wait"}" aria-hidden="true">${ok ? "✓" : d.verdict === "accepted" ? "✓" : "…"}</span>
    <div class="ls-fname"><span class="ls-st ${ok ? "live" : d.verdict === "rejected" ? "bad" : "check"}">${d.verdict === "accepted" ? (d.match?.overall === "match" ? i18n.phrase("Checks out", true) : i18n.phrase("Received", true)) : d.verdict === "rejected" ? i18n.phrase("Didn't work", true) : i18n.phrase("A person will check it", true)}</span><b>${esc(d.kind ? d.kind.charAt(0).toUpperCase() + d.kind.slice(1) : i18n.phrase("Document", false))}</b><span class="small muted">${esc(d.message || "")}</span>
    ${d.verdict !== "accepted" && d.verdict !== "rejected" && !/check|person/i.test(d.message || "") ? `<span class="small muted">${esc(BY_HAND)}</span>` : ""}
    ${d.verdict === "accepted" && d.match?.missing?.length ? ("<span class=\"small muted\">" + i18n.phrase("This one doesn't show your %@. Add another that does if you have one.", true, `${esc(d.match.missing.join(" or ").replace("business ", ""))}`) + "</span>") : ""}</div></div>`;
  };
  return `${docs.length ? docs.map(row).join("") : ""}
    ${c.status === "pending" && docs.length < 4 ? ("<label class=\"ls-drop ob-upload\">" + `${ic("share")}` + "<b>" + `${docs.length ? i18n.phrase("Add another photo", true) : i18n.ui("Add a photo")}` + "</b><input type=\"file\" id=\"doc-file\" accept=\"image/jpeg,image/png,image/webp,image/*\" hidden>\n      <span class=\"small muted\">" + i18n.phrase("Whole page, clear, with name and address.", true) + "</span></label>" + (askAI() ? "\n      <label class=\"check ob-docai\" for=\"doc-ai\"><input type=\"checkbox\" id=\"doc-ai\" name=\"doc-ai\" aria-labelledby=\"doc-ai-l\"><span id=\"doc-ai-l\">" + `${esc(DOC_AI_TEXT)}` + "</span></label>\n      <p class=\"small muted ob-docai-off\">" + i18n.phrase("Leave this off and a person checks it. That can take up to a week, and you can't go live until it's done.", true) + "</p>\n      <p class=\"small muted ob-docprivacy\">" + i18n.phrase("Only Early Bird staff see it, and Anthropic's AI if you tick the box. We delete it 30 days after we decide.", true) + "</p>"
      : "")) : ""}
    <div id="doc-msg">${aiOffer && docs.some((d) => d.id === aiOffer && !d.verdict) ? offerHtml() : ""}</div>`;
}
const offerHtml = () => ("<div class=\"msg ok ob-offer\" role=\"status\">" + i18n.phrase("Added. A person will check it. This can take up to a week. Want it faster?", true) + "\n  <div class=\"ob-offer-q\" id=\"doc-offer-q\" hidden><p class=\"small\">" + `${esc(DOC_AI_TEXT)}` + "</p><button class=\"btn sm navy\" type=\"button\" id=\"doc-offer-go\">" + i18n.phrase("Check it now", true) + "</button></div>\n  <button class=\"btn sm line\" type=\"button\" id=\"doc-offer\">" + i18n.phrase("Check it with AI", true) + "</button></div>");
// web-photoagain58: our own scan looks at every photo a moment after it was added (paper-scan, api.claim_photo_failed). One that fails is deleted, and the person who sent it has to hear it here.
// The server's answer: an object = their last photo of this request is gone; null = nothing to tell. undefined here = the call isn't there, failed or took too long: then the page is as it was before this set
let docAdded = 0, listedAgain = "";
const photoFailed = (claim) => Promise.race([rpc("claim_photo_failed", { p_claim: claim }).then((x) => (x && x.doc_id ? x : null), () => undefined), new Promise((no) => setTimeout(no, 4000))]);
export function wireDocUpload(c, after) {
  const inp = document.getElementById("doc-file"), msg = document.getElementById("doc-msg");
  if (!msg) return;
  if (c.status === "pending") (async () => {
    const mine = docAdded, fresh = mine && Date.now() - mine < 60000, here = () => msg.isConnected && docAdded === mine && !inp?.files?.length;
    for (const wait of fresh ? [0, 4000, 6000, 10000] : [0]) {   // just added: the scan needs some seconds
      if (wait) { await new Promise((go) => setTimeout(go, wait)); if (!here()) return; }
      const f = await photoFailed(c.id); if (!here() || f === undefined) return;
      if (!f) continue;
      if ((c.documents || []).some((d) => d.id === f.doc_id)) { if (listedAgain !== f.doc_id) { listedAgain = f.doc_id; after(); } return; }   // the list still shows it: read it again, once
      const at = inp?.closest(".ob-upload");
      if (at && !document.getElementById("doc-again")) at.insertAdjacentHTML("beforebegin", `<div id="doc-again">${note(i18n.phrase("We couldn't use your last photo. Please add a new one.", false), "info")}</div>`);
      return;
    }
  })();
  showTold();   // web-paperphoto59
  if (window.EB_FEATURES?.ending) import("./ending.js?v=global31").then((m) => m.hand(c)).catch(() => {});   // web-ending09
  if (inp) inp.onchange = async () => {
    const file = inp.files?.[0]; if (!file) return;
    document.getElementById("doc-again")?.remove();   // web-photoagain58
    const web = !askAI(), told = web && !!document.getElementById("doc-told"), ai = told || !!document.getElementById("doc-ai")?.checked;   // read before anything redraws
    msg.innerHTML = note(ai ? i18n.phrase("Uploading and checking your document… this takes a few seconds.", false) : i18n.phrase("Uploading your document…", false), "info");
    try {
      const pic = await prepareImage(file), { blob } = pic;
      await checkPhoto(pic);   // web-paperphoto52: before anything is sent
      const path = `${uid()}/${c.id}/${fname()}`;
      await upload("claim-docs", path, blob); docAdded = Date.now();   // web-photoagain58
      const d = told ? await addTold(c.id, path) : await rpc("add_claim_document", { p_claim: c.id, p_path: path });
      if (web && !d.told) { inp.value = ""; msg.innerHTML = note(i18n.phrase("Added. %@", false, `${BY_HAND}`), "info"); setTimeout(after, 3000); return; }
      // Not ticked: no AI. The document waits for a person; the list redraws with an offer to check it with AI instead.
      if (!ai) { aiOffer = d.id; inp.value = ""; after(); return; }
      await aiCheck(d.id, told);
    } catch (err) { msg.innerHTML = note(err instanceof EB.ApiError ? errText(err) : err.message); }
    inp.value = "";
  };
  // "Want it faster?": the consent words first, then the same check as the tick (the consent is recorded on "Check it now")
  const offer = document.getElementById("doc-offer");
  if (offer) offer.onclick = () => { document.getElementById("doc-offer-q").hidden = false; offer.hidden = true; document.getElementById("doc-offer-go").focus(); };
  const go = document.getElementById("doc-offer-go");
  if (go) go.onclick = async () => { const id = aiOffer; aiOffer = null; go.disabled = true; try { await aiCheck(id); } catch (err) { msg.innerHTML = note(err instanceof EB.ApiError ? errText(err) : err.message); } };
  async function aiCheck(docId, told) {
    const name = docName(c), HAND = BY_HAND;
    msg.innerHTML = note(i18n.phrase("Checking your document… this takes a few seconds.", false), "info");
    const d = { id: docId };
      // Ticked: record the consent for this document (versioned), then ask for the check. Any failure: a person checks it.
      let r = null;
      try {
        if (!told) await rpc("claim_document_ai_consent", { p_doc: d.id, p_version: DOC_AI_VERSION });
        const token = await Auth.token();
        r = await fetch(`${CFG.functionsUrl || CFG.url + "/functions/v1"}/claim-doc-check`, { method: "POST", headers: { apikey: CFG.key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          // tz_offset_minutes: same sign as the app (ClaimProofSheet.swift: -secondsFromGMT/60, e.g. 480 in Los Angeles)
          body: JSON.stringify({ doc_id: d.id, tz_offset_minutes: new Date().getTimezoneOffset() }) })
          .then(async (x) => { const j = await x.json().catch(() => ({})); return x.ok && !j.error ? j : null; });
      } catch { r = null; }
      // web-photoagain58: no real answer about this photo: our scan may have been faster and have deleted it
      if (!r || r.result === "consent_needed" || r.result === "try_later") { const f = await photoFailed(c.id); if (f && f.doc_id === d.id) return after(); }
      let text, kind = "info", wait = 3000;
      // H4-3: an "unclear" with no real match answer means nothing was read (AI off, no key, read failed): don't blame the photo
      if (!r || !r.verdict || (r.verdict === "unclear" && (!r.match?.overall || r.match.overall === "unknown"))) text = i18n.phrase("We couldn't check it right now. %@", false, `${HAND}`);
      else if (r.claim_status === "approved") { text = i18n.phrase("You're verified. The name and address match %@.", false, `${name}`); kind = "ok"; wait = 1500; }
      else if (r.verdict === "accepted" && r.match?.overall === "match") { text = i18n.phrase("The name and address match %@. A person will confirm it soon.", false, `${name}`); kind = "ok"; }
      else if (r.verdict === "accepted" && r.match?.overall === "mismatch") text = i18n.phrase("The name or address doesn't match %@. %@ You can also add another document.", false, `${name}`, `${HAND}`);
      else if (r.verdict === "rejected") { text = r.message || i18n.phrase("That doesn't look like a license, permit or bill. Add one that shows %@'s name and address.", false, `${name}`); kind = "err"; }
      else if (r.verdict === "unclear") text = i18n.phrase("We couldn't read it clearly. Try a clearer photo, or %@", false, `${BY_HAND.charAt(0).toLowerCase() + BY_HAND.slice(1)}`);
      else text = i18n.phrase("Added. %@", false, `${BY_HAND}`);   // accepted, but no clear match answer
      msg.innerHTML = note(text, kind);
      setTimeout(after, wait);
  }
}
export async function viewClaim(id) {
  setTitle(i18n.phrase("Your claim", false));
  panel(`<p class="loading">${i18n.ui("Loading…")}</p>`, { step: 3, backHref: "#/biz", label: i18n.phrase("Your claim", false), compact: i18n.phrase("Step 3 of 3", false) });
  const c = (await myClaims()).find((x) => x.id === id);
  if (!c) return panel(note(i18n.phrase("This claim is no longer open.", false)), { step: 3, backHref: "#/biz", label: i18n.phrase("Your claim", false), compact: i18n.phrase("Step 3 of 3", false) });
  if (c.venue_id && (c.status === "approved" || c.is_new_venue)) return navigate(`#/biz/v/${c.venue_id}`);
  // owner 30 Nov ("simplify … stream line this"): one bar line, the name small, no address or status row
  const head = `<p class="ob-claimname">${esc(c.venue_name || i18n.phrase("Your restaurant", false))}</p>`, opts = { step: 3, backHref: "#/biz", label: i18n.phrase("Your claim", false), compact: i18n.phrase("Step 3 of 3", false) };
  if (c.status === "rejected") return panel(`${head}${note(c.decision_note || i18n.phrase("Early Bird couldn't confirm that you run this restaurant. Contact support if you think this is wrong.", false))}`, opts);
  panel((`${head}` + "\n    <section class=\"ob-sec\"><h2>" + i18n.phrase("Show that you run it", true) + "</h2>\n      <p class=\"small\">" + i18n.phrase("Add a photo of a license, permit, tax filing, or a bill or lease with the restaurant's name and address.", true) + "</p>" + `${docsHtml(c)}` + "</section>\n    " + `${c.is_new_venue ? ("<div class=\"ls-note\"><p class=\"eyebrow\">" + `${i18n.ui("Next")}` + "</p><p class=\"small\">" + i18n.phrase("Early Bird is adding %@ to the map. You can set up your tables, photos and menu as soon as that's done; we'll text you.", true, `${esc(c.venue_name)}`) + "</p></div>")
      : ""}` + "\n    <p class=\"center small ob-withdraw\"><button class=\"linkbtn link\" type=\"button\" id=\"wd\">" + i18n.phrase("Withdraw this claim", true) + "</button></p>"), opts);
  wireDocUpload(c, () => viewClaim(id));
  document.getElementById("wd").onclick = async () => {
    if (!confirmInline("wd", i18n.phrase("Tap again to withdraw", false))) return;
    // settings-qa: was `.catch(() => {})` and went back as if it worked; now a failed withdraw says so and stays.
    try { await rpc("withdraw_venue_claim", { p_claim: c.id }); navigate("#/biz"); }
    // owner-conflicts-03: errText, not friendly: no raw database text
    catch (err) { toast(errText(err)); }
  };
}

/* ───────────────────── like-app-05: "Confirm it's you", then the done screen ───────────────────── */
// Owner, 17 Dec 2026 (voice): "the minimum things required to be able to set up their deal, and then verify them on the back
// end… okay, confirm yourself. We'll look at your information, we'll verify you. And then it's going to be live. And as
// soon as we launch… we'll send customers." The proof photo is the claim's (add_claim_document, as "Show that you run it").
// A claim that is already approved (their phone matched the restaurant's) skips it.
const myClaimFor = async (venueId) => (await myClaims()).filter((x) => x.venue_id === venueId && x.status !== "withdrawn")
  .sort((a, b) => (a.status === "approved" ? -1 : 0) - (b.status === "approved" ? -1 : 0))[0] || null;
// web-savedlater51 (owner, 31 Dec): the sentence on the ready list after "I'll do it later". true only once the owner has seen the words.
// LATER_TEXT: the one place for a line about a text message, once one may be sent. Empty = nothing is promised
const LATER_NOTE = true, LATER_TEXT = "";
const laterNote = () => { const u = Auth.session()?.user || {};
  return `<p class="rdy-strip" role="status">${u.phone || !u.email ? i18n.phrase("Everything is saved. Sign in with the same number to finish.", true) : i18n.phrase("Everything is saved. Sign in with the same email to finish.", true)}${LATER_TEXT ? " " + esc(LATER_TEXT) : ""}</p>`; };
export async function viewConfirm(venueId) {
  setTitle(i18n.phrase("Confirm it's you", false));
  const opts = { backHref: `#/biz/deal/${encodeURIComponent(venueId)}?first=1`, label: i18n.phrase("Confirm it's you", false) };
  panel(`<p class="loading">${i18n.ui("Loading…")}</p>`, opts);
  const c = await myClaimFor(venueId);
  if (!c || c.status !== "pending") return afterConfirm(venueId);
  const docs = c.documents || [];
  panel(("<p class=\"ob-claimname\">" + `${esc(c.venue_name || i18n.phrase("Your restaurant", false))}` + "</p>\n    <p class=\"ls-sub\">" + i18n.phrase("Add a photo that shows you run it: a license, permit, tax filing, or a bill or lease with the restaurant's name and address.", true) + "</p>\n    " + `${docsHtml(c)}` + "\n    " + `${docs.length ? `<button class="btn lg block" type="button" id="cf-next">${i18n.ui("Continue")}</button>` : ("<p class=\"center small\"><button class=\"linkbtn link\" type=\"button\" id=\"cf-later\">" + i18n.phrase("I'll do it later", true) + "</button></p>")}`), opts);
  wireDocUpload(c, () => viewConfirm(venueId));
  // web-savedlater51: until now the offer they made was only in this tab, and gone with it. The server keeps it with their request (api.save_first_offer); nothing goes live by that
  const mine = firstSetup(venueId), saved = mine ? rpc("save_first_offer", { p_venue: venueId, p_setup: mine }).then(() => true, () => false) : Promise.resolve(true);
  // resto-preview-24 (owner 18 Dec: "we didn't even get the document and they were able to do the comittment"): the
  // commitment comes after the photo. "I'll do it later" keeps everything and goes to the restaurant page, where the photo
  // is the next step.
  const n = document.getElementById("cf-next"), later = document.getElementById("cf-later");
  if (n) n.onclick = () => afterConfirm(venueId);
  if (later) later.onclick = async () => { later.disabled = true; const ok = await Promise.race([saved, new Promise((no) => setTimeout(no, 4000, false))]);   // not saved, or no answer: the list says nothing about it
    try { if (ok) sessionStorage.setItem(`eb.later.${venueId}`, "1"); else sessionStorage.removeItem(`eb.later.${venueId}`); } catch { /* private browser */ } navigate(`#/biz/ready/${venueId}`); };
}
// like-app-06: an offer kept from "Check your offer" goes to "Your commitment"; none (skipped, or a claim that can't set one
// yet) goes to the done screen
// web-ending09: an offer somebody else made in this tab is never shown or sent; it is removed. No note of who made it = the tab was open before this went online: as before.
export const firstSetup = (venueId) => { try {
  const by = sessionStorage.getItem(`eb.setupby.${venueId}`);
  if (by !== null && by !== (Auth.session()?.user?.id || "")) { for (const k of ["firstsetup", "firstdeal", "setupby"]) sessionStorage.removeItem(`eb.${k}.${venueId}`); return null; }
  return JSON.parse(sessionStorage.getItem(`eb.firstsetup.${venueId}`) || "null"); } catch { return null; } };
const afterConfirm = (venueId) => navigate(firstSetup(venueId) ? `#/biz/commit/${venueId}` : `#/biz/ready/${venueId}`);

/* ───────────────── like-app-06: "Your commitment", the last step (app s581, RFCommitScreen / RFCommitWords) ───────────────── */
// Owner, 17 Dec: the commitment comes last. "I commit" = api.go_live_when_ready(venue, offer, Terms version), the app's call:
// an owner of the restaurant now accepts the Restaurant Terms (api.accept_restaurant_terms, the same record the Terms box's
// tick writes) and sends the offer; a claim still being checked keeps the tick (version + time) and the offer, and both go
// in when it is approved (0916). This replaces the Terms box that came up on the offer's Save.
/* ───────────────── resto-preview-03: their restaurant in the app, on a phone, on Your commitment ───────────────── */
// Owner, 18 Dec 2026 (typed): "the image of the app with their pins or their page with the stuff set up so they can imagine
// their restaurant"; "i want to see it on a phone and blurred toward the bottom and then the Agree and join cta at the
// bottom"; "the map use our custom hosted map we have in venuu servers please and the ui on the fake phone needs to look real
// to the app and the phone proportional please no notch".
// The phone: iPhone 17 proportions (screen 402×874 pt, drawn at true size and scaled), thin even bezel, corners following the
// screen's radius, no notch. The screen: the app's Home map (s624, review/2026-12-18-map-pill/sim/map-la.png): status bar,
// "What are you in the mood for?" bar, the chips, their pin as the app's gold "40%" tag, the legend, the + and locate
// buttons, their card at the bottom (photo, name, area, "40% off" and "From 2:00"), the places sheet and the tab bar.
// The lower part (sheet, tab bar) blurs and fades into the page. The map is ours: MapLibre + PMTiles from cdn.tbltap.com
// (style-app-v1.json → basemap-metros-v1.pmtiles, which covers LA; no key, public, CORS *), scripts pinned by SRI. If the
// map can't draw (no WebGL, offline), the screen keeps the style's land colour and the pin, never a broken frame.
// Reads only: the address's geocode (as "Add your restaurant") and their own photos (api.venue_profile).
// Gold only on the percent; yellow only on the app's + (as the app) and on Agree and join.
const MAP_STYLE = "https://cdn.tbltap.com/maps/style-app-v1.json";
const MAP_VENDOR = [
  ["css", "https://cdn.tbltap.com/maps/vendor/maplibre-gl-4.7.1.css", "sha384-MinO0mNliZ3vwppuPOUnGa+iq619pfMhLVUXfC4LHwSCvF9H+6P/KO4Q7qBOYV5V"],
  ["js", "https://cdn.tbltap.com/maps/vendor/maplibre-gl-4.7.1.js", "sha384-SYKAG6cglRMN0RVvhNeBY0r3FYKNOJtznwA0v7B5Vp9tr31xAHsZC0DqkQ/pZDmj"],
  ["js", "https://cdn.tbltap.com/maps/vendor/pmtiles-3.2.0.js", "sha384-QfbOCebHNw8pQiPAOd2IFee2v2A5VYZxBk0+JGZ5H+3mfzVIp6zsQNkTsfGJot93"]];
let mapLibReady = null;
const loadMapLib = () => mapLibReady ||= Promise.all(MAP_VENDOR.map(([kind, url, sri]) => new Promise((res, rej) => {
  const el = document.createElement(kind === "css" ? "link" : "script");
  if (kind === "css") { el.rel = "stylesheet"; el.href = url; } else { el.src = url; }
  el.integrity = sri; el.crossOrigin = "anonymous"; el.onload = res; el.onerror = rej; document.head.appendChild(el);
}))).catch((e) => { mapLibReady = null; throw e; });
const PH_W = 248, PH_S = PH_W / 402;   // the screen drawn at 402×874 pt and scaled to PH_W px wide
const PH_CSS = `.cm-ph{position:relative;width:${PH_W + 10}px;height:${Math.round(874 * PH_S) + 10}px;margin:4px auto 0;pointer-events:none;-webkit-mask-image:linear-gradient(#000 80%,transparent 99%);mask-image:linear-gradient(#000 80%,transparent 99%)}
.cm-ph-dev{position:absolute;inset:0;border-radius:${Math.round(55 * PH_S) + 5}px;background:#1b1d21;padding:5px;box-shadow:0 0 0 1px #4a4d55 inset,0 12px 30px rgba(20,23,31,.18)}
.cm-ph-win{position:relative;width:${PH_W}px;height:${Math.round(874 * PH_S)}px;border-radius:${Math.round(55 * PH_S)}px;overflow:hidden;background:#f6f4ef}
.cm-ph-scr{position:absolute;left:0;top:0;width:402px;height:874px;transform:scale(${PH_S});transform-origin:0 0;font-family:-apple-system,"SF Pro Text",system-ui,sans-serif;color:#14171f}
.cm-ph-map{position:absolute!important;left:0;top:0;width:402px;height:874px;z-index:0;isolation:isolate;background:#f6f4ef}
.cm-ph-map .maplibregl-ctrl-attrib,.cm-ph-map .maplibregl-ctrl-logo{display:none!important}
/* resto-preview-06 (owner, 18 Dec: "get the ui looking like the most recent fixed app ui"): measured from the newest Home
   map shot, review/2026-12-18-mappill02/sim/map.png (s620+mappill02; nothing later changed the map screen). Distances
   from the screen's edges as in the app; colours sampled from that shot. */
.cm-ph-st{position:absolute;z-index:2;top:0;left:0;right:0;height:62px;display:flex;align-items:center;justify-content:space-between;padding:8px 30px 0 40px;font-size:17px;font-weight:600}
.cm-ph-st svg{height:13px}
.cm-ph-q{position:absolute;z-index:2;top:68px;left:16px;right:16px;height:45px;border-radius:23px;background:#fff;box-shadow:0 0 0 1px rgba(20,23,31,.06),0 2px 8px rgba(0,0,0,.06);display:flex;align-items:center;gap:10px;padding:0 15px;font-size:17px;color:#5f6673}
.cm-ph-q span{flex:1}.cm-ph-q svg{width:21px;height:21px;flex:none}.cm-ph-q svg:last-child{color:#14171f}
.cm-ph-chips{position:absolute;z-index:2;top:126px;left:16px;display:flex;gap:8px;white-space:nowrap}
.cm-ph-chip{height:33px;border-radius:17px;background:#fff;box-shadow:0 0 0 1px rgba(20,23,31,.07),0 1px 4px rgba(0,0,0,.05);display:inline-flex;align-items:center;gap:7px;padding:0 15px;font-size:16px;font-weight:500}
.cm-ph-chip:first-child{margin-right:9px;padding:0 13px}.cm-ph-chip svg{width:15px;height:15px}
.cm-ph-pin{position:absolute;z-index:1;left:201px;top:439px;transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 1px 2px rgba(0,0,0,.18))}
.cm-ph-pin b{display:flex;align-items:center;height:22px;padding:0 8px;border-radius:11px;background:var(--deal);color:var(--deal-ink);font:800 13px/1 -apple-system,"SF Pro Text",system-ui,sans-serif;white-space:nowrap;box-shadow:inset 0 0 0 1px rgba(255,255,255,.9)}
.cm-ph-pin .pt{width:10px;height:6px;margin-top:-1px;background:var(--deal);clip-path:polygon(0 0,100% 0,50% 100%)}
.cm-ph-pin .dot{width:4px;height:4px;border-radius:50%;background:var(--deal)}   /* resto-preview-05: the app's deal pill pin */
.cm-ph-loc{position:absolute;z-index:2;right:12px;top:502px;width:43px;height:43px;border-radius:50%;background:#fefefe;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,.14)}
.cm-ph-loc svg{width:20px;height:20px}
.cm-ph-leg{position:absolute;z-index:2;right:12px;top:556px;height:25px;border-radius:13px;background:rgba(244,246,246,.92);box-shadow:0 0 0 1px rgba(20,23,31,.06);display:flex;align-items:center;gap:10px;padding:0 9px;font-size:12px;font-weight:600}
.cm-ph-leg span{display:inline-flex;align-items:center;gap:4px}
.cm-ph-leg i{display:inline-block;width:8px;height:8px;border-radius:50%;box-shadow:0 0 0 1px #fff}
.cm-ph-leg i.now{width:12px;height:12px;background:#d93b3b;display:inline-flex;align-items:center;justify-content:center;color:#fff}.cm-ph-leg i.now svg{width:8px;height:8px}
.cm-ph-card{position:absolute;z-index:2;left:24px;width:344px;top:598px;height:108px;border-radius:16px;background:#fff;box-shadow:0 4px 14px rgba(0,0,0,.12);display:flex;overflow:hidden}
.cm-ph-cph{width:96px;flex:none;background:#f4eee2;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;color:#6b6253;font-size:15px;font-weight:600;text-align:center;line-height:1.15;padding:0 6px}
.cm-ph-cph img{width:100%;height:100%;object-fit:cover}.cm-ph-cph svg{width:30px;height:34px;color:#a9a193}
.cm-ph-cb{padding:10px 12px 0 12px;min-width:0}.cm-ph-cb b{display:block;font-size:16px;line-height:1.25;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cm-ph-cb small{display:block;font-size:13.5px;line-height:1.3;color:#5f6673;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cm-ph-tags{display:inline-flex;margin-top:7px;height:27px;border-radius:14px;background:#ffd9d2;white-space:nowrap}
.cm-ph-tags span{display:inline-flex;align-items:center;font-size:13.5px;font-weight:700;border-radius:14px;padding:0 12px 0 10px}
.cm-ph-tags .pct{background:var(--deal);color:var(--deal-ink);padding:0 12px}.cm-ph-tags .from{color:#8f2416}
.cm-ph-sheet{position:absolute;z-index:2;left:0;right:0;top:716px;height:84px;border-radius:24px 24px 44px 44px;background:#f5f6f9;text-align:center;font-size:17px;font-weight:600;padding-top:30px}
.cm-ph-sheet:before{content:"";position:absolute;top:10px;left:50%;width:38px;height:6px;margin-left:-19px;border-radius:3px;background:#c3c3c8}
.cm-ph-fab{position:absolute;z-index:3;right:16px;top:728px;width:56px;height:56px;border-radius:50%;background:#ffe450;display:flex;align-items:center;justify-content:center;color:#14171f;box-shadow:0 2px 8px rgba(0,0,0,.12)}
.cm-ph-fab svg{width:26px;height:26px}
.cm-ph-tab{position:absolute;z-index:1;left:0;right:0;bottom:0;height:110px;background:#14171f;display:flex;justify-content:space-around;padding-top:43px;color:#8b8f99;font-size:12.5px;font-weight:500}
.cm-ph-tab span{display:flex;flex-direction:column;align-items:center;gap:3px;width:80px}.cm-ph-tab .on{color:#fff;font-weight:600}.cm-ph-tab svg{width:29px;height:29px;stroke-width:2}
.cm-ph-blur{position:absolute;z-index:4;left:0;right:0;bottom:0;height:170px;-webkit-backdrop-filter:blur(9px);backdrop-filter:blur(9px);-webkit-mask-image:linear-gradient(transparent,#000 55%);mask-image:linear-gradient(transparent,#000 55%)}
.cm-ph-cap{text-align:center;font-size:13px;color:#5f6673;margin:2px 0 0}
.cm-ph-credit{text-align:center;font-size:10px;color:#8e9199;margin:2px 0 14px}`;
const phCss = () => { if (document.getElementById("cm-ph-css")) return; const s = document.createElement("style"); s.id = "cm-ph-css"; s.textContent = PH_CSS + PG_CSS + OFFER_CSS; document.head.appendChild(s); };
const SV = (d, w = 1.8) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  search: SV('<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5 21 21"/>'),
  sliders: SV('<path d="M3 7h11M18 7h3M3 17h4M11 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
  clock: SV('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  people: SV('<circle cx="9" cy="9" r="3"/><circle cx="16.5" cy="10" r="2.5"/><path d="M3.5 19c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5M14.5 15.2c2.6-.5 4.8.8 5.8 3.8"/>'),
  heart: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.8a4.3 4.3 0 0 1 7.5 2.5c0 5.6-7.5 10.2-7.5 10.2z"/></svg>`,
  bolt: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 2 5 13.5h6L10 22l9-12h-6.2z"/></svg>`,
  plus: SV('<path d="M12 5v14M5 12h14"/>', 2.6),
  locate: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#14171f" d="M21 3 3 10.5l7.6 2.9L13.5 21z"/></svg>`,
  forkFill: `<svg viewBox="0 0 24 28" aria-hidden="true"><path fill="currentColor" d="M3 1.5h1.6v8h1.3v-8h1.6v8h1.3v-8h1.6v9.3a3.3 3.3 0 0 1-2.4 3.2V26.5H6.1V14A3.3 3.3 0 0 1 3 10.8zM20.5 1.5V26.5h-2.6v-9h-2.6c-.4-6.7 1.3-12.6 5.2-16z"/></svg>`,
  fork: SV('<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-3 5-3 8h3v10"/>', 1.6),
  home: `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 3.2 3 10.6V21h6.5v-6h5v6H21V10.6z"/></svg>`,
  grid: SV('<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>'),
  ticket: SV('<path d="M4 7.5h16v3a2 2 0 0 0 0 3v3H4v-3a2 2 0 0 0 0-3z"/>'),
  person: SV('<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20.5c1.2-3.8 4-5.5 7.5-5.5s6.3 1.7 7.5 5.5"/>'),
};
const STATUS = `<svg viewBox="0 0 70 13" aria-hidden="true"><g fill="#14171f"><rect x="0" y="8" width="3.2" height="5" rx=".8"/><rect x="5" y="5.5" width="3.2" height="7.5" rx=".8"/><rect x="10" y="3" width="3.2" height="10" rx=".8"/><rect x="15" y=".5" width="3.2" height="12.5" rx=".8"/><path d="M30 3.2a10.5 10.5 0 0 1 14 0l-1.6 1.7a8.2 8.2 0 0 0-10.8 0zM32.6 6a6.6 6.6 0 0 1 8.8 0l-1.6 1.7a4.3 4.3 0 0 0-5.6 0zM35.3 8.9a2.6 2.6 0 0 1 3.4 0L37 10.7z"/><rect x="47.5" y="1" width="20" height="11" rx="3.2" fill="none" stroke="#14171f" stroke-width="1.2" opacity=".45"/><rect x="49.3" y="2.8" width="16.4" height="7.4" rx="1.8"/><rect x="68.5" y="4.6" width="1.5" height="3.8" rx=".7" opacity=".45"/></g></svg>`;
// resto-preview-06: the card's third row, from what they set ("Every day · 2–5 pm"); the app shows cuisine · $$ · fee there,
// which a new place hasn't given us yet.
const phWhen = (setup, w) => { const d = [...(w.weekdays || [])].sort((x, y) => x - y); return `${!d.length || d.length === 7 ? i18n.phrase("Every day", true) : d.map((x) => WD[x]).join(", ")} · ${hrs(w.start, w.end)}`; };
const clockTxt = (t) => { const [h, m] = String(t || "0:0").split(":").map(Number); return `${((h + 11) % 12) + 1}:${String(m || 0).padStart(2, "0")}`; };
function phoneHtml(setup, name, address) {
  const w = (setup?.meals || [])[0]; if (!setup?.discount || !w) return "";
  const area = String(address || "").split(",").slice(1, 2).join("").trim();
  phCss();
  return ("<div class=\"cm-ph\" role=\"img\" aria-label=\"" + `${esc(i18n.phrase("How %@ looks to guests in the Early Bird app: on the map with %@% instant savings", false, `${name}`, `${setup.discount}`))}` + "\"><div class=\"cm-ph-dev\"><div class=\"cm-ph-win\"><div class=\"cm-ph-scr\">\n    <div class=\"cm-ph-map\" id=\"cm-phmap\"></div>\n    <div class=\"cm-ph-st\"><span>09:41</span>" + `${STATUS}` + "</div>\n    <div class=\"cm-ph-q\">" + `${ICON.search}` + "<span>" + i18n.phrase("What are you in the mood for?", true) + "</span>" + `${ICON.sliders}` + "</div>\n    <div class=\"cm-ph-chips\"><span class=\"cm-ph-chip\">" + `${ICON.clock}` + `${ICON.people}` + "</span><span class=\"cm-ph-chip\">" + `${ICON.heart}` + `${i18n.ui("Your places")}` + "</span><span class=\"cm-ph-chip\">" + i18n.phrase("%@Right now", true, `${ICON.bolt}`) + "</span><span class=\"cm-ph-chip\">" + i18n.phrase("% off", true) + "</span></div>\n    <div class=\"cm-ph-pin sel\"><span class=\"c\">" + `${ICON.forkFill}` + "<b>" + `${esc(String(setup.discount))}` + "%</b></span><i class=\"pt\"></i><i class=\"dot\"></i></div>\n    <div class=\"cm-ph-loc\">" + `${ICON.locate}` + "</div>\n    <div class=\"cm-ph-leg\"><span><i class=\"now\">" + `${ICON.bolt}` + "</i>" + i18n.phrase("Deal now", true) + "</span><span><i style=\"background:var(--deal)\"></i>" + i18n.phrase("Book ahead", true) + "</span><span><i style=\"background:#9aa0a8\"></i>" + i18n.phrase("No deal yet", true) + "</span></div>\n    <div class=\"cm-ph-card\"><div class=\"cm-ph-cph\" id=\"cm-phph\">" + `${ICON.forkFill}` + "<span>" + `${esc(name)}` + "</span></div>\n      <div class=\"cm-ph-cb\"><b>" + `${esc(name)}` + "</b><small>" + `${esc(area || i18n.phrase("Near you", false))}` + "</small><small>" + `${esc(phWhen(setup, w))}` + "</small>\n      <div class=\"cm-ph-tags\"><span class=\"pct\" style=\"font-size:12px;padding:0 8px\">" + i18n.phrase("%@% instant savings", true, `${esc(String(setup.discount))}`) + "</span><span class=\"from\" style=\"font-size:12px;padding:0 8px 0 6px\">" + i18n.phrase("From %@", true, `${esc(clockTxt(w.start))}`) + "</span></div></div></div>\n    <div class=\"cm-ph-tab\"><span class=\"on\">" + `${ICON.home}` + `${i18n.ui("Home")}` + "</span><span>" + `${ICON.grid}` + `${i18n.ui("Discover")}` + "</span><span>" + `${ICON.ticket}` + `${i18n.ui("Bookings")}` + "</span><span>" + `${ICON.person}` + `${i18n.ui("Profile")}` + "</span></div>\n    <div class=\"cm-ph-sheet\">" + i18n.phrase("325 places", true) + "</div>" + `${""}` + "<div class=\"cm-ph-fab\">" + `${ICON.plus}` + "</div>\n    " + `${pageHtml(setup, name, area, w)}` + "\n    <div class=\"cm-ph-blur\"></div>\n  </div></div></div></div>\n  <p class=\"cm-ph-cap\">" + i18n.phrase("How guests will see you", true) + "</p><p class=\"cm-ph-credit\">" + i18n.phrase("Map © OpenStreetMap contributors · Protomaps", true) + "</p>");
}
/* resto-preview-07 (owner, 18 Dec, typed: "i want to see their listing then open to their page and show the deal thing
   smoothly then loop soit goes back to the map please and i want the map to have other pins nearby so it looks full but no
   names … shows places withought deals but as pins"). Inside the phone, a 9 s loop: the map with their card; a tap on the
   card; their place page slides up (copied from the app's place page, review/2026-12-18-plusall01/sim/place.png, in its
   points); it scrolls to their deal, which glows; it closes back to the map. Transform and opacity only; with reduced motion
   it stays on the map. In 07 the map got the real places near them as unnamed pins (search_venues; made-up pins since resto-preview-09, see fillerPins): gold for a
   place with a bookable deal (no number before launch, as the public site), grey for the rest; the map's own place labels
   (pois) are hidden, so no other place's name shows. */
const PG_CSS = `
.cm-ph-blur{z-index:7}
/* resto-preview-08: one status bar on the phone, above the page; light over the cover photo, dark over the map and the white bar. The big name fades before the bar title. */
.cm-ph-st{z-index:9;animation:cmpgSt 9s infinite}
.cm-pg-nm{animation:cmpgName 9s infinite}
.cm-ph-card{animation:cmpgTap 9s infinite;transform-origin:50% 50%}
.cm-ph-touch{position:absolute;z-index:6;left:196px;top:652px;width:46px;height:46px;border-radius:50%;background:rgba(20,23,31,.16);box-shadow:0 0 0 2px rgba(255,255,255,.85);opacity:0;animation:cmpgTouch 9s infinite}
.cm-pg{position:absolute;z-index:5;left:0;top:0;width:402px;height:874px;overflow:hidden;background:#fff;transform:translateY(100%);animation:cmpgUp 9s infinite;will-change:transform}
.cm-pg-in{position:absolute;left:0;top:0;width:402px;animation:cmpgScroll 9s infinite;will-change:transform}
.cm-pg-ph{position:relative;height:430px;background:linear-gradient(160deg,#d8c7a4,#9c8460) center/cover no-repeat}
.cm-pg-ph:after{content:"";position:absolute;inset:0;background:linear-gradient(rgba(0,0,0,.28),rgba(0,0,0,0) 26%,rgba(0,0,0,0) 62%,rgba(0,0,0,.45))}
.cm-pg-st{position:absolute;z-index:3;top:0;left:0;right:0;height:62px;display:flex;align-items:center;justify-content:space-between;padding:8px 30px 0 40px;font-size:17px;font-weight:600;color:#fff}
.cm-pg-st svg{height:13px}
.cm-pg-nav{position:absolute;z-index:4;left:0;right:0;top:0;height:106px;background:#fff;box-shadow:0 1px 0 rgba(20,23,31,.06);opacity:0;animation:cmpgNav 9s infinite;font-family:-apple-system,"SF Pro Text",system-ui,sans-serif;color:#14171f}
.cm-pg-nav .cm-pg-st{color:#14171f}
.cm-pg-nav b{position:absolute;left:60px;right:60px;top:64px;height:38px;display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cm-pg-nav .bk{position:absolute;left:16px;top:65px;width:36px;height:36px;border-radius:50%;background:#fff;box-shadow:0 1px 6px rgba(0,0,0,.12);display:flex;align-items:center;justify-content:center}.cm-pg-nav .bk svg{width:20px;height:20px}
.cm-pg-nav i{position:absolute;right:22px;top:72px;font-style:normal;font-size:22px;font-weight:700;letter-spacing:1px}
.cm-pg-bk{position:absolute;z-index:2;left:16px;top:72px;width:38px;height:38px;border-radius:50%;background:rgba(20,23,31,.28);display:flex;align-items:center;justify-content:center;color:#fff}
.cm-pg-dots{position:absolute;z-index:2;right:22px;top:82px;color:#fff;font-size:22px;font-weight:700;line-height:10px;letter-spacing:1px}
.cm-pg-nm{position:absolute;z-index:2;left:20px;right:20px;top:322px;color:#fff;font:800 34px/1.05 "New York","Iowan Old Style",ui-serif,Georgia,serif;text-shadow:0 1px 8px rgba(0,0,0,.35)}
.cm-pg-sh{position:relative;margin-top:-16px;background:#fff;border-radius:32px 32px 0 0;padding:33px 20px 40px;font-family:-apple-system,"SF Pro Text",system-ui,sans-serif;color:#14171f}
.cm-pg-fo{position:absolute;right:20px;top:33px;height:29px;padding:0 13px;border-radius:15px;box-shadow:inset 0 0 0 1.5px #d9dadd;font-size:16px;font-weight:600;display:flex;align-items:center}
.cm-pg-ar{margin-top:36px;font-size:16.5px;color:#5f6673}
.cm-pg-ch{display:flex;gap:8px;margin-top:8px}.cm-pg-ch span{height:33px;padding:0 12px;border-radius:10px;box-shadow:inset 0 0 0 1px #e3e4e7;display:inline-flex;align-items:center;gap:7px;font-size:16px}
.cm-pg-ch svg{width:17px;height:17px}
.cm-pg-days{display:flex;gap:10px;margin-top:24px;white-space:nowrap}
.cm-pg-day{flex:none;width:64px;height:60px;border-radius:14px;box-shadow:inset 0 0 0 1px #e3e4e7;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}
.cm-pg-day small{font-size:14px;color:#5f6673}.cm-pg-day b{font-size:19px;font-weight:700}.cm-pg-day.on{box-shadow:inset 0 0 0 2.5px #14171f}
.cm-pg-tx{margin-top:16px;font-size:16.5px;line-height:1.3;color:#5f6673}.cm-pg-tx u{color:#14171f}
.cm-pg-lb{margin-top:26px;font-size:13px;font-weight:700;letter-spacing:1.6px;color:#6b6253}
.cm-pg-deal{position:relative;margin-top:14px;border-radius:16px;box-shadow:inset 0 0 0 1.5px #ebebee;padding:17px 16px 16px}
.cm-pg-glow{position:absolute;inset:-4px;border-radius:20px;box-shadow:0 0 0 3px #edc457,0 0 18px 4px rgba(237,196,87,.55);opacity:0;animation:cmpgGlow 9s infinite;pointer-events:none}
.cm-pg-dt{display:flex;align-items:center;gap:9px;font-size:21px;font-weight:600}.cm-pg-dt svg{width:19px;height:19px;flex:none}
.cm-pg-dt em{margin-left:auto;font-style:normal;background:#14171f;color:#fff;font-size:12px;font-weight:700;letter-spacing:1.2px;border-radius:6px;padding:4px 7px}
.cm-pg-dl{margin:8px 0 0 28px;font-size:16.5px;color:#5f6673}
.cm-pg-cl{margin-top:16px;height:50px;border-radius:25px;background:#ffe450;display:flex;align-items:center;justify-content:center;font-size:17.5px;font-weight:600}
.cm-np{display:flex;flex-direction:column;align-items:center;filter:drop-shadow(0 1px 2px rgba(0,0,0,.18));pointer-events:none}
.cm-np .c{width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center}.cm-np .c svg{width:12px;height:14px}
.cm-np .p{width:12px;height:8px;margin-top:-2px;clip-path:polygon(0 0,100% 0,50% 100%)}.cm-np .d{width:5px;height:5px;border-radius:50%;margin-top:1px}
.cm-np.g .c,.cm-np.g .p,.cm-np.g .d{background:var(--deal)}.cm-np.g .c{color:var(--deal-ink)}
.cm-np.n .c,.cm-np.n .p,.cm-np.n .d{background:#9aa0a8}.cm-np.n .c{color:#fff}
/* resto-preview-09: their pin is the app selected pin (MapStatePin card, selected): a 46 pt circle in the deal gold with
   the fork and the percent inside, a 12x8 point, a 5 pt dot, scaled 1.15 from its foot. The card photo is full bleed
   (MapPlaceCard: 96 pt wide, flush top, bottom and left, clipped by the card corners). */
.cm-ph-pin.sel{top:374px;transform:translate(-50%,-100%) scale(1.15);transform-origin:50% 100%}
.cm-ph-pin.sel .c{width:46px;height:46px;border-radius:50%;background:var(--deal);color:var(--deal-ink);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px}
.cm-ph-pin.sel .c svg{width:13px;height:15px}
.cm-ph-pin.sel .c b{display:block;height:auto;padding:0;background:none;box-shadow:none;border-radius:0;font:800 13px/1 -apple-system,"SF Pro Text",system-ui,sans-serif}
.cm-ph-pin.sel .pt{width:12px;height:8px;margin-top:-2px}.cm-ph-pin.sel .dot{width:5px;height:5px}
.cm-ph-cph.has-img{padding:0;display:block}.cm-ph-cph.has-img img{display:block;width:96px;height:108px;object-fit:cover}
.cm-np b+.p{width:10px;height:6px;margin-top:-1px}.cm-np b~.d{width:4px;height:4px;margin-top:1px}
.cm-np.g b+.p,.cm-np.g b~.d{background:var(--deal)}
.cm-np.r b,.cm-np.r .p,.cm-np.r .d{background:#d93b3b}.cm-np.r b{color:#fff;gap:2px}.cm-np.r b svg{width:10px;height:10px}   /* resto-preview-09: the app's red deal-now pill */
.cm-np b{display:flex;align-items:center;height:22px;padding:0 8px;border-radius:11px;background:var(--deal);color:var(--deal-ink);font:800 13px/1 -apple-system,system-ui,sans-serif;box-shadow:inset 0 0 0 1px rgba(255,255,255,.9)}
@keyframes cmpgUp{0%,22%{transform:translateY(100%);animation-timing-function:cubic-bezier(.2,.8,.2,1)}29%,73%{transform:translateY(0);animation-timing-function:cubic-bezier(.4,0,.6,1)}80%,100%{transform:translateY(100%)}}
@keyframes cmpgScroll{0%,40%{transform:translateY(0);animation-timing-function:cubic-bezier(.45,0,.25,1)}51%,80%{transform:translateY(-290px)}81%,100%{transform:translateY(0)}}
@keyframes cmpgNav{0%,45%{opacity:0}49%,80%{opacity:1}81%,100%{opacity:0}}
@keyframes cmpgName{0%,41%{opacity:1}45%,80%{opacity:0}81%,100%{opacity:1}}
@keyframes cmpgSt{0%,24%{filter:none}28%,45%{filter:invert(1)}49%,100%{filter:none}}
@keyframes cmpgGlow{0%,52%{opacity:0}57%{opacity:1}62%{opacity:.35}67%{opacity:1}72%,100%{opacity:0}}
@keyframes cmpgTap{0%,17%{transform:scale(1)}19.5%{transform:scale(.965)}22%,100%{transform:scale(1)}}
@keyframes cmpgTouch{0%,16%{opacity:0;transform:translate(-50%,-50%) scale(.6)}18.5%{opacity:1;transform:translate(-50%,-50%) scale(1)}23%,100%{opacity:0;transform:translate(-50%,-50%) scale(1.25)}}
@media (prefers-reduced-motion:reduce){.cm-ph-st,.cm-pg-nm,.cm-pg-nav,.cm-pg,.cm-pg-in,.cm-pg-glow,.cm-ph-card,.cm-ph-touch{animation:none!important}}`;
const ampm = (t) => { const [h, m] = String(t || "0:0").split(":").map(Number); return `${((h + 11) % 12) + 1}:${String(m || 0).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; };
function pageHtml(setup, name, area, w) {
  const pct = esc(String(setup.discount)), t = w.tables ?? setup.tables, on = new Set(w.weekdays || [0, 1, 2, 3, 4, 5, 6]), now = new Date();
  const days = Array.from({ length: 6 }, (_, i) => { const d = new Date(now); d.setDate(now.getDate() + i); return d; });
  const first = Math.max(0, days.findIndex((d) => on.has(d.getDay())));
  const label = (d, i) => (i === 0 ? i18n.phrase("Today", false) : i === 1 ? i18n.phrase("Tomorrow", false) : `${WD[d.getDay()]} ${d.getDate()}`);
  const head = first === 0 ? i18n.phrase("TODAY'S DEALS", false) : first === 1 ? i18n.phrase("TOMORROW'S DEALS", false) : i18n.phrase("DEALS ON %@", false, `${label(days[first], first).toUpperCase()}`);
  const ICONS = { menu: SV('<rect x="5" y="3.5" width="13" height="17" rx="2"/><path d="M8.5 8h6M8.5 11.5h6M8.5 15h4"/>'), dir: SV('<path d="M12 2.8 21.2 12 12 21.2 2.8 12z"/><path d="M9.5 13.5V11h5M12.8 8.8 15 11l-2.2 2.2"/>'), call: SV('<path d="M5 4h3.5l1.6 4-2.2 1.4a11 11 0 0 0 5.7 5.7l1.4-2.2 4 1.6V18a2 2 0 0 1-2 2A15.5 15.5 0 0 1 3 6a2 2 0 0 1 2-2z"/>'), timer: SV('<circle cx="12" cy="13" r="8"/><path d="M12 13 8.8 9.8M12 3v2"/>', 2.2) };
  return ("<div class=\"cm-pg\">\n    <div class=\"cm-pg-nav\"><span class=\"bk\">" + `${SV('<path d="M14.5 5.5 8 12l6.5 6.5"/>', 2.4)}` + "</span><b>" + `${esc(name)}` + "</b><i>···</i></div><div class=\"cm-pg-in\">\n    <div class=\"cm-pg-ph\" id=\"cm-pgph\"><div class=\"cm-pg-bk\">" + `${SV('<path d="M14.5 5.5 8 12l6.5 6.5"/>', 2.4)}` + "</div><div class=\"cm-pg-dots\">···</div><div class=\"cm-pg-nm\">" + `${esc(name)}` + "</div></div>\n    <div class=\"cm-pg-sh\"><div class=\"cm-pg-fo\">" + i18n.phrase("+ Follow", true) + "</div><div class=\"cm-pg-ar\">" + `${esc(area || i18n.phrase("Near you", false))}` + "</div>\n      <div class=\"cm-pg-ch\"><span>" + `${ICONS.menu}` + `${i18n.ui("Menu")}` + "</span><span>" + `${ICONS.dir}` + `${i18n.ui("Directions")}` + "</span><span>" + `${ICONS.call}` + `${i18n.ui("Call")}` + "</span></div>\n      <div class=\"cm-pg-days\">" + `${days.map((d, i) => `<div class="cm-pg-day${i === first ? " on" : ""}"><small>${label(d, i)}</small><b>${on.has(d.getDay()) ? `${pct}%` : "–"}</b></div>`).join("")}` + "</div>\n      <div class=\"cm-pg-tx\">" + i18n.phrase("Claim a time, show up in it, and the deal comes off food and drink.", true) + " <u>" + i18n.phrase("Deal rules", true) + "</u></div>\n      <div class=\"cm-pg-lb\">" + `${esc(head)}` + "</div>\n      <div class=\"cm-pg-deal\"><i class=\"cm-pg-glow\"></i><div class=\"cm-pg-dt\">" + i18n.phrase("%@%@% instant savings on food and drink%@", true, `${ICONS.timer}`, `${pct}`, `${t ? ("<em style=\"flex:none;white-space:nowrap\">" + i18n.phrase("%@ LEFT", true, `${esc(String(t))}`) + "</em>") : ""}`) + "</div>\n        <div class=\"cm-pg-dl\">" + i18n.phrase("Arrive between %@ – %@", true, `${esc(ampm(w.start))}`, `${esc(ampm(w.end))}`) + "</div>\n        <div class=\"cm-pg-cl\">" + i18n.phrase("Claim%@", true, `${t ? (" " + i18n.phrase("· %@ left", true, `${esc(String(t))}`)) : ""}`) + "</div></div>\n    </div></div></div>\n    <i class=\"cm-ph-touch\"></i>");
}
// resto-preview-09 (owner, 18 Dec, typed: "the map shpuld look full and with deals varying and some red some yellow please
// but none in the immediate vacinity of them so their pin is solo and so they dont ask the people next door if they are on").
// The other pins are made up, an illustration: no server call and no real place behind any of them. About 26 pins, the
// app's pins (MapStatePin, s624): red "deal now" pills with the bolt, gold "book ahead" pills, 20–50%, and a few grey "no
// deal yet" pins. None within 450 m of their pin. Each sits on land (not water, beach, pier or park), within a few points
// of a drawn street. Seeded by their position, so the same restaurant always sees the same map.
const RING_M = 450;
function fillerPins(map, pos) {
  // resto-preview-10: pins never touch (each pin's box, a 7 pt gap), spread evenly (each pin goes to the free spot farthest
  // from the pins already placed), all around their pin, below it too.
  const ml = window.maplibregl;
  if (!ml || !map.getContainer().isConnected) return;
  let h = 2166136261;
  for (const c of `${pos.lat.toFixed(4)},${pos.lng.toFixed(4)}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  let a = h >>> 0;
  const rnd = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const me = map.project([pos.lng, pos.lat]);
  const mpp = 40075016.686 * Math.cos(pos.lat * Math.PI / 180) / (512 * 2 ** map.getZoom()), ring = RING_M / mpp;
  const roads = ["roads_minor", "roads_major", "roads_link", "roads_minor_service", "roads_other"].filter((id) => map.getLayer(id));
  if (!roads.length) return;
  const bad = (f) => /^water|^landuse_(beach|pier|park|aerodrome|runway)$/.test(f.layer.id);
  const W = { r: 62, g: 50, n: 30 }, H = { r: 32, g: 32, n: 42 };   // a pin's box above its spot: red pill, gold pill, grey pin
  const boxOf = (x, y, k) => ({ l: x - W[k] / 2, r: x + W[k] / 2, t: y - H[k], b: y + 2 });
  const hit = (p, q, g) => p.l < q.r + g && q.l < p.r + g && p.t < q.b + g && q.t < p.b + g;
  const placed = [], blocks = [{ l: me.x - 31, r: me.x + 31, t: me.y - 70, b: me.y + 4 }, { l: 343, r: 394, t: 498, b: 549 }];   // their pin; locate
  const ok = (x, y, k) => {
    const bx = boxOf(x, y, k);
    if (bx.l < 6 || bx.r > 396 || bx.t < 166 || bx.b > 552) return null;   // under the chips, off the side, onto the legend
    if (Math.hypot(x - me.x, y - me.y) < ring + 32) return null;           // their pin stands alone (450 m, plus a pin)
    if (blocks.some((q) => hit(bx, q, 6)) || placed.some((p) => hit(bx, p.box, 7))) return null;
    if (map.queryRenderedFeatures([x, y]).some(bad)) return null;
    if (!map.queryRenderedFeatures([[x - 6, y - 6], [x + 6, y + 6]], { layers: roads }).length) return null;
    return bx;
  };
  for (let n = 0; n < 40 && placed.length < 24; n++) {
    const r0 = rnd(), k = r0 < .38 ? "r" : r0 < .8 ? "g" : "n";
    let best = null;
    for (let i = 0; i < 160; i++) {
      const x = 10 + rnd() * 382, y = 190 + rnd() * 362, box = ok(x, y, k);
      if (!box) continue;
      const d = placed.length ? Math.min(...placed.map((p) => Math.hypot(p.x - x, p.y - y))) : 1e9;
      if (!best || d > best.d) best = { x, y, k, box, d };
    }
    if (best) placed.push(best);
  }
  for (const p of placed) {
    const pct = 20 + 5 * Math.floor(rnd() * 7), el = document.createElement("div");
    el.className = `cm-np ${p.k}`;
    el.innerHTML = p.k === "n" ? `<span class="c">${ICON.forkFill}</span><i class="p"></i><i class="d"></i>`
      : `<b>${p.k === "r" ? ICON.bolt : ""}${pct}%</b><i class="p"></i><i class="d"></i>`;
    new ml.Marker({ element: el, anchor: "bottom" }).setLngLat(map.unproject([p.x, p.y])).addTo(map);
  }
}
// resto-preview-10: an area or town name drawn where their pin stands ("OCEAN PARK" under it) is left off the map.
function clearLabelsNear(map, me) {
  for (const [id, kind] of [["places_subplace", ["in", ["get", "kind"], ["literal", ["neighbourhood", "macrohood"]]]], ["places_locality", ["==", ["get", "kind"], "locality"]]]) {
    if (!map.getLayer(id)) continue;
    const names = [...new Set(map.queryRenderedFeatures([[me.x - 80, me.y - 95], [me.x + 80, me.y + 26]], { layers: [id] }).map((f) => f.properties?.name).filter(Boolean))];
    if (names.length) map.setFilter(id, ["all", kind, ["!", ["in", ["get", "name"], ["literal", names]]]]);
  }
}
async function wirePhone(venueId, address) {
  const box = document.getElementById("cm-phmap"); if (!box) return;
  rpc("venue_profile", { p_venue: venueId }).then((p) => {
    const ph = (p?.photos || []).find((x) => x.is_cover) || (p?.photos || [])[0], el = document.getElementById("cm-phph");
    const pg = document.getElementById("cm-pgph"); if (ph?.url && pg) pg.style.backgroundImage = `url("${String(ph.url).replace(/["\\]/g, "")}")`;   // resto-preview-07
    if (ph?.url && el) { el.innerHTML = `<img src="${esc(ph.url)}" alt="" loading="lazy" onerror="this.remove()">`; el.classList.add("has-img"); }   // resto-preview-09: full bleed
  }).catch(() => {});
  const pos = address ? await geocode(address) : null;
  if (!pos || !box.isConnected) return;   // no map rather than a map of the wrong place: the pin stays on the plain screen
  try { await loadMapLib(); } catch { return; }
  const ml = window.maplibregl, pm = window.pmtiles;
  if (!box.isConnected || !ml || !pm) return;
  if (!window.__ebPmtiles) { const p = new pm.Protocol(); ml.addProtocol("pmtiles", p.tile); window.__ebPmtiles = p; }
  // the pin's dot is drawn at the screen's centre (201, 437): the map is centred on their spot
  const map = new ml.Map({ container: box, style: MAP_STYLE, center: [pos.lng, pos.lat], zoom: 13.0, interactive: false, attributionControl: false,
    fadeDuration: 0, preserveDrawingBuffer: true }).on("error", () => {});   // a tile that fails leaves the land colour
  map.setPadding({ top: 0, right: 0, bottom: 130, left: 0 });   // resto-preview-10: their spot at y 372, the middle of the map in view
  map.on("load", () => { if (map.getLayer("pois")) map.setLayoutProperty("pois", "visibility", "none"); map.once("idle", () => { clearLabelsNear(map, map.project([pos.lng, pos.lat])); fillerPins(map, pos); }); });   // -10: labels clear of their pin   // resto-preview-07, -09: made-up pins
}
const COMMIT_LINES = [i18n.phrase("You commit to honoring the deals you set on Early Bird.", false), i18n.phrase("We’ll market you to guests.", false), i18n.phrase("You’ll give guests the offers you say you’ll give them.", false)];
export const PLEDGE_URL = "https://eatearlybird.com/restaurant-terms.html#4-the-fair-deal-pledge-and-honouring-bookings";
// like-app-07c: the app's ClaimTicket ("40% off" / "food and drink at X" / When / Tables) and its "Free." card (s584 shot)
const WD = [i18n.phrase("Sun", false), i18n.phrase("Mon", false), i18n.phrase("Tue", false), i18n.phrase("Wed", false), i18n.phrase("Thu", false), i18n.phrase("Fri", false), i18n.phrase("Sat", false)];
function ticketHtml(setup, name) {
  const w = (setup?.meals || [])[0]; if (!setup || !w) return "";
  const days = [...(w.weekdays || [])].sort((a, b) => a - b);
  const when = !days.length || days.length === 7 ? i18n.phrase("Every day, %@", false, `${hrs(w.start, w.end)}`) : `${days.map((d) => WD[d]).join(", ")}, ${hrs(w.start, w.end)}`;
  const t = w.tables ?? setup.tables;
  return ("<div class=\"cm-ticket\"><span class=\"cm-pct\">" + i18n.phrase("%@% instant savings", true, `${esc(String(setup.discount))}`) + "</span><p class=\"cm-what\">" + i18n.phrase("on food and drink at %@", true, `${esc(name)}`) + "</p>\n    <div class=\"cm-kv\"><span>" + i18n.phrase("When", true) + "</span><b>" + `${esc(when)}` + "</b></div>" + `${t ? ("<div class=\"cm-kv\"><span>" + i18n.phrase("Tables", true) + "</span><b>" + i18n.phrase("%@ each time", true, `${t}`) + "</b></div>") : ""}` + `${firstTablesLine(setup, t) ? ("<div class=\"cm-kv\"><span>" + i18n.phrase("First tables", true) + "</span><b>" + `${esc(firstTablesLine(setup, t))}` + "</b></div>") : ""}` + "</div>\n    <p class=\"cm-free\"><b>" + i18n.phrase("Free.", true) + "</b> " + i18n.phrase("No fees and no card. Guests pay us a small fee for the voucher.", true) + "</p>");
}
/* resto-preview-12 (owner, 18 Dec, typed: "what is required to show on this page the starting offer and then agree to honor
   so whats the rest and the look of the card looks rough i want it ui apple ified the black card just looks bad"). Under the
   phone: only their starting offer, then the agreement. The offer is one light iOS grouped card (the big percent, what it's
   off, then When / Tables / Cost to you rows with small rounded icons and hairlines); the price still shows before the
   Terms (owner rule) as the Cost row and the note under the card. The black ticket, the separate "Free." box and the
   three ticked lines are gone from this page (the manager screen keeps its ticket). */
const OFFER_CSS = `
/* resto-preview-14: the heading is a title */
.of-h.of-set{margin:28px 0 12px;font:700 22px/1.2 -apple-system,"SF Pro Display",system-ui,sans-serif;letter-spacing:-.3px;text-transform:none;color:#1d1d1f}
.of-h{margin:26px 4px 8px;font:600 13px/1.2 -apple-system,"SF Pro Text",system-ui,sans-serif;letter-spacing:.4px;text-transform:uppercase;color:#6e6e73}
.of-card{background:#f5f5f7;border-radius:18px;overflow:hidden;font-family:-apple-system,"SF Pro Text",system-ui,sans-serif;color:#1d1d1f}
.of-top{padding:18px 18px 16px}
.of-pct{display:block;font:700 34px/1.05 -apple-system,"SF Pro Display",system-ui,sans-serif;letter-spacing:-.6px}
.of-what{margin:6px 0 0;font-size:15px;line-height:1.3;color:#6e6e73}
.of-row{display:flex;align-items:center;gap:12px;min-height:48px;padding:0 18px 0 16px}
/* resto-preview-13: gold is only for the percent; the row icons are iOS system grey */
.of-ic{flex:none;width:29px;height:29px;border-radius:8px;background:#8e8e93;color:#fff;display:flex;align-items:center;justify-content:center}
.of-ic svg{width:17px;height:17px}
.of-rb{flex:1;display:flex;align-items:center;justify-content:space-between;gap:12px;align-self:stretch;box-shadow:inset 0 .5px 0 #d1d1d6;font-size:16px}
.of-row:first-of-type .of-rb{box-shadow:none}
.of-top+.of-row .of-rb{box-shadow:inset 0 .5px 0 #d1d1d6}
.of-rb span{color:#1d1d1f}.of-rb b{font-weight:400;color:#6e6e73;text-align:right}
.of-note{margin:8px 4px 0;font-size:13px;line-height:1.35;color:#6e6e73}
.of-top{box-shadow:none}
.of-q{margin:30px 0 0;font:700 22px/1.2 -apple-system,"SF Pro Display",system-ui,sans-serif;letter-spacing:-.3px;color:#1d1d1f}
.of-q+.ob-commit-terms{margin-top:10px}`;
const OF_ICON = {
  when: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>`,
  tables: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 9h17M6 9v9M18 9v9M8.5 13h7"/></svg>`,
  cost: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 12.5V4.5a1 1 0 0 1 1-1h8l8 8-9 9z"/><circle cx="8" cy="8" r="1.4" fill="currentColor"/></svg>`,
};
// fit-save-web-01: "3 at 50% off, then 30%" when the first tables get more (0813, 1265); "" = one percent for every table
const firstTablesLine = (setup, t) => { const n = setup?.first_tables, l = setup?.later_percent; return Number.isInteger(n) && n > 0 && Number.isInteger(l) && l < setup.discount && t > n ? i18n.phrase("%@ at %@% off, then %@%", false, `${n}`, `${setup.discount}`, `${l}`) : ""; };
function startOfferHtml(setup, name) {
  const w = (setup?.meals || [])[0]; if (!setup || !w) return "";
  const days = [...(w.weekdays || [])].sort((a, b) => a - b);
  const when = !days.length || days.length === 7 ? i18n.phrase("Every day, %@", false, `${hrs(w.start, w.end)}`) : `${days.map((d) => WD[d]).join(", ")}, ${hrs(w.start, w.end)}`;
  const t = w.tables ?? setup.tables;
  const row = (ic, k, v) => `<div class="of-row"><span class="of-ic">${OF_ICON[ic]}</span><div class="of-rb"><span>${k}</span><b>${esc(v)}</b></div></div>`;
  return ("<p class=\"of-h of-set\">" + i18n.phrase("Your starting offer is set", true) + "</p>\n    <div class=\"of-card\"><div class=\"of-top\"><span class=\"of-pct\">" + i18n.phrase("%@% instant savings", true, `${esc(String(setup.discount))}`) + "</span><p class=\"of-what\">" + i18n.phrase("on food and drink at %@", true, `${esc(name)}`) + "</p></div>\n      " + `${row("when", i18n.phrase("When", false), when)}` + `${t ? row("tables", i18n.phrase("Tables", false), i18n.phrase("%@ each time", false, `${t}`)) : ""}` + `${firstTablesLine(setup, t) ? row("tables", i18n.phrase("First tables", false), firstTablesLine(setup, t)) : ""}` + `${row("cost", i18n.phrase("Cost to you", false), i18n.phrase("Free", false))}` + "</div>\n    <p class=\"of-note\">" + i18n.phrase("Posting your deals on Early Bird is free. No fees and no card. Guests pay Early Bird a small fee for the voucher.", true) + "</p>");
}
export async function viewCommit(venueId) {
  setTitle(i18n.phrase("Your commitment", false));
  const opts = { backHref: `#/biz/confirm/${encodeURIComponent(venueId)}`, label: i18n.phrase("Your commitment", false) };
  const setup = firstSetup(venueId);
  if (!setup) return navigate(`#/biz/ready/${venueId}`);
  panel(`<p class="loading">${i18n.ui("Loading…")}</p>`, opts);
  const c = await myClaimFor(venueId);
  if (c?.status === "pending" && !(c.documents || []).length) return navigate(`#/biz/confirm/${venueId}`);   // resto-preview-24: photo first
  const name = c?.venue_name || i18n.phrase("your restaurant", false);
  let deal = ""; try { deal = sessionStorage.getItem(`eb.firstdeal.${venueId}`) || ""; } catch { /* private browser */ }
  const short = c?.venue_name || i18n.phrase("this restaurant", false);
  // like-app-06b: a manager gets the app's manager screen (s581 RFGoLiveStep, -restoStep golive-manager), not a refusal
  const managerScreen = (msg = "") => {
    panel((`${ticketHtml(setup, short) || (deal ? ("<div class=\"ob-dealcard\"><p class=\"eck-lab\">" + i18n.phrase("YOUR DEAL", true) + "</p><p class=\"ob-dealline\">" + `${esc(deal)}` + "</p></div>") : "")}` + "\n      <p class=\"ob-wait\">" + i18n.phrase("Only the owner can put %@ live. They accept the terms in one tap.", true, `${esc(short)}`) + "</p>\n      <div id=\"cm-msg\">" + `${msg}` + "</div>\n      <div class=\"ob-commit-foot\"><button class=\"btn lg block\" type=\"button\" id=\"cm-link\">" + i18n.phrase("Send the owner a link", true) + "</button><button class=\"ob-btn2\" type=\"button\" id=\"cm-done\">" + `${i18n.ui("Done")}` + "</button></div>"), opts);
    const lb = document.getElementById("cm-link");
    lb.onclick = async () => {
      lb.disabled = true;
      const say = (t) => { document.getElementById("cm-msg").innerHTML = `<p class="ob-wait">${esc(t)}</p>`; lb.disabled = false; };
      let text = null;
      try { text = (await rpc("owner_link_create", { p_venue: venueId }))?.share_text || null; }
      catch (e) {
        // the app's words; a server without owner links (404 / PGRST202) falls back as the app does
        if (e?.status === 404 || /PGRST202/.test(e?.code || "")) return say(i18n.phrase("Ask the owner to sign up on Early Bird and find %@.", false, `${short}`));
        const s = String(e?.code || e?.message || e);
        return say(/already_owner/.test(s) ? i18n.phrase("You're an owner of %@. Close this and open it again to go live.", false, `${short}`)
          : /already_claimed/.test(s) ? i18n.phrase("%@ has an owner now. They can put it live.", false, `${short}`)
          : /too_many_links/.test(s) ? i18n.phrase("That's enough links for today. Send the one you made.", false) : errText(e));
      }
      if (!text) return say(i18n.phrase("Ask the owner to sign up on Early Bird and find %@.", false, `${short}`));
      lb.disabled = false;
      try { if (navigator.share) { await navigator.share({ text }); return; } } catch (e) { if (e?.name === "AbortError") return; }
      try { await navigator.clipboard.writeText(text); toast(i18n.phrase("Link copied. Send it to the owner.", false)); } catch { say(text); }
    };
    // Done: the offer is kept as a draft where the server allows it (a manager's offer; the owner puts it live)
    document.getElementById("cm-done").onclick = async (ev) => {
      // owner-web-fixes-01 (audit #1): retry without guests per table, as dealsetup.js does; any other error shows and stays here
      const btn = ev.currentTarget; btn.disabled = true;
      try {
        try { await rpc("quick_deal", { p_venue: venueId, p_setup: setup }); }
        catch (e) { if (!/not_allowed|max_party/.test(String(e?.message || e?.code || e))) throw e; const { max_party, ...rest } = setup; await rpc("quick_deal", { p_venue: venueId, p_setup: rest }); }
      } catch (e) { document.getElementById("cm-msg").innerHTML = errNote(e); btn.disabled = false; return; }
      try { sessionStorage.setItem(`eb.ownerneeded.${venueId}`, "1"); } catch { /* private browser */ }
      navigate(`#/biz/ready/${venueId}`);
    };
  };
  if (c?.role === "manager") return managerScreen();
  const draw = (msg = "", again = false) => {
    panel((`${phoneHtml(setup, short, c?.venue_address || c?.address || "")}` + `${startOfferHtml(setup, short) || (deal ? ("<div class=\"ob-dealcard\"><p class=\"eck-lab\">" + i18n.phrase("YOUR DEAL", true) + "</p><p class=\"ob-dealline\">" + `${esc(deal)}` + "</p></div>") : "")}` + "\n      <p class=\"ob-commit-q of-q\">" + i18n.phrase("Do you commit to honoring the deals you set on Early Bird?", true) + "</p>\n      <p class=\"ob-commit-terms\">" + i18n.phrase("Tapping Agree and join means you agree to the", true) + " <a href=\"" + `${esc(termsUrl(c))}` + "\" target=\"_blank\" rel=\"noopener\">" + i18n.phrase("Restaurant Terms", true) + "</a> " + i18n.phrase("and the", true) + " <a href=\"" + `${esc(termsHref(PLEDGE_URL))}` + "\" target=\"_blank\" rel=\"noopener\">" + i18n.phrase("fair-offer promise", true) + "</a> " + i18n.phrase("for %@.", true, `${esc(name)}`) + "</p>\n      <div id=\"cm-msg\">" + `${msg}` + "</div>\n      <div class=\"ob-commit-foot\"><button class=\"btn lg block\" type=\"button\" id=\"cm-go\">" + `${again ? i18n.ui("Try again") : i18n.phrase("Agree and join", true)}` + "</button></div>"), { ...opts, noBack: true });   // resto-preview-04: the one control
    wirePhone(venueId, c?.venue_address || c?.address || "").catch(() => {});   // resto-preview-03
    const b = document.getElementById("cm-go");
    b.onclick = async () => {
      b.disabled = true; b.textContent = i18n.tr("One moment…");
      try {
        await rpc("go_live_when_ready", { p_venue: venueId, p_setup: setup, p_terms_version: c?.terms_current_version || TERMS_VERSION });
        try { sessionStorage.removeItem(`eb.firstsetup.${venueId}`); sessionStorage.setItem(`eb.committed.${venueId}`, "1"); } catch { /* private browser */ }
        navigate(`#/biz/ready/${venueId}`);
      } catch (e) {
        // a manager: only the owner accepts the Terms (as the Terms box said)
        if (/owners_only|not_owner|owner_only/.test(String(e?.code || e?.message || e))) return managerScreen();
        draw(errNote(e), true);
      }
    };
  };
  draw();
}
/* ───────────────── like-app-07b: an owner link (1114), the app's RFOwnerCodeSheet (s584 RestoFlowPage.swift) ───────────────── */
// A manager's "Send the owner a link" gives https://eatearlybird.com/o/<code>; 404.html sends it here. The words are the
// app's: "Have an owner code?" (type it), then "Is it yours?" (who set it up), "Yes, it's mine" = api.owner_link_accept, which
// starts the owner's OWN claim (checked the usual way: number match, or one photo on "Confirm it's you"). The link approves nothing.
export async function viewOwnerLink(raw) {
  const code = String(raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const ask = (err = "") => {
    setTitle(i18n.phrase("Have an owner code?", false));
    panel(("<p style=\"margin:0 0 14px;font-size:16px;line-height:1.45;color:#5f6673\">" + i18n.phrase("Type the code from the link you were sent.", true) + "</p>\n      <label class=\"ls-f\"><span class=\"ob-lab\">" + `${i18n.ui("Code")}` + "</span><input id=\"ol-code\" value=\"" + `${esc(code)}` + "\" autocapitalize=\"characters\" autocomplete=\"off\" spellcheck=\"false\" maxlength=\"12\" style=\"letter-spacing:2px;font-weight:600\"></label>\n      <div id=\"ol-msg\">" + `${err ? `<p class="ob-wait">${esc(err)}</p>` : ""}` + "</div>\n      <button class=\"btn lg block\" type=\"button\" id=\"ol-find\" style=\"margin-top:16px\">" + i18n.phrase("Find it", true) + "</button>"), { label: i18n.phrase("Have an owner code?", false), closeHref: "#/biz" });
    const f = document.getElementById("ol-code"), b = document.getElementById("ol-find");
    const clean = () => f.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const on = () => { const ok = clean().length >= 6; b.disabled = !ok; b.setAttribute("aria-disabled", String(!ok)); };
    f.oninput = on; on();
    b.onclick = () => { const c = clean(); if (c.length < 6) return; if (c === code) viewOwnerLink(c); else navigate(`#/biz/o/${c}`); };
  };
  if (code.length < 6) return ask();
  setTitle(i18n.phrase("Is it yours?", false));
  panel(`<p class="loading">${i18n.ui("Loading…")}</p>`, { label: i18n.phrase("Is it yours?", false), closeHref: "#/biz" });
  let l;
  try { l = await rpc("owner_link_view", { p_code: code }); }
  catch (e) {
    const s = String(e?.code || e?.message || e);
    return ask(e?.status === 404 || /PGRST202/.test(e?.code || "") ? i18n.phrase("Owner codes aren't on yet. Find your restaurant by name instead.", false)
      : /link_not_found/.test(s) ? i18n.phrase("We couldn't find that code. Check it and try again.", false) : errText(e));
  }
  const p = await rpc("profile").catch(() => ({}));
  const myName = [p?.first_name, p?.last_name].filter(Boolean).join(" ").replace(/^(Early Bird diner|Guest)$/, "");
  const who = l.from_name || i18n.phrase("Someone", false);
  const line = { open: i18n.phrase("%@ set up %@ on Early Bird. Is it yours?", false, `${who}`, `${l.venue_name}`), used: i18n.phrase("That code was already used.", false),
    expired: i18n.phrase("That code ran out. Ask %@ for a new one.", false, `${who}`), own_link: i18n.phrase("That's your own code. Send it to the owner.", false) }[l.state] || i18n.phrase("%@ has an owner now.", false, `${l.venue_name}`);
  const draw = (err = "") => {
    panel(`<div class="ob-dealcard"><p class="ob-dealline">${esc(l.venue_name)}</p>${l.venue_address ? `<p class="small muted" style="margin:2px 0 0">${esc(l.venue_address)}</p>` : ""}
        <p style="margin:10px 0 0;font-size:15px;line-height:1.45;color:${l.state === "open" ? "#14171f" : "#B3261E"}">${esc(line)}</p></div>
      ${l.state === "open" && !myName ? `<label class="ls-f"><span class="ob-lab">${i18n.ui("Your name")}</span><input id="ol-name" autocomplete="name" maxlength="120"></label>` : ""}
      <div id="ol-msg">${err ? `<p class="ob-wait">${esc(err)}</p>` : ""}</div>
      ${l.state === "open" ? ("<button class=\"btn lg block\" type=\"button\" id=\"ol-yes\" style=\"margin-top:16px\">" + i18n.phrase("Yes, it's mine", true) + "</button>") : `<a class="btn lg block" id="ol-done" href="#/biz" style="margin-top:16px">${i18n.ui("Done")}</a>`}`, { label: i18n.phrase("Is it yours?", false), closeHref: "#/biz" });
    const y = document.getElementById("ol-yes"); if (!y) return;
    y.onclick = async () => {
      const name = myName || (document.getElementById("ol-name")?.value || "").trim();
      if (!name) return draw(i18n.phrase("Add your name.", false));
      y.disabled = true; y.textContent = i18n.tr("One moment…");
      try {
        const c = await rpc("owner_link_accept", { p_code: code, p_name: name });
        // their own claim: a number match approves it at once; otherwise one photo on "Confirm it's you"
        navigate(c?.status === "approved" ? `#/biz/ready/${l.venue_id}` : `#/biz/confirm/${l.venue_id}`);
      } catch (e) {
        const s = String(e?.code || e?.message || e);
        draw(/link_used/.test(s) ? i18n.phrase("That code was already used.", false) : /link_expired/.test(s) ? i18n.phrase("That code ran out. Ask for a new one.", false)
          : /already_yours/.test(s) ? i18n.phrase("This restaurant is already yours.", false) : /own_link/.test(s) ? i18n.phrase("That's your own code. Send it to the owner.", false)
          : /already_claimed/.test(s) ? i18n.phrase("%@ has an owner now.", false, `${l.venue_name}`) : errText(e));
      }
    };
  };
  draw();
}

/* ───────────────── like-app-07: the restaurant's own page, as the app's (s584 RFReadyStep + RFReadyList) ───────────────── */
// Owner, 17 Dec: "here's your restaurant's page, like add photo, so that you see there's some stuff that still needs to be
// filled out, but we have you going for advertising to guests nearby." It replaces "Your deal is saved". The list reads what
// the app's reads (api.onboarding_state and api.page_gaps, 0915; api.venue_profile for the line about you). The words are the
// app's; the top line is the owner's (the month only: the live site says February 2027).
const DAY3 = [i18n.phrase("Sun", false), i18n.phrase("Mon", false), i18n.phrase("Tue", false), i18n.phrase("Wed", false), i18n.phrase("Thu", false), i18n.phrase("Fri", false), i18n.phrase("Sat", false)];
const clock = (hhmm) => { const [h, m] = String(hhmm || "0:0").split(":").map(Number); return { h12: ((h + 11) % 12) + 1, m, pm: h >= 12 }; };
const hrs = (a, b) => { const x = clock(a), y = clock(b), t = (c) => `${c.h12}${c.m ? `:${String(c.m).padStart(2, "0")}` : ""}`;
  return x.pm === y.pm ? `${t(x)}–${t(y)} ${y.pm ? "pm" : "am"}` : `${t(x)} ${x.pm ? "pm" : "am"}–${t(y)} ${y.pm ? "pm" : "am"}`; };
// the app's offer line (RFReadyList.offerLine / when): "40% off, Tue–Sat 2–5 pm, 3 tables"
export function offerLine(setup) {
  const w = (setup?.meals || [])[0]; if (!setup || !w) return "";
  const days = [...(w.weekdays || [])].map((d) => (d + 6) % 7).sort((a, b) => a - b);   // Monday first
  const names = days.map((d) => DAY3[(d + 1) % 7]);
  const run = days.length > 2 && days[days.length - 1] - days[0] === days.length - 1;
  const when = !days.length || days.length === 7 ? i18n.phrase("every day %@", false, `${hrs(w.start, w.end)}`) : `${run ? `${names[0]}–${names[names.length - 1]}` : names.join(", ")} ${hrs(w.start, w.end)}`;
  const t = w.tables ?? setup.tables;
  return i18n.phrase("%@% off%@, %@%@", false, `${setup.discount}`, `${firstTablesLine(setup, t) ? i18n.phrase(", then %@%", true, `${setup.later_percent}`) : ""}`, `${when}`, `${t ? i18n.phrase(", %@ table%@", true, `${t}`, `${t === 1 ? "" : "s"}`) : ""}`);
}
// the app's quiet-times line (RFWeekGrid.quietest): the longest quiet run shared by the most days, "Tue–Thu 2–5 pm".
// Cells as save_quiet_hours keeps them: d 1–7 (Mon = 1), h 0–23, kind "quiet".
const QD = ["", i18n.phrase("Mon", false), i18n.phrase("Tue", false), i18n.phrase("Wed", false), i18n.phrase("Thu", false), i18n.phrase("Fri", false), i18n.phrase("Sat", false), i18n.phrase("Sun", false)];
// resto-preview-29: "5 quiet hours, including Wed–Fri 3–4 pm" (the longest run alone read as if it were all they marked)
const quietLine = (cells) => { const n = (cells || []).filter((x) => x.kind === "quiet").length, t = quietest(cells); return !n ? i18n.phrase("Saved", false) : i18n.phrase("%@ quiet hour%@%@", false, `${n}`, `${n === 1 ? "" : "s"}`, `${t ? i18n.phrase(", including %@", true, `${t}`) : ""}`); };
export function quietest(cells) {
  const q = new Set((cells || []).filter((x) => x.kind === "quiet").map((x) => x.d * 24 + x.h)), runs = {};
  for (let d = 1; d <= 7; d++) {
    let best = null, s = null;
    for (let h = 0; h <= 24; h++) {
      if (h < 24 && q.has(d * 24 + h)) { if (s == null) s = h; }
      else if (s != null) { if (!best || h - s > best[1] - best[0]) best = [s, h]; s = null; }
    }
    if (best) (runs[best.join("-")] ||= { s: best[0], e: best[1], days: [] }).days.push(d);
  }
  const top = Object.values(runs).sort((a, b) => b.days.length * (b.e - b.s) - a.days.length * (a.e - a.s))[0];
  if (!top) return null;
  const n = top.days.map((d) => QD[d]), together = top.days.length > 2 && top.days[top.days.length - 1] - top.days[0] === top.days.length - 1;
  const hh = (h) => `${String(h % 24).padStart(2, "0")}:00`;
  return `${together ? `${n[0]}–${n[n.length - 1]}` : n.join(", ")} ${hrs(hh(top.s), hh(top.e))}`;
}
const listOf = (a) => (a.length < 2 ? a[0] || "" : i18n.phrase("%@ and %@", false, `${a.slice(0, -1).join(", ")}`, `${a[a.length - 1]}`));
export async function viewReady(venueId) {
  setTitle(i18n.tr("Your restaurant"));
  const hi = window.EB_BACK?.v === venueId ? window.EB_BACK.t : ""; if (hi) window.EB_BACK = null;   // web-backhere71: "Welcome back, <name>. Here's where we left off.", once
  const opts = { label: i18n.phrase("Your restaurant", false), closeHref: "#/biz" };
  panel(`<p class="loading">${i18n.ui("Loading…")}</p>`, opts);
  const [c, st, gaps, prof, lsNow] = await Promise.all([myClaimFor(venueId), rpc("onboarding_state", { p_venue: venueId }).catch(() => null),
    rpc("page_gaps", { p_venue: venueId }).catch(() => null), rpc("venue_profile", { p_venue: venueId }).catch(() => null),
    rpc("listing_status", { p_venue: venueId }).catch(() => null)]);   // offer-row-01: the offer the server has saved
  const ss = (k) => { try { return sessionStorage.getItem(`eb.${k}.${venueId}`); } catch { return null; } };
  const sec = st?.sections || {};
  const name = c?.venue_name || prof?.name || i18n.phrase("Your restaurant", false);
  const pending = c?.status === "pending", verified = c?.status === "approved";
  const manager = c?.role === "manager" || ss("ownerneeded") === "1";
  const kept = firstSetup(venueId);   // web-ending09
  const offer = (lsNow?.setup?.meals || []).length ? lsNow.setup : (sec.offer?.data || kept);   // offer-row-01: an offer saved anywhere counts
  const committed = !!sec.golive || ss("committed") === "1";
  const canAdd = gaps ? gaps.can_add_now !== false : !pending;
  // the top line: what they're set up for (owner), or for a manager, that the owner still has to commit (coordinator, 17 Dec)
  // like-app-07c (s584 shots): the app's check strip first ("✓ Checked. X is yours." once the claim is approved; "A person is
  // checking your photo…" once a photo is in), then the owner's line, as plain words under it
  const strip = LATER_NOTE && pending && !(c?.documents || []).length && ss("later") === "1" ? laterNote() : verified ? ("<p class=\"rdy-strip\">" + i18n.phrase("✓ Checked. %@ is yours.", true, `${esc(name)}`) + "</p>")
    : pending && (c?.documents || []).length ? ("<p class=\"rdy-strip wait\">" + i18n.phrase("A person is checking your photo. We'll let you know, usually within a day.", true) + "</p>") : "";
  const top = (hi ? `<p class="rdy-line" id="rdy-hi" style="font-weight:600;color:#111">${esc(hi)}</p><p class="rdy-line" style="display:flex;flex-wrap:wrap;gap:0 24px"><a href="/restaurants/fit/#times" style="display:flex;align-items:center;min-height:44px;text-decoration:underline">${i18n.phrase("Add another restaurant", true)}</a><a href="#" id="rdy-notyou" style="display:flex;align-items:center;min-height:44px;text-decoration:underline">${i18n.phrase("Not you?", true)}</a></p>` : "") + strip + (manager ? (offer ? ("<p class=\"rdy-line mgr\">" + i18n.phrase("Your offer is saved. It goes live once the owner accepts the terms.", true) + "</p>") : "")
    : committed ? ("<p class=\"rdy-line\">" + i18n.phrase("You're set up to be shown to guests nearby. %@We go live based on demand and sign-ups. Then guests nearby can find you and book.", true, `${verified ? "" : (i18n.phrase("We'll check your details and verify you.", true) + " ")}`) + "</p>")
      : ("<p class=\"rdy-line\">" + i18n.phrase("%@We go live based on demand and sign-ups. Then guests nearby can find you and book.", true, `${verified ? "" : (i18n.phrase("We'll check your details and verify you.", true) + " ")}`) + "</p>"));
  // web-readylist50 (owner, 31 Dec): what they answered in the restaurant form counts as answered
  const noDoc = pending && !(c?.documents || []).length;
  const said = sec.quiet || noDoc ? null : await import("./survey.js" + new URL(import.meta.url).search).then((m) => m.formQuiet(venueId)).catch(() => null);
  // "Photos and menu", the app's line
  const photos = gaps?.photos || 0, dishes = gaps?.menu_items || 0;
  const have = [photos ? i18n.phrase("%@ photo%@", false, `${photos}`, `${photos === 1 ? "" : "s"}`) : "", dishes ? i18n.phrase("%@ dish%@", false, `${dishes}`, `${dishes === 1 ? "" : "es"}`) : ""].filter(Boolean).join(", ");
  const need = [photos ? "" : i18n.phrase("a photo", false), dishes ? "" : i18n.phrase("your menu", false), (prof?.description || "").trim() ? "" : i18n.phrase("one line about you", false)].filter(Boolean);
  const pageDone = !need.length;
  const pageLine = pageDone ? (have || i18n.phrase("Done", false)) : !canAdd ? (have ? i18n.phrase("%@. You can change them once you're approved.", false, `${have}`) : i18n.phrase("Opens once you're approved.", false))
    : i18n.phrase("%@Still needed: %@.", false, `${have ? `${have}. ` : ""}`, `${listOf(need)}`);
  const rows = [
    { id: "quiet", title: i18n.phrase("Quiet times", false), line: sec.quiet ? (sec.quiet.data?.source === "varies" ? i18n.phrase("Changes week to week", false) : quietLine(sec.quiet.data?.cells)) : said ? quietLine(said) : i18n.phrase("Optional. Helps us suggest an offer.", false), done: !!(sec.quiet || said), href: `#/biz/deal/${venueId}?open=quiet${said ? "&form=1" : ""}` },
    // the costs screen is in the app only (the web's old costs step was retired with incentive-simple-01)
    { id: "costs", title: i18n.phrase("What dishes cost you", false), line: sec.costs ? (sec.costs.data?.default_pct != null ? i18n.phrase("About %@% of the menu price", false, `${sec.costs.data.default_pct}`) : i18n.phrase("Saved", false)) : i18n.phrase("Optional. In the Early Bird app.", false), done: !!sec.costs, href: "" },
    { id: "offer", title: i18n.phrase("Your offer", false), line: offer ? offerLine(offer) : i18n.phrase("The % off and when.", false), done: !!offer, href: offer ? `#/biz/v/${venueId}?open=deal` : `#/biz/deal/${venueId}?first=1` },
    { id: "photos", title: i18n.phrase("Photos and menu", false), line: pageLine, done: pageDone, href: canAdd ? `#/biz/v/${venueId}?open=page` : "" }];
  if (noDoc) rows.push({ id: "proof", title: i18n.phrase("Show it's yours", false), line: i18n.phrase("One photo of a bill or license, before guests can see you.", false), done: false, href: `#/biz/confirm/${venueId}` });
  // the first REQUIRED thing they can do now gets "Start" (quiet times and costs are optional)
  // resto-preview-24: the photo that shows it's theirs comes before photos and menu (approval waits for it)
  // web-readylist50 (owner, 31 Dec: "u cant press the other ones like photo or the rest untill u show anyway so it shouldnt show that"): until the
  // photo is in, only the offer and "Show it's yours". After that what they can do now, and what is done. The count is of what is shown
  const shown = rows.filter((r) => noDoc ? r.id === "offer" || r.id === "proof" : r.done || r.href);
  const next = ["offer", "proof", "photos"].map((id) => shown.find((r) => r.id === id && !r.done && r.href)).find(Boolean)?.id;
  const row = (r) => `<${r.href ? `a href="${esc(r.href)}"` : "div"} class="rdy-row${r.done ? " ok" : ""}" data-row="${r.id}"><span class="rdy-dot" aria-hidden="true"></span>
    <span class="rdy-txt"><b>${esc(r.title)}</b><span>${esc(r.line)}</span></span>${r.id === next ? ("<span class=\"rdy-start\">" + i18n.phrase("Start", true) + "</span>") : r.href ? `<span class="rdy-chev" aria-hidden="true"></span>` : ""}</${r.href ? "a" : "div"}>`;
  // the app's last card: the commitment (owner), the owner link (manager), or "Ready" once committed
  const card = noDoc && !manager ? ("<a class=\"btn lg block\" id=\"rdy-proof\" href=\"#/biz/confirm/" + `${esc(venueId)}` + "\">" + i18n.phrase("Show it's yours", true) + "</a><p class=\"rdy-cap\">" + `${committed ? i18n.phrase("One photo of a bill or license. We approve you once we've seen it.", true) : i18n.phrase("One photo of a bill or license. Then your commitment, the last step.", true)}` + "</p>")   // resto-preview-24
    : committed && !manager ? ("<p class=\"rdy-ok\">" + i18n.phrase("Ready. %@", true, `${verified ? i18n.phrase("Once you're live, this list goes away.", true) : i18n.phrase("You go live once %@.", true, `${c?.is_new_venue ? i18n.phrase("we approve your restaurant", true) : i18n.phrase("your photo is approved", true)}`)}`) + "</p>")
    : manager ? ("<p class=\"ob-wait\">" + i18n.phrase("Only the owner can put %@ live. They accept the terms in one tap.", true, `${esc(name)}`) + "</p><a class=\"ob-btn2\" href=\"#/biz/commit/" + `${esc(venueId)}` + "\">" + i18n.phrase("Send the owner a link", true) + "</a>")
      : offer ? ("<a class=\"btn lg block\" id=\"rdy-commit\" href=\"#/biz/commit/" + `${esc(venueId)}` + "\">" + i18n.phrase("Last step: your commitment", true) + "</a><p class=\"rdy-cap\">" + `${pending ? i18n.phrase("We put you live once %@.", true, `${c?.is_new_venue ? i18n.phrase("we approve your restaurant", true) : i18n.phrase("your photo is approved", true)}`) : i18n.phrase("Once you're live, this list goes away.", true)}` + "</p>")
        : ("<span class=\"rdy-off\" aria-disabled=\"true\">" + i18n.phrase("Last step: your commitment", true) + "</span><p class=\"rdy-cap\">" + i18n.phrase("Opens when your offer is in.", true) + "</p>");
  panel(("<div class=\"rdy-head\"><h2>" + `${esc(name)}` + "</h2><a class=\"rdy-x\" href=\"#/biz\" aria-label=\"" + `${i18n.ui("Close")}` + "\">✕</a></div>" + `${top}` + "\n    <p class=\"rdy-lab\">" + i18n.phrase("GET READY FOR GUESTS · %@ OF %@", true, `${shown.filter((r) => r.done).length}`, `${shown.length}`) + "</p>\n    <div class=\"rdy-list\">" + `${shown.map(row).join("")}` + "</div>\n    <div class=\"rdy-card\">" + `${card}` + "</div>"), opts);
  document.body.classList.add("rdy-grey");
  if (hi) document.getElementById("rdy-notyou").onclick = async (e) => { e.preventDefault(); (await import("./aftercode.js" + new URL(import.meta.url).search)).notYou(); };
  // the commitment reads the offer this tab kept; after a reload it comes from the server's kept copy
  const cm = document.getElementById("rdy-commit");
  if (cm && !kept && offer) cm.onclick = () => { try { sessionStorage.setItem(`eb.firstsetup.${venueId}`, JSON.stringify(offer)); sessionStorage.setItem(`eb.setupby.${venueId}`, Auth.session()?.user?.id || ""); } catch { /* private browser */ } };
}

// The terms come from the server (owner, 22 Nov 2026: "shouldnt the terms be independant from the build??"): the claim
// carries terms_summary and terms_url; accept_restaurant_terms records the server's current version.
// When (owner, 29 Nov 2026, terms-at-deal-01): "the agreement needs to come when they want to make a deal not when they want
// to make a listong". Claiming, adding and filling in a listing never ask. Making or sending a deal, and choosing a price,
// need the CURRENT Terms with the price shown: the box below shows whenever the accepted version isn't the current one
// (never accepted, or older), before a deal and before Billing's Choose, and again if the server answers terms_required /
// terms_update_required. No "what's new" blurb (0382).
// The constants here are only fallbacks for a server that doesn't send them yet.
export const TERMS_SUMMARY = i18n.phrase("By listing, you let Early Bird use your restaurant's name, logo, photos, menu and public social posts to promote your tables and offers in the app, on our website and social accounts, in ads and with partners, without asking each time. Only share what you have the rights to. Ask us any time to take something down.", false);
// H2-5: one Terms link everywhere. Off live it opens this site's own copy (same section); "#2-listing-is-free" is not an
// anchor on the page, so it points at section 2's real one. (The fair-deal anchor keeps the page's own "honouring" id.)
export const termsHref = (u) => {
  const m = /^https:\/\/eatearlybird\.com\/restaurant-terms(?:\.html)?(#.*)?$/.exec(u || "");
  if (!m) return "../restaurant-terms.html";
  const hash = (m[1] || "").replace(/^#2-listing-is-free$/, "#2-listing-and-core-pricing");
  return CFG.env === "production" ? `https://eatearlybird.com/restaurant-terms.html${hash}` : `../restaurant-terms.html${hash}`;
};
export const termsUrl = (c) => termsHref(c?.terms_url);
// L19 (30 Nov 2026, owner: "never ask again"): any accepted version counts, so newer Terms are never asked for again and no
// "updated terms" notice is shown (owner, 29 Nov: "remove the weve updated terms blurb permanently"). Only a restaurant
// that never accepted is asked.
export const termsCurrent = (c) => !!c?.terms_accepted;
export const isTermsError = (e) => /^terms(_update)?_required$/.test(e?.code || "");
export function termsHtml(c) {
  ensureCss();
  const link = (t) => `<a class="link" href="${esc(termsUrl(c))}" target="_blank" rel="noopener">${t}</a>`;
  if (termsCurrent(c)) return ("<p class=\"small\">" + i18n.phrase("Accepted. %@", true, `${link(i18n.phrase("Read the Restaurant Terms", false))}`) + "</p>");
  if (c.role === "manager") return ("<p class=\"small\">" + i18n.phrase("The restaurant's owner needs to accept the %@ before this offer goes live. Ask them to sign in to Early Bird and accept them.", true, `${link(i18n.phrase("Restaurant Terms", false))}`) + "</p>");
  return ("<div class=\"ob ob-terms\"><p class=\"small\">" + i18n.phrase("Before your offer goes live: there is no setup fee. Read the restaurant price, the offer, cancellations and how you honor bookings.", true) + "</p>\n    " + `${priceBox()}` + "\n    <p class=\"small\"><b>" + i18n.phrase("We market you.", true) + "</b> " + `${esc(c.terms_summary || TERMS_SUMMARY)}` + "</p>\n    <p class=\"small\">" + `${link(i18n.phrase("Read the Restaurant Terms", false))}` + "</p>\n    <label class=\"check\" for=\"t-ok\"><input type=\"checkbox\" id=\"t-ok\" name=\"t-ok\" required aria-labelledby=\"t-ok-l\"><span id=\"t-ok-l\">" + i18n.phrase("I've read the Restaurant Terms, including the marketing license in section 2, and accept them for this restaurant", true) + "</span></label>\n    " + `${FOUNDING?.open !== false ? ("<label class=\"check\" for=\"t-show\"><input type=\"checkbox\" id=\"t-show\" name=\"t-show\"><span>" + i18n.phrase("Show my restaurant by name on Early Bird's public list of founding restaurants", true) + "</span></label>") : ""}` + "\n    <div id=\"t-msg\"></div><button class=\"btn lg block\" type=\"button\" id=\"t-go\" data-ev=\"biz-terms\">" + i18n.phrase("Accept the terms", true) + "</button></div>");
}
// The same box in a pop-up, at deal time. Resolves true once the current Terms are accepted (or already were),
// false if closed or if only the owner can accept (a manager). Fails safe: if the claim can't be read, it still shows.
// H6 (ask once): the deal setup (dealsetup.js) calls this as it opens; on that screen the box no longer pops up then. It
// shows once, when the owner saves the deal (withTerms below asks first there), so it never sits over "Let's set it up".
const onDealSetup = () => /^#\/biz\/deal\//.test(location.hash);
export async function termsGate(venueId, { force = false, now = false } = {}) {
  if (!force && !now && onDealSetup()) return true;
  let c = null;
  try { c = (await myClaims()).find((x) => x.venue_id === venueId && x.status !== "withdrawn" && x.status !== "rejected") || null; } catch { c = null; }
  if (!c) {
    // No claim (e.g. a restaurant set up by Early Bird): the claim's version isn't available, so use the listing's own
    // "Restaurant Terms accepted" check while the server still sends it; the server's terms_update_required still asks.
    let item = null;
    try { item = ((await rpc("listing_status", { p_venue: venueId })).checklist || []).find((x) => x.key === "terms") || null; } catch { item = null; }
    // Only an owner can accept: restaurant_pricing's can_manage says whether this person is one (a manager is not).
    let owner = true;
    try { owner = (await rpc("restaurant_pricing", { p_venue: venueId })).can_manage !== false; } catch { owner = true; }
    c = { terms_accepted: item ? !!item.done : true, role: owner ? "owner" : "manager" };   // no such check (or no answer): let the server ask
  }
  if (!force && termsCurrent(c)) return true;
  if (force && termsCurrent(c)) c = { ...c, terms_accepted: false };   // the server says no: show the box anyway
  ensureCss();
  return new Promise((resolve) => {
    const bg = document.createElement("div"); bg.className = "sheet-bg open ob-tsheet";
    bg.innerHTML = ("<div class=\"sheet\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"ts-h\"><div class=\"head\"><h3 id=\"ts-h\">" + i18n.phrase("Restaurant Terms", true) + "</h3><button class=\"x\" type=\"button\" aria-label=\"" + `${i18n.ui("Close")}` + "\">✕</button></div>" + `${termsHtml(c)}` + "</div>");
    const done = (v) => { removeEventListener("hashchange", away); bg.remove(); resolve(v); };
    const away = () => done(false);   // leaving the screen (Back, a menu link) closes the box like ✕, so it never sits over the next screen
    addEventListener("hashchange", away);
    bg.querySelector(".x").onclick = () => done(false);
    bg.onclick = (e) => { if (e.target === bg) done(false); };
    document.body.appendChild(bg);
    wireTerms(venueId, c, () => done(true));
  });
}
// Run a deal call; if the server wants the current Terms first, show the box and, once accepted, try once more.
export async function withTerms(venueId, call) {
  // Saving a deal in the deal setup is when the Terms are asked (terms-at-deal-01). Closing the box (or a manager, who can't
  // accept) still saves the draft when the server allows it; if the server needs the Terms, the catch below asks again.
  if (onDealSetup()) await termsGate(venueId, { now: true });
  try { return await call(); }
  catch (e) {
    if (!isTermsError(e)) throw e;
    if (!(await termsGate(venueId, { force: true }))) throw new EB.ApiError("terms_closed", i18n.phrase("Accept the Restaurant Terms to set up your offer. Only the restaurant's owner can accept them.", false));   // its own code, so the ERRS map (terms_required) doesn't replace the text
    return await call();
  }
}
export function wireTerms(venueId, c, after) {
  const b = document.getElementById("t-go"); if (!b) return;
  b.onclick = async () => {
    const msg = document.getElementById("t-msg");
    if (!document.getElementById("t-ok").checked) { msg.innerHTML = note(i18n.phrase("Check the box to accept the terms.", false)); return; }
    b.disabled = true;
    // No "Terms accepted." toast: the box closes and the deal goes on saving, so the toast only covered the next button.
    try {
      await rpc("accept_restaurant_terms", { p_venue: venueId, p_version: c.terms_current_version || TERMS_VERSION });
      if (document.getElementById("t-show")?.checked) await rpc("set_founding_show", { p_venue: venueId, p_show: true }).catch(() => {});   // waitlist set (0608)
      after();
    }
    catch (e) { msg.innerHTML = errNote(e); b.disabled = false; }
  };
}
