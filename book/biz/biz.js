// Early Bird for restaurants on the web (eatearlybird.com/restaurants → /book/#/biz).
// Owner, 21 Nov 2026: restaurants make their whole listing online: find or add the restaurant, prove they run it,
// set the early tables, add photos, the menu and their links, agree to the fair-deal promise and send it. It goes live
// only once the ownership document checks out; Early Bird then calls them.
// Same api as the app (backend/API.md → "Restaurant web guide"), called with the signed-in person's own token.
const EB = window.EB;
const { CFG, Auth, rpc, esc, ic, showPage, toast, go, navigate, setTitle, friendly, viewSignIn, time12 } = EB;


// The app's wording for every error (Features/Admin/ListRestaurantView.swift, ListingError).
export const ERRS = {
  hidden_by_early_bird: "Early Bird has paused this restaurant, so its incentive can't be turned back on here. Contact Early Bird if you have questions.",   // pause-web-01
  not_available: "This isn't available for this restaurant right now. Contact Early Bird if you have questions.",
  already_claimed: "This restaurant already has an owner on Early Bird. Ask them to add you.",
  already_yours: "You already manage this restaurant.",
  too_many_claims: "You have several claims waiting. Wait for those to be checked first.",
  not_signed_in: "Sign in first.",
  invalid_venue_name: "Add the restaurant's name.",
  invalid_address: "Add the restaurant's address.",
  invalid_name: "Add your name.",
  invalid_role: "Choose owner or manager.",
  venue_not_found: "We couldn't find that restaurant.",
  claim_not_pending: "This claim was already decided.",
  owners_only: "Only the owner can accept the terms.",
  card_required: "Add a new card first. Your new card replaces this one.",
  card_check_failed: "This card didn't work. Try another card.",
  use_card_form: "Add your card in the card form on this page.",
  discount_below_minimum: "Incentivized tables on Early Bird are 25% to 50% off. Choose a percent in that range.",
  discount_above_maximum: "Incentivized tables on Early Bird are 25% to 50% off. Choose a percent in that range.",
  bad_discount: "Choose 25%, 30%, 35%, 40%, 45% or 50% off.",
  not_in_offer: "That isn't part of the Early Bird offer: 25% to 50% off (in steps of 5), up to two full-price items per diner (a drink and one side, starter or dessert), up to 5 tables a time.",
  terms_required: "Accept the Restaurant Terms first.",
  location_needed: "Put a pin on your door on the map first, so guests can find you.",   // errfirst-web-01: the owner can do it (H5)
  too_many_documents: "That's the most documents you can send for one claim.",
  claim_not_found: "This claim is no longer open.",
  document_not_found: "That document is no longer there.",
  invalid_path: "The photo didn't upload properly. Try again.",
  bad_requirements: "Check the full-price items: a drink and/or one side, starter or dessert.",
  bad_conditions: "Up to 8 conditions.",
  too_many_photos: "That's the most photos you can add. Remove one first.",
  already_added: "That photo is already on your page.",
  invalid_website: "That website doesn't look right.",
  invalid_url: "One of the links doesn't look right. Check it starts with the site's address, like https://…",
  invalid_reservation_system: "Keep the reservations system name short, like Resy or OpenTable.",
  bad_menu_item: "Check that dish: it needs a name (up to 120 letters) and a price under $1,000.",
  bad_menu: "Up to 40 sections and 500 dishes.",
  menu_item_not_found: "That dish is no longer on the menu.",
  invalid_phone: "That phone number doesn't look right.",
  invalid_instagram: "That Instagram name doesn't look right.",
  description_too_long: "Shorten the description a little.",
  file_not_found: "The photo didn't upload. Try again.",
  bad_meals: "Check the times: each meal needs at least one day, and the last booking can't be before the first.",
  overlapping_windows: "Two of your incentive times overlap on the same day. They can touch, like 5:00–6:00 and 6:00–7:00, but not overlap.",
  overlap: "That time overlaps other incentivized tables that day. Pick another time.",
  bad_time: "Pick times on the quarter-hour, like 5:00, 5:15, 5:30 or 5:45, with the end after the start.",
  bad_closed_days: "A day marked closed can't also have tables.",
  no_open_days: "Open at least one day.",
  page_needed: "Add a photo and a short description on your page first.",
  listing_not_approved: "Early Bird hasn't approved your listing yet. Set up your incentivized tables and send them for review first.",
  not_submitted: "This listing isn't waiting for review any more.",
  listing_not_found: "This restaurant hasn't set up its listing yet.",
  pledge_required: "Check the fair-incentive promise first.",
  bad_pledge: "The fair-incentive promise has changed. Read it again and check the box.",
  photo_not_found: "That photo is no longer there.",
  bad_setup: "Something in your incentivized tables didn't look right. Check it and try again.",
  not_allowed: "Only the restaurant's owner or manager can do this.",
  too_many_checks: "That's a lot of documents in a short time. Try again later.",
  menu_needed: "Add and confirm your menu with prices before you send the listing.",
  // errfirst-web-01: refusals that had no words yet
  no_rules: "Set up your incentive first: the days, times and tables.",
  setup_needed: "Set your days, times and tables first.",
  document_needed: "Add a photo of your ownership document first.",
  card_needed: "Add a card for billing first.",
  deal_not_live: "Your listing needs to be live first.",
  terms_update_required: "The Restaurant Terms changed. Read and accept them first.",
};
// errfirst-web-01 (owner 7 Dec 2026): a refusal that needs another step first gets a button to that step.
// [button words, where]: a section of Set up your listing (deal, page, menu, card, document, pledge), "billing", "terms"
// (the Restaurant Terms box) or "contact" (Early Bird's contact page, for a hold only Early Bird can lift).
export const ERR_STEP = {
  hidden_by_early_bird: ["Contact Early Bird", "contact"], not_available: ["Contact Early Bird", "contact"],
  listing_not_approved: ["Set up your incentive", "deal"], no_rules: ["Set up your incentive", "deal"],
  setup_needed: ["Set your days and times", "deal"], day_without_tables: ["Set your days and times", "deal"],
  deal_not_live: ["Go to Set up your listing", "pledge"],
  page_needed: ["Add a photo and description", "page"], menu_needed: ["Add your menu", "menu"],
  pledge_required: ["Go to Agree and send", "pledge"], bad_pledge: ["Go to Agree and send", "pledge"],
  location_needed: ["Put the pin on the map", "pledge"],
  document_needed: ["Add your ownership document", "document"],
  card_required: ["Add a card", "billing"], card_needed: ["Add a card", "billing"],
  terms_required: ["Read and accept the Terms", "terms"], terms_update_required: ["Read and accept the Terms", "terms"],
};
const vidNow = () => (/^#\/biz\/(?:v|deal)\/([^/?#]+)/.exec(location.hash) || [])[1] || "";
export function errNote(e, vid = vidNow()) {
  const raw = `${e?.code || ""} ${e?.message || ""}`, n = note(errText(e));
  const k = Object.keys(ERR_STEP).find((c) => raw.includes(c)); if (!k) return n;
  const [label, where] = ERR_STEP[k];
  if (where !== "contact" && !vid) return n;
  if (where === "billing" && !window.EB_FEATURES?.billing) return n;   // no Billing tab on this site: the words alone
  const b = where === "terms" ? `<button class="btn line sm" type="button" data-errterms="${esc(vid)}">${esc(label)}</button>`
    : where === "contact" ? `<a class="btn line sm" href="/restaurants/contact/">${esc(label)}</a>`
    : where === "billing" ? `<a class="btn line sm" href="#/biz/v/${esc(vid)}?tab=billing">${esc(label)}</a>`
    : `<a class="btn line sm" href="#/biz/v/${esc(vid)}?open=${where}" data-errstep="${where}">${esc(label)}</a>`;
  return n.replace(/<\/div>$/, `<div class="btnrow">${b}</div></div>`);
}
// A step button on the page that has that step opens it in place; the Terms button opens the Terms box, then reloads.
document.addEventListener("click", async (ev) => {
  const a = ev.target?.closest?.("[data-errstep],[data-errterms]"); if (!a) return;
  if (a.dataset.errterms) {
    ev.preventDefault(); a.disabled = true;
    try { if (await (await onboarding()).termsGate(a.dataset.errterms, { force: true })) navigate(location.hash); } finally { a.disabled = false; }
    return;
  }
  const d = document.getElementById(`s-${a.dataset.errstep}`); if (!d) return;
  ev.preventDefault(); d.open = true; d.style.scrollMarginTop = "72px"; d.scrollIntoView({ behavior: "smooth", block: "start" });
});
/** settings-qa (30 Nov 2026): one tap = one save. Greys the form's buttons while `fn` runs, so a double tap can't
 *  make two offers, codes, dishes or requests. Returns false (does nothing) if the form is already saving. */
export async function busyForm(form, fn) {
  if (!form || form.dataset.busy) return false;
  form.dataset.busy = "1";
  const bs = [...form.querySelectorAll("button")]; bs.forEach((b) => (b.disabled = true));
  try { await fn(); } finally { delete form.dataset.busy; bs.forEach((b) => (b.disabled = false)); }
  return true;
}
export function errText(e) {
  const raw = `${e?.code || ""} ${e?.message || ""}`;
  const m = /day_without_tables: ([A-Za-z, ]+)/.exec(raw);
  if (m) { const d = m[1].trim(); return `Add at least one table on ${d}, or mark ${d.includes(",") ? "those days" : "it"} closed.`; }
  const k = Object.keys(ERRS).find((c) => raw.includes(c));
  if (k) return ERRS[k];
  const f = friendly(e);   // errfirst-web-01: never "Something went wrong"; a failure we can't name gets a short retry line
  return /^Something went wrong/.test(f) || f === "That didn't go through. Please try again." ? "Early Bird didn't answer just now. Try again in a minute." : f;   // errfirst-web-02
}
export const note = (m, k = "err") => (m ? `<div class="msg ${k}" role="${k === "err" ? "alert" : "status"}">${esc(m)}</div>` : "");
export const uid = () => Auth.session()?.user?.id;
export const fname = (ext = "jpg") => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

// Pictures: about 2,000 px on the long side as JPEG (what the automated document read and the photo rules ask for).
export async function prepareImage(file, max = 2000) {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type) && !/\.(jpe?g|png|webp|heic)$/i.test(file.name)) throw new Error("Choose a photo (JPEG, PNG or WebP).");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("That picture couldn't be opened. Try a JPEG or PNG.")); i.src = url; });
    const w0 = img.naturalWidth, h0 = img.naturalHeight, k = Math.min(1, max / Math.max(w0, h0));
    // A JPEG that is already small enough is sent as it is (its camera details help the document check).
    if (k === 1 && file.type === "image/jpeg" && file.size < 3.4e6 && file.size > 20e3) return { blob: file, w: w0, h: h0 };
    const c = document.createElement("canvas"); c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    let q = 0.88, blob = await new Promise((r) => c.toBlob(r, "image/jpeg", q));
    while (blob && blob.size > 3.4e6 && q > 0.5) { q -= 0.1; blob = await new Promise((r) => c.toBlob(r, "image/jpeg", q)); }
    return { blob, w: c.width, h: c.height };
  } finally { URL.revokeObjectURL(url); }
}
export async function upload(bucket, path, blob) {
  const token = await Auth.token();
  const res = await fetch(`${CFG.url}/storage/v1/object/${bucket}/${path}`, {
    method: "POST", headers: { apikey: CFG.key, Authorization: `Bearer ${token}`, "Content-Type": blob.type || "image/jpeg" }, body: blob,
  }).catch(() => { throw new EB.ApiError("offline", "No connection. Check your internet and try again."); });
  if (!res.ok) { const j = await res.json().catch(() => ({})); throw new EB.ApiError("upload_failed", j.message || j.error || "The upload didn't work. Try again.", res.status); }
}
export async function billingCall(body) {
  const token = await Auth.token();
  const res = await fetch(`${CFG.functionsUrl || CFG.url + "/functions/v1"}/billing`, {
    method: "POST", headers: { apikey: CFG.key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => { throw new EB.ApiError("offline", "No connection. Check your internet and try again."); });
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new EB.ApiError(out.error || "billing_failed", out.error || "Billing couldn't open. Try again.", res.status);
  return out;
}

// The screens live in three files (29 Nov 2026, split verbatim so builders can work in parallel):
//   onboarding.js: home, find / claim, add a restaurant, proof documents, terms
//   listing.js:    the listing setup (deal, page, menu, send)
//   portal.js:     the owner tabs (bookings, billing, guests, offers)
// They import this file by its plain path, so they are loaded here by their plain paths too (one copy of each module).
const onboarding = () => import("./onboarding.js?v=20261209fd10");
const listing = () => import("./listing.js?v=20261209fd10");
const portal = () => import("./portal.js?v=20261209fd10");

/* ───────────────────────────── entry ───────────────────────────── */
export default async function bizRoute(path, q) {
  if (path === "/biz") return (await onboarding()).viewBizHome();
  if (path === "/biz/why") { window.location.assign("/restaurants/"); return; }
  if (!Auth.session() && CFG.env !== "production" && path === "/biz/start" && ["find", "found", "google", "empty"].includes(q.preview)) return (await onboarding()).viewFind(q, true);
  if (!Auth.session() && CFG.env !== "production" && path === "/biz/new" && q.preview === "new") return (await onboarding()).viewNew(q);
  if (!Auth.session()) return viewSignIn({ next: location.hash, preview: CFG.env !== "production" ? q.preview : "" });
  if (path === "/biz/start") return (await onboarding()).viewFind(q, true);
  if (path === "/biz/find") return (await onboarding()).viewFind(q);
  if (path === "/biz/new") return (await onboarding()).viewNew(q);
  if (path.startsWith("/biz/claim/")) return (await onboarding()).viewClaim(path.slice(11));
  if (path.startsWith("/biz/v/")) return viewVenue(path.slice(7), q);
  // The guided "set your deal" (0210, dealsetup.js): one question per screen.
  if (path.startsWith("/biz/deal/")) return (await import("./dealsetup.js" + new URL(import.meta.url).search)).default(path.slice(10), q, { upload, note, errText, back });
  return (await onboarding()).viewBizHome();
}
export const page = (inner) => showPage(`<div class="biz">${inner}</div>`, { wash: false, size: "bizwide" });
export const back = (href, label) => `<a class="bizback" href="${href}" aria-label="${esc(label)}" title="${esc(label)}">${ic("chevron")}</a>`;
export async function myClaims() { return (await rpc("my_venue_claims")) || []; }
export const claimFor = (claims, venueId) => claims.find((c) => c.venue_id === venueId && c.status !== "withdrawn" && c.status !== "rejected");

function viewWhy() {
  setTitle("How Early Bird makes you money");
  page(`${back("#/biz", Auth.session() ? "Your restaurants" : "List your restaurant")}${pitchHtml()}${finalCta()}`);
  wireEcon();
}

/* ───────────────────────────── what we offer restaurants, with the maths ───────────────────────────── */
// Owner, 21 Nov: show restaurants visually how a table that would sit empty still makes money: the full-price items each
// guest orders (a drink and/or a side, starter or dessert, the restaurant picks; 0275, 23 Nov), the food at half price, staff they pay anyway, a month of extra money from averages, the guest list they own,
// and that they choose the slow times while Early Bird does the marketing. Example numbers only; never the booking fee.
const EX = { tables: 2, perTable: 2, nights: 26, full: 75, main: 24, drink: 9, side: 11, foodPct: 30, drinkPct: 22, card: 3 };
// The full-price items (0275): a drink and/or one of side, starter or dessert. A second item makes each guest worth more but
// costs bookings: the backend's estimate (api.offer_impact's assumption) is about 20% fewer bookings for the second item.
export const EXTRA = { side: "A side", starter: "A starter", dessert: "A dessert" };
const SECOND_ITEM_FACTOR = 0.8;
const PITCH = { drink: true, extra: "" };
export const usd = (n) => (n < 0 ? "−" : "") + "$" + Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: n !== 0 && Math.abs(n) < 100 ? 2 : 0, minimumFractionDigits: n !== 0 && Math.abs(n) < 100 ? 2 : 0 });
export function guestMaths(x, it = PITCH) {
  const d = it.drink ? x.drink : 0, e = it.extra ? x.side : 0, n = (it.drink ? 1 : 0) + (it.extra ? 1 : 0);
  const pays = x.main / 2 + d / 2 + e;   // food-and-drink-web-01: the drink is at the 50% too
  const ingredients = x.main * x.foodPct / 100 + d * x.drinkPct / 100 + e * x.foodPct / 100;
  const fees = pays * x.card / 100, earlyBird = 1, keep = pays - ingredients - fees - earlyBird;
  const guests = Math.round(x.tables * x.perTable * x.nights * x.full / 100 * (n > 1 ? SECOND_ITEM_FACTOR : 1));
  return { pays, ingredients, fees, earlyBird, keep, guests, sales: guests * pays, cost: guests * (ingredients + fees + earlyBird), net: guests * keep };
}
const setupContactHref = "../restaurants/contact/";
// Commercial model updated 24 Nov: no setup fee; restaurants pay $2 per finalized guest we bring (28 Nov: $2, was $1; the $1,080 annual plan removed by the owner 29 Nov).
// the item picker (pitch and deal editor): a drink on or off, plus nothing / a side / a starter / a dessert
export function itemPickHtml(it, pre) {
  return `<label class="check"><input type="checkbox" id="${pre}-drink" ${it.drink ? "checked" : ""}><span>A drink</span></label>
    <label class="itextra">Plus<select id="${pre}-extra"><option value="">nothing else</option>${Object.entries(EXTRA).map(([k, l]) => `<option value="${k}" ${it.extra === k ? "selected" : ""}>${l.toLowerCase()}</option>`).join("")}</select></label>`;
}
export const readPick = (pre) => ({ drink: !!document.getElementById(pre + "-drink")?.checked, extra: document.getElementById(pre + "-extra")?.value || "" });
function billHtml(x, it) {
  const g = guestMaths(x, it);
  return `<div class="ebill-h"><span class="badge">50% off food and drink</span>${"" /* food-and-drink-web-01 */}<span class="small muted">Example, per guest</span></div>
      ${it.drink ? `<div><span>Drink</span><span><s>${usd(x.drink)}</s> ${usd(x.drink / 2)}</span></div>` : ""}
      ${it.extra ? `<div><span>${EXTRA[it.extra].slice(2).replace(/^./, (c) => c.toUpperCase())}, at full price</span><span>${usd(x.side)}</span></div>` : ""}
      <div><span>Food</span><span><s>${usd(x.main)}</s> ${usd(x.main / 2)}</span></div>
      <div class="tot"><span>The guest spends with you</span><span>${usd(g.pays)}</span></div>
      <div class="minus"><span>Ingredients</span><span>−${usd(g.ingredients)}</span></div>
      <div class="minus"><span>Card fees</span><span>−${usd(g.fees)}</span></div>
      <div class="minus"><span>Early Bird pay-as-you-go</span><span>−${usd(g.earlyBird)}</span></div>
      <div class="keep"><span>You keep</span><span>${usd(g.keep)}</span></div>`;
}
// what the choice does, against one drink (the usual choice): per guest and bookings, labelled an estimate
function impactLine(x, it) {
  const n = (it.drink ? 1 : 0) + (it.extra ? 1 : 0);
  const base = guestMaths(x, { drink: true, extra: "" }), g = guestMaths(x, it);
  if (n === 2) return `<b>Asking for a second item:</b> each guest spends about ${usd(g.pays - base.pays)} more, but fewer may book: our estimate is about ${Math.round((1 - SECOND_ITEM_FACTOR) * 100)}% fewer bookings. An estimate; we haven't measured this yet.`;
  if (n === 0) return `<b>Nothing extra:</b> each guest spends about ${usd(base.pays - g.pays)} less than with a drink.`;
  return "The staff, rent and power are paid either way.";
}
// simp-web-biz-01 (simp-08, simp-43, simp-54): no promise title, no full-price rule text, no "next time they pay full price"
function pitchHtml() {
  const g = guestMaths(EX);
  const slot = (t, k) => `<span class="eslot ${k}">${t}</span>`;
  return `<div class="pitch">
  <section class="p-hero">
    <span class="p-eyebrow">Early Bird for restaurants</span>
    <h1>Pick your times. Guests book your tables for up to 50% off.</h1>
    <p class="p-lede">See what two tables could bring in.</p>
    <p class="p-sub">There is no setup fee.</p>
    <div class="p-ctas"><a class="btn" href="${setupContactHref}" data-ev="biz-setup">We'll set it up</a><button class="btn pale" type="button" id="to-calc" data-ev="biz-calc">Work out yours</button></div>
  </section>

  <section class="p-pillars">
    <div>${ic("tag")}<b>Restaurant pricing</b><span>Founding 100: $2 per guest we bring, $1 at cafés, bakeries and food trucks. 2 months free, then $20 a month. No setup fee.</span></div>
    <div>${ic("card")}<b>Extra revenue</b><span>Money from tables that would sit empty, served by staff you're already paying.</span></div>
    <div>${ic("person")}<b>Your guests</b><span>Their contacts and the relationship are yours to keep.</span></div>
  </section>

  <section class="p-sec">
    <h2 class="p-h2">Who pays what</h2>
    <div class="p-who">
      <div><span>Founding 100</span><b class="sm">$2 per guest we bring, $1 at cafés, bakeries and food trucks.</b><em>2 months free, then $20 a month. No setup fee.</em></div>
      <div><span>Guests pay</span><b class="sm">Their booking fee</b><em>Separate from your restaurant price.</em></div>
      <div class="keep"><span>You keep</span><b class="sm">Every dollar they spend</b><em>On food and drink, at your till.</em></div>
    </div>
  </section>

  <section class="p-sec">
    <h2 class="p-h2">One guest, one empty seat filled</h2>
    <div class="ebill p-bill" id="p-bill">${billHtml(EX, PITCH)}</div>
    <p class="p-note" id="p-impact" style="display:none">${impactLine(EX, PITCH)}</p>
  </section>

  <section class="p-sec p-calc" id="ecalc">
    <h2 class="p-h2">What empty tables cost you</h2>
    <div class="eresult">
      <span class="r-lead">Example: estimated monthly earnings</span>
      <b class="r-big" id="r-net">${usd(g.net)}</b>
      <span class="r-year"><b id="r-year">${usd(g.net * 12)}</b> a year</span>
      <div class="r-lines"><span><b id="r-guests">${g.guests}</b> guests</span><span><b id="r-sales">${usd(g.sales)}</b> in sales</span><span><b id="r-cost">−${usd(g.cost)}</b> ingredients, card fees and PAYG</span></div>
    </div>
    <div class="ecalc-in">
      ${[["tables", "Incentivized tables each evening", 1, 10, 1, ""], ["perTable", "Diners per table", 1, 6, 1, ""], ["nights", "Evenings a month", 4, 31, 1, ""], ["full", "How often they're booked", 20, 100, 5, "%"]].map(rng).join("")}
    </div>
    <details class="p-more"><summary>Your prices and costs</summary><div class="ecalc-in">
      ${[["main", "Average food per guest", 10, 60, 1, "$"], ["drink", "Average drink", 3, 25, 1, "$"], ["side", "Average side, starter or dessert", 4, 25, 1, "$"], ["foodPct", "Food cost", 20, 45, 1, "%"], ["drinkPct", "Drink cost", 10, 40, 1, "%"]].map(rng).join("")}
    </div></details>
    <p class="p-note">Founding 100: $2 per guest we bring, $1 at cafés, bakeries and food trucks. 2 months free, then $20 a month. No setup fee.</p>
  </section>

  <section class="p-sec">
    <h2 class="p-h2">You choose the times</h2>
    <p class="p-p">Pick the days, the early window and how many tables. Your busy hours stay full price. We market your tables in the Early Bird app and on eatearlybird.com.</p>
    <div class="etimeline" aria-label="An evening at your restaurant">
      ${[["5:00", "Early Bird", "eb"], ["5:30", "Early Bird", "eb"], ["6:00", "Early Bird", "eb"], ["6:30", "Filling up", "mid"], ["7:00", "Full price", "full"], ["8:00", "Full price", "full"]].map(([t, l, k]) => `<div><span class="elabel">${t}</span>${slot(l, k)}</div>`).join("")}</div>
    <div class="ephone"><div class="ephone-card"><div class="ephone-top"><span class="ephone-img">${ic("fork")}</span><div><b>Your restaurant</b><span>How diners see your incentivized tables</span></div></div>
      <div class="days ephone-days">${["Today", "Sat", "Sun", "Mon"].map((d, i) => `<div class="dcol ${i % 2 ? "alt" : ""}"><div class="dh"><span>${d}</span></div><span class="badge">50% off</span><span class="slot">5:00PM</span><span class="slot">5:30PM</span><span class="slot">6:00PM</span></div>`).join("")}</div></div></div>
  </section>

  <section class="p-sec">
    <h2 class="p-h2">Your guests. Your relationship.</h2>
    <p class="p-p">Guests who agree to share their details join your guest list, with their phone and email.</p>
  </section>
  </div>`;
}
function rng([k, l, mn, mx, st, u]) {
  return `<label class="erange"><span>${l}</span><output id="o-${k}">${u === "$" ? "$" + EX[k] : EX[k] + u}</output><input type="range" id="e-${k}" min="${mn}" max="${mx}" step="${st}" value="${EX[k]}" data-u="${u}"></label>`;
}
function finalCta() {
  return `<section class="p-final"><h2>Tell us your restaurant. We'll build it for you.</h2><p>No setup fee. Nothing goes live until you approve it.</p>
    <a class="btn" href="${setupContactHref}" data-ev="biz-setup">We'll set it up</a>
    <p class="small"><a href="../restaurant-terms.html">Restaurant Terms</a> · <a href="../support.html">Questions? Ask us</a></p></section>`;
}
function wireEcon() {
  const box = document.getElementById("ecalc"); if (!box) return;
  const tc = document.getElementById("to-calc"); if (tc) tc.onclick = () => box.scrollIntoView({ behavior: "smooth", block: "start" });
  const calc = () => {
    const x = { ...EX };
    box.querySelectorAll("input[type=range]").forEach((r) => { const k = r.id.slice(2); x[k] = +r.value; const u = r.dataset.u; document.getElementById("o-" + k).textContent = u === "$" ? "$" + r.value : r.value + u; });
    Object.assign(PITCH, readPick("p"));
    const g = guestMaths(x, PITCH);
    document.getElementById("p-bill").innerHTML = billHtml(x, PITCH);
    document.getElementById("p-impact").innerHTML = impactLine(x, PITCH);
    document.getElementById("r-guests").textContent = g.guests.toLocaleString("en-US");
    document.getElementById("r-sales").textContent = usd(g.sales);
    document.getElementById("r-cost").textContent = "−" + usd(g.cost);
    document.getElementById("r-net").textContent = usd(g.net);
    document.getElementById("r-year").textContent = usd(g.net * 12);
  };
  box.querySelectorAll("input[type=range]").forEach((r) => { r.oninput = calc; });
  ["p-drink", "p-extra"].forEach((id) => { const el = document.getElementById(id); if (el) el.onchange = calc; });
}

export function confirmInline(id, text) { const b = document.getElementById(id); if (b.dataset.armed) return true; b.dataset.armed = "1"; b.textContent = text; return false; }

/* ───────────────────────────── a restaurant: setup or one of the owner tabs ───────────────────────────── */
export async function viewVenue(venueId, q) {
  if (q.tab === "bookings") return (await portal()).viewBookingsTab(venueId, q);
  if (q.tab === "guests") return (await portal()).viewGuestsTab(venueId, q);
  if (q.tab === "offers") return (await portal()).viewOffersTab(venueId, q);
  if (q.tab === "messages" && window.EB_FEATURES?.messages) return (await portal()).viewMessagesTab(venueId, q);
  if (q.tab === "billing" && window.EB_FEATURES?.billing) return (await portal()).viewBillingTab(venueId, q); // hidden on live: no Billing tab there, billing function not deployed
  if (["results", "likes", "guest", "reviews", "codes", "statement"].includes(q.tab)) return (await portal()).viewMoreTab(venueId, q);
  return (await listing()).viewSetup(venueId, q);
}

/* ───────────────────────────── after going live: bookings, check-in, guests, offers ───────────────────────────── */
export const tabsHtml = (vid, on) => `<nav class="biztabs" aria-label="Your restaurant">${[["bookings", "Bookings", "cal"], ["guests", "Guests", "person"], ["offers", "Offers", "tag"], ...(window.EB_FEATURES?.billing ? [["billing", "Billing", "card"]] : []), ["setup", "Listing", "store"]]
  .map(([k, l, i]) => `<a href="#/biz/v/${vid}${k === "setup" ? "" : "?tab=" + k}" class="${k === on ? "on" : ""}" ${k === on ? 'aria-current="page"' : ""}>${ic(i)}<span>${l}</span></a>`).join("")}</nav>`;
export async function venueHead(vid, on) {
  const prof = await rpc("venue_profile", { p_venue: vid }).catch(() => null);
  return `${back("#/biz", "Your restaurants")}<h1 class="display bizt">${esc(prof?.name || "Your restaurant")}</h1>${tabsHtml(vid, on)}`;
}
